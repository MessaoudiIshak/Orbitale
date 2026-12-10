# Notes – séance 3

## Suppression d'un événement qui a des ventes : 409 Conflict

`DELETE /v1/events/{id}` répond :

| Situation | Statut |
|---|---|
| Événement sans commande | `204 No Content` (sans corps) |
| Événement inconnu | `404 Not Found` |
| Événement qui a au moins une commande | **`409 Conflict`** (`type: …/problems/event-has-orders`) |

**Pourquoi 409 :** la requête est bien formée, la ressource existe, le client a le droit de la supprimer ; c'est **l'état actuel de la ressource** qui empêche l'opération. C'est la définition de `409` (RFC 9110, § 15.5.10) : un conflit avec l'état courant que le client peut résoudre. Le `detail` du problème lui indique comment : passer l'événement au statut `cancelled` avec un `PATCH`.

**Codes écartés :**
- `422 Unprocessable Content` : il signale un contenu de requête invalide ; or un `DELETE` n'a pas de corps et rien dans la requête n'est faux.
- `403 Forbidden` : ce n'est pas une question de droits ; un administrateur ne pourrait pas non plus supprimer des billets vendus.
- `405 Method Not Allowed` : `DELETE` est bien autorisé sur cette ressource, puisqu'il réussit tant qu'il n'y a pas de vente.

**Pourquoi refuser plutôt que supprimer en cascade :** les commandes et billets sont des traces de paiement et des titres d'accès détenus par des acheteurs. Les effacer ferait perdre l'historique comptable et invaliderait des billets sans prévenir personne. L'annulation (`status: cancelled`) garde cet historique. La règle est vérifiée dans le service **avant** d'appeler la base, au lieu de laisser remonter l'erreur `FOREIGN KEY constraint failed` en 500.

Le test porte sur l'existence de **commandes** et pas seulement sur `sold > 0`, pour qu'une commande annulée (bonus S4) protège elle aussi l'événement.

## Autres choix

- **Capacité inférieure aux billets vendus** (`PATCH`) : `409` (`capacity-below-sold`), pour la même raison : conflit avec l'état actuel.
- **Commande sur un événement inconnu, en brouillon ou annulé** : `422` ; c'est le contenu de la requête (`eventId`) qui ne désigne pas un événement en vente.
- **Plus assez de places** : `409` (`sold-out`).
- **Aucun code HTTP dans les services** : ils lèvent `notFound`, `conflict` et `unprocessable` (définis dans `src/errors.js`) ; la correspondance avec les statuts HTTP est centralisée à cet endroit.
- **`PATCH` :** la requête `UPDATE` est construite à partir d'une table de correspondance champ du contrat → colonne (`PATCHABLE` dans `src/services/events.js`), jamais à partir des clés reçues. Chaque modification incrémente `version` (prévu pour les ETag de la séance 4).

## Bonus : commandes simultanées

`node scripts/test-concurrence.mjs` crée un événement de 3 places puis envoie 10 commandes en parallèle :

```
201 : 3   409 : 7   places restantes : 0
```

Aucune survente : la vérification et la réservation tiennent en une seule instruction SQL (`UPDATE events SET sold = sold + ? WHERE id = ? AND status = 'published' AND sold + ? <= capacity`). Si `changes = 0`, il n'y avait plus assez de places et la transaction est annulée.
