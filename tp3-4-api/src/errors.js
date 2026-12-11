// Erreurs au format RFC 9457 « Problem Details for HTTP APIs » (S1, S3).

export const PROBLEM_BASE = 'https://api.orbitale.test/problems/';

export class Problem extends Error {
  constructor(status, slug, title, detail, extra = {}) {
    super(detail ?? title);
    this.status = status;
    this.type = PROBLEM_BASE + slug;
    this.title = title;
    this.detail = detail;
    this.extra = extra;
    this.headers = {};
  }

  withHeader(name, value) {
    this.headers[name] = value;
    return this;
  }
}

export const notFound = (what) => new Problem(404, 'not-found', 'Ressource introuvable', `${what} introuvable`);

// Les services lèvent ces erreurs métier sans écrire de code HTTP : la correspondance
// règle métier → statut est centralisée ici.
export const conflict = (slug, title, detail) => new Problem(409, slug, title, detail);
export const unprocessable = (slug, title, detail) => new Problem(422, slug, title, detail);

// Concurrence optimiste (S4) : la version connue du client n'est plus la version courante.
// `current` porte la ligne à jour pour que la route puisse renvoyer son ETag.
export function staleVersion(current) {
  const p = new Problem(412, 'stale-version', 'Version périmée', 'L\'événement a été modifié entre-temps : relis-le puis renvoie ta modification avec le nouvel ETag');
  p.current = current;
  return p;
}

export function sendProblem(res, req, problem) {
  for (const [k, v] of Object.entries(problem.headers ?? {})) res.set(k, v);
  res
    .status(problem.status)
    .type('application/problem+json')
    .json({
      type: problem.type,
      title: problem.title,
      status: problem.status,
      ...(problem.detail ? { detail: problem.detail } : {}),
      instance: req.originalUrl,
      ...problem.extra,
    });
}

// Requête HTTP illisible (S6, trouvé par Schemathesis) : un en-tête contenant un caractère de contrôle
// est rejeté par l'analyseur HTTP de Node avant d'atteindre Express, avec un 400 sans corps.
// On répond à la place un 400 au format Problem Details, comme le contrat l'annonce.
export function rejectMalformedRequest(err, socket) {
  if (err.code === 'ECONNRESET' || !socket.writable) return;
  const [status, reason, detail] =
    err.code === 'HPE_HEADER_OVERFLOW'
      ? [431, 'Request Header Fields Too Large', 'Les en-têtes de la requête sont trop volumineux']
      : [400, 'Bad Request', 'La requête HTTP est mal formée (en-tête invalide ?)'];
  const body = JSON.stringify({ type: PROBLEM_BASE + 'malformed-request', title: 'Requête HTTP mal formée', status, detail });
  socket.end(
    `HTTP/1.1 ${status} ${reason}\r\nContent-Type: application/problem+json; charset=utf-8\r\n` +
      `Content-Length: ${Buffer.byteLength(body)}\r\nConnection: close\r\n\r\n${body}`,
  );
}

// Middleware Express de gestion centralisée des erreurs : aucune route ne formate ses erreurs elle-même.
// eslint-disable-next-line no-unused-vars
export function problemHandler(err, req, res, next) {
  if (err instanceof Problem) return sendProblem(res, req, err);

  if (err.type === 'entity.parse.failed') {
    return sendProblem(res, req, new Problem(400, 'malformed-json', 'JSON mal formé', 'Le corps de la requête n\'est pas un JSON valide'));
  }
  if (err.type === 'entity.too.large') {
    return sendProblem(res, req, new Problem(413, 'payload-too-large', 'Corps trop volumineux', 'Le corps de la requête dépasse 100 ko'));
  }

  // Erreur inattendue : on journalise côté serveur, on ne divulgue rien au client (S12).
  console.error(`[${req.method} ${req.originalUrl}]`, err);
  return sendProblem(res, req, new Problem(500, 'internal', 'Erreur interne', 'Une erreur inattendue est survenue'));
}
