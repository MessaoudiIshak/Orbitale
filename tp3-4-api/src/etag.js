// ETag des événements (S4) : une préoccupation HTTP, donc hors des services.
// Format : "ev-<id>-v<version>" ; les guillemets font partie de la valeur (RFC 9110, § 8.8.3).
import { createHash } from 'node:crypto';

export const etagOf = (ev) => `"ev-${ev.id}-v${ev.version}"`;

// ETag d'une page de la liste : change dès qu'un événement de la page est créé, modifié ou supprimé,
// ou que le curseur de la page suivante change (S5 : il fait partie de la représentation).
export const listEtagOf = (rows, nextCursor = null) =>
  `"evs-${createHash('sha256')
    .update(`${rows.map((ev) => `${ev.id}:${ev.version}`).join(',')}|${nextCursor ?? ''}`)
    .digest('hex')
    .slice(0, 32)}"`;

// En-tête du type « "a", W/"b" » → ["\"a\"", "\"b\""]. Les ETag faibles (W/) sont acceptés pour
// If-None-Match, qui se contente d'une comparaison faible (RFC 9110, § 13.1.2).
const parseList = (header) =>
  header
    .split(',')
    .map((s) => s.trim().replace(/^W\//, ''))
    .filter(Boolean);

// If-None-Match : true si le client possède déjà la représentation courante.
export function noneMatchHit(header, etag) {
  if (!header) return false;
  const tags = parseList(header);
  return tags.includes('*') || tags.includes(etag);
}

// If-Match : version attendue par le client pour l'événement `id`.
//   null  → « * » (n'importe quelle version existante)
//   0     → aucun ETag reconnu : ne correspondra jamais (412)
export function versionFromIfMatch(header, id) {
  const tags = header.split(',').map((s) => s.trim()); // If-Match exige une comparaison forte : pas de W/
  if (tags.includes('*')) return null;
  for (const tag of tags) {
    const m = /^"ev-(.+)-v(\d+)"$/.exec(tag);
    if (m && m[1] === id) return Number(m[2]);
  }
  return 0;
}
