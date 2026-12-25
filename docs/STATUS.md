# Djitsotsu Project Status & Audit Tracker

> **Last Audited:** 2026-12-25  
> **Current Branch:** `fix/contracts-proto-sync` (branched from `chore/docker-infra-and-env`)  
> **Purpose:** Single source of truth for implementation progress, known bugs, technical debt, and upcoming milestones.

---

## 1. Where Development Left Off

Completed **shared gRPC contract synchronization, UUID string typing, `core.proto` standardization, and fresh-clone/CI contract tracking (`fix/contracts-proto-sync`)**:

1. **Resolved C2 (UUID `string` Typing in `auth.proto`):**
   - Changed `user_id` from `int32` to `string` in `RegisterResponse` and `ValidateResponse` in `contracts/proto/auth/auth.proto`.
   - Removed `parseInt(result.id)` and `userId: 0` placeholders from `auth/src/modules/auth/auth.controller.ts` (returning UUID `string` directly from `validate` and string `userId` from `register`).
   - Updated `chat-service/src/chat/chat.gateway.ts` to replace its manual duplicate `AuthGrpcService` interface with the generated `AuthServiceClient` and `AUTH_SERVICE_NAME` from `@contracts/auth/auth.generated` (also fixing the `Validate` → `validate` casing crash **C3** and consuming `response.userId` directly as `string`).
2. **Resolved M7 (`core.proto` Standardization, Full Codegen & Barrel Export):**
   - Standardized `contracts/proto/core/core.proto` fields to proto3 `snake_case` (`owner_id`, `user_id`, `channel_id`, `has_access`).
   - Updated `contracts/package.json` `yarn generate` to compile both `auth.proto` and `core.proto` into `contracts/auth/auth.generated.ts` and `contracts/core/core.generated.ts`, and added `contracts/index.ts`.
   - Wired `@contracts/*` path aliases and Webpack NestJS builds in `room-service` and `chat-service`, replacing inline `CreateServerInput`/`CreateServerResult` types in `room-service` with generated `CreateServerRequest`, `ServerResponse`, `CORE_PACKAGE_NAME`, and `CORE_SERVICE_NAME`.
3. **Resolved C6 (Fresh Clones & CI Reliability):**
   - Stopped gitignoring generated `.generated.ts` contract files in `contracts/.gitignore`, committed freshly generated `auth.generated.ts` and `core.generated.ts`, and updated `.github/workflows/ci.yml` to verify contract freshness with `yarn generate` + `git diff` instead of passing a single-file artifact.
4. **Immediate Next Milestone Step:** `fix/auth-security-sessions` (**C1**, **C5**, **H5**, **H8**, **H9**, **M10**) — server-side Google OAuth token verification, gRPC IP/UA metadata propagation for session refresh, cryptographic/namespaced/rate-limited OTPs with secret log redaction, SMTP error rethrowing, removal of dead Passport HTTP strategies, and generic `forgotPassword` responses.

---

## 2. Currently Implemented (Service-by-Service Breakdown)

| Service / Package | Target Role | Status | What Exists Today | What Is Missing |
|---|---|---|---|---|
| **API Gateway / BFF** (`gateway/`) | Single HTTP entry point & BFF | `In Progress` | NestJS HTTP app (`:3000`), `/api/v1` URI versioning, Swagger (`/api/docs`), Helmet, Cookie Parser, `HealthModule` (`/api/v1/health`), `AuthModule` HTTP-to-gRPC proxy (`register`, `login`, `send-otp`, `verify-otp`, `refresh`, `logout`, `social-login`, `forgot-password`, `reset-password`). | `RoomService` HTTP endpoints; active `ThrottlerGuard`; gRPC-to-HTTP error translation; auth JWT guard for protected routes; verified OAuth token exchange; working unit tests. |
| **Auth Service** (`auth/`) | JWT, credentials, sessions (gRPC) | `In Progress` | Pure gRPC server (`:50051`), Prisma 7 PostgreSQL schema (`User`, `Session`, `Role`), Redis OTP & pending registration storage, Nodemailer SMTP OTP sender, bcrypt password hashing, JWT signing/validation (UUID `string` `userId` contract), refresh token rotation, forgot/reset password, social login upsert. | Real IP/UA propagation via gRPC metadata; server-side OAuth verification; separate Redis namespaces for login vs password-reset OTPs; `crypto.randomInt()` OTPs; removal of unused HTTP Passport strategies; unit/e2e tests. |
| **Core / Room Service** (`room-service/`) | Servers, channels, profiles, roles, permissions | `In Progress` | Pure gRPC server (`ROOM_GRPC_URL`, default `:50052`), global `ConfigModule`/`dotenv`, fail-fast `PrismaService` (`^7.3.0` + `@prisma/adapter-pg`), minimal Prisma schema (`Server`, `Channel`), validated `CreateServer` in `ServerService` + thin `ServerController` wired to generated `@contracts/core/core.generated` types, `.env.example`, read-only `lint` + `lint:fix`, 8 passing unit tests. | `CheckPermission` RPC; channel CRUD & `TEXT`/`VOICE` types; `Member`, `Role`, `Permission`, `Ban`, `UserProfile` schema; Prisma migrations; Gateway & Chat integration; broker events. |
| **Chat Service** (`chat-service/`) | WebSocket messaging & Cassandra history | `In Progress` | NestJS Socket.IO gateway (`:3002`), `@socket.io/redis-adapter` horizontal pub/sub, Cassandra driver connection + auto-creation of keyspace & `messages`/`room_members` tables, `sanitize-html` XSS sanitization, cursor pagination (`pageState`), gRPC client to `AuthService` using generated `AuthServiceClient.validate`. | Socket.IO auth middleware (prevent async race); Room Service gRPC `CheckPermission` check; removing self-join `subscribeToRoom` bypass; broker listener for kicks/bans; time-bucketed Cassandra message partitions; tests. |
| **Presence Service** | Real-time online/typing/voice status (Redis) | `Not Started` | None. | Full service implementation (WebSocket gateway, Redis presence store, TTL heartbeats, typing & voice occupancy events). |
| **Voice Service** | Room gRPC permission checks, LiveKit token minting & webhooks | `Not Started` | None. | Full service implementation (gRPC auth & Room `CheckPermission`, LiveKit Server SDK token minting & webhooks, RabbitMQ kick/mute consumer; no custom SDP/ICE signaling). |
| **Media Server / SFU (LiveKit)** | SFU audio forwarding + WebRTC signaling (locked in) | `Not Started` | None. | LiveKit container in `docker/docker-compose.yml` under `voice` / `full` profiles & Voice Service integration. |
| **Message Broker (RabbitMQ)** | Async cross-service event bus (locked in) | `Not Started` | None. | RabbitMQ container in `docker/docker-compose.yml` (`infra` profile), shared event schemas in `contracts/events/`, publisher/consumer wiring. |
| **Web Client** (`djitsotsu-web/`) | React SPA client | `In Progress` | React 19 + Vite + Tailwind CSS v4 + Zustand + React Hook Form + Zod; full brutalist-styled Auth UI (`LoginForm`, `RegisterForm` + OTP step, `ForgotPasswordForm` + reset step, Google OAuth button); Axios client with 401 refresh interceptor. | Persistent session bootstrap (`/refresh` on mount) instead of full reload wiping state; Server/Channel sidebar UI; real-time Chat UI (Socket.IO); Presence indicators; LiveKit Voice UI; clean API base URL; tests. |
| **Contracts** (`contracts/`) | Single source of truth for `.proto` & RabbitMQ event schemas | `In Progress` | `proto/auth/auth.proto` (UUID `string` `user_id`) and `proto/core/core.proto` (proto3 `snake_case`); `yarn generate` compiles both into committed `auth/auth.generated.ts` and `core/core.generated.ts`; barrel `contracts/index.ts`; CI freshness check. | `contracts/events/` RabbitMQ schemas (Milestone 3); expanded `core.proto` CRUD RPCs (Milestone 2). |
| **Infrastructure** (`docker/`) | Profile-based local Docker Compose stack | `In Progress` | `docker-compose.yml` with PostgreSQL 16 (`:5543`, multi-DB init script for `djitsotsu_auth` & `djitsotsu_core`), Redis 7 (`:6390`), and Cassandra 4.1 (`:9042`) under selective profiles (`infra`, `auth`, `room`, `chat`, `voice`, `full`), attached to `djitsotsu_net`, with healthchecks and `.env.example` templates across the repo. | RabbitMQ container (Milestone 3) and LiveKit container (Milestone 6). |
| **Workspace Rules & CI** (`.agents/`, `.github/`) | Permanent engineering rules, templates, CI | `Done` | Permanent workspace rules in `.agents/rules/engineering-standards.md` + `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/STATUS.md`, `CONTRIBUTING.md`, PR/Issue templates, `.gitignore`, and `.github/workflows/ci.yml`. | CI will turn green once Milestone 1 resolves pre-existing lint, type-check, and test failures. |
| **Shared Core** (`core/`) | Shared lint/prettier/release tooling | `Stub` | `@djitsostu/prettier-config`, `.releaserc.json`, `tsconfig.base.json` (unused). | Fix `djitsostu` typo, connect services to shared tsconfig/prettier consistently, align `semantic-release` with monorepo structure. |

---

## 3. Automated Verification Baseline

Results of read-only checks executed during the audit (without modifying business logic):

| Package | Type-Check (`tsc`) | Build (`yarn build`) | Lint (`eslint` check) | Unit Tests (`yarn test`) |
|---|---|---|---|---|
| `contracts` | **PASS** (`index.ts`) | **PASS** (`yarn generate` deterministic) | N/A | N/A |
| `auth` | **FAIL** (1 pre-existing error in `test/app.e2e-spec.ts`; `src/` **PASS**) | **PASS** | **FAIL** (141 errors, 1 warning) | 0 tests (`--passWithNoTests`) |
| `gateway` | **PASS** | **PASS** | **FAIL** (91 errors, 4 warnings) | **FAIL** (2/2 suites failed) |
| `chat-service` | **PASS** | **PASS** | **FAIL** (75 errors, 8 warnings) | 0 tests (`--passWithNoTests`) |
| `room-service` | **PASS** | **PASS** | **PASS** (0 errors, 0 warnings) | **PASS** (3/3 suites, 8 tests) |
| `djitsotsu-web` | **PASS** | **PASS** | **FAIL** (12 errors, 0 warnings) | Not configured |

*\*Note: Fresh clones and CI now build cleanly without manual `protoc` setup because `contracts/auth/auth.generated.ts` and `contracts/core/core.generated.ts` are tracked in Git and verified for freshness by `.github/workflows/ci.yml`.*

---

## 4. Errors & Fixes Required (Prioritized)

### Critical

| # | Area | Exact File Path(s) | Issue Description | Suggested Fix |
|---|---|---|---|---|
| C1 | Security / Account Takeover | `gateway/src/modules/auth/auth.controller.ts` (L85-110), `djitsotsu-web/src/features/auth/model/use-auth.ts` (L91-114) | `POST /api/v1/auth/social-login` accepts unvalidated `@Body() dto: any` containing raw `email`, `provider`, and `providerId` directly from the client without verifying any Google token. Any attacker can hijack any user account knowing only their email. | Accept a Google OAuth `idToken` (or `accessToken`) from the client, verify it server-side via Google's `oauth2.tokeninfo` / `google-auth-library` in `gateway` or `auth`, and extract `email`, `sub`, and profile fields exclusively from the verified token payload. |
| C2 | ~~Proto / Type Mismatch~~ *(Resolved)* | `contracts/proto/auth/auth.proto`, `contracts/auth/auth.generated.ts`, `auth/src/modules/auth/auth.controller.ts`, `auth/src/modules/auth/auth.service.ts` | ~~`RegisterResponse.user_id` and `ValidateResponse.user_id` were `int32` and `validate` ran `parseInt(result.id)`.~~ **Resolved on `fix/contracts-proto-sync`:** changed `user_id` to `string`, regenerated contracts, removed `parseInt`, and aligned all consumers. | Resolved. |
| C3 | ~~Runtime Crash~~ *(Resolved)* | `chat-service/src/chat/chat.gateway.ts` | ~~Called PascalCase `this.authService.Validate(...)` via a manual duplicate interface.~~ **Resolved on `fix/contracts-proto-sync`:** replaced manual `AuthGrpcService` with generated `AuthServiceClient` + `AUTH_SERVICE_NAME` from `@contracts/auth/auth.generated` and switched to `this.authService.validate(...)`. | Resolved. |
| C4 | Security / Access Control Bypass | `chat-service/src/chat/chat.gateway.ts` (L70-75), `chat-service/src/chat/chat.service.ts` (L16-24) | `@SubscribeMessage('subscribeToRoom')` calls `addUserToRoom(payload.roomId, client.data.userId)` with zero authorization check, letting any user self-grant permanent access to any room in Cassandra. | Remove self-service writes to `room_members`. Delegate channel membership/permission verification to `room-service` via gRPC `CoreService.checkPermission` (with short-lived Redis cache invalidated via Message Broker events). |
| C5 | Broken Session Refresh | `auth/src/modules/auth/auth.controller.ts` (L56, L89, L118), `auth/src/modules/auth/auth.service.ts` (L74, L204-208, L299) | `refreshTokens` deletes **all** user sessions when `session.ip !== ip || session.userAgent !== userAgent`. However, `verifyOtp` saves `0.0.0.0`/`Gateway`, `resetPassword` saves `127.0.0.1`/`Password Reset Device`, while `refresh` always passes `127.0.0.1`/`Unknown` — causing legitimate refresh calls to revoke all sessions. | Forward real client IP and User-Agent from `gateway` via gRPC `Metadata` on every auth call, and store/compare normalized metadata (or relax strict IP equality to avoid breaking mobile/NAT users). |
| C6 | ~~Broken Fresh Clones & CI~~ *(Resolved)* | `contracts/.gitignore`, `contracts/auth/auth.generated.ts`, `contracts/core/core.generated.ts`, `.github/workflows/ci.yml` | ~~Generated contracts were gitignored, breaking fresh clones and CI.~~ **Resolved on `fix/contracts-proto-sync`:** tracked generated `.generated.ts` files in Git and updated CI to verify freshness via `yarn generate` + `git diff`. | Resolved. |

### High

| # | Area | Exact File Path(s) | Issue Description | Suggested Fix |
|---|---|---|---|---|
| H1 | HTTP Error Handling | `gateway/src/modules/auth/auth.controller.ts` (L31-83, L112-135) | Only `socialLogin` checks `result.status !== 200`. Endpoints `register`, `login`, `verifyOtp`, `refresh`, and `resetPassword` return HTTP `200`/`201` even when `auth` returns `status: 400` or `401`, and drop the error message. | Map non-2xx gRPC responses to proper NestJS `HttpException`s (`BadRequestException`, `UnauthorizedException`) consistently across all Gateway controller methods (or use standard gRPC status codes + an exception filter). |
| H2 | ~~Runtime Startup Bug~~ *(Resolved)* | `room-service/package.json`, `room-service/src/database/prisma.service.ts`, `room-service/src/app.module.ts`, `room-service/src/main.ts` | ~~`room-service` did not install or load `dotenv` or `@nestjs/config`.~~ **Resolved on `fix/room-service-bootstrap`:** installed `@nestjs/config` + `dotenv`, registered global `ConfigModule`, injected `ConfigService` into `PrismaService` (fail-fast on missing `DATABASE_URL`) and `main.ts` (`ROOM_GRPC_URL`). | Resolved. |
| H3 | Frontend Auth Loop | `djitsotsu-web/src/features/auth/ui/LoginForm.tsx` (L13), `djitsotsu-web/src/entities/user/model/store.ts` | After login, `LoginForm` runs `window.location.href = '/'`, triggering a full browser reload that wipes the in-memory Zustand `useUserStore` (`isAuth: false`), immediately bouncing the user back to `/login`. | Use React Router's `useNavigate()` for post-login navigation AND implement a silent `/refresh` session bootstrap on app startup (with a loading gate) so page refreshes keep the user authenticated. |
| H4 | WebSocket Auth Race | `chat-service/src/chat/chat.gateway.ts` (L41-63) | `handleConnection` is `async`; Socket.IO dispatches incoming events (`sendMessage`, `getMessages`) before `handleConnection` finishes validating the JWT, leaving `client.data.userId` as `undefined`. | Move JWT validation into a Socket.IO connection middleware (`server.use(async (socket, next) => ...)`) in `afterInit` so unauthenticated sockets never enter the connected state. |
| H5 | OTP & Secret Hygiene | `auth/src/modules/auth/auth.service.ts` (L39, L78, L102-145, L200, L266), `auth/src/modules/auth/auth.controller.ts` (L78) | (1) Uses `Math.random()` instead of `crypto.randomInt()` for OTP generation; (2) Login OTP and password reset share the same Redis key `otp:<email>`; (3) No brute-force attempt limit on OTP codes; (4) Plaintext JWTs, refresh tokens, and OTP codes are written to logs. | Use `crypto.randomInt(100000, 1000000)`, namespace Redis keys (`otp:login:<id>`, `otp:reset:<email>`), enforce max 5 attempts per code, and remove all token/OTP log statements. |
| H6 | Inactive Rate Limiting | `gateway/src/app.module.ts` (L15-22), `gateway/src/core/config/env.validation.ts` (L6), `gateway/.env` | `ThrottlerModule` is imported but `ThrottlerGuard` is never bound as `APP_GUARD`, so rate limiting is inactive. Additionally, `@nestjs/throttler` v6 expects `ttl` in **milliseconds**, while `env.validation.ts` and `.env` set `THROTTLE_TTL=60` (60ms!). | Register `{ provide: APP_GUARD, useClass: ThrottlerGuard }` in `gateway/src/app.module.ts` and update default `THROTTLE_TTL` to `60000` (60s). |
| H7 | ~~Docker Infrastructure Mismatches~~ *(Resolved)* | `docker/docker-compose.yml`, `docker/postgres/init-databases.sql`, `docker/.env.example`, `README.md`, `docs/ARCHITECTURE.md` | ~~Created only `djitsotsu_db`, ignored Cassandra auth env vars, left `djitsostu_net` unused, lacked healthchecks & profiles.~~ **Resolved on `chore/docker-infra-and-env`:** added idempotent multi-DB Postgres init script, renamed & attached `djitsotsu_net`, added healthchecks, removed misleading Cassandra env vars (documenting local `AllowAllAuthenticator`), and added Compose profiles (`infra`, `auth`, `room`, `chat`, `voice`, `full`). | Resolved. |
| H8 | Swallowed Mail Errors | `auth/src/core/mail/mail.service.ts` (L38-44) | `sendOtpCode` catches SMTP failures and logs them without rethrowing, so `AuthService.register` / `sendOtp` return `{ success: true }` even when no email was delivered. | Rethrow the error in `MailService.sendOtpCode` so callers can handle failure and roll back or inform the user. |
| H9 | Dead HTTP Strategies Crash gRPC Service | `auth/src/app.module.ts` (L27), `auth/src/modules/auth/strategies/google.strategy.ts`, `auth/src/modules/auth/strategies/jwt.strategy.ts` | `auth` is a pure gRPC service (no HTTP server), yet registers Passport `GoogleStrategy` and `JwtStrategy`. `GoogleStrategy` calls `config.getOrThrow('GOOGLE_CLIENT_ID')`, crashing startup if unused OAuth callback env vars are absent. | Remove `PassportModule`, `GoogleStrategy`, and `JwtStrategy` from `auth` (or move OAuth verification to a dedicated `google-auth-library` service). |

### Medium

| # | Area | Exact File Path(s) | Issue Description | Suggested Fix |
|---|---|---|---|---|
| M1 | Broken Tests & Type-Check | `auth/test/app.e2e-spec.ts` (L5), `gateway/src/modules/auth/auth.controller.spec.ts`, `gateway/src/modules/health/health.controller.spec.ts`, `chat-service/test/app.e2e-spec.ts` | `auth/test/app.e2e-spec.ts` imports missing `AppModule` (failing `tsc --noEmit`). `gateway` Jest fails on `@contracts/*` alias resolution and missing DI mocks. `chat-service` e2e test hits unregistered `AppController`. | Add Jest `moduleNameMapper` for `@contracts/*`, mock controller dependencies in unit tests, and replace NestJS boilerplate e2e tests with actual gRPC/HTTP/WS smoke tests. |
| M2 | Hardcoded URLs & CORS *(Done for `room-service`)* | `gateway/src/main.ts` (L18), `gateway/src/modules/auth/auth.module.ts` (L15), `chat-service/src/app.module.ts` (L20), `auth/src/main.ts` (L14) | CORS origin (`http://localhost:5173`) and gRPC URLs (`0.0.0.0:50051`) are hardcoded in remaining services instead of reading from `ConfigService`, breaking containerized/multi-host deployments. (`room-service` now reads `ROOM_GRPC_URL` from `ConfigService`.) | Use `ClientsModule.registerAsync` + `ConfigService` for `AUTH_GRPC_URL`, `ROOM_GRPC_URL`, `GRPC_BIND_URL`, and `CORS_ORIGIN`. |
| M3 | Cookie Config Inconsistency | `gateway/src/modules/auth/auth.controller.ts` (L16-24, L95-103), `auth/src/modules/auth/auth.service.ts` (L233) | `setRefreshCookie` hardcodes `secure: false` and sets `maxAge` to 30 days, while `socialLogin` sets `secure: process.env.NODE_ENV === 'production'` and `auth` expires DB sessions after 7 days. | Consolidate cookie setting into one helper using `secure: process.env.NODE_ENV === 'production'` and a matching 7-day `maxAge` (configurable via env). |
| M4 | Frontend Env & User State Bugs | `djitsotsu-web/.env`, `djitsotsu-web/src/features/auth/model/use-auth.ts` (L59, L122), `djitsotsu-web/src/shared/api/base.ts` | `djitsotsu-web/.env` declares `VITE_API_URL` twice (second overwrites to `/api/v1/auth`, preventing non-auth routes), sets `VITE_SOCKET_URL` to Gateway `:3000` instead of Chat `:3002`, and `use-auth.ts` passes `result.user` (undefined from Gateway) to `setAuth`. | Keep `VITE_API_URL=http://localhost:3000/api/v1`, prefix auth requests with `/auth/...`, point `VITE_SOCKET_URL` to `:3002`, and add a `GET /api/v1/auth/me` (or return user payload) endpoint. |
| M5 | Bypassed & Mismatched DTO Validation | `gateway/src/modules/auth/auth.controller.ts` (L45, L52, L87), `gateway/src/modules/auth/dto/register.dto.ts`, `gateway/src/modules/auth/dto/password-reset.dto.ts`, `djitsotsu-web/src/features/auth/model/validation.ts` | `sendOtp`, `verifyOtp`, and `socialLogin` bypass existing DTOs (`SendOtpRequest`, `VerifyOtpRequest`, `SocialLoginDto`). Password length constraints conflict: RegisterDto (6–32), ResetPasswordDto (8–20), Frontend Zod (8–32). | Wire `SendOtpRequest`, `VerifyOtpRequest`, and a verified OAuth DTO into `AuthController`, fix the `src/...` import in `send-otp.request.ts`, and unify password rules (8–32 chars) across frontend and backend. |
| M6 | Cassandra Client Resilience | `chat-service/src/cassandra/cassandra.service.ts` (L14-60) | Connection errors are caught and swallowed, leaving `this.mapper` undefined (crashes on first socket event). Custom `CASSANDRA_PORT` is ignored, and `keyspace` is interpolated raw into CQL. | Fail fast (or retry with backoff) on startup connection failure, pass `protocolOptions: { port }`, and validate `keyspace` against `/^[a-zA-Z0-9_]+$/`. |
| M7 | ~~Incomplete Contracts Setup~~ *(Resolved)* | `contracts/package.json`, `contracts/proto/core/core.proto`, `contracts/index.ts`, `contracts/core/core.generated.ts` | ~~`yarn generate` ignored `core.proto`, `index.ts` was missing, and `core.proto` used camelCase fields.~~ **Resolved on `fix/contracts-proto-sync`:** standardized `core.proto` to `snake_case`, generated both `auth.proto` and `core.proto`, and added `contracts/index.ts` barrel export. | Resolved. |
| M8 | Incomplete Room Service *(Partially addressed)* | `room-service/prisma/schema.prisma`, `room-service/src/server/server.service.ts` | `CreateServer` is now refactored into `ServerService` with validation and gRPC error handling, but `CheckPermission` RPC is still missing and Prisma schema still lacks `ChannelType`, `Member`, `Role`, `Permission`, `Ban`, `UserProfile`, and migrations. | Expand Prisma schema + create initial migration, and implement `CheckPermission` plus core CRUD RPCs. |
| M9 | ~~Missing `.env.example` Files~~ *(Resolved)* | `docker/`, `auth/`, `gateway/`, `chat-service/`, `room-service/`, `djitsotsu-web/` | ~~No `.env.example` templates existed.~~ **Resolved on `chore/docker-infra-and-env`:** committed safe placeholder `.env.example` templates for `docker/`, `auth/`, `gateway/`, `chat-service/`, `room-service/`, and `djitsotsu-web/` aligned with local Compose ports and DB names. | Resolved. |
| M10 | User Enumeration | `auth/src/modules/auth/auth.service.ts` (L253-256) | `forgotPassword` returns `'User with this email does not exist'`, allowing attackers to enumerate registered emails. | Always return a generic response (`'If an account exists for that email, a code has been sent'`) regardless of whether the email is registered. |
| M11 | Lint Failures & Mutating Lint Script *(Scripts split repo-wide; `room-service` clean)* | `auth/`, `gateway/`, `chat-service/`, `djitsotsu-web/` | Read-only `lint` and mutating `lint:fix` scripts are now split across all 5 packages (`chore/docker-infra-and-env`), and `room-service` passes with 0 errors/0 warnings. Semantic ESLint violations remain in `auth/`, `gateway/`, `chat-service/`, and `djitsotsu-web/`. | Clean up remaining ESLint/Prettier violations per service in upcoming per-service fix branches. |

### Low

| # | Area | Exact File Path(s) | Issue Description | Suggested Fix |
|---|---|---|---|---|
| L1 | Project Name Typo (`djitsostu`) | `core/package.json`, `core/libs/prettier-config/package.json`, `auth/package.json`, `gateway/package.json`, `gateway/src/core/config/swagger.config.ts` | Package scope (`@djitsostu/*`), Swagger title, and DB user spell "Djitsotsu" as `djitsostu`. (Docker network renamed to `djitsotsu_net` on `chore/docker-infra-and-env`.) | Standardize naming to `djitsotsu` / `@djitsotsu/*` during a dedicated refactor PR. |
| L2 | Dead / Unused Code | `chat-service/src/app.controller.ts`, `chat-service/src/app.service.ts`, `auth/src/common/decorators/current-user.decorator.ts`, `core/tsconfig.base.json` | Boilerplate files are left in the repo without being imported or referenced. | Delete unused boilerplate or wire `core/tsconfig.base.json` properly across services. |
| L3 | ~~Lockfile & Version Pinning~~ *(Resolved)* | `room-service/package.json`, `room-service/yarn.lock` | ~~`package-lock.json` was committed alongside `yarn.lock` and Prisma packages were pinned loosely to `"7"`.~~ **Resolved on `fix/room-service-bootstrap`:** removed `package-lock.json` and pinned `@prisma/client`, `prisma`, and `@prisma/adapter-pg` to matching explicit caret versions (`^7.3.0`, Node 20 / CI compatible). | Resolved. |
| L4 | ~~Line Ending Drift (CRLF vs LF)~~ *(Resolved)* | `.gitattributes` (repository-wide) | ~~Mixed CRLF and LF line endings triggered Prettier lint noise across Linux/Windows contributors.~~ **Resolved on `chore/docker-infra-and-env`:** added root `.gitattributes` (`* text=auto eol=lf`) and renormalized tracked text files to LF. | Resolved. |

---

## 5. Roadmap to Target Architecture

### Milestone 1: Foundation & Critical Bug Fixes *(In Progress — Next Step: `fix/auth-security-sessions`)*
- **Next Up — `fix/auth-security-sessions` (`C1`, `C5`, `H5`, `H8`, `H9`, `M10`):** Add server-side Google OAuth verification, propagate real client IP/User-Agent via gRPC metadata for session refresh, harden OTP generation/namespacing/attempt limits & redact secret logs, rethrow SMTP failures, remove dead Passport HTTP strategies from `auth`, and eliminate `forgotPassword` user enumeration.
- **Completed (`fix/room-service-bootstrap`):** Resolved **H2**, **L3**, and `room-service` scope of **M2**, **M8**, **M9**, and **M11**.
- **Completed (`chore/docker-infra-and-env`):** Resolved **H7**, **M9**, **L4**, and the read-only `lint` / `lint:fix` script split across all packages (**M11**).
- **Completed (`fix/contracts-proto-sync`):** Resolved **C2**, **C3**, **C6**, and **M7**.
- **Remaining in Milestone 1:** Fix remaining Critical issues (**C1**, **C4**, **C5**), remaining High issues (**H1, H3–H6, H8–H9**), and remaining service tests / ESLint errors (**M1–M6, M8, M10, M11**) so CI runs fully green.

### Milestone 2: Core / Room Service & Gateway Integration
- Expand `room-service` Prisma schema: `Server`, `Channel` (with `ChannelType: TEXT | VOICE`), `Member`, `Role`, `Permission`, `Invite`, `Ban`, and `UserProfile`, with proper migrations.
- Expand `contracts/proto/core/core.proto` and generate typed TS contracts.
- Implement `ServerService`, `ChannelService`, `RoleService`, `PermissionService`, and `CoreService.CheckPermission`.
- Add Gateway REST modules (`ServersModule`, `ChannelsModule`, `UsersModule`) protected by a JWT Auth Guard calling `AuthService.validate`.

### Milestone 3: RabbitMQ Event Bus & Docker Compose Profiles
- Provision **RabbitMQ** in `docker/docker-compose.yml` and organize all Docker services under selective profiles (`infra`, `auth`, `room`, `chat`, `voice`, `full`).
- Define shared async event schemas in `contracts/events/` (single source of truth).
- Publish domain events from `room-service` (`member.banned`, `member.kicked`, `channel.deleted`, `role.updated`) and `auth` (`user.registered`).
- Consume events in `chat-service` to force-disconnect banned/kicked sockets and drop deleted channels.

### Milestone 4: Chat Service Hardening & Web Chat UI
- Switch `chat-service` access control to `CoreService.checkPermission` (gRPC) + Redis permission cache.
- Migrate Cassandra `messages` to the query-driven bucketed table `messages_by_channel` (`PRIMARY KEY ((channel_id, bucket_month), message_id) WITH CLUSTERING ORDER BY (message_id DESC)`) documented in `docs/ARCHITECTURE.md` (zero `ALLOW FILTERING`, zero unbounded partitions).
- Build core Discord-like UI in `djitsotsu-web`: Server rail, Channel list, real-time Message feed with cross-bucket pagination, and authenticated Socket.IO client.

### Milestone 5: Presence Service
- Create `presence-service/` (NestJS WebSocket + Redis).
- Track online/idle/dnd/offline states via heartbeats, `"Typing..."` indicators, custom activity (`"Playing..."`), and voice channel participant lists.
- Integrate presence indicators into `djitsotsu-web`.

### Milestone 6: Voice Service & LiveKit SFU
- Deploy **LiveKit** container in `docker/docker-compose.yml` under `voice` / `full` profiles (handling both SFU media forwarding and WebRTC signaling).
- Create `voice-service/` strictly scoped to `AuthService.validate` + `CoreService.checkPermission` gRPC checks, scoped LiveKit access token minting, LiveKit webhook/room event processing, and RabbitMQ kick/mute handling.
- Add LiveKit client integration (`livekit-client`) in `djitsotsu-web` for voice channel join/leave, mute/deafen, and speaking indicators.

### Milestone 7: Production Hardening & Observability
- Add Dockerfiles for all microservices + production Compose/Kubernetes manifests.
- Add structured JSON logging, OpenTelemetry tracing, Prometheus metrics, and unified health/readiness probes across all services.
- Expand automated integration & end-to-end test coverage across Gateway, gRPC, WebSocket, and broker flows.
