# Orbitale

Projet M2 Web services : conception de l'API REST d'Orbitale, une API de billetterie (événements, commandes, billets).

Auteur : MESSAOUDI Ishak

## Organisation du dépôt

Un dossier par séance de TP, dans l'ordre du cours :

| Séance | Dossier | Contenu |
|---|---|---|
| S1 – Fondamentaux REST | [`docs/`](docs) | Notes de TP ([`notes_s1.md`](docs/notes_s1.md)) et modèle de ressources ([`ressources.md`](docs/ressources.md)) |
| S2 – Design-first avec OpenAPI | [`tp2-openapi/`](tp2-openapi) | Contrat OpenAPI 3.1, règles Spectral, mock Prism, client TypeScript généré (voir son [README](tp2-openapi/README.md)) |
| S3 (TP 2A) – Du mock à la vraie API | [`tp3-4-api/`](tp3-4-api) | Implémentation Node.js du contrat : CRUD en couches routes → services → données, validation Zod, erreurs RFC 9457 (voir son [README](tp3-4-api/README.md)) |
| S4 (TP 2B) – Robustesse HTTP | [`tp3-4-api/`](tp3-4-api) | Même code que S3, complété : ETag et `304`, concurrence optimiste (`If-Match`, `428`, `412`), `Idempotency-Key`, annulation de commande |
| S5 – Collections et versioning | [`tp3-4-api/`](tp3-4-api) et [`tp2-openapi/`](tp2-openapi) | Pagination par curseur, filtres et tri, JSON ou XML (`406`), v2 des événements à côté de la v1 dépréciée ; contrat mis à jour, `openapi-v1.0.yaml` et sortie d'oasdiff dans `tp2-openapi/` (voir les [notes de S5](tp3-4-api/docs/notes_s5.md)) |
| S6 – Tests et intégration continue | [`tp3-4-api/`](tp3-4-api), [`tp2-openapi/`](tp2-openapi) et [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | PostgreSQL (Docker Compose), tests d'intégration `node:test`, recette Postman/Newman, tests de contrat Schemathesis (analyse dans [`schemathesis.md`](tp3-4-api/docs/schemathesis.md)), pipeline GitHub Actions |

Les commandes de chaque séance se lancent depuis son dossier (par exemple `cd tp2-openapi`).

Chaque livrable est marqué par un tag (`s1`, `s2`, `s3`…) : `git checkout s3` pour retrouver l'état rendu d'une séance.
