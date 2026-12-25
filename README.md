# Djitsotsu

A Discord-inspired real-time text and voice communication platform built on a modular microservices architecture (NestJS, gRPC, Socket.IO, PostgreSQL, Apache Cassandra, Redis, and React).

---

## Documentation

- **[System Architecture](docs/ARCHITECTURE.md)** — Target 8-service architecture, current implementation comparison, protocols, and database ownership.
- **[Project Status & Audit Tracker](docs/STATUS.md)** — Service-by-service progress, prioritized bugs/technical debt, and roadmap milestones.
- **[Contributing Guide](CONTRIBUTING.md)** — Git branching model (`main` / `dev` / feature branches), Conventional Commits, and Pull Request workflow.
- **[Engineering & Agent Standards](.agents/rules/engineering-standards.md)** (mirrored in **[AGENTS.md](AGENTS.md)**) — Mandatory project rules enforced across every session.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, React Hook Form, Zod, Axios |
| **API Gateway / BFF** | NestJS 11, Express, Swagger (OpenAPI), Helmet, Terminus, Throttler |
| **Microservices** | NestJS 11, gRPC (`@grpc/grpc-js`, `ts-proto`), Socket.IO + `@socket.io/redis-adapter` |
| **Databases** | PostgreSQL 16 (Prisma 7 + `@prisma/adapter-pg`), Apache Cassandra 4.1, Redis |
| **Planned Services** | Presence Service (Redis), Voice Service (LiveKit tokens & webhooks), Media Server / SFU (LiveKit), Message Broker (RabbitMQ) |

---

## Repository Structure

```text
Djitsotsu/
├── auth/             # Auth gRPC microservice (JWT, OTP, OAuth, sessions) — :50051
├── chat-service/     # Real-time text chat WebSocket service (Cassandra + Redis) — :3002
├── contracts/        # Shared Protobuf definitions (.proto) & TypeScript codegen
├── core/             # Shared Prettier & semantic-release configuration
├── djitsotsu-web/    # React + Vite frontend client — :5173
├── docker/           # Docker Compose infrastructure (PostgreSQL, Redis, Cassandra)
├── docs/             # Architecture & living status tracking docs
├── gateway/          # API Gateway / BFF HTTP service — :3000 (/api/v1, /api/docs)
└── room-service/     # Core / Room gRPC microservice (servers, channels, roles) — :50052 [WIP]
```

---

## Local Development Setup

### Prerequisites

- **Node.js** `>= 20` and **Yarn** `1.x`
- **Docker** & **Docker Compose**
- **Protocol Buffers compiler (`protoc`)** (required to regenerate TypeScript gRPC contracts)

### 1. Start Infrastructure Services

Copy the infrastructure environment template and customize local credentials as needed:

```bash
cp docker/.env.example docker/.env
```

`docker/docker-compose.yml` uses **Compose profiles** so you only boot the backing stores you need:

```bash
# Start all core backing stores (PostgreSQL, Redis, Cassandra)
docker compose -f docker/docker-compose.yml --profile infra up -d

# Or start only what your target service needs (saves local CPU/RAM):
docker compose -f docker/docker-compose.yml --profile auth up -d   # PostgreSQL + Redis
docker compose -f docker/docker-compose.yml --profile room up -d   # PostgreSQL only
docker compose -f docker/docker-compose.yml --profile chat up -d   # Redis + Cassandra
docker compose -f docker/docker-compose.yml --profile voice up -d  # Redis (LiveKit planned)
docker compose -f docker/docker-compose.yml --profile full up -d   # Full stack
```

> **Note:** On a fresh PostgreSQL volume, `docker/postgres/init-databases.sql` automatically creates both `djitsotsu_auth` and `djitsotsu_core`. If you already have an older `postgres_data` volume created before this init script existed, recreate the volume (`docker compose -f docker/docker-compose.yml down -v`) or create the databases manually. Local `cassandra:4.1` runs with its default `AllowAllAuthenticator` (server-side auth disabled in local dev).

### 2. Generate Shared gRPC Contracts

`auth` and `gateway` depend on generated TypeScript definitions from `contracts/`:

```bash
cd contracts
yarn install
yarn generate
```

### 3. Configure Environment Variables

Copy each service's committed `.env.example` template into a local `.env` file and update placeholders as needed (never commit `.env` files):

```bash
cp auth/.env.example auth/.env
cp gateway/.env.example gateway/.env
cp room-service/.env.example room-service/.env
cp chat-service/.env.example chat-service/.env
cp djitsotsu-web/.env.example djitsotsu-web/.env
```

### 4. Push Prisma Schemas

```bash
# Auth service
cd auth && yarn install && npx prisma generate && npx prisma db push

# Room service
cd ../room-service && yarn install && npx prisma generate && npx prisma db push
```

### 5. Run Services Locally

Open separate terminals for each service:

```bash
# 1. Auth Service (gRPC :50051)
cd auth && yarn start:dev

# 2. Room Service (gRPC :50052)
cd room-service && yarn start:dev

# 3. API Gateway (HTTP :3000, Swagger at /api/docs)
cd gateway && yarn install && yarn start:dev

# 4. Chat Service (WebSocket :3002)
cd chat-service && yarn install && yarn start:dev

# 5. Web Client (Vite :5173)
cd djitsotsu-web && yarn install && yarn dev
```

---

## Contributing

All work follows a strict `main` / `dev` / per-task feature-branch workflow. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a Pull Request.
