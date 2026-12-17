# ClientNg

Frontend of `shortcut-chat`: Angular 21 standalone application (Angular CLI 21.2.33).

Sources of truth:

- agent instructions — [`AGENTS.md`](AGENTS.md);
- current frontend map — [`.agents/context/frontend.md`](.agents/context/frontend.md);
- client mapping of the server contract — [`openspec/specs/frontend/client-api-mapping/spec.md`](openspec/specs/frontend/client-api-mapping/spec.md);
- canonical server REST/SSE contract — [`../backend/openspec/specs/system/rest-api/spec.md`](../backend/openspec/specs/system/rest-api/spec.md).

## Requirements

- Node.js `26.15.0` (latest LTS) — pinned by [`.nvmrc`](.nvmrc) and `engines.node` in `package.json`.
- npm `12.x` (`12.0.2` in the verified environment).

`engine-strict` is advisory: the repository has no `.npmrc` override, so npm keeps its default `false`. Installing on a different Node.js version prints an `EBADENGINE` warning but does not block the install.

Node.js `26.15.0` is within Angular 21's documented support matrix (`^20.19.0 || ^22.12.0 || >=24.0.0`). The pin is intentional for this project; changing it is a separate decision, not an incidental change.

## Install

```bash
npm ci
```

`npm ci` installs exactly the versions from `package-lock.json`. Use it before running any quality gate: the formatter and linter are installed from the lockfile.

## Development server

```bash
npm run serve
```

Open `http://localhost:4200/`. The application reloads on source changes. Development service URLs are absolute `localhost` addresses from `src/environments/environment.development.ts`; the repository has no dev-server proxy configuration.

## Build

```bash
npm run build
```

Runs `ng build` with the default production configuration (`@angular/build:application`) and writes the bundle to `dist/client-ng/browser`. The production build is warning-free: the initial bundle is `431.12 kB` raw / `116.27 kB` transfer. Page routes are lazy-loaded via `loadComponent` (`/` stays eager), PrimeNG uses a selective Aura preset (`@primeuix/themes/aura/base` plus the component tokens in use), and the shell is native Tailwind markup.

Production budgets in `angular.json` are unchanged: initial `maximumWarning` `500kB`, `maximumError` `1MB`; `anyComponentStyle` `4kB` warning / `8kB` error. The approved conditional budget increase was not needed because the final initial bundle is below the `500kB` warning threshold with `68.88 kB` (`13.78%`) headroom.

## Tests

Single-run unit tests:

```bash
npm test
```

Runs `ng test` with the `@angular/build:unit-test` builder and Vitest on jsdom (`watch: false` in `angular.json`, so the command exits after one run). The suite contains 68 tests in 16 files and currently passes in full. End-to-end tests are not configured in this project.

## Quality gates

| Command                | What it does                                                                                                                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm run lint`         | `ng lint` via `eslint.config.js` (ESLint 10 flat config, `angular-eslint`). Fails on errors; 59 warn-level baseline findings are documented in the config, and the current result is 0 errors / 55 warnings. `no-debugger` stays an error. |
| `npm run typecheck`    | `tsc --noEmit` for `tsconfig.app.json` and `tsconfig.spec.json`.                                                                                                                                                                           |
| `npm run format`       | Prettier write mode over changed files only (`scripts/format-changed.mjs`).                                                                                                                                                                |
| `npm run format:check` | Prettier check mode over changed files only; exits non-zero when a changed file is not formatted.                                                                                                                                          |

Formatting scope is the changed-file set, not the repository. The helper resolves the base ref in this order: `FORMAT_BASE` environment variable, CI event base SHA, local fallback `main`. It computes `git merge-base` with `HEAD`, takes tracked changed files (`--diff-filter=ACMR`) plus untracked files on local runs, keeps supported extensions, and calls Prettier with `--ignore-unknown`; `package-lock.json` and build output are ignored by `.prettierignore`. An unresolvable base ref fails the check instead of passing silently. A mass reformat is not performed.

Dependency audit is not a CI gate. `npm audit` reports one residual high-severity advisory, `tar <=8.0.1`, which cannot be fixed within the Angular 21 stack (`pacote` and `node-gyp` require tar 7); it is tracked as a separate follow-up. The t5 overrides closed the 18 moderate findings.

Local example (PowerShell):

```powershell
$env:FORMAT_BASE='main'; npm run format:check
```

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) — workflow `CI`, one job `quality` (`Quality`) on `ubuntu-latest`. Triggers: `pull_request` and `push` to `main`. Steps run in this order: Checkout, Setup Node (`node-version-file: .nvmrc`, npm cache), Install dependencies (`npm ci`), Lint (`npm run lint`), Typecheck (`npm run typecheck`), Check formatting of changed files (`npm run format:check`, base from the pull-request base SHA or the push `before` SHA), Build (`npm run build`), Test (`npm test`). Every gate is fail-fast: no `continue-on-error`, no `|| true`, no unconditional skip.

Remote workflow status is confirmed by the user after the branch is pushed; the repository only guarantees the local commands above.

## Production build and reverse proxy (strategy A)

`src/environments/environment.ts` sets all four `services.*` bases to `''`. The existing URL builders therefore produce single-slash paths — `/users...`, `/chats...`, `/messages...`, `/subscribe?...` — with no leading `//` and no duplicated segment. The production environment declares no absolute service hosts; one external reverse proxy in front of the static bundle terminates the public origin.

Reverse-proxy rules (documented only; no nginx, Caddy, or Angular dev-proxy configuration is committed):

- serve `dist/client-ng/browser` as static assets and fall back to `index.html` for client-side routes;
- route `/users` to the users backend, `/chats` to the chats backend, `/messages` to the messages backend;
- route `/subscribe` to the notifications service as a streaming response — disable response buffering so SSE events arrive immediately;
- keep the single-slash path form; do not add a prefix or a trailing slash that would duplicate a segment.

Acceptance of this configuration is static: source plus `dist/client-ng/browser/main-*.js` inspection. No runtime proxy smoke test was performed. `src/environments/environment.development.ts` and `environment.security.header` stay unchanged.

## Additional resources

- [Angular CLI overview and command reference](https://angular.dev/tools/cli)
- Project verification procedure — [`.agents/procedures/verification.md`](.agents/procedures/verification.md)
- Development conventions — [`.agents/rules/development/conventions.md`](.agents/rules/development/conventions.md)
