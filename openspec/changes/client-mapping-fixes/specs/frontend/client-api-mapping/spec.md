# Spec Delta

## MODIFIED Requirements

### Requirement: Separate chat representations

The client SHALL use separate representations for chat list and chat details, matching the backend `chats` model. The client SHALL NOT use a single shared `Chat` type for both list and details.

- `ChatListItem` SHALL expose `id`, `name`, `owner: User | null`, `createdAt: string` (ISO 8601).
- `ChatDetails` SHALL expose `id`, `name`, `owner: User | null`, `members: Array<User>`, `createdAt: string` (ISO 8601).
- `User` SHALL expose `id`, `name`, `email`, and an optional `deleted: boolean` (additive, from backend change `2026-11-03-deleted-user-behavior`). When `deleted` is absent, the client SHALL treat the user as active.
- The client SHALL NOT carry a `participants` field on either chat representation.
- The previous `Participant` model SHALL be removed. Member and author references SHALL use `User` or `Ref<string, User>`.

#### Scenario: Chat list and details

- **WHEN** the client maps a chat list item or chat details response
- **THEN** it SHALL map only fields confirmed by the backend contract and SHALL not assume a shared `participants` field.

#### Scenario: Chat list item mapping

- **WHEN** the client maps a `GET /chats` response element
- **THEN** it SHALL produce a `ChatListItem` with `id`, `name`, `owner`, `createdAt` and no `members` field.

#### Scenario: Chat details mapping

- **WHEN** the client maps a `GET /chats/{id}` response
- **THEN** it SHALL produce a `ChatDetails` with `id`, `name`, `owner`, `members`, `createdAt`.

#### Scenario: Deleted user marker

- **WHEN** a `User` object in `ChatDetails.members`, `ChatDetails.owner`, or `ChatListItem.owner` arrives with `deleted: true`
- **THEN** the client SHALL preserve the `deleted` flag on the mapped `User`.
- **AND** **WHEN** the `deleted` field is absent
- **THEN** the client SHALL treat the user as active (`deleted` not set or `false`).

### Requirement: Explicit message date mapping

The client SHALL make the mapping of message `createdAt` explicit. `Message.createdAt` SHALL be typed as `string` (ISO 8601) and the client SHALL NOT perform implicit runtime conversion from a JSON string to `Date`. Display formatting SHALL use Angular `DatePipe` at the template level. If a consumer needs a `Date` instance for business logic, the consumer SHALL construct it explicitly at the point of use.

#### Scenario: Message response

- **WHEN** the client receives a message with `createdAt`
- **THEN** `Message.createdAt` SHALL remain the server-provided ISO 8601 string with no runtime conversion.

#### Scenario: Display formatting

- **WHEN** a template displays `Message.createdAt`
- **THEN** it SHALL format the value through `DatePipe` (e.g. `{{ message.createdAt | date:'short' }}`).

#### Scenario: Business logic consumption

- **WHEN** a consumer needs a `Date` instance from `Message.createdAt`
- **THEN** the consumer SHALL construct it explicitly via `new Date(message.createdAt)` at the point of use.

### Requirement: Error contract

The client SHALL treat `ProblemDetail` as the canonical server error format. The client mapping layer SHALL parse `HttpErrorResponse.error` as a typed `ProblemDetail` (`type`, `title`, `status`, `detail`, `instance`, `properties`) and SHALL preserve consumer access to the parsed `ProblemDetail` via an `ErrorService` exposed as an `Observable`/`Signal`. UI behavior (toasts, inline field errors, error pages) SHALL consume the `ErrorService` and SHALL NOT inline-parse `HttpErrorResponse` in components.

The 401/403 redirect behavior of the security interceptor SHALL be preserved, but the interceptor SHALL route the parsed `ProblemDetail` through the `ErrorService` before redirecting. The interceptor SHALL NOT return `NEVER` without first publishing the error.

#### Scenario: Server error

- **WHEN** a backend request fails with a client-visible error
- **THEN** the mapping layer SHALL parse the response body as `ProblemDetail` and publish it to the `ErrorService`.

#### Scenario: 401 response

- **WHEN** the client receives a 401 response
- **THEN** the interceptor SHALL publish the parsed `ProblemDetail` to the `ErrorService` and SHALL clear the security principal and redirect to the 401 error page.

#### Scenario: 403 response

- **WHEN** the client receives a 403 response
- **THEN** the interceptor SHALL publish the parsed `ProblemDetail` to the `ErrorService` and SHALL redirect to the 403 error page.

#### Scenario: 400 validation error

- **WHEN** the client receives a 400 response whose `ProblemDetail.properties` contains field errors
- **THEN** the `ErrorService` SHALL expose the `ProblemDetail` such that forms can render inline field errors from `properties`.

#### Scenario: UI consumption

- **WHEN** a component needs to display an error
- **THEN** it SHALL subscribe to the `ErrorService` and SHALL NOT access `HttpErrorResponse` directly.

## ADDED Requirements

### Requirement: SSE client infrastructure

The client SHALL provide an `SseService` in `src/app/service/**` that wraps the native `EventSource` API and exposes server-sent events as a typed RxJS `Observable`. SSE payload structure, event names, event ordering, and delivery guarantees remain pending the backend Spec or a separate integration Spec; the `SseService` contract SHALL be neutral to payload shape and assume only the `@type` discriminator.

#### Scenario: Subscribe to notifications

- **WHEN** a component subscribes to the `SseService` with a user id
- **THEN** the service SHALL open an `EventSource` to `GET /subscribe?userId=...` using the `userId` query parameter and SHALL emit parsed events on the returned `Observable`.

#### Scenario: Components do not construct EventSource

- **WHEN** a component needs server-sent events
- **THEN** it SHALL subscribe to the `SseService` observable and SHALL NOT construct `EventSource` directly. `TestPageComponent` SHALL be migrated to consume `SseService`.

### Requirement: SSE reconnect strategy

The `SseService` SHALL wrap the `EventSource` lifecycle with RxJS `fromEventPattern` and SHALL close the source on unsubscribe via `finalize`. The `SseService` SHALL attempt reconnect with exponential backoff (initial delay, max delay, max attempts) when the source emits an `error` event or the browser auto-reconnect is insufficient.

#### Scenario: Unsubscribe closes the source

- **WHEN** the consumer unsubscribes or the component's `DestroyRef` fires
- **THEN** the `SseService` SHALL close the underlying `EventSource`.

#### Scenario: Reconnect on error

- **WHEN** the `EventSource` emits an `error` event
- **THEN** the `SseService` SHALL close the source and attempt reconnect with exponential backoff up to the configured maximum attempts.

### Requirement: SSE typed events

The `SseService` SHALL expose typed events via a discriminated union keyed by `@type`. Unrecognized `@type` values SHALL surface as a typed `UnknownSseEvent` rather than being silently ignored. Malformed JSON SHALL surface as a typed `MalformedSseEvent` with the raw payload for diagnostics, not a silent `console.warn`.

#### Scenario: Typed event dispatch

- **WHEN** an event arrives with a recognized `@type`
- **THEN** the `SseService` SHALL emit it as the matching member of the discriminated union.

#### Scenario: Unknown event type

- **WHEN** an event arrives with an unrecognized `@type`
- **THEN** the `SseService` SHALL emit an `UnknownSseEvent` carrying the raw payload.

#### Scenario: Malformed JSON

- **WHEN** an event arrives with a body that fails JSON parsing
- **THEN** the `SseService` SHALL emit a `MalformedSseEvent` with the raw payload and SHALL NOT throw.

### Requirement: Out-of-scope backend endpoints

The following backend endpoints SHALL be out of scope for the Angular client and SHALL NOT be implemented as client operations: `PUT /users/{id}`, `DELETE /users/{id}`, `GET /members?chatId=...`. The client Spec SHALL NOT declare these as planned operations. If a future change requires any of them, that change SHALL add an explicit client operation mapping.

#### Scenario: No client operation for out-of-scope endpoints

- **WHEN** the client service interfaces are inspected
- **THEN** no operation SHALL map to `PUT /users/{id}`, `DELETE /users/{id}`, or `GET /members`.