// Idempotence de POST /v1/orders (S4) : un client qui renvoie la même requête avec la même
// Idempotency-Key reçoit la réponse d'origine au lieu de créer une seconde commande.
//
//   clé inconnue                    → on la réserve (processing), la route s'exécute, on mémorise la réponse
//   clé connue, même corps          → réponse mémorisée + Idempotent-Replayed: true (le service n'est pas appelé)
//   clé connue, autre corps         → 422
//   clé connue, requête encore en cours → 409 (deux envois simultanés)
//   clé mal formée                  → 400
//
// La recherche a lieu AVANT l'appel au service : c'est ce qui garantit qu'un rejeu ne recrée rien.

import { createHash } from 'node:crypto';
import { Problem } from '../errors.js';

const KEY_FORMAT = /^[A-Za-z0-9_-]{8,64}$/; // 8 à 64 caractères, lettres, chiffres, - et _
const TTL_MS = 24 * 60 * 60 * 1000; // une clé expire au bout de 24 h, comme chez Stripe

// Empreinte stable du corps : les clés JSON sont triées pour que {a,b} et {b,a} soient identiques.
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
const fingerprint = (body) => createHash('sha256').update(canonical(body)).digest('hex');

export function idempotency(db, { scopeOf }) {
  const purgeExpired = () => db.run('DELETE FROM idempotency_keys WHERE created_at < ?', [new Date(Date.now() - TTL_MS).toISOString()]);

  // Middleware placé après la validation du corps et avant le gestionnaire de la route.
  async function begin(req, res, next) {
    const key = req.get('Idempotency-Key');
    if (key === undefined) return next(); // l'en-tête est facultatif
    if (!KEY_FORMAT.test(key)) {
      throw new Problem(400, 'idempotency-key-invalid', 'Clé d\'idempotence invalide', 'Idempotency-Key doit contenir de 8 à 64 caractères : lettres, chiffres, « - » ou « _ »');
    }

    await purgeExpired();
    const scope = scopeOf(req);
    const hash = fingerprint(req.body);

    // Réservation atomique de la clé : la clé primaire (scope, key) garantit qu'une seule requête l'obtient.
    const { changes } = await db.run(
      `INSERT INTO idempotency_keys (key, scope, request_hash, status, created_at)
       VALUES (?, ?, ?, 'processing', ?) ON CONFLICT (scope, key) DO NOTHING`,
      [key, scope, hash, new Date().toISOString()],
    );

    if (changes === 0) {
      const saved = await db.get('SELECT * FROM idempotency_keys WHERE scope = ? AND key = ?', [scope, key]);
      if (saved.request_hash !== hash) {
        throw new Problem(422, 'idempotency-key-reused', 'Clé d\'idempotence déjà utilisée', 'Cette Idempotency-Key a déjà servi pour une requête différente : utilise une nouvelle clé');
      }
      if (saved.status === 'processing') {
        throw new Problem(409, 'idempotency-in-progress', 'Requête déjà en cours', 'Une requête avec cette Idempotency-Key est en cours de traitement : réessaie dans un instant')
          .withHeader('Retry-After', '1');
      }
      // Rejeu : même statut, mêmes en-têtes (Location), même corps
      res.set(JSON.parse(saved.response_headers)).set('Idempotent-Replayed', 'true');
      return res.status(saved.response_status).json(JSON.parse(saved.response_body));
    }

    req.idempotency = { key, scope };
    next();
  }

  // Mémorise une réponse réussie pour les rejeux.
  async function complete(req, { status, headers, body }) {
    if (!req.idempotency) return;
    await db.run(
      `UPDATE idempotency_keys SET status = 'completed', response_status = ?, response_headers = ?, response_body = ?
       WHERE scope = ? AND key = ?`,
      [status, JSON.stringify(headers), JSON.stringify(body), req.idempotency.scope, req.idempotency.key],
    );
  }

  // En cas d'échec (plus de places, événement non publié...), rien n'a été créé :
  // on libère la clé pour que le client puisse réessayer avec la même.
  async function release(req) {
    if (!req.idempotency) return;
    await db.run('DELETE FROM idempotency_keys WHERE scope = ? AND key = ?', [req.idempotency.scope, req.idempotency.key]);
  }

  return { begin, complete, release };
}
