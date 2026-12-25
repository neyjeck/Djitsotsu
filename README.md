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

Configure `docker/.env` (PostgreSQL, Redis, and Cassandra credentials), then start the local stack:

```bash
cd docker
docker compose up -d
```

> **Note:** Until the multi-database Postgres init script is added (tracked in [docs/STATUS.md](docs/STATUS.md#high)), ensure both `djitsotsu_auth` and `djitsotsu_core` databases exist in the `djitsotsu_postgres` container:
> ```bash
> docker exec -it djitsotsu_postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE DATABASE djitsotsu_auth;"
> docker exec -it djitsotsu_postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE DATABASE djitsotsu_core;"
> ```

### 2. Generate Shared gRPC Contracts

`auth` and `gateway` depend on generated TypeScript definitions from `contracts/`:

```bash
cd contracts
yarn install
yarn generate
```

### 3. Configure Environment Variables

Ensure each service has a local `.env` file (never commit `.env` files):

- `auth/.env` — `DATABASE_URL` (`djitsotsu_auth`), `REDIS_*`, `JWT_SECRET`, `JWT_EXPIRATION`, `MAIL_*`, `GOOGLE_*`
- `gateway/.env` — `PORT=3000`, `NODE_ENV=development`, `THROTTLE_TTL=60000`, `THROTTLE_LIMIT=100`, `CORS_ORIGIN=http://localhost:5173`
- `chat-service/.env` — `PORT=3002`, `CASSANDRA_*`, `REDIS_URL`
- `room-service/.env` — `DATABASE_URL` (`djitsotsu_core`)
- `djitsotsu-web/.env` — `VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_GOOGLE_CLIENT_ID`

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
