// Assemblage : middlewares, routes, gestion d'erreurs centralisée.
import express from 'express';
import { problemHandler, notFound } from './errors.js';
import { requireJson } from './middleware/validate.js';
import { idempotency } from './middleware/idempotency.js';
import { deprecated } from './middleware/deprecation.js';
import { eventsService } from './services/events.js';
import { ordersService } from './services/orders.js';
import { eventsRouter } from './routes/events.js';
import { ordersRouter } from './routes/orders.js';

export function createApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.set('etag', false); // nos ETag sont calculés à partir de la colonne version, pas du corps (S4)

  app.use(requireJson); // 415 si le corps n'est pas annoncé en JSON
  app.use(express.json({ limit: '100kb' })); // 400 si le JSON est mal formé (voir errors.js)

  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  const events = eventsService(db);
  // La v1 des événements annonce sa fin ; la v2 n'en porte aucun en-tête
  const v1Deprecated = deprecated({
    since: new Date('2026-12-11T00:00:00Z'), // Deprecation: @1796947200
    sunset: new Date('2027-06-30T00:00:00Z'), // Sunset: Wed, 30 Jun 2027 00:00:00 GMT
    successor: '/v2/events',
  });
  app.use('/v1/events', v1Deprecated, eventsRouter(events, 1)); // mêmes services...
  app.use('/v2/events', eventsRouter(events, 2)); // ...autre représentation (S5)
  // Périmètre d'une clé d'idempotence : l'e-mail de l'acheteur (le compte connecté à partir de S7)
  const idem = idempotency(db, { scopeOf: (req) => req.body.buyerEmail });
  app.use('/v1', ordersRouter(ordersService(db), idem));

  // Toute route inconnue → 404 au format Problem Details
  app.use((req, res) => {
    throw notFound(`Route ${req.method} ${req.path}`);
  });
  app.use(problemHandler); // toujours en dernier
  return app;
}
