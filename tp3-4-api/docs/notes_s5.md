# Notes – séance 5

## Pagination par curseur

- **Paramètres validés** (`EventListQuery` dans `src/schemas.js`) : `limit` de 1 à 100 (20 par défaut), `cursor` en base64url (200 caractères au plus), `status`, `from` et `to` (ISO 8601), `q` (1 à 60 caractères), `sort` (`startsAt` ou `-startsAt`). Toute valeur invalide donne un `422` avec la liste des erreurs. Les valeurs validées sont rangées dans `req.validQuery` (Express 5 ne permet pas de réaffecter `req.query`).
- **Curseur** (`src/cursor.js`) : base64url du JSON `[startsAt, id]` du dernier élément renvoyé. Il est décodé pendant la validation : un curseur illisible donne lui aussi un `422`.
- **Tri total** : `ORDER BY starts_at, id`. La page suivante prend les lignes strictement après le curseur : `starts_at > ? OR (starts_at = ? AND id > ?)`. Deux événements à la même heure ne sautent donc pas d'une page à l'autre. En tri décroissant, les deux `>` deviennent `<`.
- **`limit + 1` lignes** : la ligne en trop indique qu'il reste une page, sans requête `COUNT`. Elle n'est pas renvoyée.
- **Réponse** : `{ data, page: { limit, nextCursor } }`, avec `nextCursor: null` sur la dernière page. `data` ne change pas : `verif_s03` reste au vert. Quand une page suivante existe, l'en-tête `Link` donne son URL (`rel="next"`) avec les mêmes paramètres et le nouveau curseur.
- **ETag de la liste** (S4) : il est calculé sur les éléments de la page et sur `nextCursor`, qui fait maintenant partie de la représentation.
- **Index** `(starts_at, id)` : il existe déjà dans `schema.sql` depuis S3.

## Filtres et tri

- `from` et `to` sont inclus, et normalisés en UTC (`…Z`) avant la comparaison, comme les dates en base.
- `q` cherche dans le titre sans tenir compte de la casse : `LOWER(title) LIKE ? ESCAPE '\'`. `%`, `_` et `\` de la saisie sont échappés : `q=100%` trouve « 100% » et pas « 1000 ». La valeur passe toujours en paramètre, jamais concaténée.
- **Limite connue :** avec SQLite, `LOWER` ne traite que les lettres ASCII. « été » ne trouve donc pas « ÉTÉ ». PostgreSQL n'a pas cette limite.

## Négociation de contenu

`GET /v1/events/{id}` utilise `res.format` :

| `Accept` | Réponse |
|---|---|
| absent, `application/json`, `*/*` | `200`, JSON |
| `application/xml` | `200`, `application/xml` : `<event>…</event>` |
| autre (`image/png`…) | `406`, Problem Details |

- `src/xml.js` échappe `& < > " '` et retire les caractères de contrôle interdits en XML 1.0. Une valeur `null` donne un élément vide (`<description/>`).
- Le choix du format passe avant le cache conditionnel : `Accept: image/png` donne `406`, même avec un `If-None-Match` à jour. `res.format` ajoute `Vary: Accept`.
- La v2 réutilise le même routeur : elle sert aussi le XML, avec `price` en élément imbriqué.

## La v2

- **Schémas** : `EventCreateV2` et `EventPatchV2` remplacent `title` par `name` et `price` par `{ amount, currency }`. Ils reprennent les règles des champs v1 (`EventCreate.shape`) au lieu de les réécrire.
- **Représentation** (`src/versions.js`) : `toV2` part de la représentation v1 (`toEvent`) ; `fromV2` convertit une entrée v2 (création ou modification partielle) vers le format attendu par le service.
- **Routes** : `eventsRouter(events, version)` est une fabrique. v1 et v2 reçoivent la **même instance** du service des événements ; seuls les schémas d'entrée, `fromApi` et `toApi` changent (table `eventVersions`). Toute la logique métier (règles, concurrence optimiste, `412`, `428`, `409`) est donc partagée. `Location` pointe vers la version utilisée (`/v2/events/{id}`).
- **Une ressource, deux vues** : un événement créé en v2 se lit en v1 (`title`, `price`, `currency`), et inversement. L'ETag ne dépend que de la version en base : un ETag lu en v1 est valable pour un `PATCH` en v2.

## Dépréciation de la v1

Le middleware `src/middleware/deprecation.js` est monté devant `/v1/events` : toutes ses réponses, y compris `304`, `404` et `422`, portent :

```
Deprecation: @1796947200
Sunset: Wed, 30 Jun 2027 00:00:00 GMT
Link: </v2/events>; rel="successor-version"
```

Sur une liste qui a une page suivante, le lien `rel="next"` s'ajoute au même en-tête `Link`. `/v2/events` et les commandes (`/v1/orders`, qui n'ont pas de v2) ne portent aucun de ces en-têtes.

## Contrat et ruptures

Le contrat vit dans le dossier [`tp2-openapi/`](../../tp2-openapi) du dépôt :

- `openapi-v1.0.yaml` : copie du contrat v1 publié ;
- `openapi.yaml` : v2 des événements, paramètres de liste, XML et `406`, opérations `/v1/events` en `deprecated: true` (Spectral : 0 problème) ;
- `docs/oasdiff.txt` : sortie d'oasdiff, commentée. Une seule rupture est signalée, en avertissement : le paramètre `offset` retiré de `GET /v1/events`. Il n'a jamais été implémenté et un `offset` envoyé est toujours ignoré, sans erreur.
