# TP S2 – Design-first avec OpenAPI : API Orbitale

**Auteur : MESSAOUDI Ishak**
M2 Web services – séance 2 « Un contrat avant le code »

Contrat OpenAPI 3.1 complet de l'API de billetterie **Orbitale** (événements, commandes, billets), validé par Spectral avec des règles maison, simulé avec Prism et documenté avec Swagger UI.

> **Mis à jour en séance 5** : `openapi.yaml` décrit maintenant la v2 des événements (`/v2/events`), les paramètres de liste (pagination par curseur, filtres, tri) et le format XML, et marque les opérations `/v1/events` comme dépréciées. Le contrat v1 tel que livré en S2 est figé dans `openapi-v1.0.yaml` (et sous le tag `s2`). Les tableaux ci-dessous décrivent le livrable de S2 ; les choix de S5 sont dans [`../tp3-4-api/docs/notes_s5.md`](../tp3-4-api/docs/notes_s5.md).

> **Mis à jour en séance 6** : codes 405 (`Allow`), 412 et 428 (`If-Match` obligatoire sur `PATCH` d'un événement), annulation de commande (`PATCH /v1/orders/{orderId}`), et corrections issues de Schemathesis (prix borné, caractère NUL refusé, `422` d'une commande sur un événement inconnu). Bonus : lien OpenAPI (`links`) de `POST /v1/events` vers `GET /v1/events/{eventId}` pour la phase stateful. L'analyse est dans [`../tp3-4-api/docs/schemathesis.md`](../tp3-4-api/docs/schemathesis.md) ; Spectral tourne dans la CI ([`../.github/workflows/ci.yml`](../.github/workflows/ci.yml)).

## Contenu du dépôt

| Fichier | Rôle |
|---|---|
| [`openapi.yaml`](openapi.yaml) | Le contrat OpenAPI 3.1 (lint : **0 erreur, 0 avertissement**) |
| [`openapi-v1.0.yaml`](openapi-v1.0.yaml) | S5 : copie du contrat v1, référence pour oasdiff |
| [`docs/oasdiff.txt`](docs/oasdiff.txt) | S5 : ruptures entre `openapi-v1.0.yaml` et `openapi.yaml` (oasdiff), commentées |
| [`.spectral.yaml`](.spectral.yaml) | Ruleset Spectral : `spectral:oas`, les 2 règles fournies, la règle maison `orbitale-pas-de-verbe` et la règle bonus `orbitale-parametre-chemin-id` |
| [`docs/mock.png`](docs/mock.png) | Capture des réponses du mock Prism (200, 422, 404, 201) |
| [`docs/mock-tests.txt`](docs/mock-tests.txt) | Sortie complète des 9 tests `curl` contre le mock |
| [`docs/spectral-lint.txt`](docs/spectral-lint.txt) | Sortie de Spectral : contrat propre, puis détection de `/v1/createEvent` |
| [`docs/swagger.png`](docs/swagger.png) | Capture de Swagger UI (opérations groupées par tag, schémas consultables) |
| [`scripts/test-mock.sh`](scripts/test-mock.sh) | Tests `curl` du mock |
| [`scripts/test-regles-maison.sh`](scripts/test-regles-maison.sh) | Ajoute temporairement des chemins interdits à une copie du contrat et lance Spectral |
| [`client/`](client) | Bonus : client TypeScript (`typescript-fetch`) généré à partir du contrat |

## Commandes

Toutes les commandes se lancent depuis le dossier `tp2-openapi/`.

Prérequis : Node.js 20 ou plus (pour `npx`). Docker est facultatif (Swagger UI, générateur de client).

```bash
npx --yes @stoplight/spectral-cli@6 lint openapi.yaml
```

```bash
./scripts/test-regles-maison.sh
```

```bash
npx --yes @stoplight/prism-cli@5 mock openapi.yaml -p 4010
```

```bash
./scripts/test-mock.sh
```

```bash
docker run --rm -v "$PWD":/specs tufin/oasdiff breaking /specs/openapi-v1.0.yaml /specs/openapi.yaml
```

```bash
docker run --rm -p 8080:8080 -e SWAGGER_JSON=/spec/openapi.yaml -v "$PWD":/spec swaggerapi/swagger-ui
```

```bash
docker run --rm -v "$PWD":/local openapitools/openapi-generator-cli generate -i /local/openapi.yaml -g typescript-fetch -o /local/client
```

Le générateur de client tourne ici avec l'image Docker, car Java n'est pas installé sur la machine. La commande `npx @openapitools/openapi-generator-cli` de l'énoncé fonctionne aussi si Java est présent.

## Opérations décrites

| Tag | Méthode | Chemin | operationId | Succès | Erreurs |
|---|---|---|---|---|---|
| Événements | GET | `/v1/events` | `listEvents` | 200 `{ data: [Event] }` | 400 |
| Événements | POST | `/v1/events` | `createEvent` | 201 + `Location` | 400, 422 |
| Événements | GET | `/v1/events/{eventId}` | `getEvent` | 200 | 400, 404 |
| Événements | PATCH | `/v1/events/{eventId}` | `updateEvent` | 200 | 400, 404, 409, 422 |
| Événements | DELETE | `/v1/events/{eventId}` | `deleteEvent` | 204 | 400, 404, 409 |
| Commandes | POST | `/v1/orders` | `createOrder` | 201 + `Location` | 400, 404, 409, 422 |
| Commandes | GET | `/v1/orders/{orderId}` | `getOrder` | 200 | 400, 404 |
| Billets | GET | `/v1/orders/{orderId}/tickets` | `listOrderTickets` | 200 `{ data: [Ticket] }` | 400, 404 |
| Billets | GET | `/v1/tickets/{ticketId}` | `getTicket` | 200 | 400, 404 |
| Billets | PATCH | `/v1/tickets/{ticketId}` | `updateTicket` | 200 | 400, 404, 409, 422 |

`PATCH /v1/tickets/{ticketId}` (composter un billet à l'entrée, `status: used`) complète le tableau de S1 : c'est ce qui rend utiles les champs `status` et `usedAt` du billet.

## Choix de conception

### Lire n'est pas écrire
- **Event / Order / Ticket** sont les représentations **lues**. Les champs calculés par le serveur sont en `readOnly` : `id`, `remaining`, `createdAt`, `updatedAt`, `total`, `tickets`, `code`, `usedAt`...
- **EventCreate, EventPatch, OrderCreate, TicketPatch** décrivent ce que le client **envoie**. Ils ont tous `additionalProperties: false` : un champ inconnu comme `remaining` ou `role` donne une 422. C'est la protection contre le *mass assignment* (testée dans `scripts/test-mock.sh`, test 4).
- `EventCreate` : `title` de 3 à 120 caractères, `capacity` de 1 à 100 000, `price` entier ≥ 0 en centimes, `status` limité à `draft` ou `published` (défaut `draft`).
- `EventPatch` : mêmes champs, aucun obligatoire, `minProperties: 1` (un PATCH vide n'a pas de sens), et `status` accepte aussi `cancelled`.
- `OrderCreate` : `eventId` (uuid), `quantity` de 1 à 10, `buyerEmail` (format `email`).
- `Ticket.code` suit le motif `^ORB-[0-9A-F]{12}$`, et `usedAt` vaut `type: [string, 'null']` (syntaxe 3.1, pas `nullable`).
- Les montants sont des **entiers en centimes** : `Order.total = quantity × price` (2 × 3900 = 7800).

### Erreurs (RFC 9457)
Toutes les erreurs sont en `application/problem+json`. Elles sont décrites **une seule fois** dans `components/responses` et passent toutes par `$ref` :

| Réponse | Code | Schéma | Quand |
|---|---|---|---|
| `BadRequest` | 400 | `Problem` | JSON illisible, paramètre de chemin ou de requête invalide (uuid mal formé, `limit` hors bornes) |
| `NotFound` | 404 | `Problem` | Ressource introuvable, y compris l'événement référencé par une commande |
| `Conflict` | 409 | `Problem` | Conflit avec l'état de la ressource |
| `Validation` | 422 | `ValidationProblem` | Corps qui ne respecte pas le schéma d'écriture |

`ValidationProblem` = `allOf: [Problem, { errors: [{ field, message }] }]`.

**Quelles erreurs pour une création ?** 400 (JSON illisible) et 422 (contrat non respecté). Une commande peut en plus produire 404 (événement inexistant) et 409.
**Et pour une suppression ?** 400 (identifiant mal formé), 404 (introuvable) et 409 (des billets ont déjà été vendus : il faut annuler l'événement avec `PATCH status: cancelled`). Il n'y a pas de corps, donc pas de 422.
**Quelle erreur si l'événement est complet ?** **409 Conflict** : la requête est valide, mais elle entre en conflit avec l'état de la ressource (plus assez de places). Ce n'est pas une 422, car le corps respecte le contrat.

### Règles Spectral maison
- **`orbitale-pas-de-verbe`** (`given: $.paths`, `field: "@key"`, `function: pattern` avec `notMatch`) refuse tout segment de chemin qui commence par un verbe (`create`, `get`, `update`, `delete`, `remove`, `add`, `list`, `fetch`, `set`, `cancel`...) suivi d'une majuscule, d'un séparateur ou de la fin du chemin. Elle détecte `/v1/createEvent`, `/getOrders` et `/events/delete`, sans faux positif sur `/settings`, `/listings` ou `/addresses`.
- **`orbitale-parametre-chemin-id`** (bonus) : tout paramètre de chemin doit se terminer par `Id` (`eventId`, `orderId`, `ticketId`).

Preuve, dans [`docs/spectral-lint.txt`](docs/spectral-lint.txt) :
```
 error  orbitale-pas-de-verbe         Le chemin /v1/createEvent contient un verbe ...
 error  orbitale-pas-de-verbe         Le chemin /v1/orders/{id}/getTickets contient un verbe ...
 error  orbitale-parametre-chemin-id  Le paramètre de chemin « id » doit se terminer par Id
✖ 3 problems
```

## Résultats du mock Prism

| Test | Requête | Résultat |
|---|---|---|
| Lecture d'un événement | `GET /v1/events/{id}` | **200** |
| Création valide | `POST /v1/events` | **201** + `Location: /v1/events/...` |
| Création invalide `{"title":"x"}` | `POST /v1/events` | **422** (ValidationProblem) |
| Champ inconnu `remaining` | `POST /v1/events` | **422** |
| Cas forcé `Prefer: code=404` | `GET /v1/events/{id}` | **404** |
| Commande valide | `POST /v1/orders` | **201** + `Location: /v1/orders/...` |
| Événement complet `Prefer: code=409` | `POST /v1/orders` | **409** |
| 11 billets | `POST /v1/orders` | **422** |
| Données générées `Prefer: dynamic=true` | `GET /v1/tickets/{id}` | **200** |

![Mock Prism](docs/mock.png)

## Bonus
- ✅ Deuxième règle maison : `orbitale-parametre-chemin-id`.
- ✅ Un `example` réaliste sur **chaque** réponse 200 et 201, ainsi que sur chaque réponse d'erreur. Spectral vérifie qu'ils respectent leur schéma (`oas3-valid-media-example`).
- ✅ Client TypeScript généré dans [`client/`](client). Il compile avec `tsc --strict`.
  **Que gagne l'équipe mobile ?** Des types (`Event`, `OrderCreate`, `Ticket`...) et des méthodes (`createOrder()`, `getTicket()`...) générés depuis le contrat. Elle n'écrit plus d'appels HTTP ni de modèles à la main. Une faute sur un nom de champ devient une erreur de compilation, et non un bug en production. Quand le contrat change, il suffit de régénérer le client : les écarts apparaissent tout de suite.

## Documentation
Dans Swagger UI, les opérations sont groupées par tag (Événements, Commandes, Billets). Tous les schémas, y compris `Problem` et `ValidationProblem`, sont consultables.

![Swagger UI](docs/swagger.png)
