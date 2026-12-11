// Méthode non prévue sur une ressource existante (S6, trouvé par Schemathesis) : 405 et l'en-tête
// Allow qui liste les méthodes du contrat, au lieu du 404 de la route inconnue.
// OPTIONS répond 204 avec ce même en-tête Allow. HEAD suit GET (Express).
import { Problem } from '../errors.js';

export const allow = (...methods) => (req, res) => {
  const list = methods.join(', ');
  if (req.method === 'OPTIONS') return res.set('Allow', list).status(204).end();
  throw new Problem(405, 'method-not-allowed', 'Méthode non autorisée', `Méthodes possibles : ${list}`).withHeader('Allow', list);
};
