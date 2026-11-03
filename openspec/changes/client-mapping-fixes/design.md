# Design

## Context

Current state (see proposal.md for motivation): `Message.createdAt: Date` with no runtime conversion; `HttpSecurityInterceptor` returns `NEVER` on 401/403 without parsing `ProblemDetail`; single `Chat { id, name, participants }` does not match backend `ChatListItem`/`ChatDetails`; `TestPageComponent` constructs `EventSource` directly with no reconnect or typed events. Stack: Angular 19.1 standalone, PrimeNG 19, RxJS 7.8, native `EventSource`. Architecture rule: HTTP/SSE access in `src/app/service/**`, not components.

## Goals / Non-Goals

**Goals:**
- Make `createdAt` mapping explicit and Spec-compliant.
- Preserve `ProblemDetail` access via a typed `ErrorService` consumed by UI.
- Align chat DTOs with backend 1:1; carry additive `User.deleted`.
- Move SSE behind `SseService` with typed events and reconnect, neutral to payload.

**Non-Goals:**
- Backend Spec changes (SSE payload contract, auth Spec) — out of this change.
- New runtime dependencies (date libs, fetch-event-source libs).
- Global state management, repository layer, lazy loading.
- Auth/session Spec; chat UI layout Spec.
- Implementing `PUT /users`, `DELETE /users`, `GET /members` client operations.

## Decisions

### D1. `createdAt` as `string` + `DatePipe`

Type `Message.createdAt: string` (ISO 8601). No runtime conversion. Templates format via Angular `DatePipe`, which natively accepts ISO strings, numbers, and `Date`. Consumers needing `Date` call `new Date(msg.createdAt)` locally.

**Alternatives considered:**
- `Date` + explicit `map` pipe in service: adds per-call boilerplate; `Date` instances don't survive `JSON.parse` round-trips anyway, so every response needs a map step. Rejected: more code, same Spec compliance, no UX benefit.
- `dayjs`/`date-fns`: useful for relative time/calendar math. Current UI only displays timestamps. Rejected as over-dependency; revisit if relative-time UI is needed.
- `luxon`: heavyweight. Rejected.

### D2. `ProblemDetail` via `problemInterceptor` + `ErrorService` (Signal)

Introduce `ErrorService` exposing a `Signal<ProblemDetail | null>` (and an `Observable` mirror for non-signal consumers). A `problemInterceptor` (separate functional HTTP interceptor, ordered after `HttpSecurityInterceptor`) parses `HttpErrorResponse.error` into `ProblemDetail`, publishes to `ErrorService`, then re-throws the original `HttpErrorResponse` so existing subscribers still see the error. `HttpSecurityInterceptor` keeps its 401/403 redirect but publishes the `ProblemDetail` to `ErrorService` before redirecting and before returning `NEVER`.

UI:
- PrimeNG `MessageService` + `<p-toast>` in `AppComponent` for transient errors (500, network, unexpected).
- Inline field errors: forms subscribe to `ErrorService` and map `ProblemDetail.properties` field entries to control errors.
- Error pages (401/403/500) stay as route components.
- `ErrorService` always retains the latest `ProblemDetail` for diagnostics; components never read `HttpErrorResponse` directly.

**Alternatives considered:**
- Inline parsing in each component: violates Spec ("mapping layer SHALL preserve access"); duplicated logic. Rejected.
- Extending `HttpSecurityInterceptor` to do all parsing: conflates security redirects with error mapping. Rejected — separate interceptor with single responsibility.
- `BehaviorSubject` only (no Signal): Signals are the project's reactive primitive of choice for synchronous reads; `toSignal`/`computed` compose better with Angular 19 templates. Observable mirror kept for RxJS pipelines.

### D3. Chat DTO split 1:1 with backend

Replace `Chat` with:
- `ChatListItem { id, name, owner: User | null, createdAt: string }`
- `ChatDetails { id, name, owner: User | null, members: Array<User>, createdAt: string }`

`User { id, name, email, deleted?: boolean }` — `deleted` optional, treated `false` when absent. `Participant` removed; `Message.author` becomes `Ref<string, User>` (or `User` when populated). `Message.chat` stays `Ref<string, ChatDetails>` (or `ChatListItem` — see Open Question Q-D1).

`ChatService.list` returns `Slice<ChatListItem>`; `ChatService.details` returns `ChatDetails`. `Slice<E>` stays generic over the element type.

No shared base class — `owner`/`createdAt` overlap is small, and a base would couple the two DTOs unnecessarily. Reuse via composition not needed at this size.

**Alternatives considered:**
- Shared `ChatBase` with `id/name/owner/createdAt`: marginal DRY benefit, couples evolution. Rejected.
- Keep single `Chat` with optional `members`: loses compile-time guarantees that details carry members. Rejected.

### D4. `SseService` with native `EventSource` + RxJS

`SseService` exposes `subscribe(userId: string): Observable<SseEvent>`. Implementation:
- `fromEventPattern` wraps `EventSource` `onmessage`/`onerror`/`onopen`.
- Each `MessageEvent.data` is JSON-parsed; `@type` discriminator selects the union member. Unrecognized `@type` → `UnknownSseEvent`. JSON parse failure → `MalformedSseEvent` with raw `data`.
- `finalize` closes the `EventSource` on unsubscribe.
- Reconnect: on `error` event, close source, `timer` with exponential backoff (initial 1s, max 30s, max attempts 5), resubscribe. Exhausted attempts emit a terminal `SseReconnectExhausted` event and complete the observable.
- `DestroyRef`-aware usage: consumers pass `DestroyRef` or use `takeUntilDestroyed` in the component.

Configuration: backoff params in `environment.sse` (or constants). Not in `environment.ts` production stub beyond minimal defaults.

Components subscribe via `SseService.subscribe(userId)`; `TestPageComponent` migrates to this. No `EventSource` construction in components.

**Alternatives considered:**
- `@microsoft/fetch-event-source`: supports custom headers and POST. Identity is via `userId` query (backend Spec), not headers; no POST needed. Adds a dependency for no gain. Rejected.
- RxJS `fromEvent` directly on `EventSource`: `fromEvent` treats `EventSource` as an `EventTarget`; `onmessage` events are `MessageEvent`s but `error` handling and reconnect need custom logic anyway. `fromEventPattern` is more flexible for lifecycle control. Chose `fromEventPattern`.
- No reconnect (current behavior): Spec now requires reconnect. Rejected.

### D5. Interceptors ordering

`HttpSecurityInterceptor` (existing, security redirects) runs first. `problemInterceptor` (new, ProblemDetail parsing) runs after. Angular functional interceptors compose in registration order; `app.config.ts` will register `HttpSecurityInterceptor` then `problemInterceptor`. The security interceptor returns `NEVER` for 401/403; to let `problemInterceptor` still publish, `HttpSecurityInterceptor` will publish to `ErrorService` directly before redirect (it has access to the same singleton). `problemInterceptor` handles all other error statuses (400, 404, 500, network).

## Risks / Trade-offs

- **[Risk] `Message.createdAt: string` is a breaking type change for any consumer reading `.createdAt` as `Date`.** → Mitigation: audit consumers in the same change; only `Message` model + templates affected. Tests updated.
- **[Risk] `Participant` removal breaks any reference.** → Mitigation: `grep` shows `Participant` only in `model/chat.ts` and unused in UI; safe to remove. Tests updated.
- **[Risk] `ErrorService` Signal + Observable mirror adds two read paths.** → Mitigation: Signal is primary; Observable mirror is a thin `toObservable` for RxJS pipelines. Document in service docblock.
- **[Risk] `problemInterceptor` + `HttpSecurityInterceptor` both publishing to `ErrorService` could double-publish on 401/403.** → Mitigation: `HttpSecurityInterceptor` publishes and returns `NEVER`; the downstream `problemInterceptor` never sees the response. No double-publish. Document ordering invariant.
- **[Risk] SSE reconnect storms if backend is down.** → Mitigation: exponential backoff capped at 30s and 5 attempts; terminal event completes the observable; consumer can re-subscribe manually.
- **[Trade-off] `SseService` typed via `@type` discriminator assumes backend sends `@type`.** → Backend Spec doesn't define this yet. `SseService` treats missing `@type` as `UnknownSseEvent`; when backend Spec lands, the union narrows without changing `SseService` infrastructure.
- **[Trade-off] No date library.** → If relative time ("5 min ago") is needed later, add `date-fns` or `dayjs` in a separate change.

## Migration Plan

1. Implement models (`User`, `ChatListItem`, `ChatDetails`, `Message.createdAt: string`); remove `Participant`.
2. Update `ChatService` return types and any runtime mapping.
3. Add `ErrorService` + `ProblemDetail` model + `problemInterceptor`; update `HttpSecurityInterceptor` to publish before redirect.
4. Add `SseService`; migrate `TestPageComponent` to consume it.
5. Wire `ErrorService` to PrimeNG `MessageService`/`<p-toast>` in `AppComponent`.
6. Update tests (`*.spec.ts`, `fakes.ts`) for new models, ProblemDetail parsing, SseService reconnect/typing.
7. `npm run build` + `npm test -- --watch=false --browsers=ChromeHeadless` pass.

Rollback: revert the change commit; no backend migration needed; no persisted state affected.

## Accepted Decisions (resolved Open Questions)

- **Q-D1 — `Ref` only, no union**: `Message.chat: Ref<string, ChatDetails>` and `Message.author: Ref<string, User>` stay id-only, matching the backend `Message { chat: ChatRef, author: UserRef }` shape (`messages/.../core/model/Message.kt:11-17`). A `Ref<string, User> | User` union was considered and rejected: backend Spec does not define an embedded form, so the union would be an invented client-side contract (violates the `No invented contracts` requirement). If a future backend Spec adds embedded expansion, a later change will widen the type with Spec basis.
- **Q-D2 — Constants in `sse.service.ts`**: SSE reconnect parameters (initial delay 1s, max delay 30s, max attempts 5) live as constants in `sse.service.ts`, not in `environment.ts`. Move to environment only if ops needs tuning without rebuild.
- **Q-D3 — Per-event transient toast, cap 3**: `AppComponent` subscribes to `ErrorService` and emits one PrimeNG toast per published `ProblemDetail`, capped at 3 simultaneous toasts. Each toast is transient (~5s, PrimeNG default lifetime). `ErrorService` retains the latest `ProblemDetail` for error pages and diagnostics. Rejected alternative: single sticky toast showing only the latest error — loses visibility into earlier failures.