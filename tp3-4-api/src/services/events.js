// Couche service : les règles métier des événements, sans rien savoir d'Express ni de HTTP.
import { randomUUID } from 'node:crypto';
import { notFound, conflict, staleVersion } from '../errors.js';

const now = () => new Date().toISOString();
const toUtc = (iso) => new Date(iso).toISOString(); // « 2027-03-19T21:00:00+01:00 » → « 2027-03-19T20:00:00.000Z »
const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&'); // « 100% » cherche « 100% », pas « 100… »

// Table de correspondance champ du contrat → colonne en base.
// La requête UPDATE est construite à partir de cette table, jamais à partir des clés reçues :
// un champ absent de la table ne peut pas atteindre le SQL.
const PATCHABLE = {
  title: { column: 'title' },
  description: { column: 'description' },
  venue: { column: 'venue' },
  startsAt: { column: 'starts_at', convert: toUtc },
  capacity: { column: 'capacity' },
  price: { column: 'price_cents' },
  currency: { column: 'currency' },
  status: { column: 'status' },
};

// Représentation exposée par l'API (contrat) ≠ ligne en base (snake_case, colonnes internes)
export function toEvent(ev) {
  return {
    id: ev.id,
    title: ev.title,
    description: ev.description ?? null,
    venue: ev.venue,
    startsAt: ev.starts_at,
    capacity: ev.capacity,
    remaining: ev.capacity - ev.sold,
    price: ev.price_cents,
    currency: ev.currency,
    status: ev.status,
    createdAt: ev.created_at,
    updatedAt: ev.updated_at,
  };
}

export function eventsService(db) {
  return {
    // Pagination par curseur (S5). Le tri est total : starts_at puis id.
    //   after : position { startsAt, id } du dernier élément de la page précédente
    //   status, from, to, q : filtres ; sort : 'startsAt' (croissant) ou '-startsAt' (décroissant)
    // Renvoie les éléments de la page et la position du dernier élément s'il reste une page (sinon null).
    async list({ limit = 20, after, status, from, to, q, sort = 'startsAt' } = {}) {
      const desc = sort === '-startsAt';
      const where = [];
      const params = [];
      if (status) {
        where.push('status = ?');
        params.push(status);
      }
      // Les dates sont en UTC en base : from et to sont normalisés de la même façon avant de comparer
      if (from) {
        where.push('starts_at >= ?');
        params.push(toUtc(from));
      }
      if (to) {
        where.push('starts_at <= ?');
        params.push(toUtc(to));
      }
      if (q) {
        // Recherche insensible à la casse dans le titre ; % et _ de la saisie ne sont pas des jokers
        where.push("LOWER(title) LIKE ? ESCAPE '\\'");
        params.push(`%${escapeLike(q.toLowerCase())}%`);
      }
      if (after) {
        // strictement après (date, id) du curseur ; en tri décroissant, la condition s'inverse
        const op = desc ? '<' : '>';
        where.push(`(starts_at ${op} ? OR (starts_at = ? AND id ${op} ?))`);
        params.push(after.startsAt, after.startsAt, after.id);
      }
      const dir = desc ? 'DESC' : 'ASC';
      // limit + 1 lignes : la ligne en trop indique qu'il reste une page, sans COUNT
      const rows = await db.all(
        `SELECT * FROM events ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY starts_at ${dir}, id ${dir} LIMIT ?`,
        [...params, limit + 1],
      );
      const items = rows.slice(0, limit);
      const last = items.at(-1);
      return { items, next: rows.length > limit ? { startsAt: last.starts_at, id: last.id } : null };
    },

    async get(id) {
      const ev = await db.get('SELECT * FROM events WHERE id = ?', [id]);
      if (!ev) throw notFound('Événement');
      return ev;
    },

    async create(input) {
      const id = randomUUID();
      const ts = now();
      await db.run(
        `INSERT INTO events (id, title, description, venue, starts_at, capacity, price_cents, currency, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.title,
          input.description ?? null,
          input.venue,
          toUtc(input.startsAt),
          input.capacity,
          input.price,
          input.currency ?? 'EUR',
          input.status ?? 'draft',
          ts,
          ts,
        ],
      );
      return this.get(id); // on renvoie ce qui est réellement en base
    },

    // Modification partielle : seuls les champs reçus sont modifiés.
    // expectedVersion : version connue du client (concurrence optimiste), null = pas de contrôle.
    async update(id, patch, expectedVersion = null) {
      return db.tx(async (t) => {
        const ev = await t.get('SELECT * FROM events WHERE id = ?', [id]);
        if (!ev) throw notFound('Événement');
        if (expectedVersion !== null && ev.version !== expectedVersion) throw staleVersion(ev);

        // Règle métier : la capacité ne peut pas descendre sous le nombre de billets vendus.
        if (patch.capacity !== undefined && patch.capacity < ev.sold) {
          throw conflict(
            'capacity-below-sold',
            'Capacité insuffisante',
            `La capacité (${patch.capacity}) ne peut pas être inférieure aux ${ev.sold} billets déjà vendus`,
          );
        }

        const sets = [];
        const params = [];
        for (const [field, { column, convert }] of Object.entries(PATCHABLE)) {
          if (patch[field] === undefined) continue;
          sets.push(`${column} = ?`);
          params.push(convert ? convert(patch[field]) : patch[field]);
        }
        sets.push('updated_at = ?', 'version = version + 1');
        params.push(now(), id, expectedVersion ?? ev.version);

        // Vérification de version et écriture en UNE instruction : si une autre requête a modifié
        // l'événement entre-temps, la condition sur version échoue et aucune ligne n'est touchée.
        const { changes } = await t.run(`UPDATE events SET ${sets.join(', ')} WHERE id = ? AND version = ?`, params);
        const current = await t.get('SELECT * FROM events WHERE id = ?', [id]);
        if (changes === 0) throw current ? staleVersion(current) : notFound('Événement');
        return current;
      });
    },

    // Suppression : interdite dès qu'une commande existe (billets vendus = historique à conserver).
    async remove(id) {
      return db.tx(async (t) => {
        const ev = await t.get('SELECT id FROM events WHERE id = ?', [id]);
        if (!ev) throw notFound('Événement');

        const { n } = await t.get('SELECT COUNT(*) AS n FROM orders WHERE event_id = ?', [id]);
        if (n > 0) {
          throw conflict(
            'event-has-orders',
            'Événement non supprimable',
            `Cet événement a ${n} commande(s) : annule-le (status = cancelled) au lieu de le supprimer`,
          );
        }
        await t.run('DELETE FROM events WHERE id = ?', [id]);
      });
    },
  };
}
