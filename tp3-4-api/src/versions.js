// Versions de la représentation des événements (S5). La v2 ne change que la validation et la
// représentation : elle réutilise les services de la v1, donc toute la logique métier.
import { toEvent } from './services/events.js';
import { EventCreate, EventPatch, EventCreateV2, EventPatchV2 } from './schemas.js';

// Représentation v2, construite à partir de la représentation v1
export function toV2(ev) {
  const { id, title, price, currency, ...rest } = toEvent(ev);
  return { id, name: title, ...rest, price: { amount: price, currency } };
}

// Entrée v2 (création ou modification partielle) → format attendu par le service
export function fromV2(input) {
  const { name, price, ...rest } = input;
  const out = { ...rest };
  if (name !== undefined) out.title = name;
  if (price !== undefined) {
    out.price = price.amount;
    out.currency = price.currency;
  }
  return out;
}

// Ce qui change d'une version à l'autre : schémas d'entrée, conversion de l'entrée, représentation.
export const eventVersions = {
  1: { create: EventCreate, patch: EventPatch, fromApi: (input) => input, toApi: toEvent },
  2: { create: EventCreateV2, patch: EventPatchV2, fromApi: fromV2, toApi: toV2 },
};
