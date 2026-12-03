#!/usr/bin/env bash
# Tests du mock Prism (TP S2 – MESSAOUDI Ishak)
# Prérequis : npx --yes @stoplight/prism-cli@5 mock openapi.yaml -p 4010
BASE=${BASE:-http://localhost:4010}
EVENT=6f1c2b8e-4f3a-4e8b-9a51-2d7c0f9e1a23

run() {
  echo "\$ $1"
  eval "$1"
  echo; echo
}

echo "=== 1. Lecture d'un événement (attendu : 200) ==="
run "curl -s -i $BASE/v1/events/$EVENT"

echo "=== 2. Création valide (attendu : 201 + Location) ==="
run "curl -s -i -X POST $BASE/v1/events -H 'Content-Type: application/json' -d '{\"title\":\"Nuit électro\",\"venue\":\"Le Zénith, Paris\",\"startsAt\":\"2027-03-19T20:00:00Z\",\"capacity\":6000,\"price\":3900,\"status\":\"published\"}'"

echo "=== 3. Création invalide (attendu : 422) ==="
run "curl -s -i -X POST $BASE/v1/events -H 'Content-Type: application/json' -d '{\"title\":\"x\"}'"

echo "=== 4. Champ inconnu refusé – mass assignment (attendu : 422) ==="
run "curl -s -i -X POST $BASE/v1/events -H 'Content-Type: application/json' -d '{\"title\":\"Nuit électro\",\"venue\":\"Le Zénith\",\"startsAt\":\"2027-03-19T20:00:00Z\",\"capacity\":6000,\"price\":3900,\"remaining\":0}'"

echo "=== 5. Cas forcé avec Prefer: code=404 (attendu : 404) ==="
run "curl -s -i -H 'Prefer: code=404' $BASE/v1/events/$EVENT"

echo "=== 6. Commande valide (attendu : 201) ==="
run "curl -s -i -X POST $BASE/v1/orders -H 'Content-Type: application/json' -d '{\"eventId\":\"$EVENT\",\"quantity\":2,\"buyerEmail\":\"camille@example.com\"}'"

echo "=== 7. Commande sur un événement complet, forcée (attendu : 409) ==="
run "curl -s -i -X POST $BASE/v1/orders -H 'Content-Type: application/json' -H 'Prefer: code=409' -d '{\"eventId\":\"$EVENT\",\"quantity\":2,\"buyerEmail\":\"camille@example.com\"}'"

echo "=== 8. Commande de 11 billets (attendu : 422) ==="
run "curl -s -i -X POST $BASE/v1/orders -H 'Content-Type: application/json' -d '{\"eventId\":\"$EVENT\",\"quantity\":11,\"buyerEmail\":\"camille@example.com\"}'"

echo "=== 9. Données générées avec Prefer: dynamic=true (attendu : 200) ==="
run "curl -s -i -H 'Prefer: dynamic=true' $BASE/v1/tickets/c41e8a2f-6b3d-4e9a-8f17-5a2c9d0b3e61"
