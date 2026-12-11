// Tests d'intégration (S6) : l'application complète interrogée par HTTP, sur une base SQLite neuve
// en mémoire à chaque exécution. Aucun serveur à lancer à côté : npm test suffit.
// Chaque test crée les données dont il a besoin : l'ordre d'exécution n'a pas d'importance.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';

let server, base;

before(async () => {
  server = createApp(await openDb('sqlite::memory:')).listen(0); // port libre au hasard
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

const send = (method, path, body, headers = {}) =>
  fetch(base + path, {
    method,
    headers: body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const post = (path, body, headers) => send('POST', path, body, headers);

const event = (overrides = {}) => ({
  title: 'Concert de test',
  venue: 'La Cigale, Paris',
  startsAt: '2030-05-01T20:00:00Z',
  capacity: 100,
  price: 2500,
  status: 'published',
  ...overrides,
});
const order = (eventId, overrides = {}) => ({ eventId, quantity: 1, buyerEmail: 'test@orbitale.test', ...overrides });

async function createEvent(overrides) {
  const res = await post('/v1/events', event(overrides));
  assert.equal(res.status, 201);
  return { body: await res.json(), etag: res.headers.get('ETag') };
}

test('création puis lecture d\'un événement', async () => {
  const res = await post('/v1/events', event({ title: 'Création puis lecture' }));
  assert.equal(res.status, 201);
  const created = await res.json();
  assert.equal(res.headers.get('Location'), `/v1/events/${created.id}`);

  const read = await send('GET', `/v1/events/${created.id}`);
  assert.equal(read.status, 200);
  assert.deepEqual(await read.json(), created);
  assert.equal(created.remaining, created.capacity);
});

test('un champ inconnu est refusé en 422', async () => {
  const res = await post('/v1/events', event({ organizerId: 'pirate' }));
  assert.equal(res.status, 422);
  assert.match(res.headers.get('Content-Type'), /application\/problem\+json/);
  const problem = await res.json();
  assert.ok(problem.errors.length > 0);
});

test('un If-Match périmé est refusé en 412', async () => {
  const { body: ev, etag } = await createEvent();
  const url = `/v1/events/${ev.id}`;

  const first = await send('PATCH', url, { capacity: 150 }, { 'If-Match': etag });
  assert.equal(first.status, 200);

  // Même ETag une seconde fois : l'événement a changé entre-temps
  const second = await send('PATCH', url, { capacity: 200 }, { 'If-Match': etag });
  assert.equal(second.status, 412);
  assert.equal(second.headers.get('ETag'), first.headers.get('ETag'));
  assert.equal((await (await send('GET', url)).json()).capacity, 150);
});

test('aucune survente : six commandes simultanées pour trois places', async () => {
  const { body: ev } = await createEvent({ capacity: 3 });
  const results = await Promise.all(Array.from({ length: 6 }, () => post('/v1/orders', order(ev.id))));

  assert.equal(results.filter((r) => r.status === 201).length, 3);
  assert.equal(results.filter((r) => r.status === 409).length, 3);
  assert.equal((await (await send('GET', `/v1/events/${ev.id}`)).json()).remaining, 0);
});

test('un rejeu avec Idempotency-Key ne crée pas de seconde commande', async () => {
  const { body: ev } = await createEvent({ capacity: 10 });
  const headers = { 'Idempotency-Key': randomUUID() };

  const first = await post('/v1/orders', order(ev.id, { quantity: 2 }), headers);
  assert.equal(first.status, 201);
  const replay = await post('/v1/orders', order(ev.id, { quantity: 2 }), headers);
  assert.equal(replay.status, 201);
  assert.equal(replay.headers.get('Idempotent-Replayed'), 'true');

  assert.equal((await replay.json()).id, (await first.json()).id);
  // Deux places réservées, pas quatre
  assert.equal((await (await send('GET', `/v1/events/${ev.id}`)).json()).remaining, 8);
});

// Incident de ce matin (S6) : après l'ajout de la pagination, la création d'une commande
// ne renvoyait plus ses billets. Ce test le reproduit : la régression ne reviendra pas sans qu'on la voie.
test('la création d\'une commande renvoie bien ses billets', async () => {
  const { body: ev } = await createEvent({ capacity: 10 });
  const res = await post('/v1/orders', order(ev.id, { quantity: 3 }));
  assert.equal(res.status, 201);
  const created = await res.json();

  assert.equal(created.tickets.length, 3);
  for (const ticket of created.tickets) {
    assert.equal(ticket.orderId, created.id);
    assert.equal(ticket.eventId, ev.id);
    assert.equal(ticket.status, 'valid');
    assert.match(ticket.code, /^ORB-[0-9A-F]{12}$/);
  }
  assert.equal(new Set(created.tickets.map((t) => t.code)).size, 3);

  // Les mêmes billets sont relus par la commande et par la ressource billets
  const tickets = await (await send('GET', `/v1/orders/${created.id}/tickets`)).json();
  assert.deepEqual(tickets.data, created.tickets);
});

// Trouvé par Schemathesis (S6) : PostgreSQL répondait 500 à un texte contenant le caractère NUL.
test('le caractère NUL est refusé avant d\'atteindre la base', async () => {
  const res = await post('/v1/events', event({ title: 'Concert\u0000NUL' }));
  assert.equal(res.status, 422);
  assert.equal((await res.json()).errors[0].field, 'title');

  assert.equal((await send('GET', '/v1/events?q=a%00b')).status, 422);
  assert.equal((await send('GET', '/v1/events/ab%00cd')).status, 404);
});

// Trouvé par Schemathesis (S6) : une méthode non prévue répondait 404 au lieu de 405.
test('une méthode non prévue répond 405 avec Allow', async () => {
  const { body: ev } = await createEvent();
  const res = await send('PUT', `/v1/events/${ev.id}`, event());
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('Allow'), 'GET, PATCH, DELETE');
  assert.match(res.headers.get('Content-Type'), /application\/problem\+json/);

  assert.equal((await send('DELETE', '/v2/events')).headers.get('Allow'), 'GET, POST');
  assert.equal((await send('GET', '/v1/orders')).status, 405);
});
