// Couche service des commandes et billets : règles métier, sans rien savoir d'Express ni de HTTP.
import { randomUUID, randomBytes } from 'node:crypto';
import { notFound, conflict, unprocessable } from '../errors.js';

// Code de billet lisible par une borne : ORB- suivi de 12 caractères hexadécimaux
export const ticketCode = () => 'ORB-' + randomBytes(6).toString('hex').toUpperCase();

const now = () => new Date().toISOString();

// Représentations exposées par l'API (contrat S2 : Ticket, Order)
export function toTicket(t) {
  return {
    id: t.id,
    orderId: t.order_id,
    eventId: t.event_id,
    code: t.code,
    status: t.status,
    usedAt: t.used_at ?? null,
  };
}

export function toOrder(o, tickets) {
  return {
    id: o.id,
    eventId: o.event_id,
    quantity: o.quantity,
    buyerEmail: o.buyer_email,
    total: o.total_cents,
    currency: o.currency,
    status: o.status,
    tickets: tickets.map(toTicket),
    createdAt: o.created_at,
  };
}

export function ordersService(db) {
  const ticketsOf = (q, orderId) => q.all('SELECT * FROM tickets WHERE order_id = ? ORDER BY code', [orderId]);

  return {
    // Création atomique : si une étape échoue, la transaction est annulée
    // (ni places réservées, ni commande sans billets).
    async create({ eventId, quantity, buyerEmail }) {
      return db.tx(async (t) => {
        // 1. L'événement doit exister et être publié
        const ev = await t.get('SELECT * FROM events WHERE id = ?', [eventId]);
        if (!ev) throw unprocessable('event-unknown', 'Événement inconnu', `Aucun événement ${eventId}`);
        if (ev.status !== 'published') {
          throw unprocessable('event-not-published', 'Événement non ouvert à la vente', `L'événement est au statut « ${ev.status} »`);
        }

        // 2. Réservation en UNE instruction : la vérification « assez de places » et l'incrément
        //    sont indissociables, deux commandes simultanées ne peuvent pas survendre.
        const { changes } = await t.run(
          `UPDATE events SET sold = sold + ?, updated_at = ?
           WHERE id = ? AND status = 'published' AND sold + ? <= capacity`,
          [quantity, now(), eventId, quantity],
        );
        if (changes === 0) {
          throw conflict('sold-out', 'Places insuffisantes', `Il reste ${ev.capacity - ev.sold} place(s), ${quantity} demandée(s)`);
        }

        // 3. La commande, puis un billet par place
        const id = randomUUID();
        await t.run(
          `INSERT INTO orders (id, event_id, buyer_email, quantity, total_cents, currency, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 'confirmed', ?)`,
          [id, eventId, buyerEmail, quantity, ev.price_cents * quantity, ev.currency, now()],
        );
        for (let i = 0; i < quantity; i++) {
          await t.run('INSERT INTO tickets (id, order_id, event_id, code) VALUES (?, ?, ?, ?)', [
            randomUUID(),
            id,
            eventId,
            ticketCode(),
          ]);
        }

        const order = await t.get('SELECT * FROM orders WHERE id = ?', [id]);
        return { order, tickets: await ticketsOf(t, id) };
      });
    },

    async get(id) {
      const order = await db.get('SELECT * FROM orders WHERE id = ?', [id]);
      if (!order) throw notFound('Commande');
      return { order, tickets: await ticketsOf(db, id) };
    },

    async getTicket(id) {
      const ticket = await db.get('SELECT * FROM tickets WHERE id = ?', [id]);
      if (!ticket) throw notFound('Billet');
      return ticket;
    },
  };
}
