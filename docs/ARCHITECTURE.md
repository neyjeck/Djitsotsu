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
        VoiceSig["6. Voice Signaling Service\n(WebSocket WebRTC SDP/ICE)"]
    end

    subgraph Media["Media Plane"]
        SFU["7. Media Server / SFU\n(LiveKit recommended / Mediasoup / Pion)"]
    end

    subgraph Infra["Data & Messaging Infrastructure"]
        PG_Auth[("PostgreSQL\nAuth DB")]
        PG_Core[("PostgreSQL\nCore / Room DB")]
        Cass[("Apache Cassandra\nMessage History")]
        Redis[("Redis\nPub/Sub, Presence, OTP")]
        Broker[["8. Message Broker\n(RabbitMQ / Kafka)"]]
    end

    Web -->|HTTPS REST| GW
    Mobile -->|HTTPS REST| GW
    Web -->|WebSocket| Chat
    Web -->|WebSocket| Presence
    Web -->|WebSocket SDP/ICE| VoiceSig
    Web <-->|WebRTC Audio/RTP| SFU

    GW -->|gRPC :50051| Auth
    GW -->|gRPC :50052| Room

    Chat -->|gRPC Verify JWT| Auth
    Chat -->|gRPC CheckPermission| Room
    VoiceSig -->|gRPC Verify JWT| Auth
    VoiceSig -->|gRPC CheckPermission| Room
    VoiceSig -->|Control API / Token| SFU

    Auth --> PG_Auth
    Auth --> Redis
    Room --> PG_Core
    Chat --> Cass
    Chat <--> Redis
    Presence <--> Redis

    Room -->|Domain Events| Broker
    Auth -->|User Events| Broker
    Broker -->|Kick / Ban / Sync| Chat
    Broker -->|Voice Kick / Mute| VoiceSig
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
| 6 | **Voice Signaling Service** | Lightweight WebSocket WebRTC signaling (SDP/ICE) + permission check via Room Service gRPC | WebSocket + gRPC | — | `Not Started` | Service does not exist yet |
| 7 | **Media Server / SFU** | Isolated high-CPU/bandwidth audio stream routing | LiveKit (recommended) / Mediasoup / Pion | — | `Not Started` | Not provisioned in Docker or infrastructure |
| 8 | **Message Broker** | Async cross-service domain events (bans, kicks, deletions, role updates) | RabbitMQ or Apache Kafka | — | `Not Started` | Not provisioned in `docker/docker-compose.yml` or any service |
| — | **Web Frontend** | Client SPA for auth, servers, text chat, presence, and voice | React 19, Vite, Tailwind CSS, Zustand | `djitsotsu-web/` | `In Progress` | Auth views (login/register/OTP/forgot-password) exist; main app route is a WIP placeholder; no chat, room, or voice UI |
| — | **gRPC Contracts** | Shared `.proto` definitions & generated TypeScript types | Protobuf + `ts-proto` | `contracts/` | `In Progress` | `auth.proto` and `core.proto` exist; generated TS file is gitignored; `core.proto` is excluded from codegen script |
| — | **Local Infrastructure** | Docker Compose stack for local databases & messaging | Docker Compose | `docker/` | `In Progress` | Runs Postgres 16, Redis, Cassandra 4.1; missing multi-DB init script, Cassandra auth config, network attachment, Message Broker, and SFU |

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

### 3.6 Voice Signaling Service *(Planned)*
- **Role:** Lightweight WebSocket service managing WebRTC signaling (SDP offer/answer and ICE candidate exchange, or LiveKit access token minting + room coordination).
- **Authorization:** Validates JWT via `AuthService` (gRPC) and verifies voice channel join/speak permissions via `CoreService.CheckPermission` (gRPC).
- **Moderation:** Subscribes to Message Broker events (`member.banned`, `member.kicked`, `voice.muted`) to force-disconnect or mute users on the Media Server.

### 3.7 Media Server / SFU *(Planned)*
- **Role:** Isolated, compute- and bandwidth-dedicated Selective Forwarding Unit (SFU) receiving and forwarding RTP audio streams.
- **Recommendation:** **LiveKit** (built on Pion WebRTC, native Redis clustering, server SDK for Node.js/NestJS, built-in ICE/TURN support, clean token-based room authorization). Alternatives: Mediasoup or custom Pion server.

### 3.8 Message Broker *(Planned)*
- **Role:** Asynchronous event bus decoupling state mutations from real-time side effects.
- **Technology:** RabbitMQ (lower operational overhead, routing exchanges, dead-letter queues — recommended for initial rollout) or Apache Kafka (high-throughput event log).
- **Key Cross-Service Event Flows:**
  - `room.member.banned` -> `Chat Service` disconnects user & revokes room subscriptions; `Voice Signaling` kicks user from SFU; `Presence` removes user from server roster.
  - `room.channel.deleted` -> `Chat Service` closes channel room & schedules history cleanup; `Voice Signaling` closes SFU room.
  - `auth.user.registered` -> `Room Service` creates default user profile record.

---

## 4. Communication Protocols Matrix

| Caller | Callee | Protocol | Purpose | Status |
|---|---|---|---|---|
| Web / Mobile Client | API Gateway | HTTPS REST (`/api/v1/*`) | Auth, servers, channels, profiles, roles | Partial (Auth only) |
| Web / Mobile Client | Chat Service | WebSocket (Socket.IO) | Send/receive messages, load history | Implemented (needs fixes) |
| Web / Mobile Client | Presence Service | WebSocket | Online status, typing, voice roster | Planned |
| Web / Mobile Client | Voice Signaling | WebSocket | WebRTC SDP/ICE signaling | Planned |
| Web / Mobile Client | Media Server (SFU) | WebRTC (UDP/DTLS/SRTP) | Low-latency audio streams | Planned |
| API Gateway | Auth Service | gRPC (`:50051`) | Register, login, OTP, refresh, logout, OAuth | Implemented |
| API Gateway | Core / Room Service | gRPC (`:50052`) | Server/channel/role/profile CRUD | Planned |
| Chat Service | Auth Service | gRPC (`:50051`) | JWT token validation on WS connect | Implemented (bugged) |
| Chat Service | Core / Room Service | gRPC (`:50052`) | Channel access & permission checks | Planned |
| Voice Signaling | Auth / Room Service | gRPC (`:50051`, `:50052`) | Token & voice channel permission checks | Planned |
| Chat Service Nodes | Chat Service Nodes | Redis Pub/Sub (`:6390`) | Socket.IO cross-instance fan-out | Implemented |
| Room / Auth Service | Chat / Voice / Presence | Message Broker (AMQP/Kafka) | Async ban, kick, deletion, profile sync | Planned |

---

## 5. Database & Storage Topology

| Store | Container / Host Port | Owner Service(s) | Current Schema / Keys | Notes |
|---|---|---|---|---|
| **PostgreSQL 16** | `djitsotsu_postgres` (`:5543 -> 5432`) | `auth` (`djitsotsu_auth`), `room-service` (`djitsotsu_core`) | Auth: `User`, `Session`. Room: `Server`, `Channel` | Docker currently creates only `djitsotsu_db`; needs init script for separate service DBs |
| **Redis** | `djitsotsu_redis` (`:6390 -> 6379`) | `auth` (DB 0), `chat-service` (DB 1), future `presence` (DB 2) | `reg:<email>`, `otp:<identifier>`, Socket.IO adapter channels | Protected with `--requirepass` |
| **Cassandra 4.1** | `global_cassandra` (`:9042 -> 9042`) | `chat-service` | `messages`, `room_members` | Needs proper password authenticator config in Docker & bucketed partition keys |

---

## 6. Repository Layout

```text
Djitsotsu/
├── .github/                # CI workflows, PR template, issue templates
├── auth/                   # Auth gRPC microservice (NestJS + Prisma + Redis)
├── chat-service/           # Text chat WebSocket microservice (NestJS + Socket.IO + Cassandra + Redis)
├── contracts/              # Shared Protobuf (.proto) contracts & ts-proto codegen
├── core/                   # Shared tooling (Prettier config, semantic-release config)
├── djitsotsu-web/          # React 19 + Vite + Tailwind CSS web client
├── docker/                 # Local Docker Compose infrastructure stack
├── docs/                   # Architecture & living project status documentation
├── gateway/                # API Gateway / BFF (NestJS HTTP + gRPC clients + Swagger)
└── room-service/           # Core / Room gRPC microservice (NestJS + Prisma) [WIP]
```

> **Note on Dependency Management:** Each directory currently manages its own `package.json` and `yarn.lock` independently (there is no root workspace `package.json`). Shared contracts live in `contracts/` and are referenced via TypeScript path aliases (`@contracts/*`) and relative `protoPath` lookups.
