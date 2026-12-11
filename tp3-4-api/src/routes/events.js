// Couche routes : traduit HTTP <-> appels de service. Aucune règle métier ici.
import { Router } from 'express';
import { validateBody, validateQuery, uuidParam } from '../middleware/validate.js';
import { EventListQuery } from '../schemas.js';
import { eventVersions } from '../versions.js';
import { Problem } from '../errors.js';
import { etagOf, listEtagOf, noneMatchHit, versionFromIfMatch } from '../etag.js';
import { encodeCursor } from '../cursor.js';
import { toXml } from '../xml.js';
import { allow } from '../middleware/allow.js';

// Concurrence optimiste : une modification sans If-Match est refusée (RFC 6585, § 3).
function requireIfMatch(req, res, next) {
  if (!req.get('If-Match')) {
    throw new Problem(428, 'precondition-required', 'Précondition requise', 'Envoie l\'en-tête If-Match avec l\'ETag lu lors du dernier GET');
  }
  next();
}

// Fabrique de routeur paramétrée par la version (S5) : v1 et v2 appellent les mêmes services,
// seules la validation des entrées et la représentation changent (voir versions.js).
export function eventsRouter(events, version = 1) {
  const { create, patch, fromApi, toApi } = eventVersions[version];
  const r = Router();
  r.param('id', uuidParam('Événement'));

  r.get('/', validateQuery(EventListQuery), async (req, res) => {
    const { cursor, ...filters } = req.validQuery; // limit, status, from, to, q, sort
    const { items, next } = await events.list({ ...filters, after: cursor });
    const { limit } = filters;
    const nextCursor = next ? encodeCursor(next) : null;
    if (nextCursor) {
      // Lien vers la page suivante (RFC 8288) : mêmes paramètres, nouveau curseur
      const url = new URL(req.originalUrl, 'http://localhost');
      url.searchParams.set('cursor', nextCursor);
      res.links({ next: `${url.pathname}${url.search}` });
    }
    const etag = listEtagOf(items, nextCursor);
    res.set('ETag', etag);
    if (noneMatchHit(req.get('If-None-Match'), etag)) return res.status(304).end();
    res.json({ data: items.map(toApi), page: { limit, nextCursor } });
  });

  r.get('/:id', async (req, res) => {
    const ev = await events.get(req.params.id);
    const body = toApi(ev);
    // Cache conditionnel : le client a déjà cette version → 304 sans corps
    const sendIfModified = (send) => {
      const etag = etagOf(ev);
      res.set('ETag', etag);
      if (noneMatchHit(req.get('If-None-Match'), etag)) return res.status(304).end();
      return send();
    };
    // Négociation de contenu (S5) : Accept choisit le format, 406 si aucun ne convient
    res.format({
      'application/json': () => sendIfModified(() => res.json(body)),
      'application/xml': () => sendIfModified(() => res.type('application/xml').send(toXml('event', body))),
      default: () => {
        throw new Problem(406, 'not-acceptable', 'Format non disponible', 'Formats disponibles : application/json, application/xml');
      },
    });
  });

  r.post('/', validateBody(create), async (req, res) => {
    const ev = await events.create(fromApi(req.body));
    res.status(201).location(`/v${version}/events/${ev.id}`).set('ETag', etagOf(ev)).json(toApi(ev));
  });

  r.patch('/:id', requireIfMatch, validateBody(patch), async (req, res) => {
    const expectedVersion = versionFromIfMatch(req.get('If-Match'), req.params.id);
    try {
      const ev = await events.update(req.params.id, fromApi(req.body), expectedVersion);
      res.set('ETag', etagOf(ev)).json(toApi(ev));
    } catch (err) {
      // 412 : on renvoie l'ETag courant pour que le client puisse relire et réessayer
      if (err.current) err.withHeader('ETag', etagOf(err.current));
      throw err;
    }
  });

  r.delete('/:id', async (req, res) => {
    await events.remove(req.params.id);
    res.status(204).end();
  });

  // Toute autre méthode : 405 avec Allow (placé après les routes)
  r.all('/', allow('GET', 'POST'));
  r.all('/:id', allow('GET', 'PATCH', 'DELETE'));

  return r;
}
