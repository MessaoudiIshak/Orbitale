// Bonus S3 : la réservation résiste-t-elle aux commandes simultanées ?
// Crée un événement de 3 places puis envoie 10 commandes d'une place en parallèle.
//   node scripts/test-concurrence.mjs   (API démarrée sur le port 3000, ou API_URL=...)
const API = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

async function post(path, body) {
  const res = await fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

const ev = await post('/v1/events', {
  title: 'Concert concurrence',
  venue: 'Le Zénith, Paris',
  startsAt: '2027-06-21T20:00:00Z',
  capacity: 3,
  price: 2500,
  status: 'published',
});

const results = await Promise.all(
  Array.from({ length: 10 }, (_, i) =>
    post('/v1/orders', { eventId: ev.json.id, quantity: 1, buyerEmail: `client${i}@orbitale.test` }),
  ),
);

const count = (s) => results.filter((r) => r.status === s).length;
const after = await (await fetch(`${API}/v1/events/${ev.json.id}`)).json();
console.log(`201 : ${count(201)}   409 : ${count(409)}   places restantes : ${after.remaining}`);
process.exitCode = count(201) === 3 && after.remaining === 0 ? 0 : 1;
