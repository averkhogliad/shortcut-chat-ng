# Tasks

## 1. Models

- [ ] 1.1 Update `src/app/model/user.ts`: add optional `deleted?: boolean` to `User`. Verify `tsc --noEmit` (via `npm run build`) passes.
- [ ] 1.2 Replace `src/app/model/chat.ts` `Chat` + `Participant` with `ChatListItem { id, name, owner: User | null, createdAt: string }` and `ChatDetails { id, name, owner: User | null, members: Array<User>, createdAt: string }`. Update `Message`: `chat: Ref<string, ChatDetails>`, `author: Ref<string, User>`, `createdAt: string` (was `Date`). Remove `Participant`. Verify `npm run build` compiles after all consumer updates land in this group.
- [ ] 1.3 Update `src/testing/fakes.ts` factories to produce `ChatListItem`, `ChatDetails`, `User` (with optional `deleted`), and `Message` with `createdAt: string`. Verify `npm test -- --watch=false --browsers=ChromeHeadless` passes for existing specs that reference these factories.

## 2. ChatService

- [ ] 2.1 Update `src/app/service/chat.service.ts`: `list` returns `Observable<Slice<ChatListItem>>`, `details` returns `Observable<ChatDetails>`, `messages` returns `Observable<Slice<Message>>`. Keep `lastId` cursor and `X-User-Id` header behavior. Verify `chat.service.spec.ts` updated and passing.
- [ ] 2.2 Update `ChatPageComponent` and `ChatViewPageComponent` to consume `ChatListItem`/`ChatDetails` instead of `Chat`. Verify `*.spec.ts` for these components pass.

## 3. ProblemDetail + ErrorService

- [ ] 3.1 Create `src/app/model/problem-detail.ts` with `ProblemDetail { type?, title?, status?, detail?, instance?, properties?: Record<string, unknown> }`. Verify `npm run build` compiles.
- [ ] 3.2 Create `src/app/service/error.service.ts` with `ErrorService` interface + `ErrorServiceImpl` exposing a `Signal<ProblemDetail | null>` (primary) and an `Observable<ProblemDetail | null>` mirror via `toObservable`. Register `ERROR_SERVICE` token in `src/app/app.config.ts`. Verify `error.service.spec.ts` covers publish/read and Signal/Observable mirror consistency.
- [ ] 3.3 Add `problemInterceptor` functional HTTP interceptor in `src/app/http/problem-interceptor.ts` that parses `HttpErrorResponse.error` as `ProblemDetail`, publishes to `ErrorService`, and re-throws the original error. Register after `HttpSecurityInterceptor` in `app.config.ts`. Verify `problem-interceptor.spec.ts` covers 400/404/500/network paths and that `ErrorService` receives the parsed `ProblemDetail`.
- [ ] 3.4 Update `src/app/http/HttpSecurityInterceptor.ts`: on 401/403, parse and publish `ProblemDetail` to `ErrorService` before clearing principal and redirecting; keep returning `NEVER` after publish. Verify `HttpSecurityInterceptor.spec.ts` updated to assert `ErrorService` received the `ProblemDetail` and redirect occurred.

## 4. UI error consumption

- [ ] 4.1 Add PrimeNG `<p-toast>` to `AppComponent` template and register `MessageService` in `app.config.ts`. Subscribe `AppComponent` to `ErrorService` and emit transient toasts for non-401/403 errors (cap 3 simultaneous). Verify `app.component.spec.ts` covers toast emission on a published `ProblemDetail`.
- [ ] 4.2 Wire inline field errors: any form consuming a 400 `ProblemDetail.properties` (start with `LoginPageComponent` if applicable) subscribes to `ErrorService` and maps field entries to control errors. Verify form spec asserts inline error rendering.

## 5. SseService

- [ ] 5.1 Create `src/app/service/sse.service.ts` with `SseService.subscribe(userId: string): Observable<SseEvent>`. Implement `fromEventPattern` wrapping `EventSource`, `finalize` to close, JSON parse with `@type` discriminator → `SseEvent` union (`UnknownSseEvent`, `MalformedSseEvent`, recognized types). Register `SSE_SERVICE` token in `app.config.ts`. Verify `sse.service.spec.ts` covers subscribe, typed dispatch, unknown type, malformed JSON, unsubscribe closes source (using `FakeEventSource` extended in `fakes.ts`).
- [ ] 5.2 Implement reconnect with exponential backoff (initial 1s, max 30s, max 5 attempts) on `error` event; emit terminal `SseReconnectExhausted` and complete. Use RxJS `retry`/`timer`/`finalize`. Verify `sse.service.spec.ts` covers reconnect sequence and exhaustion using `FakeTimer`/`fakeAsync`.
- [ ] 5.3 Migrate `TestPageComponent` to consume `SseService.subscribe(...)`; remove direct `EventSource` construction. Verify `test-page.component.spec.ts` passes with `FakeSseService` in `fakes.ts`.

## 6. Integration verification

- [ ] 6.1 Run `npm run build` and confirm it passes with no new warnings beyond pre-existing ones.
- [ ] 6.2 Run `npm test -- --watch=false --browsers=ChromeHeadless` and confirm all specs pass; no skipped specs related to this change.
- [ ] 6.3 Grep for residual `Participant`, `Chat ` (non-list/details), `createdAt: Date`, direct `new EventSource` in `src/app/**` (excluding `fakes.ts`); confirm zero matches.

## Workflow follow-up

- Archive the change after review and verification.
- Sync delta spec into `openspec/specs/frontend/client-api-mapping/spec.md` (via `openspec sync` or archive).