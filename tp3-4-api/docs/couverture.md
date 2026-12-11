# Couverture de code des tests d'intégration (S6, bonus)

```bash
npm run test:coverage
```

Cette commande lance `node --test --experimental-test-coverage "test/**/*.test.js"` sur les 8 tests de `test/api.test.js`.

## Résultat

| Fichier | Lignes | Branches | Fonctions | Lignes jamais exécutées |
|---|---|---|---|---|
| `src/services/events.js` | 66,86 % | 72,00 % | 72,73 % | 48-83, 125-130, 153-166 |
| `src/services/orders.js` | 75,00 % | 81,25 % | 81,82 % | 48-49, 93-119, 123-125 |
| `src/routes/events.js` | 79,12 % | 83,33 % | 66,67 % | 15-16, 28-41, 59, 82-83 |
| `src/routes/orders.js` | 90,57 % | 100 % | 50,00 % | 27-28, 33-34, 43 |
| `src/middleware/idempotency.js` | 90,70 % | 78,26 % | 100 % | 36-37, 53-54, 56-58, 82 |
| `src/db/index.js` | 67,01 % | 87,50 % | 73,33 % | 49-50, 53-61, 63-81, 87-88 |
| **Tous les fichiers** | **80,83 %** | **83,61 %** | **75,40 %** | |

## Branches des services jamais exécutées

### `services/events.js`
- **`list()` en entier (l. 48-83)** : aucun test ne lit la liste. Cela laisse sans test :
  - la pagination par curseur ;
  - les filtres `status`, `from`, `to` et `q`, dont l'échappement de `%` et `_` ;
  - le tri décroissant.
- **`update()` : capacité inférieure aux billets vendus (l. 125-130)**, `409 capacity-below-sold`. Le test du `412` ne fait que modifier la capacité à la hausse.
- **`remove()` en entier (l. 153-166)**. Ni la suppression réussie (`204`), ni l'événement introuvable, ni le refus en `409 event-has-orders` ne sont testés. C'est pourtant ce dernier cas qui donnait un `500` dans les corrigés (support, § 5.2).

### `services/orders.js`
- **Commande sur un événement non publié (l. 48-49)**, `422 event-not-published`. Tous les tests créent des événements `published`.
- **`cancel()` en entier (l. 93-119)**. Aucun test pour l'annulation de S4 :
  - libération des places ;
  - billets passés à `cancelled` ;
  - nouvelle annulation sans effet ;
  - refus en `409` si un billet a été composté.
- Dans `cancel()`, la branche `order-tickets-used` (l. 99-101) **ne peut pas être exécutée par l'API aujourd'hui** : aucune route ne composte un billet (`PATCH /v1/tickets/{ticketId}` n'est pas implémenté). C'est du code mort tant que le compostage n'existe pas.
- **`getTicket()` (l. 123-125)** : `GET /v1/tickets/{ticketId}` n'est pas testé. Seule la liste des billets d'une commande l'est.

## Autres zones non couvertes

Certaines sont exercées ailleurs (scripts `verif/`, Newman, Schemathesis), aucune par `npm test` :
- `routes/events.js` :
  - la route de liste et son en-tête `Link` ;
  - le `406` de la négociation de contenu ;
  - le `428` sans `If-Match` ;
  - la route `DELETE` ;
- `routes/orders.js` : `GET` et `PATCH` d'une commande, `GET` d'un billet ;
- `idempotency.js` :
  - la clé mal formée (`400`) ;
  - la clé réutilisée avec un autre corps (`422`) ;
  - la requête encore en cours (`409`) ;
  - la libération de la clé après un échec ;
- `cursor.js`, `xml.js` et `versions.js` (`toV2`, `fromV2`) : jamais appelés par les tests ;
- `db/index.js` : l'adaptateur PostgreSQL (l. 53-88), car les tests tournent sur SQLite en mémoire. Il est exercé dans la CI par les vérifications, Newman et Schemathesis contre le service PostgreSQL.
