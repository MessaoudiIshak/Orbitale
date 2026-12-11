// Couche routes : traduit HTTP <-> appels de service. Aucune règle métier ici.
import { Router } from 'express';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { EventCreate, EventPatch, EventListQuery } from '../schemas.js';
import { toEvent } from '../services/events.js';
import { Problem } from '../errors.js';
import { etagOf, listEtagOf, noneMatchHit, versionFromIfMatch } from '../etag.js';
import { encodeCursor } from '../cursor.js';
import { toXml } from '../xml.js';

// Concurrence optimiste : une modification sans If-Match est refusée (RFC 6585, § 3).
function requireIfMatch(req, res, next) {
  if (!req.get('If-Match')) {
    throw new Problem(428, 'precondition-required', 'Précondition requise', 'Envoie l\'en-tête If-Match avec l\'ETag lu lors du dernier GET');
  }
  next();
}

export function eventsRouter(events) {
  const r = Router();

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
    res.json({ data: items.map(toEvent), page: { limit, nextCursor } });
  });

  r.get('/:id', async (req, res) => {
    const ev = await events.get(req.params.id);
    const body = toEvent(ev);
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

  r.post('/', validateBody(EventCreate), async (req, res) => {
    const ev = await events.create(req.body);
    res.status(201).location(`/v1/events/${ev.id}`).set('ETag', etagOf(ev)).json(toEvent(ev));
  });

  r.patch('/:id', requireIfMatch, validateBody(EventPatch), async (req, res) => {
    const expectedVersion = versionFromIfMatch(req.get('If-Match'), req.params.id);
    try {
      const ev = await events.update(req.params.id, req.body, expectedVersion);
      res.set('ETag', etagOf(ev)).json(toEvent(ev));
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

  return r;
}
