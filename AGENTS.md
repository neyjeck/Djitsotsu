# Djitsotsu Agent Guidelines

> **Canonical Rules File:** [.agents/rules/engineering-standards.md](.agents/rules/engineering-standards.md)  
> **Architecture Reference:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)  
> **Living Project Status:** [docs/STATUS.md](docs/STATUS.md)  
> **Contributor Workflow:** [CONTRIBUTING.md](CONTRIBUTING.md)

All AI agents and contributors working in this workspace **must** follow these 7 mandatory rules on every task:

1. **Session Memory (`docs/STATUS.md`):** Read `docs/STATUS.md` and `docs/ARCHITECTURE.md` at the start of every task before proposing or writing code. Update `docs/STATUS.md` at the end of every task with completed work, resolved bugs, newly discovered technical debt, and the exact next milestone.
2. **Strict Branching & Task Isolation:** Never commit directly to `main` or `dev`. Branch off `dev` using `feat/<name>`, `fix/<name>`, `refactor/<name>`, `docs/<name>`, or `chore/<name>`. Keep edits strictly scoped to the task — never refactor unrelated services unless required by a shared contract change.
3. **Single Source of Truth for Contracts:** Keep all `.proto` gRPC contracts and RabbitMQ event payload schemas inside `contracts/`. Never duplicate contract types manually across services. Update shared contracts, regenerate types, and update all affected producers and consumers in the same branch.
4. **Voice Architecture (LiveKit):** Use **LiveKit** for both SFU media forwarding and WebRTC signaling. Do not build custom raw WebRTC SDP/ICE signaling servers or Mediasoup pipelines. Scope Voice Service strictly to Room Service gRPC permission checks, LiveKit access token minting, and LiveKit webhook/room event processing.
5. **Cassandra Data Modeling:** Model tables strictly around query patterns. Never use `ALLOW FILTERING`, high-cardinality secondary indexes, or unbounded partitions. Explicitly bucket chat/time-series partitions (e.g., `PRIMARY KEY ((channel_id, bucket_month), message_id) WITH CLUSTERING ORDER BY (message_id DESC)`). Document every table schema and query pattern in `docs/ARCHITECTURE.md` before writing repository code.
6. **Message Broker & Lightweight Docker Setup:** Use **RabbitMQ** for async cross-service events and **gRPC** strictly for fast synchronous request/response calls. Use Docker Compose **profiles** (`infra`, `auth`, `room`, `chat`, `voice`, `full`) for selective local startup, and keep the repository root clean.
7. **Mandatory Verification:** Run linting, type-checking, builds, and tests for all modified services and shared packages before finishing. Never mark a task complete if builds fail, types break, or CI checks would fail.
