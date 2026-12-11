// Schémas de validation Zod : ils doivent refléter ton contrat OpenAPI (components/schemas).
import { z } from 'zod';
import { decodeCursor } from './cursor.js';

const isoDateTime = z.string().datetime({ offset: true, message: 'Date ISO 8601 attendue (ex. 2027-03-19T20:00:00Z)' });

// S6 : PostgreSQL refuse le caractère NUL (\u0000) dans un texte (500 trouvé par Schemathesis).
// Il est refusé dès la validation, en 422, quelle que soit la base ; le contrat l'exprime par un pattern.
const withoutNul = (schema) => schema.regex(/^[^\u0000]*$/, { message: 'Le caractère NUL (\\u0000) est interdit' });

// Exemple complet : la création d'un événement.
// .strict() refuse tout champ que le contrat ne prévoit pas.
export const EventCreate = z
  .object({
    title: withoutNul(z.string().trim().min(3).max(120)),
    description: withoutNul(z.string().max(2000)).nullable().optional(), // contrat : [string, 'null']
    venue: withoutNul(z.string().trim().min(2).max(120)),
    startsAt: isoDateTime,
    capacity: z.number().int().min(1).max(100_000),
    price: z.number().int().min(0).max(1_000_000), // en centimes
    currency: z.enum(['EUR']).optional(),
    status: z.enum(['draft', 'published']).optional(),
  })
  .strict();

// Modification partielle : tous les champs optionnels, « cancelled » autorisé,
// champs inconnus refusés (.strict()) et corps vide refusé (contrat : minProperties: 1).
const patchableStatus = z.enum(['draft', 'published', 'cancelled']);

export const EventPatch = z
  .object({
    ...EventCreate.shape,
    status: patchableStatus,
  })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Au moins un champ à modifier est attendu' });

// S5 – v2 : title devient name et le prix devient un objet { amount, currency }.
// Les autres champs reprennent les règles de la v1 : aucune règle n'est écrite deux fois.
const { title, price, currency, ...eventFieldsV1 } = EventCreate.shape;

export const Price = z
  .object({
    amount: price, // en centimes
    currency: z.enum(['EUR']),
  })
  .strict();

export const EventCreateV2 = z
  .object({
    name: title,
    ...eventFieldsV1,
    price: Price,
  })
  .strict();

export const EventPatchV2 = z
  .object({
    ...EventCreateV2.shape,
    status: patchableStatus,
  })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Au moins un champ à modifier est attendu' });

// S5 : paramètres de GET /v1/events. Ils arrivent sous forme de texte : z.coerce.number() pour limit.
// Toute valeur invalide donne un 422 (voir validateQuery).
export const EventListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20), // taille de page bornée
  cursor: z
    .string()
    .max(200)
    .regex(/^[A-Za-z0-9_-]+$/, { message: 'Curseur base64url attendu' })
    // un curseur illisible donne lui aussi un 422 ; une fois décodé, il devient { startsAt, id }
    .transform((text, ctx) => {
      const position = decodeCursor(text);
      if (!position) {
        ctx.addIssue({ code: 'custom', message: 'Curseur illisible : reprends celui renvoyé dans page.nextCursor' });
        return z.NEVER;
      }
      return position;
    })
    .optional(),
  status: z.enum(['draft', 'published', 'cancelled']).optional(),
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
  q: withoutNul(z.string().min(1).max(60)).optional(),
  sort: z.enum(['startsAt', '-startsAt']).default('startsAt'),
});

export const OrderCreate = z
  .object({
    eventId: z.uuid({ message: 'Identifiant UUID attendu' }),
    quantity: z.number().int().min(1).max(10),
    buyerEmail: z.email({ message: 'Adresse e-mail attendue' }).max(254),
  })
  .strict();

// S4 : la seule modification d'une commande par le client est son annulation.
export const OrderPatch = z.object({ status: z.literal('cancelled') }).strict();
