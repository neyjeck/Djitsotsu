# Contributing to Djitsotsu

Thank you for contributing to **Djitsotsu**! To keep this long-term microservices codebase clean, reviewable, and releasable, all contributors follow the branching model, commit conventions, and Pull Request rules below.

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

## 3. Pull Request Rules

1. **Target `dev`** for all task branches. Only release PRs target `main` (from `dev`).
2. **Keep PRs focused:** One task/issue per branch. Do not mix unrelated refactors or multiple features in a single PR.
3. **Fill out the PR template** completely, including linked issues and how you tested the change.
4. **Pass all CI checks:** Type-check, build, lint, and tests must succeed before merging.
5. **Update living docs:** When adding services, endpoints, schemas, or resolving tracked issues, update `docs/STATUS.md` (and `docs/ARCHITECTURE.md` if architecture changes) in the same PR.
6. **Zero leaked secrets:** Never commit `.env` files, API keys, passwords, or private keys. Always update `.env.example` when adding new environment variables.
7. **Merge strategy:** Use **Squash and merge** for task branches into `dev` to keep `dev` history clean, and **Merge commit** (no squash) from `dev` into `main` to preserve release history.

---

## 4. Local Verification Before Opening a PR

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

## 5. Recommended GitHub Branch Protection Rules

Repository maintainers should configure branch protection on GitHub for `main` and `dev`:

- **`main`:** Require Pull Request before merging (only from `dev`), require CI status checks to pass, disallow force-pushes and branch deletion.
- **`dev`:** Require Pull Request before merging, require CI status checks to pass, require branches to be up to date, disallow force-pushes and branch deletion.
