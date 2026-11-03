# Proposal

## Why

Client API Mapping Spec violations and contract gaps surfaced during the implementation-vs-spec audit: `Message.createdAt` has no explicit mapping, `ProblemDetail` access is not preserved in the client mapping, the single `Chat` model does not reflect the backend's `ChatListItem`/`ChatDetails` split, and SSE handling lives in a component with no service boundary, typed events, or reconnect strategy. The unimplemented backend endpoints (`PUT /users/{id}`, `DELETE /users/{id}`, `GET /members`) are not in client scope but are not declared as such.

## What Changes

- **R1 — Explicit `createdAt` mapping**: type `Message.createdAt` as `string` (ISO 8601) instead of `Date`; declare the absence of runtime conversion as the explicit mapping. Use Angular `DatePipe` in templates for display.
- **R2 — `ProblemDetail` access in mapping layer**: introduce a `problemInterceptor` (or extend the security interceptor) that parses `HttpErrorResponse.error` as a typed `ProblemDetail` and routes it to an `ErrorService`; preserve `ProblemDetail` access for consumers. UI presentation (PrimeNG Toast, inline field errors, error pages) is part of this change.
- **Q1 — Split chat representations**: replace the single `Chat { id, name, participants }` model with `ChatListItem { id, name, owner, createdAt }` and `ChatDetails { id, name, owner, members, createdAt }` matching the backend `chats` model 1:1. `User` gains an optional `deleted` boolean (additive, from backend change `2026-11-03-deleted-user-behavior`). `Participant` is removed; member/author references use `User` or `Ref`.
- **Q2 — Out-of-scope backend endpoints**: declare `PUT /users/{id}`, `DELETE /users/{id}`, and `GET /members` as out of scope for the Angular client in the Client API Mapping Spec.
- **Q3 — SSE client infrastructure**: introduce `SseService` in `src/app/service/**` wrapping native `EventSource` with RxJS `fromEventPattern`, reconnect with exponential backoff, typed `SseEvent<T>` via `@type` discriminated union, and lifecycle closure via `DestroyRef`/`finalize`. Remove SSE logic from `TestPageComponent`. SSE payload structure, event names, ordering, and delivery guarantees remain pending backend Spec and are NOT declared as contract by this change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend/client-api-mapping`: modify requirements for message date mapping, error contract handling, chat representation split, and SSE client infrastructure; declare out-of-scope endpoints.

## Impact

- **Code**: `src/app/model/chat.ts`, `src/app/model/user.ts`, `src/app/service/chat.service.ts`, `src/app/service/auth.service.ts`, `src/app/http/HttpSecurityInterceptor.ts`, `src/app/pages/test-page/test-page.component.ts`, new `src/app/service/sse.service.ts`, new `src/app/service/error.service.ts`, new `src/app/model/problem-detail.ts`. Components consuming `Chat` and `Participant` are affected (`ChatPageComponent`, `ChatViewPageComponent`, `TestPageComponent`).
- **Dependencies**: no new runtime libraries. Native `EventSource`, Angular `DatePipe`, PrimeNG `MessageService`/`Toast` already in stack.
- **APIs**: no backend contract changes; client aligns with existing backend `chats` model and `2026-11-03-deleted-user-behavior`.
- **Tests**: behavioral specs in `src/app/**/*.spec.ts` updated for new models, ProblemDetail parsing, SseService retry/typing. `src/testing/fakes.ts` extended with `FakeEventSource` reconnect support and ProblemDetail factories.
- **Breaking (internal)**: `Chat`, `Participant`, and `Message.createdAt: Date` types removed; consumers updated in the same change.