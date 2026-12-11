// Validation déclarative des entrées (S3) : le schéma Zod reflète le schéma OpenAPI.
// .strict() refuse les champs inconnus : c'est aussi la protection contre le mass assignment (S12).

import { Problem, notFound } from '../errors.js';

const toErrors = (issues) => issues.map((i) => ({ field: i.path.join('.') || '(corps)', message: i.message }));

export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    throw new Problem(422, 'validation', 'Requête invalide', 'Le corps de la requête ne respecte pas le contrat', {
      errors: toErrors(result.error.issues),
    });
  }
  req.body = result.data;
  next();
};

export const validateQuery = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    throw new Problem(422, 'validation', 'Paramètres invalides', 'Les paramètres de requête ne respectent pas le contrat', {
      errors: toErrors(result.error.issues),
    });
  }
  req.validQuery = result.data;
  next();
};

// Identifiant dans le chemin (S6) : un texte qui n'a pas la forme d'un UUID ne désigne aucune ressource.
// 404 sans interroger la base : PostgreSQL répondait 500 à un identifiant contenant \u0000.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuidParam = (what) => (req, res, next, id) => next(UUID.test(id) ? undefined : notFound(what));

// Un POST/PATCH avec un corps doit annoncer du JSON, sinon 415.
export function requireJson(req, res, next) {
  const hasBody = Number(req.headers['content-length'] ?? 0) > 0 || req.headers['transfer-encoding'];
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && hasBody && !req.is('application/json')) {
    throw new Problem(415, 'unsupported-media-type', 'Type de contenu non supporté', 'Envoie le corps en application/json');
  }
  next();
}
