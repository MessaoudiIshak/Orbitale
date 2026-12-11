# Tests de contrat avec Schemathesis (S6)

Schemathesis 4.4 lit le contrat [`../../tp2-openapi/openapi.yaml`](../../tp2-openapi/openapi.yaml) et génère des requêtes valides, limites et invalides (phases *examples*, *coverage*, *fuzzing* et *stateful*), puis vérifie chaque réponse.

## Commande

Depuis `tp3-4-api/`, l'API démarrée sur le port 3000 :

```bash
pip install schemathesis
```

```bash
st run ../tp2-openapi/openapi.yaml --url http://localhost:3000 --max-examples 50 \
  --exclude-checks positive_data_acceptance,missing_required_header,ensure_resource_availability,use_after_free \
  --exclude-operation-id updateTicket
```

`st` lit aussi [`schemathesis.toml`](../schemathesis.toml) dans ce dossier (paramètres de requête inconnus, voir le point 17).

Versions de l'analyse : schemathesis 4.4.4, hypothesis 6.141.1, hypothesis-jsonschema 0.23.1. La CI les fixe : avec Python 3.14, pipx installait une version plus récente de hypothesis, incompatible avec hypothesis-jsonschema (`module 'hypothesis.internal.conjecture.utils' has no attribute 'many'`), et Schemathesis s'arrêtait sur 16 erreurs d'exécution avant d'avoir testé l'API.

## Résultat

| Exécution | Base | Résultat |
|---|---|---|
| Premier passage, toutes vérifications actives, contrat seulement complété (405, 412, 428) | PostgreSQL | 34 échecs, dont 2 erreurs `500` |
| Après corrections, toutes vérifications actives | PostgreSQL | 12 échecs, tous analysés ci-dessous |
| Commande ci-dessus (exclusions justifiées), trois fois de suite | PostgreSQL | **No issues found**, aucune erreur `500` |
| Commande ci-dessus | SQLite | **No issues found** (2247 cas générés) |
| Premier passage dans la CI | PostgreSQL | 1 échec, *Use after free* (point 15), puis **vert** une fois la vérification désactivée |

Avertissements restants, sans échec :
- les commandes et billets lus avec des identifiants générés au hasard répondent `404`, ce qui est normal ;
- `POST /v1/orders` refuse la plupart des corps générés, car un `eventId` tiré au hasard ne désigne aucun événement en vente (voir le point 10).

## Échecs, analyse et décision

### API corrigée

| # | Échec | Analyse | Décision |
|---|---|---|---|
| 1 | `500` sur `POST /v1/events` et `POST /v2/events` (phase *stateful*) | Le titre généré contenait `\u0000`. PostgreSQL refuse le caractère NUL dans un `TEXT` (`invalid byte sequence for encoding "UTF8": 0x00`). En cherchant ailleurs : même `500` avec `?q=a%00b` et `GET /v1/events/ab%00cd`. SQLite l'acceptait, donc le défaut n'apparaissait qu'avec PostgreSQL. | **API corrigée** : NUL refusé à la validation (`422`) dans les textes et `q`, et un identifiant de chemin qui n'est pas un UUID donne `404` sans interroger la base. Test d'intégration ajouté. |
| 2 | *Unsupported methods* : `TRACE /v1/events` répond `404` au lieu de `405` (11 opérations) | Une méthode non prévue tombait sur la route « inconnue ». La ressource existe pourtant : RFC 9110 demande `405` avec `Allow`. | **API corrigée** : chaque ressource répond `405` + `Allow` (méthodes du contrat), et `OPTIONS` `204` + `Allow`. Test d'intégration ajouté. |
| 3 | `400` sans corps ni `Content-Type` (*JSON deserialization error*, *Missing Content-Type header*) | Requête avec un en-tête contenant un caractère de contrôle (`A: 3£\x18`). L'analyseur HTTP de Node la rejette avant Express, avec un `400` vide, alors que le contrat annonce `application/problem+json`. | **API corrigée** : `server.on('clientError')` répond un `400` Problem Details (et `431` si les en-têtes sont trop gros, comme Node). |

### Contrat corrigé

| # | Échec | Analyse | Décision |
|---|---|---|---|
| 4 | *Response violates schema* sur `POST /v1/orders` : `'errors' is a required property` | Le `422` d'un événement inconnu, en brouillon ou annulé est un Problem sans liste `errors`. Le contrat y plaçait `ValidationProblem` et annonçait à tort un `404` pour un événement inconnu (choix de S3 : `422`). | **Contrat corrigé** : réponse `OrderUnprocessable` (Problem, `errors` facultatif), description alignée, `404` retiré. |
| 5 | *API rejected schema-compliant request* : `price` = 4434003021618399688 refusé en `422` | Le contrat ne bornait pas le prix, l'API le borne à 1 000 000 centimes. | **Contrat corrigé** : `maximum: 1000000` sur `price` et `Price.amount`. |
| 6 | *Unsupported methods* : `PATCH /v1/orders/{orderId}` répond `422`, `405` attendu | L'annulation de commande (S4) existe dans l'API mais manquait au contrat : Schemathesis la croyait non prévue. | **Contrat corrigé** : opération `cancelOrder` et schéma `OrderPatch` ajoutés. |
| 7 | *API accepted schema-violating request* : `"description": null` présenté comme « String larger than maxLength » | `null` est valide (`type: [string, 'null']`) ; `maxLength` ne s'applique qu'aux chaînes. Faux positif de l'outil, reproduit sur une copie du contrat : il disparaît avec l'écriture `anyOf` équivalente. | **Contrat réécrit** sans changer son sens : schéma `Description` en `anyOf` (`string` ou `null`). |
| 8 | `400` sur un `PATCH` dont `If-Match` contient un caractère de contrôle | Le contrat décrivait `If-Match` comme une chaîne quelconque, alors que sa syntaxe est une liste d'ETag (RFC 9110, § 13.1.1). | **Contrat précisé** : `pattern` d'une liste d'ETag forts ou `*`. Les ETag bien formés mais inconnus relèvent du point 13. |

### Faux positifs justifiés (vérifications désactivées)

| # | Échec | Analyse | Décision |
|---|---|---|---|
| 9 | `GET /v1/events?cursor=0` refusé en `422` | Un curseur doit provenir du serveur (`page.nextCursor`) : « 0 » respecte le schéma (`^[A-Za-z0-9_-]+$`), mais aucun schéma ne peut exprimer cette origine (support, § 5.3). | **Faux positif** : `positive_data_acceptance` désactivée. |
| 10 | `POST /v1/orders` avec un `eventId` bien formé refusé en `422` | L'événement doit exister et être publié : c'est une règle métier, pas une contrainte de schéma. | **Faux positif** : `positive_data_acceptance`. |
| 11 | `POST /v2/events` avec `venue: "p\t"` ou `name: "\u000bk\u0080"` refusé en `422` | L'API retire les espaces de début et de fin (`trim`) avant de compter les caractères : `"p\t"` ne fait plus qu'un caractère. JSON Schema ne sait pas exprimer « longueur après suppression des espaces ». | **Faux positif** : `positive_data_acceptance`. |
| 12 | *Missing header not rejected* : `PATCH` sans `If-Match` → `428`, Schemathesis attend `406` | `428 Precondition Required` est le code prévu par la RFC 6585 (§ 3) pour une précondition manquante (support, § 5.3). Le contrat le documente. | **Faux positif** : `missing_required_header` désactivée. |
| 13 | `PATCH` avec un `If-Match` généré → `412` (ou `428` pour un en-tête vide) | Un ETag doit être celui que le serveur a renvoyé pour la version courante de l'événement ; une valeur inventée est forcément périmée. | **Faux positif** : `positive_data_acceptance`. |
| 14 | *Resource is not available after creation* : `GET /v1/events/{id}` → `404` juste après `POST /v1/events` | La phase *stateful* a supprimé l'événement entre-temps par `DELETE /v2/events/{id}`. La v1 et la v2 sont deux vues des mêmes événements (S5) : un événement supprimé en v2 l'est aussi en v1. Reproduit à la main : `POST` v1 → `GET` v1 `200` → `DELETE` v2 `204` → `GET` v1 `404`. | **Faux positif** : `ensure_resource_availability` désactivée. |
| 15 | *Use after free* (apparu dans la CI) : `GET /v2/events/{id}` → `200` après `DELETE /v2/events/{id}` | L'événement avait des commandes (`remaining: 98` sur 100) : le `DELETE` a été refusé en `409` (`event-has-orders`, règle de S3), l'événement existe donc toujours. La vérification de Schemathesis 4.4.4 ne regarde pas le statut du `DELETE` lui-même mais celui de l'étape précédente (la liste qui a fourni l'identifiant, `200`). Reproduit à la main : `POST` événement → `POST` commande `201` → `DELETE` v2 `409` → `GET` v2 `200`. | **Faux positif** : `use_after_free` désactivée. |

### Écarts assumés (hors vérifications)

| # | Échec | Analyse | Décision |
|---|---|---|---|
| 16 | `PATCH /v1/tickets/{ticketId}` → `405` (*API rejected schema-compliant request*, *API accepted schema-violating request*) | Le compostage d'un billet est au contrat depuis S2 (design-first), mais aucun énoncé de S3 à S6 ne demande de l'implémenter. L'API le dit honnêtement : `405`, `Allow: GET`. | **Opération exclue** (`--exclude-operation-id updateTicket`) jusqu'à son implémentation ; le contrat la garde. |
| 17 | `GET /v1/events?x-schemathesis-unknown-property=42` → `200` (*API accepted schema-violating request*) | Choix de S5 : la liste ignore les paramètres inconnus. Un client du contrat v1.0 qui envoie encore `?offset` n'est pas cassé (voir `../../tp2-openapi/docs/oasdiff.txt`). OpenAPI ne permet pas de déclarer « paramètres supplémentaires ignorés ». | **Génération désactivée** pour ce seul cas : `allow-extra-parameters = false` dans `schemathesis.toml`. Les autres données invalides de la liste (limit, curseur, dates…) restent vérifiées. |

## Ce qui reste vérifié

Toutes les autres vérifications restent actives :
- `not_a_server_error` (aucun `500`) ;
- `status_code_conformance` et `content_type_conformance` ;
- `response_headers_conformance` et `response_schema_conformance` ;
- `negative_data_rejection` (données invalides refusées) ;
- `unsupported_method` (`405`).

## Bonus : phase stateful avec un lien OpenAPI

Le contrat déclare un lien (`links`) sur la réponse `201` de `POST /v1/events` :

```yaml
links:
  GetEventById:
    operationId: getEvent
    parameters:
      eventId: $response.body#/id
```

La phase *stateful* sait ainsi que l'`id` renvoyé à la création se passe en `eventId` à `GET /v1/events/{eventId}` : elle enchaîne les opérations sur un événement réel plutôt que sur un identifiant inventé, qui ne donnerait qu'un `404`. Les autres enchaînements (PATCH, DELETE, v2, commandes) restent déduits automatiquement par Schemathesis.

Résultat, phase seule (`--phases stateful`, même exclusions) : 102 scénarios, aucun échec ; « API Links : 34 total (33 inferred) », soit 33 liens déduits et le lien déclaré. Le rapport HAR (`--report har`) montre 41 `POST /v1/events` réussis et 4 `GET /v1/events/{eventId}` sur des événements qui venaient d'être créés. La commande complète reste sans échec.
