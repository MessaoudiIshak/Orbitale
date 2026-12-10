# API Orbitale – implémentation (TP S3 et S4)

**Auteur : MESSAOUDI Ishak**
M2 Web services

Implémentation Node.js (Express 5, SQLite intégré à Node, Zod) du contrat OpenAPI de la séance 2 : événements, commandes et billets.

- **S3 – CRUD en couches et validation** : routes → services → accès aux données, erreurs au format `application/problem+json`, requêtes SQL paramétrées, création de commande atomique.
- **S4 – Robustesse HTTP** : ETag et cache conditionnel (`304`), concurrence optimiste (`If-Match`, `428`, `412`), création de commande idempotente (`Idempotency-Key`), annulation de commande.

## Prérequis

Node.js **22.5 ou plus** (module `node:sqlite`).

## Commandes

```bash
npm install
```

```bash
npm run dev
```

Dans un second terminal :

```bash
node verif/verif_s03.mjs
```

```bash
node verif/verif_s04.mjs
```

```bash
node scripts/test-concurrence.mjs
```

## Organisation

| Dossier / fichier | Rôle |
|---|---|
| `src/routes/` | Couche HTTP : statut, en-têtes, représentation. Aucune règle métier. |
| `src/services/` | Règles métier. Aucun code HTTP. |
| `src/db/` | Accès aux données (SQLite, PostgreSQL plus tard) et schéma SQL. |
| `src/schemas.js` | Schémas Zod, reflets du contrat OpenAPI. |
| `src/errors.js` | Erreurs RFC 9457 et correspondance erreur métier → statut. |
| `src/etag.js` | ETag des événements et de la liste, lecture de `If-Match` / `If-None-Match`. |
| `src/middleware/idempotency.js` | `Idempotency-Key` sur `POST /v1/orders` : mémorisation et rejeu des réponses. |
| `verif/` | Scripts de vérification fournis. |
| `scripts/test-concurrence.mjs` | Bonus : 10 commandes simultanées sur 3 places. |
| `docs/notes_s3.md` | Choix du statut pour la suppression et autres décisions. |
| `docs/notes_s4.md` | Choix de la séance 4 (version, périmètre des clés, annulation). |
| `docs/scenarios.http` | 24 requêtes rejouables (extension VS Code « REST Client ») qui démontrent chaque comportement de S4. |

## Résultats

- `verif/verif_s03.mjs` : **17/17**
- `verif/verif_s04.mjs` : **11/11**
- Concurrence : 3 × `201`, 7 × `409`, aucune survente.
