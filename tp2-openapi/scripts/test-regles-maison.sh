#!/usr/bin/env bash
# Vérifie que les règles maison Spectral détectent bien les mauvais chemins (TP S2 – MESSAOUDI Ishak).
# On ajoute TEMPORAIREMENT /v1/createEvent (et deux autres cas) à une copie du contrat,
# on lance Spectral, puis la copie est supprimée : openapi.yaml n'est jamais modifié.
set -u
cd "$(dirname "$0")/.."
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

awk '
  /^components:/ && !done {
    print "  /v1/createEvent:"
    print "    post:"
    print "      tags: [Événements]"
    print "      operationId: createEventVerbe"
    print "      summary: Chemin interdit (verbe)"
    print "      responses:"
    print "        \"204\":"
    print "          description: test"
    print "  /v1/orders/{id}/getTickets:"
    print "    parameters:"
    print "      - { name: id, in: path, required: true, schema: { type: string } }"
    print "    get:"
    print "      tags: [Billets]"
    print "      operationId: getTicketsVerbe"
    print "      summary: Chemin interdit (verbe + paramètre sans Id)"
    print "      responses:"
    print "        \"204\":"
    print "          description: test"
    print "  /v1/settings:"
    print "    get:"
    print "      tags: [Événements]"
    print "      operationId: getSettings"
    print "      summary: Faux positif à éviter (settings n est pas un verbe)"
    print "      responses:"
    print "        \"204\":"
    print "          description: test"
    print ""
    done = 1
  }
  { print }
' openapi.yaml > "$TMP/openapi.yaml"

npx --yes @stoplight/spectral-cli@6 lint "$TMP/openapi.yaml" --ruleset .spectral.yaml \
  | grep -vE "^$" | sed "s#$TMP/##"
