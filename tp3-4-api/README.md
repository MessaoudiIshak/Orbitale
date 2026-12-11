# API Orbitale – implémentation (TP S3, S4 et S5)

**Auteur : MESSAOUDI Ishak**
M2 Web services

Implémentation Node.js (Express 5, SQLite intégré à Node, Zod) du contrat OpenAPI de la séance 2 : événements, commandes et billets.

- **S3 – CRUD en couches et validation** : routes → services → accès aux données, erreurs au format `application/problem+json`, requêtes SQL paramétrées, création de commande atomique.
- **S4 – Robustesse HTTP** : ETag et cache conditionnel (`304`), concurrence optimiste (`If-Match`, `428`, `412`), création de commande idempotente (`Idempotency-Key`), annulation de commande.
- **S5 – Collections et versioning** : pagination par curseur, filtres et tri de la liste des événements, JSON ou XML selon `Accept` (`406`), `/v2/events` sur les mêmes services que la v1, dépréciation annoncée de `/v1/events`. Le contrat mis à jour (`openapi.yaml`, `openapi-v1.0.yaml`) et la sortie d'oasdiff (`docs/oasdiff.txt`) sont dans [`../tp2-openapi/`](../tp2-openapi).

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
node verif/verif_s05.mjs
```

Les trois à la suite :

```bash
node verif/run-all.mjs s03 s04 s05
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
| `src/cursor.js` | Curseur de pagination : encodage et décodage (base64url de `[startsAt, id]`). |
| `src/xml.js` | Représentation XML d'un événement, caractères spéciaux échappés. |
| `src/versions.js` | `toV2`, `fromV2` et ce qui change d'une version à l'autre (schémas, représentation). |
| `src/middleware/deprecation.js` | En-têtes `Deprecation`, `Sunset` et `Link` (`successor-version`) de la v1. |
| `verif/` | Scripts de vérification fournis. |
| `scripts/test-concurrence.mjs` | Bonus : 10 commandes simultanées sur 3 places. |
| `docs/notes_s3.md` | Choix du statut pour la suppression et autres décisions. |
| `docs/notes_s4.md` | Choix de la séance 4 (version, périmètre des clés, annulation). |
| `docs/scenarios.http` | 24 requêtes rejouables (extension VS Code « REST Client ») qui démontrent chaque comportement de S4. |
| `docs/notes_s5.md` | Choix de la séance 5 (curseur, filtres, XML, v2, dépréciation). |

## Résultats

- `verif/verif_s03.mjs` : **17/17**
- `verif/verif_s04.mjs` : **11/11**
- `verif/verif_s05.mjs` : **12/12**
- `verif/run-all.mjs s03 s04 s05` : **40/40**
- Concurrence : 3 × `201`, 7 × `409`, aucune survente.
