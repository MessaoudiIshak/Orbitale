// Routes des commandes et billets : traduit HTTP <-> appels de service. Aucune règle métier ici.
import { Router } from 'express';
import { validateBody, uuidParam } from '../middleware/validate.js';
import { OrderCreate, OrderPatch } from '../schemas.js';
import { toOrder, toTicket } from '../services/orders.js';
import { allow } from '../middleware/allow.js';

export function ordersRouter(orders, idem) {
  const r = Router();
  r.param('id', uuidParam('Commande'));
  r.param('ticketId', uuidParam('Billet'));

  // validation du corps → recherche de la clé d'idempotence → service
  r.post('/orders', validateBody(OrderCreate), idem.begin, async (req, res) => {
    try {
      const { order, tickets } = await orders.create(req.body);
      const response = { status: 201, headers: { Location: `/v1/orders/${order.id}` }, body: toOrder(order, tickets) };
      await idem.complete(req, response);
      res.status(response.status).set(response.headers).json(response.body);
    } catch (err) {
      await idem.release(req);
      throw err;
    }
  });

  r.get('/orders/:id', async (req, res) => {
    const { order, tickets } = await orders.get(req.params.id);
    res.json(toOrder(order, tickets));
  });

  // Annulation : seule modification possible d'une commande ; une nouvelle annulation ne change rien.
  r.patch('/orders/:id', validateBody(OrderPatch), async (req, res) => {
    const { order, tickets } = await orders.cancel(req.params.id);
    res.json(toOrder(order, tickets));
  });

  r.get('/orders/:id/tickets', async (req, res) => {
    const { tickets } = await orders.get(req.params.id);
    res.json({ data: tickets.map(toTicket) });
  });

  r.get('/tickets/:ticketId', async (req, res) => {
    res.json(toTicket(await orders.getTicket(req.params.ticketId)));
  });

  // Toute autre méthode : 405 avec Allow (placé après les routes)
  r.all('/orders', allow('POST'));
  r.all('/orders/:id', allow('GET', 'PATCH'));
  r.all('/orders/:id/tickets', allow('GET'));
  r.all('/tickets/:ticketId', allow('GET'));

  return r;
}
