---
trigger: always_on
description: Mandatory engineering, Git workflow, contract, and architectural standards for the Djitsotsu workspace.
---

# Djitsotsu Engineering & Architecture Standards

These rules are **mandatory** for every task and every session in this repository.

---

## 1. Session Start & Persistent Memory (`docs/STATUS.md`)

- **Before proposing or writing any code**, read `docs/STATUS.md` and `docs/ARCHITECTURE.md` to ground decisions in the current implementation state, open bugs, and architectural boundaries.
- **Before finishing any task**, update `docs/STATUS.md` with:
  - What was implemented or changed (service status updates).
  - Any bugs/errors resolved (remove or mark resolved).
  - Any new technical debt or issues discovered.
  - The exact next milestone or follow-up task.

---

## 2. Strict Branching & Task Isolation

- **Never commit directly** to `main` (production) or `dev` (integration). Never force-push `main` or `dev`.
- **Every task/prompt** must be developed on its own dedicated branch created from `dev` using Conventional prefixes:
  - `feat/<name>`
  - `fix/<name>`
  - `refactor/<name>`
  - `docs/<name>`
  - `chore/<name>`
- **Strict task scope:** Keep edits strictly limited to the current task. Do **not** refactor, reformat, or modify unrelated services unless required by a shared contract update.

---

## 3. Single Source of Truth for Contracts (Zero Desync)

- `contracts/` is the **single source of truth** for:
  - All `.proto` files and generated gRPC TypeScript definitions (`contracts/proto/`, generated outputs).
  - All RabbitMQ asynchronous event schemas and payload TypeScript types (`contracts/events/`).
- **Never duplicate** gRPC interfaces, DTOs representing cross-service contracts, or event payload types manually inside individual services.
- Whenever any `.proto` or RabbitMQ event payload changes:
  1. Update the shared definition in `contracts/`.
  2. Regenerate contract types (`yarn generate` / build).
  3. Update **all** affected producers and consumers in the **same branch/PR** so contracts never drift out of sync.

---

## 4. Voice Architecture (LiveKit Only)

- **LiveKit** is the locked-in engine for **both SFU media forwarding and WebRTC signaling**.
- **Do NOT build** custom raw WebRTC SDP/ICE signaling servers or Mediasoup pipelines.
- **Voice Service scope** is strictly limited to:
  1. Verifying user JWTs (`AuthService` via gRPC) and voice channel permissions (`CoreService.CheckPermission` via gRPC with `room-service`).
  2. Minting scoped LiveKit access tokens (room grants, publish/subscribe/admin permissions).
  3. Processing LiveKit webhooks and room lifecycle events (and forwarding occupancy/moderation updates as needed).

---

## 5. Cassandra Data Modeling

- Model every Cassandra table **strictly around its read query patterns** — never model Cassandra like a relational (SQL) database.
- **Strictly forbidden:**
  - `ALLOW FILTERING` in any query.
  - Secondary indexes for high-cardinality queries.
  - Unbounded partitions (e.g., partitioning chat messages solely by `channel_id` or `room_id`).
- **Mandatory partition bucketing:** Explicitly bucket time-series and chat partitions, e.g.:
  ```sql
  PRIMARY KEY ((channel_id, bucket_month), message_id)
  WITH CLUSTERING ORDER BY (message_id DESC)
  ```
- **Design-first rule:** Document every new or modified Cassandra table schema and its exact query pattern in `docs/ARCHITECTURE.md` **before** implementing repository code.

---

## 6. Message Broker & Lightweight Local Docker Setup

- **RabbitMQ** is the locked-in message broker for all asynchronous cross-service events (e.g., user bans, channel/room deletions, role updates, notifications).
- **gRPC** is reserved strictly for fast synchronous request/response calls (JWT validation, permission checks, Gateway-to-service RPCs).
- **Docker Compose profiles:** Local infrastructure and services in `docker/docker-compose.yml` must use selective Compose **profiles** (`infra`, `auth`, `room`, `chat`, `voice`, `full`) so developers can boot only what they need without exhausting local CPU/RAM.
- **Clean repository root:** Do not clutter the root directory. Place Dockerfiles, compose files, helper scripts, and `.env.example` templates inside their dedicated directories (`docker/`, service folders, `scripts/`).

---

## 7. Mandatory Verification Before Finishing

- Before concluding any task, run **linting (read-only), type-checking, builds, and tests** for every modified service and shared package.
- **Do not mark a task complete** if builds fail, TypeScript types break, tests fail, or CI checks (`.github/workflows/ci.yml`) would fail.
- If pre-existing failures outside your task scope block a check, report them explicitly and never hide or skip checks silently.
