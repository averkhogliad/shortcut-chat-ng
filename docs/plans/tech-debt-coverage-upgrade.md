# Plan: Tech Debt — Test Coverage & Dependency Upgrades

**Status:** Proposed, not yet implemented.
**Type:** Implementation plan (not a Spec — describes project tooling and maintenance, not system behavior).
**Owner:** frontend.
**Depends on:**
- `client-mapping-fixes`, `chat-view-page`, `chat-list-create` — apply first (code shape changes; tests written against new code, not the old).
- `docs/plans/tooling-baseline.md` — apply first or in parallel (`@angular/cdk` pin, Node pin, lint/typecheck/CI make upgrades and coverage enforceable).

## Motivation

- Test coverage is behavioral but partial: 61 specs cover header, login, guards, interceptor, services, chat list, chat view, `/test`. No coverage measurement exists (Karma coverage not configured), so gaps are invisible and unenforceable. Several areas have no dedicated specs (security service/directives/data, models, pagination, error pages beyond smoke).
- Dependencies are on Angular 19.1 (Nov 2025-era) with no upgrade path recorded. Angular releases a major every ~6 months; staying multiple majors behind compounds migration cost. Karma is deprecated as a test runner; Angular's recommended path is migrating to Vitest or Jest.
- `karma-coverage` is installed but unused — evidence of intended-but-abandoned coverage setup.

## Current dependency baseline (2026-11-03)

| Package | Current | Note |
|---|---|---|
| `@angular/*` | `19.1.x` | latest major today: v22 |
| `@angular/cli`, `@angular-devkit/build-angular` | `19.1.7` | |
| `primeng`, `@primeng/themes` | `19.0.6` | PrimeNG majors track Angular majors |
| `primeicons` | `7.0.0` | |
| `rxjs` | `7.8.x` | |
| `typescript` | `5.7.2` | follows Angular's supported range |
| `zone.js` | `0.15.x` | |
| `tailwindcss` (+ `@tailwindcss/postcss`, `tailwindcss-primeui`) | `4.0.x` | |
| `karma` stack | `6.4.x` + jasmine `5.5` | Karma deprecated |
| `@angular/cdk` | not declared (transitive) | pinned by `tooling-baseline.md` |

## Scope

In scope:
- Coverage measurement: configure and enforce.
- Full functional test coverage: close every gap in components/services/guards/interceptors/directives/models.
- Test runner migration: Karma → Vitest (or Jest) if the Angular version supports it natively; otherwise defer to the version that does.
- Dependency upgrades: all `package.json` dependencies to latest supported majors, via `ng update` chains.
- Upgrade verification: build, tests, smoke run.

Out of scope:
- E2E framework introduction (separate decision; see `tooling-baseline.md`).
- Visual regression, a11y automation.
- Backend upgrades.
- Angular zoneless migration — follow-up decision after the major upgrade (v22 makes zoneless stable; adopting it is a separate plan).

## Part 1 — Test coverage

### 1.1 Coverage measurement

- [ ] 1.1.1 Enable Karma coverage (short-term): add `coverage` options to `angular.json` test target (`codeCoverage` reporters: text-summary, html, lcov). Add `npm run test:coverage` script. Verify: `npm run test:coverage` prints a per-file coverage summary.
- [ ] 1.1.2 Record the baseline number (statements/branches/functions/lines) in this file. Verify: baseline documented below in "Coverage ledger".
- [ ] 1.1.3 Add `coverage` enforcement: `npm run test:coverage` plus a threshold check (start at the baseline minus 2%, raise as gaps close). Verify: a deliberately removed test fails the threshold check.

### 1.2 Coverage gaps — production code (audit-driven)

Areas with no dedicated specs today (verify each with the coverage report from 1.1.1, not assumptions):

- [ ] 1.2.1 `src/app/security/security.service.ts` — `Principal` lifecycle: `current`, `observe`, `authenticate`, `clear` (BehaviorSubject semantics, replay). Verify: spec asserts current/observe emissions and authenticate→clear sequence.
- [ ] 1.2.2 `src/app/security/data.ts`, `src/app/security/directives.ts` — `Principal` shape; `IsAnonymous`, `HasAuthority`, structural directives render/hide correctly per principal state. Note: `HasAuthority` currently compares array with string (known defect from audit) — spec should document current behavior; fixing is a separate task (see 1.4).
- [ ] 1.2.3 `src/app/security/filters.ts` — guards beyond `IsAuthorized`: `IsAnonymous`, `HasAuthority` routing outcomes (allow/deny/redirect) per principal state.
- [ ] 1.2.4 `src/app/model/**` — `Ref` constructor branches (Ref / Identified with id / Identified without id → throws / raw id), `Identified` normalization, `Slice`/`Page` shapes. Verify: spec asserts `Ref` branch outcomes including the throw case.
- [ ] 1.2.5 `src/app/pages/home-page`, `error401/403/404/500` — render smoke specs (component creates, template shows expected content). Verify: specs pass; error pages assert their status text.
- [ ] 1.2.6 `src/app/app.component` — header, principal display, logout flow (post-`chat-list-create`, logout navigates and clears principal). Verify: spec asserts logout calls `signOut` and navigates.
- [ ] 1.2.7 `src/environments/**` — no logic; cover indirectly via services. Skip dedicated specs; record the decision in the ledger.

### 1.3 Coverage gaps — features delivered by the three changes

- [ ] 1.3.1 `SseService` edge paths: reconnect exhaustion terminal event, backoff timing (fakeAsync), `UnknownSseEvent`/`MalformedSseEvent` dispatch. Verify: existing `sse.service.spec.ts` still passes; add missing edge cases until coverage ≥ threshold.
- [ ] 1.3.2 `problemInterceptor` + `ErrorService`: all status paths (400 properties field errors, 404, 500, network), 401/403 publish-before-redirect invariant. Verify: interceptor specs assert publish-then-redirect ordering.
- [ ] 1.3.3 Create-chat dialog: email not-found inline error, member removal, dedup paths in list (SSE-before-HTTP race). Verify: spec covers the race case.
- [ ] 1.3.4 Re-run coverage; update the ledger; raise the threshold to the new level.

### 1.4 Known defects to encode or fix while covering

- [ ] 1.4.1 `HasAuthority` compares `authorities` array with a string (always false; roles always `[]` from `authorizeByEmail`). Decide: fix the comparison (and a role source) or spec the current behavior as a documented gap. Default: spec the current behavior with a TODO, keep the fix in the auth/session change (auth Spec pending backend — see roadmap).
- [ ] 1.4.2 `authorizeByEmail` creates a user on ANY `findByEmail` error (network ≠ not-found). Cover current behavior in a spec with a TODO; fix belongs to the auth/session change.

## Part 2 — Dependency upgrades

### 2.1 Angular chain upgrade

- [ ] 2.1.1 `npx ng update @angular/core@20 @angular/cli@20` → build + full test suite green → commit. Verify: `npm run build` and `npm test -- --watch=false --browsers=ChromeHeadless` pass.
- [ ] 2.1.2 `npx ng update @angular/core@21 @angular/cli@21` → build + tests green → commit. Same verification.
- [ ] 2.1.3 `npx ng update @angular/core@22 @angular/cli@22` (latest major today) → build + tests green → commit. Same verification.
- [ ] 2.1.4 Each hop: fix deprecation warnings surfaced by `ng update` before proceeding to the next major (do not stack majors in one commit). Verify: `ng build` emits no NEW deprecation warnings after each hop (record remaining ones in the ledger).

### 2.2 Test runner migration (timing tied to Angular version)

- [ ] 2.2.1 On the first major whose `ng test` natively supports Vitest (check Angular docs per hop; v21+ direction): migrate `ng test` to the built-in Vitest builder, drop the Karma stack (`karma`, `karma-*`, `@types/jasmine`, `jasmine-core`). If none of the hops support it natively, migrate to `@angular/build:unit-test`/Vitest via its official guide on the last hop. Verify: all existing specs run and pass under the new runner; headless CI command updated in README and CI workflow.
- [ ] 2.2.2 Port coverage config to the new runner (`test:coverage` script keeps working). Verify: coverage ledger numbers still comparable.

### 2.3 PrimeNG + UI stack

- [ ] 2.3.1 `npx ng update primeng@latest` (or per-major to match the Angular major — PrimeNG majors track Angular). Verify: build passes; manual smoke: `/chat` renders list, dialog opens, toasts display (PrimeNG breaking changes surface at runtime, not compile time — smoke is mandatory).
- [ ] 2.3.2 `@primeng/themes`, `primeicons`, `tailwindcss`, `tailwindcss-primeui`, `@tailwindcss/postcss`, `postcss` → latest compatible; update Aura theme registration if the API changed. Verify: build + visual smoke of the main pages.
- [ ] 2.3.3 `@angular/cdk` → version matching the Angular major (keep it explicitly pinned per `tooling-baseline.md`). Verify: virtual scroll on list + view still works.

### 2.4 Core libs

- [ ] 2.4.1 `typescript` → the max version supported by the target Angular major (`ng update` handles it). Verify: `tsc --noEmit` via `npm run typecheck` passes.
- [ ] 2.4.2 `rxjs` → latest supported by the Angular major (Angular pins its own RxJS floor; stay within it). Verify: build + tests pass; no RxJS deprecation warnings in the console.
- [ ] 2.4.3 `zone.js` → the version required by the Angular major; keep as-is (zoneless is a separate plan). Verify: build + tests pass.
- [ ] 2.4.4 `tslib` → latest. Verify: build passes.

### 2.5 Lockfile hygiene

- [ ] 2.5.1 After all upgrades: `npm audit` review; `npm ci` from a clean clone on the pinned Node (see `tooling-baseline.md`); `package-lock.json` committed with no unrelated churn. Verify: CI green on a clean checkout.

## Part 3 — Final verification

- [ ] 3.1 `npm run build`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run test:coverage` all pass locally; coverage ≥ final threshold recorded in the ledger.
- [ ] 3.2 CI workflow green on a PR branch.
- [ ] 3.3 Smoke run: `ng serve` against dev backends; login → chat list → open chat → send message → create chat all work manually; PrimeNG visual breakage check.
- [ ] 3.4 Update `.agents/context/frontend.md` stack section (new versions, runner, coverage number) and `README.md` commands if the test command changed.

## Risks / Trade-offs

- **[Risk] Major-stacked upgrades break silently at runtime (PrimeNG).** → Mitigation: one major per commit, build + full tests + manual smoke after each hop; never stack majors.
- **[Risk] Test-runner migration rewrites spec boilerplate.** → Mitigation: Jasmine→Vitest keeps describe/it/expect API mostly intact; migrate once, not per-major; do it on the major with native support.
- **[Risk] Coverage threshold blocks unrelated work.** → Mitigation: start at baseline−2%, raise in small steps; threshold check is a warning in CI until the final level is reached.
- **[Risk] Upgrade races with the three changes mid-application.** → Mitigation: apply order fixed — changes first, upgrades after. Rebase conflicts are on the upgrade branch, not the feature branches.
- **[Trade-off] `HasAuthority`/`authorizeByEmail` defects are covered, not fixed here.** → The fixes need auth Spec decisions (role source, error taxonomy) pending backend; specing current behavior keeps coverage honest without inventing contract.

## Accepted Decisions (resolved Open Questions)

- **Q-T1 — Final coverage target: 80% statements, 70% branches.** Start the threshold at baseline−2%, raise in small steps to the final level; threshold check is a CI warning until the final level is reached.
- **Q-T2 — Vitest over Jest** if the Angular major supports both. Rationale: Angular's official direction, faster watch mode; migrate once, on the major with native support.
- **Q-T3 — Zoneless adoption is out of scope.** The upgrade lands zone.js required by the target Angular major; a zoneless migration is a separate plan after the upgrade settles.

## Coverage ledger

| Date | Statements | Branches | Functions | Lines | Threshold |
|---|---|---|---|---|---|
| _(1.1.2)_ | TBD | TBD | TBD | TBD | baseline−2% |