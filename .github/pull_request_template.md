## Summary

<!-- Describe what this PR changes and why. Keep it concise and focused on a single task. -->

## Linked Issue

<!-- Use GitHub closing keywords when applicable (e.g., Closes #12, Refs #15). -->
- Closes #

## Affected Services / Areas

- [ ] `gateway` (API Gateway / BFF)
- [ ] `auth` (Auth Service)
- [ ] `room-service` (Core / Room Service)
- [ ] `chat-service` (Chat Service)
- [ ] `presence-service` (Presence Service)
- [ ] `voice-service` (Voice Service — LiveKit tokens & webhooks)
- [ ] `livekit` / Media Server (SFU + WebRTC signaling)
- [ ] `rabbitmq` (Message Broker)
- [ ] `djitsotsu-web` (Web Frontend)
- [ ] `contracts` (Protobuf / Shared Types)
- [ ] `docker` / Infrastructure
- [ ] `docs` / `.github` / Tooling

## Type of Change

- [ ] `feat`: New feature
- [ ] `fix`: Bug fix
- [ ] `refactor`: Code refactoring (no behavior change)
- [ ] `docs`: Documentation update
- [ ] `test`: Adding or updating tests
- [ ] `chore` / `ci` / `build`: Tooling, dependencies, or CI change
- [ ] Breaking change (describe migration steps below)

## How Has This Been Tested?

<!-- Describe the tests/checks you ran and any manual verification steps. -->

- [ ] Type-check passes (`tsc --noEmit` / `tsc -b --noEmit`)
- [ ] Lint passes without errors
- [ ] Build succeeds (`yarn build`)
- [ ] Unit / integration tests pass (`yarn test`)
- [ ] Verified locally against Docker infrastructure (if applicable)

## Checklist

- [ ] PR targets the `dev` branch (or `main` for a release PR from `dev`)
- [ ] Commits follow [Conventional Commits](../CONTRIBUTING.md#2-commit-message-convention)
- [ ] Updated `docs/STATUS.md` / `docs/ARCHITECTURE.md` if architecture or tracked issues changed
- [ ] No `.env` files, credentials, or secrets are included in this PR
- [ ] Added/updated `.env.example` if new environment variables were introduced
