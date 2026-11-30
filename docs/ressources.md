# Orbitale — modèle de ressources (livrable S1)

Binôme : MESSAOUDI Ishak
Date : 10/12/2026

## 1. Ressources métier

| Ressource | Description en une phrase | Attributs principaux | Qui la crée ? | Qui la lit ? |
|---|---|---|---|---|
| Événement | Un concert, spectacle ou match proposé à la vente dans une salle. | `id`, `title`, `description`, `venue`, `startsAt`, `endsAt`, `capacity`, `price`, `currency`, `status` (`draft`, `published`, `cancelled`), `remaining` (calculé : `capacity` − billets vendus), `organizerId` | L'organisateur (ou un admin) | Tout le monde (public) pour les événements publiés ; l'organisateur pour ses brouillons |
| Billet | Le droit d'entrée nominatif d'une personne à un événement, matérialisé par un QR code. | `id`, `eventId`, `orderId`, `holderName`, `code` (contenu du QR code), `status` (`valid`, `used`, `cancelled`), `issuedAt` | Le serveur, automatiquement, quand une commande est payée (jamais directement par un client) | Le client qui l'a acheté ; l'organisateur de l'événement ; les bornes de l'événement |
| Commande | L'achat d'un ou plusieurs billets par un utilisateur, en une seule transaction. | `id`, `userId`, `items` (`eventId`, `quantity`, `unitPrice`), `totalAmount`, `currency`, `status` (`pending`, `paid`, `cancelled`, `refunded`), `createdAt` | Le client (site web ou appli mobile) | Le client qui l'a passée ; l'organisateur (ventes de ses événements) ; un admin |
| Utilisateur | Une personne ou un appareil qui utilise l'API : client, organisateur, admin ou borne. | `id`, `email`, `displayName`, `role` (`customer`, `organizer`, `admin`, `device`), `createdAt`. Le hash du mot de passe est stocké mais **jamais** renvoyé | La personne elle-même (inscription) ; un admin pour les organisateurs et les bornes | L'utilisateur lui-même ; un admin |
| Scan | Le passage d'un billet devant une borne à l'entrée : il garde en mémoire qui, quand et à quelle porte. | `id`, `ticketId`, `eventId` (déduit du billet), `gate`, `deviceId`, `scannedAt`, `result` (`accepted`) | La borne de contrôle d'accès | L'organisateur (comptage des entrées) ; un admin ; la borne (historique de sa porte) |

## 2. Relations

- Un **utilisateur** (client) passe **0..n commandes** ; une commande appartient à **un seul** utilisateur.
- Un **utilisateur** (organisateur) organise **0..n événements** ; un événement a **un seul** organisateur.
- Une **commande** contient **1..n billets** ; un billet appartient à **une seule** commande.
- Un **événement** a **0..n billets** ; un billet donne accès à **un seul** événement.
- Un **billet** est scanné **0..1 fois** avec succès : un second passage est refusé (`409`) et ne crée pas de scan.
- Une **borne** (utilisateur de rôle `device`) enregistre **0..n scans**.

```mermaid
erDiagram
  UTILISATEUR ||--o{ COMMANDE : "passe"
  UTILISATEUR ||--o{ EVENEMENT : "organise"
  COMMANDE ||--|{ BILLET : "contient"
  EVENEMENT ||--o{ BILLET : "donne accès"
  BILLET ||--o| SCAN : "est validé par"
  UTILISATEUR ||--o{ SCAN : "enregistre (borne)"
```

Traduction dans les URI : l'appartenance devient une sous-ressource sur un seul niveau.
- `/v1/orders/{orderId}/tickets` : les billets **d'une** commande.
- `/v1/events/{eventId}/tickets` et `/v1/events/{eventId}/scans` : les billets et les entrées **d'un** événement.
- Un billet ou un scan a aussi son URI de premier niveau (`/v1/tickets/{ticketId}`, `/v1/scans/{scanId}`) pour être désigné directement, sans passer par deux niveaux d'imbrication.

## 3. Endpoints

Toutes les erreurs sont renvoyées au format RFC 9457 (`application/problem+json`). `401` (non authentifié) est possible sur tout endpoint protégé. Il n'est rappelé que là où il est le plus parlant.

### Événements

| Méthode | URI | Rôle | Succès | Erreurs possibles |
|---|---|---|---|---|
| GET | /v1/events | Lister les événements (filtres `?status=published&from=…&venue=…`, tri `?sort=startsAt`, pagination) | 200 | 400 (paramètre illisible), 422 (filtre invalide : `status` inconnu, date mal formée) |
| POST | /v1/events | Créer un événement (brouillon) | 201 + Location: /v1/events/{eventId} | 401, 403 (pas organisateur), 415 (corps non JSON), 422 (`capacity` < 1, `endsAt` avant `startsAt`) |
| GET | /v1/events/{eventId} | Lire un événement (avec `remaining`) | 200 (+ ETag) | 304 (avec `If-None-Match`), 404 (inconnu ou brouillon d'un autre organisateur) |
| PATCH | /v1/events/{eventId} | Modifier partiellement un événement (titre, dates, capacité, publication, annulation) | 200 | 403 (pas l'organisateur), 404, 409 (`capacity` inférieure aux billets déjà vendus), 412 (`If-Match` périmé), 422 |
| DELETE | /v1/events/{eventId} | Supprimer un événement sans vente | 204 | 403, 404, 409 (des billets ont déjà été vendus : il faut l'annuler via PATCH `status=cancelled`) |

### Commandes

| Méthode | URI | Rôle | Succès | Erreurs possibles |
|---|---|---|---|---|
| POST | /v1/orders | Créer une commande (`items` : `eventId` + `quantity`) | 201 + Location: /v1/orders/{orderId} | 401, 404 (événement inconnu), 409 (événement complet ou non publié), 422 (`quantity` ≤ 0, dépasse le maximum par commande) |
| GET | /v1/orders | Lister ses propres commandes (`?status=paid`, pagination) | 200 | 401, 422 (filtre invalide) |
| GET | /v1/orders/{orderId} | Lire une commande | 200 | 403 (commande d'un autre client), 404 |
| PATCH | /v1/orders/{orderId} | Annuler une commande (`{"status":"cancelled"}`) | 200 | 403, 404, 409 (déjà annulée, événement passé ou billet déjà scanné), 422 (transition de statut interdite) |
| GET | /v1/orders/{orderId}/tickets | Lister les billets d'une commande | 200 | 403, 404 (commande inconnue) |

### Billets

| Méthode | URI | Rôle | Succès | Erreurs possibles |
|---|---|---|---|---|
| GET | /v1/tickets/{ticketId} | Lire un billet (QR code, statut) | 200 | 403 (ni acheteur, ni organisateur, ni borne de l'événement), 404 |
| GET | /v1/events/{eventId}/tickets | Lister les billets d'un événement (`?status=valid`), pour l'organisateur et les bornes | 200 (+ ETag) | 304, 403, 404 (événement inconnu) |

### Scans (validation par les bornes)

| Méthode | URI | Rôle | Succès | Erreurs possibles |
|---|---|---|---|---|
| POST | /v1/scans | Valider un billet à l'entrée (`ticketCode`, `gate`) : crée un scan et passe le billet à `used` | 201 + Location: /v1/scans/{scanId} | 401, 403 (pas une borne, ou borne d'un autre événement), 409 (billet déjà utilisé ou annulé ; le corps indique l'heure et la porte du premier scan), 422 (`ticketCode` absent ou inconnu) |
| GET | /v1/scans/{scanId} | Lire un scan | 200 | 403, 404 |
| GET | /v1/events/{eventId}/scans | Lister les entrées d'un événement (`?gate=…&from=…`), pour compter les entrées | 200 | 403, 404 (événement inconnu), 422 (filtre invalide) |

### Utilisateurs

| Méthode | URI | Rôle | Succès | Erreurs possibles |
|---|---|---|---|---|
| POST | /v1/users | Créer un compte (inscription) | 201 + Location: /v1/users/{userId} | 409 (email déjà utilisé), 422 (email invalide, mot de passe trop court) |
| GET | /v1/users/{userId} | Lire un profil | 200 | 403 (profil d'un autre), 404 |
| PATCH | /v1/users/{userId} | Modifier son profil | 200 | 403, 404, 409 (nouvel email déjà pris), 422 |
| DELETE | /v1/users/{userId} | Supprimer son compte | 204 | 403, 404, 409 (commande en cours pour un événement à venir) |

Vérification des critères :
- Aucune URI ne contient de verbe, les collections sont au pluriel et toutes commencent par `/v1`.
- Chaque `POST` de création répond `201` avec `Location`, et chaque `DELETE` répond `204`.
- Chaque endpoint liste au moins une erreur pertinente.

## 4. Choix de conception

- **Pourquoi avoir choisi `PATCH` (ou `PUT`) pour modifier un événement ?**
  `PATCH`, car on modifie presque toujours un ou deux champs (publier, décaler la date, augmenter la capacité). Avec `PUT`, le client devrait renvoyer la représentation complète, y compris des champs qu'il ne connaît pas ou que le serveur calcule (`remaining`). Il risquerait aussi d'écraser une modification faite entre-temps. `PATCH` n'est pas idempotent par nature, d'où l'usage de `If-Match` avec l'ETag pour éviter d'écraser une version plus récente (`412`).

- **Comment annule-t-on une commande sans verbe dans l'URI ?**
  On modifie son état : `PATCH /v1/orders/{orderId}` avec `{"status":"cancelled"}`, au lieu de `POST /orders/{id}/cancel`. L'annulation est une transition de statut que le serveur contrôle. Si la commande est déjà annulée ou si un billet a déjà été scanné, il répond `409`. La commande reste consultable avec son historique, alors qu'un `DELETE` ferait disparaître une trace comptable.

- **Quelle ressource expose-t-on aux bornes qui scannent les billets ?**
  Le **scan** : la borne fait `POST /v1/scans` au lieu d'appeler une action `validateTicket`. Valider un billet produit une information à garder (quel billet, quand, à quelle porte, par quelle borne). C'est donc une ressource, que l'organisateur peut ensuite lister pour compter les entrées. La borne peut aussi lire `GET /v1/events/{eventId}/tickets?status=valid` (avec `ETag`) pour garder une copie locale et continuer à valider si le réseau de la salle tombe.

## 5. Questions ouvertes pour Camille

- Faut-il enregistrer aussi les scans **refusés** (tentative de fraude, billet déjà utilisé) ? Si oui, `POST /v1/scans` répondrait toujours `201` avec un champ `result` (`accepted` / `rejected`) au lieu d'un `409`.
- Une sortie puis une ré-entrée sont-elles autorisées (festival sur plusieurs jours) ? Cela changerait la cardinalité billet → scan (0..1 → 0..n).
- Un événement peut-il avoir plusieurs dates (tournée, plusieurs représentations) ? Il faudrait alors une ressource **séance** (`/v1/events/{eventId}/sessions`), et le billet porterait sur une séance.
- Une commande peut-elle mélanger des billets de plusieurs événements ? (Le modèle actuel l'autorise via `items`.)
- Le paiement est-il une ressource à part (`POST /v1/orders/{orderId}/payments`) ou délégué à un prestataire qui nous notifie par webhook ?
- Quelle politique de remboursement à l'annulation d'une commande ou d'un événement (délai, frais) ?

## Bonus

### Liens hypermédias (niveau 3) sur une commande

Les liens proposés dépendent de l'état de la commande :

| État | Liens proposés |
|---|---|
| `pending` | `self`, `payment` (payer), `cancel` (annuler) |
| `paid` | `self`, `tickets` (voir ses billets), `cancel` (tant que l'événement n'a pas commencé et qu'aucun billet n'est scanné) |
| `cancelled` / `refunded` | `self` uniquement |

Exemple pour une commande payée :

```json
{
  "id": "9b2e4c1a-7d3f-4a8e-b6c5-1f0e2d3c4b5a",
  "status": "paid",
  "items": [
    { "eventId": "6f1c2b8e-4f3a-4e8b-9a51-2d7c0f9e1a23", "quantity": 2, "unitPrice": 4500 }
  ],
  "totalAmount": 9000,
  "currency": "EUR",
  "createdAt": "2026-12-10T14:32:00Z",
  "_links": {
    "self":    { "href": "/v1/orders/9b2e4c1a-7d3f-4a8e-b6c5-1f0e2d3c4b5a" },
    "tickets": { "href": "/v1/orders/9b2e4c1a-7d3f-4a8e-b6c5-1f0e2d3c4b5a/tickets" },
    "event":   { "href": "/v1/events/6f1c2b8e-4f3a-4e8b-9a51-2d7c0f9e1a23" },
    "cancel":  { "href": "/v1/orders/9b2e4c1a-7d3f-4a8e-b6c5-1f0e2d3c4b5a", "method": "PATCH", "body": { "status": "cancelled" } }
  }
}
```

Le client n'affiche le bouton « Annuler » que si le lien `cancel` est présent. La règle métier reste côté serveur.

### Comparaison avec les RESTful API Guidelines de Zalando

Deux règles que le tableau ne respecte pas encore :
1. **Pas de version dans l'URI** : Zalando interdit le versionnage par URI (`/v1/...`) et préfère la négociation par type de média (`Accept: application/x.orbitale.event+json;version=1`). Le TP demande `/v1`, on garde donc ce choix, mais il s'écarte de Zalando.
2. **Noms de propriétés JSON en `snake_case`** : Zalando l'impose (`starts_at`, `total_amount`), alors que le modèle utilise le `camelCase` (`startsAt`, `totalAmount`).

### Requête GraphQL : un événement, ses places restantes et ses trois prochaines dates

```graphql
query EventOverview($id: ID!) {
  event(id: $id) {
    title
    remaining
    sessions(first: 3, from: NOW, orderBy: STARTS_AT_ASC) {
      startsAt
      remaining
    }
  }
}
```

(Cela suppose qu'un événement a plusieurs séances, voir les questions ouvertes.)

**Ce qui change pour le cache HTTP** : toutes les requêtes passent par un seul point d'entrée, en général `POST /graphql`. Or `POST` n'est pas mis en cache, et l'URI ne désigne plus une ressource : un CDN ou un proxy ne peut donc plus utiliser l'URI, l'`ETag` ou le `304` comme avec `GET /v1/events/{id}`. Le cache passe côté client (cache normalisé par `id`, comme Apollo) ou demande des contournements : requêtes persistées envoyées en `GET` avec un identifiant de requête, ou un `Cache-Control` calculé sur le champ le moins cachable (`remaining` change à chaque vente).
