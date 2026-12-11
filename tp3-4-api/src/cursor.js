// Curseur de pagination (S5) : la position (date, identifiant) du dernier élément renvoyé,
// encodée en base64url d'un petit JSON. Il est opaque pour le client : il ne doit ni le lire ni le fabriquer.

export const encodeCursor = ({ startsAt, id }) => Buffer.from(JSON.stringify([startsAt, id])).toString('base64url');

// Renvoie { startsAt, id }, ou null si le curseur est illisible.
export function decodeCursor(text) {
  try {
    const value = JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));
    if (!Array.isArray(value) || value.length !== 2) return null;
    const [startsAt, id] = value;
    if (typeof startsAt !== 'string' || typeof id !== 'string' || Number.isNaN(Date.parse(startsAt))) return null;
    return { startsAt: new Date(startsAt).toISOString(), id }; // même format UTC qu'en base
  } catch {
    return null;
  }
}
