# API Orbitale – implémentation (TP S3 à S6)

**Auteur : MESSAOUDI Ishak**
M2 Web services

Implémentation Node.js (Express 5, SQLite intégré à Node, Zod) du contrat OpenAPI de la séance 2 : événements, commandes et billets.

- **S3 – CRUD en couches et validation** : routes → services → accès aux données, erreurs au format `application/problem+json`, requêtes SQL paramétrées, création de commande atomique.
- **S4 – Robustesse HTTP** : ETag et cache conditionnel (`304`), concurrence optimiste (`If-Match`, `428`, `412`), création de commande idempotente (`Idempotency-Key`), annulation de commande.
- **S5 – Collections et versioning** : pagination par curseur, filtres et tri de la liste des événements, JSON ou XML selon `Accept` (`406`), `/v2/events` sur les mêmes services que la v1, dépréciation annoncée de `/v1/events`. Le contrat mis à jour (`openapi.yaml`, `openapi-v1.0.yaml`) et la sortie d'oasdiff (`docs/oasdiff.txt`) sont dans [`../tp2-openapi/`](../tp2-openapi).
- **S6 – Tests et intégration continue** : l'API tourne sur PostgreSQL (Docker Compose) comme sur SQLite, tests d'intégration `node:test` sans serveur à lancer, recette Postman/Newman, tests de contrat Schemathesis et pipeline GitHub Actions ([`../.github/workflows/ci.yml`](../.github/workflows/ci.yml)). Schemathesis a trouvé des `500` sur PostgreSQL (caractère NUL) et des `404` au lieu de `405` : corrigés ; tous les échecs sont analysés dans [`docs/schemathesis.md`](docs/schemathesis.md).

## Prérequis

Node.js **22.5 ou plus** (module `node:sqlite`). Docker pour PostgreSQL (S6), Python pour Schemathesis.

## Commandes

```bash
npm install
```

```bash
npm run dev
```

Sur PostgreSQL (S6) ; Adminer sur http://localhost:8081 (serveur `postgres`, utilisateur et mot de passe `orbitale`) :

```bash
docker compose up -d
```

```bash
DATABASE_URL=postgres://orbitale:orbitale@localhost:5432/orbitale npm start
```

Tests d'intégration (base SQLite neuve en mémoire, aucun serveur à lancer) :

```bash
npm test
```

Avec la couverture de code (bonus S6, analyse dans [`docs/couverture.md`](docs/couverture.md)) :

```bash
npm run test:coverage
```

Dans un second terminal, l'API démarrée :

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

```bash
npx --yes newman run postman/orbitale.postman_collection.json --env-var baseUrl=http://localhost:3000
```

```bash
pip install schemathesis
```

```bash
st run ../tp2-openapi/openapi.yaml --url http://localhost:3000 --max-examples 50 --exclude-checks positive_data_acceptance,missing_required_header,ensure_resource_availability,use_after_free --exclude-operation-id updateTicket
```

Les vérifications et l'opération exclues sont justifiées dans [`docs/schemathesis.md`](docs/schemathesis.md).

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
| `src/middleware/allow.js` | `405` avec l'en-tête `Allow` pour une méthode non prévue (S6). |
| `docker-compose.yml` | PostgreSQL 16 et Adminer (S6). |
| `test/api.test.js` | Tests d'intégration `node:test` par HTTP, sur une base neuve en mémoire (S6). |
| `postman/orbitale.postman_collection.json` | Collection de recette Newman, avec la lecture de la v2 et la dépréciation de la v1 (S6). |
| `schemathesis.toml` | Configuration de Schemathesis, lue par `st run` depuis ce dossier (S6). |
| `verif/` | Scripts de vérification fournis. |
| `scripts/test-concurrence.mjs` | Bonus : 10 commandes simultanées sur 3 places. |
| `docs/notes_s3.md` | Choix du statut pour la suppression et autres décisions. |
| `docs/notes_s4.md` | Choix de la séance 4 (version, périmètre des clés, annulation). |
| `docs/scenarios.http` | 24 requêtes rejouables (extension VS Code « REST Client ») qui démontrent chaque comportement de S4. |
| `docs/notes_s5.md` | Choix de la séance 5 (curseur, filtres, XML, v2, dépréciation). |
| `docs/schemathesis.md` | S6 : chaque échec de Schemathesis, son analyse et la décision prise ; bonus : phase stateful avec un lien OpenAPI. |
| `docs/couverture.md` | S6, bonus : couverture de code de `npm test` et branches des services jamais exécutées. |

## Résultats

- `verif/verif_s03.mjs` : **17/17**
- `verif/verif_s04.mjs` : **11/11**
- `verif/verif_s05.mjs` : **12/12**
- `verif/run-all.mjs s03 s04 s05` : **40/40**
- Concurrence : 3 × `201`, 7 × `409`, aucune survente.
- S6 :
  - mêmes résultats sur PostgreSQL et sur SQLite : `run-all.mjs` **40/40**, concurrence sans survente, Newman **16/16** assertions, Schemathesis **aucun échec, aucune erreur `500`** ;
  - `npm test` : **8/8** en moins d'une seconde (les 6 tests demandés, plus 2 pour des défauts trouvés par Schemathesis) ;
  - pipeline GitHub Actions vert : https://github.com/MessaoudiIshak/Orbitale/actions ;
  - bonus : couverture de `npm test` 80,8 % des lignes ([`docs/couverture.md`](docs/couverture.md)), lien OpenAPI pour la phase stateful, et branche `main` protégée sur GitHub : une fusion exige que les deux jobs de la CI (« Contrat OpenAPI », « Tests et recette ») soient verts.
