# Plan: Tooling & Operational Baseline

**Status:** Proposed, not yet implemented.
**Type:** Implementation plan (not a Spec — describes project tooling and operational setup, not system behavior).
**Owner:** frontend.
**Depends on:** none (independent of `client-mapping-fixes` and `chat-list-view-create`).

## Motivation

Audit (`/.agents/context/frontend.md`) surfaced operational gaps that block reproducible builds, CI, and production deployment:

- `@angular/cdk` imported directly across components but not declared in `package.json` — build relies on PrimeNG's peer-dependency resolution; fragile.
- No lint, formatter, standalone typecheck, e2e, or CI — quality gates are manual.
- `environment.ts` production config concatenates `'/'` with service paths, producing `//users/...`, `//chats`, `//messages`, `//subscribe`; production reverse proxy not specified.
- Node.js version not fixed (`engines` and `.nvmrc` absent); local Node v26.4.0 is arbitrary.
- `README.md` is stale Angular CLI boilerplate; references `ng e2e` target that does not exist.

## Scope

In scope:
- Pin undeclared dependency (`@angular/cdk`).
- Add lint + format + typecheck commands.
- Add `.nvmrc` and `engines` in `package.json`.
- Define production `environment.ts` strategy (reverse proxy or absolute URLs) and document it.
- Refresh `README.md` to reflect actual commands and architecture.
- Add a minimal CI workflow (lint + typecheck + build + test) for GitVerse Actions.

Out of scope:
- E2E framework introduction (Protractor is dead; Playwright/Cypress is a separate decision and change).
- Coverage tooling (Karma coverage config) — separate change if needed.
- Visual regression / a11y automation.
- Backend CORS changes (operational backend concern).

## Tasks

### 1. Pin `@angular/cdk`

- [ ] 1.1 Check installed `@angular/cdk` version in `node_modules` and the Angular major (19). Add `@angular/cdk` to `package.json` `dependencies` with the matching version range (e.g. `^19.1.4`). Verify `npm ci` still resolves and `npm run build` passes.
- [ ] 1.2 Run `npm install` to update `package-lock.json`. Verify `npm run build` and `npm test -- --watch=false --browsers=ChromeHeadless` pass.

### 2. Node.js pin

- [ ] 2.1 Add `.nvmrc` at repo root with the Node version currently used and verified (e.g. `26.4.0` or the latest LTS the team standardizes on — confirm with team). Verify `nvm use` works.
- [ ] 2.2 Add `engines.node` to `package.json` matching `.nvmrc` (e.g. `">=26.4.0"` or exact). Verify `npm ci` warns or errors on mismatched Node.

### 3. Lint + format + typecheck

- [ ] 3.1 Choose lint: Angular ESLint (`angular-eslint` schematic) — already the community standard for Angular 19. Run `ng add @angular-eslint/schematics` (or manual install if schematic mutates too much). Verify `ng lint` runs and reports zero errors on current code (or a documented baseline of warnings).
- [ ] 3.2 Add formatter: Prettier with `@angular/cdk` prettier integration or standalone `prettier`. Add `.prettierrc` matching `.editorconfig` single-quote preference. Add `npm run format` and `npm run format:check`. Verify `npm run format:check` passes after one-time format pass.
- [ ] 3.3 Add `npm run typecheck` script: `tsc --noEmit -p tsconfig.app.json` (and `tsconfig.spec.json` if separate). Verify it passes on current code.
- [ ] 3.4 Document lint/format/typecheck commands in `README.md` and `AGENTS.md` verification section. Verify commands run as documented.

### 4. Production environment strategy

- [ ] 4.1 Decide production base URL strategy. Two options:
  - **A. Reverse proxy**: production serves the Angular bundle and proxies `/users`, `/chats`, `/messages`, `/subscribe` to backend services. `environment.ts` uses relative paths (`/users`, etc.) without leading `//`.
  - **B. Absolute URLs**: `environment.ts` carries full backend URLs per environment; no proxy.
  - Default recommendation: **A (reverse proxy)** — simpler CORS, single origin, aligns with `environment.development.ts` pattern if dev proxy is added.
- [ ] 4.2 Fix `environment.ts` to remove the `//` concatenation bug under the chosen strategy. Verify `ng build --configuration production` produces a bundle whose `environment.services.*` values are valid URLs or relative paths (no `//users/...`).
- [ ] 4.3 If strategy A: add or document the reverse proxy config (nginx/Caddy/dev proxy in `angular.json` for `ng serve`). Verify `ng serve --configuration production` reaches backend endpoints (smoke check; full runtime test out of scope for this plan).
- [ ] 4.4 Document the production environment strategy in `README.md` and `.agents/context/frontend.md`. Verify documentation matches the chosen `environment.ts` shape.

### 5. CI workflow (GitVerse Actions)

- [ ] 5.1 Add `.gitverse/workflows/ci.yml` (or the repo's workflow directory convention) with jobs:
  - `install`: `npm ci` on pinned Node from `.nvmrc`.
  - `lint`: `npm run lint`.
  - `typecheck`: `npm run typecheck`.
  - `build`: `npm run build`.
  - `test`: `npm test -- --watch=false --browsers=ChromeHeadless`.
- [ ] 5.2 Trigger on pull request and push to main. Verify the workflow runs green on a sample PR (or dry-run locally if GitVerse Actions UI is unavailable).
- [ ] 5.3 Cache `node_modules` and `~/.npm` in CI for speed. Verify a second run uses the cache.

### 6. README refresh

- [ ] 6.1 Rewrite `README.md`: real commands (`npm run build`, `npm test` with headless flags, `npm run lint`, `npm run typecheck`, `npm run format`), project structure summary referencing `.agents/context/frontend.md`, production strategy summary. Remove `ng e2e` reference. Verify every command in `README.md` runs as documented.

## Risks / Trade-offs

- **[Risk] `@angular/cdk` pinning changes resolved versions.** → Mitigation: pin to the currently installed version; `package-lock.json` already locks it transitively.
- **[Risk] ESLint introduction surfaces many warnings on legacy code.** → Mitigation: establish a baseline file (`eslint-baseline.json`) or `// eslint-disable` for existing issues; new code must pass. Document the baseline.
- **[Risk] Reverse proxy strategy requires infra config outside this repo.** → Mitigation: document the required proxy rules; dev proxy in `angular.json` unblocks local dev.
- **[Trade-off] No e2e in this plan.** → Protractor is gone; introducing Playwright/Cypress is a separate decision (tooling choice + spec). Deferred.
- **[Trade-off] No coverage.** → Karma coverage config is small but out of scope here; add in a follow-up if quality gates need it.

## Open Questions

- **Q-P1**: Node version — pin to current `26.4.0` or standardize on latest LTS (e.g. `22.x`)? Default: pin current `26.4.0` to avoid surprise; switch LTS in a separate decision.
- **Q-P2**: Production strategy A (reverse proxy) vs B (absolute URLs) — confirm with team/ops. Default: A.
- **Q-P3**: ESLint baseline — strict (fix all legacy warnings now) or baseline (allow existing, enforce on new)? Default: baseline to unblock CI.

## Verification (overall)

- [ ] `npm ci` reproducible on pinned Node.
- [ ] `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`, `npm test -- --watch=false --browsers=ChromeHeadless` all pass locally.
- [ ] CI workflow runs green on a sample PR.
- [ ] `environment.ts` produces valid URLs/paths under production build.
- [ ] `README.md` commands match reality.
- [ ] `@angular/cdk` declared in `package.json`.