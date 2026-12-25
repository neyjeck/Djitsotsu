# Contributing to Djitsotsu

Thank you for contributing to **Djitsotsu**! To keep this long-term microservices codebase clean, reviewable, and releasable, all contributors (and AI coding agents) follow the mandatory standards defined in [.agents/rules/engineering-standards.md](.agents/rules/engineering-standards.md), [AGENTS.md](AGENTS.md), and below.

---

## 1. Git Branching Strategy

We use a strict two-tier integration workflow:

| Branch | Purpose | Direct Pushes? | Targets |
|---|---|---|---|
| `main` | Production-ready stable releases only (triggers semantic release) | **No** (PR from `dev` only) | — |
| `dev` | Primary integration branch for all completed features and fixes | **No** (PR from task branches only) | `main` (release PR) |
| Task branches | Isolated development for a single feature, fix, doc, or chore | Yes (branch owner) | `dev` |

### Branch Naming Conventions

Always branch off the latest `dev`:

- `feat/<short-name>` — New feature or capability (e.g., `feat/room-check-permission`)
- `fix/<short-name>` — Bug fix (e.g., `fix/auth-uuid-proto`)
- `docs/<short-name>` — Documentation updates (e.g., `docs/audit-and-github-setup`)
- `refactor/<short-name>` — Code restructuring without behavior changes (e.g., `refactor/gateway-error-filter`)
- `chore/<short-name>` — Tooling, CI, dependencies, or maintenance (e.g., `chore/docker-init-databases`)

### Standard Workflow

```bash
# 1. Sync your local dev branch
git checkout dev
git pull origin dev

# 2. Create a dedicated task branch
git checkout -b feat/your-task-name

# 3. Make focused commits following Conventional Commits
git add <files>
git commit -m "feat(room): implement CheckPermission gRPC handler"

# 4. Push your branch and open a Pull Request into dev
git push -u origin feat/your-task-name
```

> **Never force-push** to `main` or `dev`, and never commit directly to `main` or `dev`.

---

## 2. Commit Message Convention

We follow **[Conventional Commits](https://www.conventionalcommits.org/)** (used by `@semantic-release` in `core/.releaserc.json` when releasing to `main`):

```text
<type>(<optional-scope>): <imperative lowercase summary>

[optional body explaining why]

[optional footer, e.g. BREAKING CHANGE: ... or Closes #123]
```

### Allowed Types

- `feat` — New feature (triggers minor version bump)
- `fix` — Bug fix (triggers patch version bump)
- `docs` — Documentation only
- `refactor` — Code refactoring without functional changes
- `perf` — Performance improvement
- `test` — Adding or fixing tests
- `build` — Build system, dependencies, or Docker changes
- `ci` — GitHub Actions / CI configuration
- `chore` — Routine maintenance

### Recommended Scopes

`gateway`, `auth`, `room`, `chat`, `presence`, `voice`, `sfu`, `broker`, `web`, `contracts`, `docker`, `core`, `ci`, `docs`

### Examples

```text
fix(auth): use string UUID for user_id in ValidateResponse
feat(room): add ChannelType enum and Role/Member Prisma models
fix(chat): invoke camelCase validate RPC on AuthService gRPC client
docs(status): mark C2 and C3 resolved in STATUS.md
```

---

## 3. Mandatory Engineering & Architecture Rules

All PRs must comply with our locked-in architecture and engineering standards:

1. **Persistent Memory (`docs/STATUS.md`):** Read `docs/STATUS.md` and `docs/ARCHITECTURE.md` before starting any task, and update `docs/STATUS.md` in the same PR with completed work, resolved bugs, new tech debt, and the next milestone.
2. **Strict Task Isolation:** Keep changes strictly scoped to the task on your branch. Do not refactor or modify unrelated services unless required by a shared contract update.
3. **Single Source of Truth for Contracts (`contracts/`):** All `.proto` gRPC contracts and RabbitMQ event payload schemas live exclusively in `contracts/`. Never manually duplicate contract types in individual services. When changing any contract, regenerate types and update all affected producers and consumers in the **same PR**.
4. **Locked-In Voice Architecture (LiveKit):** LiveKit handles **both SFU media forwarding and WebRTC signaling**. Do not introduce custom raw WebRTC SDP/ICE signaling servers or Mediasoup pipelines. Scope the Voice Service to Room Service gRPC permission verification, LiveKit access token generation, and LiveKit webhook/room event handling.
5. **Cassandra Data Modeling:** Model tables strictly around read query patterns. Never use `ALLOW FILTERING`, secondary indexes for high-cardinality queries, or unbounded partitions. Bucket chat/time-series partitions explicitly (e.g., `PRIMARY KEY ((channel_id, bucket_month), message_id) WITH CLUSTERING ORDER BY (message_id DESC)`) and document every table and query pattern in `docs/ARCHITECTURE.md` before implementing repositories.
6. **Message Broker & Lightweight Docker Setup:** Use **RabbitMQ** for async cross-service events and **gRPC** strictly for fast synchronous request/response calls. Organize `docker/docker-compose.yml` using selective Compose **profiles** (`infra`, `auth`, `room`, `chat`, `voice`, `full`) and keep the repository root clean (put Dockerfiles, scripts, and `.env.example` templates in their dedicated directories).

---

## 4. Pull Request Rules

1. **Target `dev`** for all task branches. Only release PRs target `main` (from `dev`).
2. **Keep PRs focused:** One task/issue per branch. Do not mix unrelated refactors or multiple features in a single PR.
3. **Fill out the PR template** completely, including linked issues and how you tested the change.
4. **Pass all CI & local checks:** Type-check, read-only lint, build, and tests must succeed for every modified service and shared package before merging. Never mark a task complete if builds fail, types break, or CI checks would fail.
5. **Update living docs:** When adding services, endpoints, schemas, or resolving tracked issues, update `docs/STATUS.md` (and `docs/ARCHITECTURE.md` if architecture or Cassandra schemas change) in the same PR.
6. **Zero leaked secrets:** Never commit `.env` files, API keys, passwords, or private keys. Always update `.env.example` when adding new environment variables.
7. **Merge strategy:** Use **Squash and merge** for task branches into `dev` to keep `dev` history clean, and **Merge commit** (no squash) from `dev` into `main` to preserve release history.

---

## 5. Local Verification Before Opening a PR

Run checks in every package you touched:

```bash
# Regenerate contracts if .proto files changed
cd contracts && yarn generate

# Backend NestJS services (auth, gateway, chat-service, room-service)
npx tsc --noEmit
npx eslint "{src,apps,libs,test}/**/*.ts"
yarn build
yarn test --passWithNoTests

# Web frontend (djitsotsu-web)
npx tsc -b --noEmit
yarn lint
yarn build
```

---

## 6. Recommended GitHub Branch Protection Rules

Repository maintainers should configure branch protection on GitHub for `main` and `dev`:

- **`main`:** Require Pull Request before merging (only from `dev`), require CI status checks to pass, disallow force-pushes and branch deletion.
- **`dev`:** Require Pull Request before merging, require CI status checks to pass, require branches to be up to date, disallow force-pushes and branch deletion.
