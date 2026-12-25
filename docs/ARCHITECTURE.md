# Djitsotsu System Architecture

This document defines the target 8-service microservices architecture for **Djitsotsu** (a real-time text and voice communication platform inspired by Discord) and compares it against the current repository implementation.

---

## 1. Target Architecture Overview

```mermaid
flowchart TB
    subgraph Clients["Clients"]
        Web["Web Client (React + Vite)"]
        Mobile["Mobile Client (Planned)"]
    end

    subgraph Edge["Edge / Entry Layer"]
        GW["1. API Gateway / BFF\n(NestJS HTTP/REST)"]
    end

    subgraph Services["Core Microservices"]
        Auth["2. Auth Service\n(NestJS gRPC)"]
        Room["3. Core / Room Service\n(NestJS gRPC)"]
        Chat["4. Chat Service\n(NestJS WebSocket/Socket.IO)"]
        Presence["5. Presence Service\n(WebSocket + Heartbeat)"]
        Voice["6. Voice Service\n(LiveKit Tokens & Webhooks)"]
    end

    subgraph Media["Media & Signaling Plane"]
        SFU["7. LiveKit Server\n(SFU Media + WebRTC Signaling)"]
    end

    subgraph Infra["Data & Messaging Infrastructure"]
        PG_Auth[("PostgreSQL\nAuth DB")]
        PG_Core[("PostgreSQL\nCore / Room DB")]
        Cass[("Apache Cassandra\nMessage History")]
        Redis[("Redis\nPub/Sub, Presence, OTP")]
        Broker[["8. Message Broker\n(RabbitMQ)"]]
    end

    Web -->|HTTPS REST| GW
    Mobile -->|HTTPS REST| GW
    Web -->|WebSocket| Chat
    Web -->|WebSocket| Presence
    Web <-->|WebRTC Signaling + Audio/RTP| SFU

    GW -->|gRPC :50051| Auth
    GW -->|gRPC :50052| Room
    GW -->|gRPC / HTTP| Voice

    Chat -->|gRPC Verify JWT| Auth
    Chat -->|gRPC CheckPermission| Room
    Voice -->|gRPC Verify JWT| Auth
    Voice -->|gRPC CheckPermission| Room
    Voice <-->|Access Tokens & Webhooks| SFU

    Auth --> PG_Auth
    Auth --> Redis
    Room --> PG_Core
    Chat --> Cass
    Chat <--> Redis
    Presence <--> Redis

    Room -->|Domain Events| Broker
    Auth -->|User Events| Broker
    Voice -->|Voice Events| Broker
    Broker -->|Kick / Ban / Sync| Chat
    Broker -->|Voice Kick / Mute| Voice
    Broker -->|Status Cleanup| Presence
```

---

## 2. Current vs. Target Architecture Comparison

| # | Target Component | Target Responsibility | Target DB / Tech | Current Repo Path | Current Status | Key Gaps vs. Target |
|---|---|---|---|---|---|---|
| 1 | **API Gateway / BFF** | Single HTTP entry point, request validation, auth cookie handling, rate limiting, routing & load balancing | NestJS HTTP (`:3000`) | `gateway/` | `In Progress` | Only proxies `AuthService`; no `RoomService` routes, no active `ThrottlerGuard`, no gRPC error-to-HTTP mapping, no WebSocket/BFF aggregation |
| 2 | **Auth Service** | JWT generation & gRPC validation, password/OTP auth, OAuth, session rotation | NestJS gRPC (`:50051`), PostgreSQL, Redis | `auth/` | `In Progress` | `Validate` returns `int32` for UUID user IDs; session IP/UA mismatch breaks refresh; unverified OAuth flow; dead HTTP Passport strategies |
| 3 | **Core / Room Service** | Servers (guilds), text/voice channels, user profiles, roles, permissions, bans | NestJS gRPC (`:50052`), PostgreSQL | `room-service/` | `Stub` | Only `Server` & `Channel` tables and WIP `CreateServer` RPC; missing `CheckPermission`, channel types, members, roles, permissions, profiles, and Gateway integration |
| 4 | **Chat Service** | WebSocket messaging, history storage & pagination, horizontal scaling | NestJS Socket.IO (`:3002`), Cassandra, Redis Pub/Sub | `chat-service/` | `In Progress` | Runtime gRPC casing bug (`Validate` vs `validate`); unauthenticated/unauthorized `subscribeToRoom`; local Cassandra ACL instead of Room Service gRPC + broker events |
| 5 | **Presence Service** | Real-time online/offline/"Playing..."/"Typing..." status & voice channel occupancy | Redis | — | `Not Started` | Service does not exist yet |
| 6 | **Voice Service** | Room permission check via gRPC, scoped LiveKit access token minting, LiveKit webhook/room event processing | NestJS + LiveKit Server SDK + gRPC | — | `Not Started` | Service does not exist yet (custom raw WebRTC SDP/ICE signaling is explicitly excluded) |
| 7 | **Media Server / SFU (LiveKit)** | Isolated high-CPU/bandwidth SFU handling **both** WebRTC signaling and audio media forwarding | **LiveKit** (locked in) | — | `Not Started` | Not provisioned in Docker or infrastructure |
| 8 | **Message Broker (RabbitMQ)** | Async cross-service domain events (bans, kicks, deletions, role updates, notifications) | **RabbitMQ** (locked in) | — | `Not Started` | Not provisioned in `docker/docker-compose.yml` or any service |
| — | **Web Frontend** | Client SPA for auth, servers, text chat, presence, and LiveKit voice | React 19, Vite, Tailwind CSS, Zustand | `djitsotsu-web/` | `In Progress` | Auth views (login/register/OTP/forgot-password) exist; main app route is a WIP placeholder; no chat, room, or voice UI |
| — | **Shared Contracts** | Single source of truth for `.proto` gRPC contracts & RabbitMQ event schemas | Protobuf + `ts-proto` + TS event schemas | `contracts/` | `In Progress` | `auth.proto` and `core.proto` exist; generated TS file is gitignored; `core.proto` is excluded from codegen script; `contracts/events/` not yet added |
| — | **Local Infrastructure** | Lightweight selective Docker Compose stack using profiles (`infra`, `auth`, `room`, `chat`, `voice`, `full`) | Docker Compose (with profiles) | `docker/` | `In Progress` | Runs Postgres 16 (with multi-DB init script for `djitsotsu_auth` & `djitsotsu_core`), Redis 7, and Cassandra 4.1 under profiles (`infra`, `auth`, `room`, `chat`, `voice`, `full`) on `djitsotsu_net` with healthchecks; RabbitMQ and LiveKit planned in Milestones 3 & 6 |

---

## 3. Service Responsibilities & Boundaries

### 3.1 API Gateway / BFF (`gateway/`)
- **Role:** Public HTTP REST entry point (`/api/v1/*`, Swagger UI at `/api/docs`, health check at `/api/v1/health`).
- **Responsibilities:**
  - Request DTO validation (`class-validator`), HTTP security headers (`helmet`), CORS, cookie handling (`httpOnly` refresh token cookie), and rate limiting (`@nestjs/throttler`).
  - Translating REST requests into internal gRPC calls to `AuthService` and (planned) `CoreService`.
  - Translating gRPC status/error payloads into standard HTTP status codes (`400`, `401`, `403`, `404`, `500`).
- **Current Ports & Config:** HTTP `:3000`, gRPC client targeting `auth` at `0.0.0.0:50051`.

### 3.2 Auth Service (`auth/`)
- **Role:** Pure internal gRPC microservice (`AuthService`) owning authentication, credential storage, OTP verification, and session lifecycle.
- **Database:** PostgreSQL (`djitsotsu_auth` via Prisma 7 + `@prisma/adapter-pg`) with `User` and `Session` models; Redis (`ioredis`) for short-lived OTP and pending registration state (`reg:<email>`, `otp:<identifier>`).
- **Email Delivery:** Nodemailer SMTP transport for 6-digit OTP emails.
- **Target Scope:** Add server-side Google OAuth ID/access token verification, return string UUIDs in `ValidateResponse` / `RegisterResponse`, propagate real client IP/User-Agent via gRPC metadata, and emit `user.registered` events to the Message Broker for profile initialization in Room Service.

### 3.3 Core / Room Service (`room-service/`)
- **Role:** Pure internal gRPC microservice (`CoreService`) owning Discord-like structural domain state: servers, text/voice channels, user profiles, memberships, roles, bitmask/RBAC permissions, invites, and bans.
- **Database:** PostgreSQL (`djitsotsu_core` via Prisma 7 + `@prisma/adapter-pg`).
- **Current State:** Initial scaffold with `Server` and `Channel` Prisma models and a single WIP gRPC handler `CreateServer` on port `:50052`.
- **Target Scope:**
  - Expose full CRUD gRPC endpoints for servers, channels (with `TEXT` / `VOICE` types), members, roles, permissions, and user profiles.
  - Implement `CheckPermission(user_id, channel_id, permission)` for fast synchronous authorization checks from `Chat Service` and `Voice Signaling Service`.
  - Publish moderation & lifecycle events (`member.banned`, `member.kicked`, `channel.deleted`, `role.updated`) to the Message Broker.

### 3.4 Chat Service (`chat-service/`)
- **Role:** Real-time text messaging WebSocket server (`Socket.IO` on `:3002`) with horizontal scaling via `@socket.io/redis-adapter` and durable message history in Apache Cassandra.
- **Database:** Cassandra keyspace storing `messages` (partitioned by `room_id`, clustered by `created_at DESC, message_id`) and currently a temporary `room_members` table.
- **Target Scope:**
  - Verify JWT on Socket.IO handshake middleware via `AuthService.validate` (gRPC).
  - Verify channel read/write permissions via `CoreService.checkPermission` (gRPC) instead of self-service Cassandra `room_members` writes.
  - Subscribe to Message Broker events (`member.banned`, `member.kicked`, `channel.deleted`) to immediately evict sockets from rooms and terminate banned user connections.
  - Add time-bucket partitioning to `messages` (e.g., `PRIMARY KEY ((channel_id, bucket), message_id)`) before high-volume production use to prevent unbounded partition growth.

### 3.5 Presence Service *(Planned)*
- **Role:** Lightweight real-time WebSocket service tracking ephemeral user state (`online`, `idle`, `dnd`, `offline`, custom activity `"Playing..."`, `"Typing..."` indicators) and active voice channel participant lists.
- **Storage:** Redis hashes/sets with TTL heartbeats + Redis Pub/Sub for broadcasting presence diffs to shared servers/friends.

### 3.6 Voice Service *(Planned — Locked to LiveKit)*
- **Role:** Thin authorization and lifecycle control service bridging Djitsotsu permissions with LiveKit. **We do NOT build custom raw WebRTC SDP/ICE signaling servers or Mediasoup pipelines** — LiveKit handles both WebRTC signaling and media forwarding natively.
- **Strict Scope:**
  1. Verify caller JWT via `AuthService.validate` (gRPC) and voice channel permissions (`JOIN`, `SPEAK`, `MUTE_MEMBERS`) via `CoreService.CheckPermission` (gRPC with `room-service`).
  2. Mint short-lived, scoped **LiveKit access tokens** with exact room and track publish/subscribe grants.
  3. Receive and verify **LiveKit webhooks** (`participant_joined`, `participant_left`, `room_finished`) and emit voice occupancy events to RabbitMQ / Presence Service.
  4. Consume RabbitMQ moderation events (`room.member.banned`, `room.member.kicked`, `room.voice.muted`) and invoke the LiveKit Server SDK (`RoomServiceClient`) to disconnect or mute participants immediately.

### 3.7 Media Server / SFU — LiveKit *(Planned — Locked In)*
- **Role:** Isolated, compute- and bandwidth-dedicated **LiveKit** node handling **both WebRTC signaling (SDP/ICE/TURN) and Selective Forwarding Unit (SFU) audio stream routing**.
- **Scaling:** Native Redis-backed clustering for horizontal SFU node scaling and built-in LiveKit client SDK support for React (`livekit-client` / `@livekit/components-react`).

### 3.8 Message Broker — RabbitMQ *(Planned — Locked In)*
- **Role:** Locked-in asynchronous event bus decoupling state mutations from real-time side effects, while **gRPC** remains strictly for fast synchronous request/response calls (token verification, permission checks, Gateway RPCs).
- **Contract Ownership:** All RabbitMQ exchange names, routing keys, and event payload schemas live exclusively in `contracts/events/` (single source of truth; zero manual type duplication).
- **Key Cross-Service Event Flows:**
  - `room.member.banned` -> `Chat Service` disconnects user & revokes room subscriptions; `Voice Service` kicks user via LiveKit Server SDK; `Presence` removes user from server roster.
  - `room.channel.deleted` -> `Chat Service` closes channel room & schedules cleanup; `Voice Service` deletes LiveKit room.
  - `auth.user.registered` -> `Room Service` creates default user profile record.
  - `voice.participant.changed` -> `Presence Service` updates live voice channel occupancy in Redis.

---

## 4. Communication Protocols Matrix

| Caller | Callee | Protocol | Purpose | Status |
|---|---|---|---|---|
| Web / Mobile Client | API Gateway | HTTPS REST (`/api/v1/*`) | Auth, servers, channels, profiles, roles | Partial (Auth only) |
| Web / Mobile Client | Chat Service | WebSocket (Socket.IO) | Send/receive messages, load history | Implemented (needs fixes) |
| Web / Mobile Client | Presence Service | WebSocket | Online status, typing, voice roster | Planned |
| Web / Mobile Client | Voice Service (via Gateway) | HTTPS REST | Request scoped LiveKit room access token | Planned |
| Web / Mobile Client | LiveKit Server (SFU) | WebSocket (LiveKit Signaling) + WebRTC (UDP/DTLS/SRTP) | WebRTC SDP/ICE signaling and low-latency audio streams | Planned |
| API Gateway | Auth Service | gRPC (`:50051`) | Register, login, OTP, refresh, logout, OAuth | Implemented |
| API Gateway | Core / Room Service | gRPC (`:50052`) | Server/channel/role/profile CRUD | Planned |
| Chat Service | Auth Service | gRPC (`:50051`) | JWT token validation on WS connect | Implemented (bugged) |
| Chat Service | Core / Room Service | gRPC (`:50052`) | Channel access & permission checks | Planned |
| Voice Service | Auth / Room Service | gRPC (`:50051`, `:50052`) | Token & voice channel permission checks | Planned |
| Voice Service | LiveKit Server | HTTPS Control API & Webhooks | Mint access tokens, kick/mute participants, receive room webhooks | Planned |
| Chat Service Nodes | Chat Service Nodes | Redis Pub/Sub (`:6390`) | Socket.IO cross-instance fan-out | Implemented |
| Room / Auth / Voice | Chat / Voice / Presence | RabbitMQ (AMQP) | Async ban, kick, deletion, profile & voice sync | Planned |

---

## 5. Database & Storage Topology

| Store | Container / Host Port | Owner Service(s) | Current Schema / Keys | Notes |
|---|---|---|---|---|
| **PostgreSQL 16** | `djitsotsu_postgres` (`:5543 -> 5432`) | `auth` (`djitsotsu_auth`), `room-service` (`djitsotsu_core`) | Auth: `User`, `Session`. Room: `Server`, `Channel` | Bootstrapped via `docker/postgres/init-databases.sql` (creates `djitsotsu_auth` and `djitsotsu_core`); `pg_isready` healthcheck on `djitsotsu_net` |
| **Redis** | `djitsotsu_redis` (`:6390 -> 6379`) | `auth` (DB 0), `chat-service` (DB 1), future `presence` (DB 2) | `reg:<email>`, `otp:<identifier>`, Socket.IO adapter channels | Protected with `--requirepass` + `redis-cli ping` healthcheck on `djitsotsu_net` |
| **Cassandra 4.1** | `global_cassandra` (`:9042 -> 9042`) | `chat-service` | Current: `messages`, `room_members`. Target: bucketed `messages_by_channel` | Local dev runs default `AllowAllAuthenticator` (server-side auth disabled; official image ignores `CASSANDRA_USER`/`CASSANDRA_PASSWORD`, and `chat-service`'s `PlainTextAuthProvider` accepts placeholder credentials locally; enable `PasswordAuthenticator` for production). Must migrate to query-driven bucketed partitions (see Section 5.1) |

### 5.1 Mandatory Cassandra Data Modeling Standard

All Cassandra tables in Djitsotsu **must** be designed strictly around read query patterns — never modeled like a relational database:

- **Forbidden:** `ALLOW FILTERING`, secondary indexes for high-cardinality queries, and unbounded partitions (e.g., `PRIMARY KEY ((room_id), ...)` with no time bucket).
- **Design-First Requirement:** Every Cassandra table schema and its exact read/write query patterns must be documented in this section **before** implementing repository code.

#### Target Table: `messages_by_channel` (replaces unbounded `messages`)

- **Query Pattern 1 (Primary):** Fetch the latest `N` messages in a channel with cursor pagination (`pageState`), walking backwards across monthly buckets (`YYYY-MM`) when a bucket is exhausted.
- **Query Pattern 2:** Insert, edit, or soft-delete a message by `(channel_id, bucket_month, message_id)`.

```sql
CREATE TABLE IF NOT EXISTS messages_by_channel (
  channel_id   uuid,
  bucket_month text,        -- Format: 'YYYY-MM' (bounds partition size per channel/month)
  message_id   timeuuid,    -- Time-ordered unique ID (encodes creation timestamp)
  sender_id    uuid,
  content      text,
  edited_at    timestamp,
  deleted      boolean,
  PRIMARY KEY ((channel_id, bucket_month), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);
```

### 5.2 Shared Contracts & Lightweight Local Docker Setup

- **Single Source of Truth (`contracts/`):** All `.proto` gRPC definitions (`contracts/proto/`) and RabbitMQ asynchronous event schemas (`contracts/events/`) live exclusively in `contracts/`. Services must import generated/shared types from `contracts/` and never duplicate contract interfaces manually. Any contract edit must regenerate types and update all affected producers and consumers in the same branch.
- **Docker Compose Profiles (`docker/docker-compose.yml`):** Local Compose services must be organized under selective profiles so developers only boot what they need without exhausting local CPU/RAM:
  - `infra` — Core backing stores (PostgreSQL, Redis, RabbitMQ, Cassandra).
  - `auth` — Auth Service dependencies / container.
  - `room` — Room Service dependencies / container.
  - `chat` — Chat Service + Cassandra / Redis.
  - `voice` — Voice Service + LiveKit server.
  - `full` — Full local stack.
- **Clean Repository Root:** Keep Dockerfiles, Compose files, scripts, and per-service `.env.example` templates inside `docker/`, `scripts/`, or their respective service directories — never in the repository root.

---

## 6. Repository Layout

```text
Djitsotsu/
├── .agents/rules/          # Permanent workspace agent engineering standards
├── .github/                # CI workflows, PR template, issue templates
├── AGENTS.md               # Root agent guidelines mirror & index
├── auth/                   # Auth gRPC microservice (NestJS + Prisma + Redis)
├── chat-service/           # Text chat WebSocket microservice (NestJS + Socket.IO + Cassandra + Redis)
├── contracts/              # Single source of truth: Protobuf (.proto) & RabbitMQ event schemas
├── core/                   # Shared tooling (Prettier config, semantic-release config)
├── djitsotsu-web/          # React 19 + Vite + Tailwind CSS web client
├── docker/                 # Local Docker Compose infrastructure stack (profile-based)
├── docs/                   # Architecture & living project status documentation
├── gateway/                # API Gateway / BFF (NestJS HTTP + gRPC clients + Swagger)
└── room-service/           # Core / Room gRPC microservice (NestJS + Prisma) [WIP]
```

> **Note on Dependency Management:** Each directory currently manages its own `package.json` and `yarn.lock` independently (there is no root workspace `package.json`). Shared contracts live in `contracts/` and are referenced via TypeScript path aliases (`@contracts/*`) and relative `protoPath` lookups.
