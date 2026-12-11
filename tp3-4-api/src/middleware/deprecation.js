// Annonce de la fin d'une version (S5) sur toutes ses réponses, erreurs comprises :
//   Deprecation : dépréciée depuis cette date (RFC 9745, date au format @<secondes Unix>)
//   Sunset      : retirée à cette date (RFC 8594)
//   Link        : où aller à la place (rel="successor-version")
export const deprecated = ({ since, sunset, successor }) => (req, res, next) => {
  res.set('Deprecation', `@${Math.floor(since.getTime() / 1000)}`);
  res.set('Sunset', sunset.toUTCString());
  res.links({ 'successor-version': successor });
  next();
};
