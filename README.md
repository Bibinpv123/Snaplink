# SnapLink

Branded short links with click analytics, built for BrightCart (a fictional marketing agency).
Built step by step: requirements, estimation and design first, then code, deployment and scaling.

**Stack:** React, Node.js (Express), MongoDB, Redis, Docker, AWS, GitHub Actions.

## Project structure

```
api/       Node + Express backend
web/       React frontend (Week 3)
worker/    Background click worker (Week 10)
infra/     Nginx and Docker Compose
loadtest/  k6 load tests
docs/      Requirements, estimation, architecture, API contract, data model, ADRs
```

The API is layered **routes → controllers → services → models**, so each part can be
changed and tested on its own.

## Run locally

Requirements: Node 20+, Docker.

```bash
# 1. Start MongoDB and Redis
docker run -d --name mongo -p 27017:27017 mongo:7
docker run -d --name redis -p 6379:6379 redis:7-alpine

# 2. Configure and start the API
cd api
cp .env.example .env
npm install
npm run dev

# 3. Check it
curl localhost:4000/health   # {"db":true,"cache":true}
```

## Design docs

- [Requirements](docs/requirements.md)
- [Capacity estimation](docs/estimation.md)
- [Architecture](docs/architecture.md)
- [API contract](docs/api.md)
- [Data model](docs/data-model.md)
- [Decisions (ADRs)](docs/adr/)
