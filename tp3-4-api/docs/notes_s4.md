# Notes – séance 4

Tous les comportements ci-dessous sont démontrés par une requête de [`scenarios.http`](scenarios.http).

## ETag et concurrence optimiste

- **ETag** : `"ev-<id>-v<version>"`, calculé dans `src/etag.js` (préoccupation HTTP, donc hors des services). Il est renvoyé sur `GET`, `POST` et `PATCH /v1/events/{id}`. L'ETag automatique d'Express est désactivé (`app.set('etag', false)`).
- **`If-None-Match`** égal à l'ETag courant → `304` sans corps. `*` et les ETag faibles (`W/"…"`) sont acceptés, car `If-None-Match` utilise la comparaison faible.
- **`PATCH` sans `If-Match`** → `428`. **ETag périmé** → `412`, avec l'**ETag courant** dans la réponse pour que le client puisse relire et réessayer.
- **Une seule instruction SQL** : `UPDATE events SET … , version = version + 1 WHERE id = ? AND version = ?`. Si une autre requête est passée entre la lecture et l'écriture, `changes = 0` et la réponse est `412`.

**Choix : la version augmente aussi quand des places sont vendues ou libérées.** La représentation contient `remaining` ; si la version ne bougeait pas, un client en cache recevrait `304` et garderait un nombre de places faux. Contrepartie : une organisatrice qui modifie un événement pendant des ventes peut recevoir `412` et doit relire. C'est le comportement attendu d'un ETag fort, qui doit changer dès que la représentation change.

## Idempotence de `POST /v1/orders`

Middleware `src/middleware/idempotency.js`, placé **après la validation du corps et avant le service** : un rejeu n'atteint jamais le service et ne peut donc ni recréer de billets ni toucher aux places.

| Situation | Réponse |
|---|---|
| Pas d'en-tête `Idempotency-Key` | Traitement normal (l'en-tête est facultatif) |
| Clé mal formée (< 8 ou > 64 caractères, caractère hors `A-Z a-z 0-9 - _`) | `400` |
| Clé inconnue | La commande est créée, la réponse (statut, `Location`, corps) est mémorisée |
| Clé connue, même corps | Réponse mémorisée à l'identique + `Idempotent-Replayed: true` |
| Clé connue, autre corps | `422` |
| Clé connue, première requête encore en cours | `409` + `Retry-After: 1` (bonus) |

- **Périmètre** : la clé est unique par acheteur (`PRIMARY KEY (scope, key)`, `scope` = `buyerEmail`). Deux acheteurs peuvent utiliser la même clé sans se gêner. À partir de S7, le périmètre deviendra le compte connecté.
- **Empreinte du corps** : SHA-256 du JSON validé, avec les clés triées. `{eventId, quantity}` et `{quantity, eventId}` ont donc la même empreinte.
- **Réservation atomique de la clé** : `INSERT … ON CONFLICT (scope, key) DO NOTHING`. Une seule requête obtient la clé. Les autres trouvent soit la réponse mémorisée, soit le statut `processing` (→ `409`).
- **Échec** (plus de places, événement non publié…) : rien n'a été créé, la clé est supprimée et le client peut réessayer avec la même. Seules les réussites sont mémorisées.
- **Expiration (bonus)** : les clés de plus de 24 h sont supprimées avant chaque recherche (index sur `created_at`).
- **Le rejeu renvoie la réponse d'origine**, même si la commande a été annulée depuis : c'est le contrat d'une clé d'idempotence. L'état actuel se lit avec `GET /v1/orders/{id}`.

**Limite connue :** la clé passe à `completed` après le `COMMIT` de la commande, dans une instruction séparée. Si le serveur s'arrêtait exactement entre les deux, la clé resterait `processing` jusqu'à son expiration (réponse `409`). Pour l'éviter, il faudrait écrire la clé dans la même transaction que la commande, au prix d'un service qui connaîtrait la réponse HTTP.

## Annulation d'une commande

`PATCH /v1/orders/{id}` avec `{"status": "cancelled"}`, dans une transaction :

1. la commande passe à `cancelled` (`WHERE status = 'confirmed'` : deux annulations simultanées ne libèrent les places qu'une fois) ;
2. ses billets `valid` passent à `cancelled` ;
3. les places sont rendues (`sold = sold - quantity`) et la version de l'événement augmente.

Annuler une commande déjà annulée renvoie `200` sans rien changer. Une commande dont un billet a déjà été composté ne peut pas être annulée (`409`). Tout autre statut que `cancelled` est refusé en `422`.

## Bonus : liste des événements

`GET /v1/events` renvoie un ETag calculé sur la page (empreinte des couples `id:version`). `If-None-Match` → `304` tant qu'aucun événement de la page n'a changé.
