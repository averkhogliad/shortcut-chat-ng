# Design

## Context

Current state (see proposal.md for motivation): `ChatViewPageComponent` (`src/app/pages/chat-page/chat-view-page/chat-view-page.component.ts:40-91`) injects `ChatPageComponent` directly (line 56), renders `randomMessage()` placeholder (line 52, 93-99), has an empty `sendMessage` (line 88-90), and has commented-out message pagination (lines 67-76). `MessagePublished` events are handled only in `TestPageComponent` via direct `EventSource` (lines 91-97). Backend `MessageService.listForChat` returns newest-first (`OrderByIdDesc`, `messages/.../core/service/MessageService.kt:37-41`); current `TestPageComponent` reverses pages for oldest-top display. Depends on `client-mapping-fixes` for `ChatDetails`, `Message.createdAt: string`, `SseService`, `ErrorService`.

## Goals / Non-Goals

**Goals:**
- Production chat view: open by route, load details, load paginated messages, send messages, receive `MessagePublished` via `SseService`.
- Remove parent coupling and `randomMessage()` placeholder.

**Non-Goals:**
- Chat list page, create chat, TestPage removal — separate change `chat-list-create`.
- Chat UI layout polish, theming, accessibility audit.
- Shared store extraction (list/messages logic dedup) — follow-up refactor.
- Backend changes; SSE payload contract (pending backend Spec).

## Decisions

### D1. Decouple from parent; route binding only

`ChatViewPageComponent` reads `chatId` from `@Input()` (route binding via `withComponentInputBinding()`, already enabled). Remove the `private readonly parent: ChatPageComponent` constructor param and the `this.parent.chatId = chatId` line. The parent `<router-outlet>` continues to host the view; no other coupling needed.

**Alternatives considered:**
- Shared service for parent-child communication: premature; route binding is sufficient. Rejected.
- Query param instead of path param: backend uses path `{id}`; keep path. Rejected.

### D2. State: local signals, no global store

State in `ChatViewPageComponent`:
- `details = signal<ChatDetails | null>(null)`.
- `messages = signal<Array<Message>>([])`.
- `loadingMessages = signal(false)`.
- `hasMoreMessages = signal(false)`.
- `messageText = signal('')`.
- private `lastMessageToken: string | null | undefined`.

Load pipeline: on `chatId` change (via `toObservable(chatId)` or `BehaviorSubject`), reset `messages` to `[]`, `lastMessageToken` to `undefined`, request `details` and first messages page in parallel.

Pagination: "load more" calls `chatService.messages(chatId, lastMessageToken)`, reverses the page, prepends to `messages`. `hasMoreMessages` derived from presence of `Slice.next`.

**Alternatives considered:**
- `BehaviorSubject` + `switchMap` (current style): valid; mix with signals via `toSignal` is fine. Will use `toObservable(effect)` or a `BehaviorSubject` for `chatId` to drive the `switchMap` pipeline.
- Global `ChatStore`: architecture rule prohibits without a task requiring it. Rejected.

### D3. Message ordering and pagination direction

Backend `MessageService.listForChat` returns newest-first (`OrderByIdDesc`). Each page's `Slice.next` is the last (smallest-id) element's id. UI displays oldest-top → newest-bottom, so each page is reversed (`res.data.reverse()`) before render. First page: newest messages at bottom. "Load more" fetches older messages (`lastId` = smallest id so far), reverses, prepends at top.

Scroll position: when prepending older messages, preserve the current scroll viewport (virtual scroll `CdkVirtualScrollViewport.scrollToIndex` after update). Edge case noted in risks.

**Alternatives considered:**
- Display newest-at-top (no reverse): conventional chat UI is newest-at-bottom. Rejected.
- Backend-side oldest-first: would require backend change; out of scope. Rejected.

### D4. Send message flow

`sendMessage(text: string)`:
1. Guard: if `text.trim()` is empty, return (no call).
2. Call `chatService.sendMessage(chatId, text)`.
3. On success: append returned `Message` to `messages` (at bottom), clear `messageText`.
4. On error: keep `messageText`, let `problemInterceptor` (from `client-mapping-fixes`) publish `ProblemDetail` to `ErrorService`; component does not inline-parse.

Optimistic UI: NOT in scope for this change — append on success only. Optimistic append with rollback on error is a follow-up if latency is noticeable.

**Alternatives considered:**
- Optimistic append + rollback: adds complexity; defer. Rejected for this change.
- Disable input while pending: reasonable; will disable send button while `sendMessage` subscription is active via a `sending` signal.

### D5. SSE subscription

Inject `SseService`. In constructor (or `ngOnInit`), call `sseService.subscribe(principalId)` and pipe:
- `takeUntilDestroyed(this.destroyRef)`.
- filter for `MessagePublished` events where `event.chat.id === currentChatId`.
- dedup by `message.id` against `messages()`.
- append via `messages.update(arr => [...arr, message])`.

`currentChatId` read from a signal (set by the `@Input` setter). `principalId` from `SecurityService.current()`.

No direct `EventSource` construction in the component (architecture rule; `SseService` owns it).

**Alternatives considered:**
- Subscribe per-chat on demand (open EventSource only when viewing a chat): `SseService` already manages one EventSource per `subscribe(userId)` call; component subscribes once on init. If `SseService` becomes a shared singleton stream, this changes — but for now each subscriber gets its own EventSource. Acceptable.
- Polling: rejected (backend provides SSE).

### D6. Error handling

All backend errors flow through `problemInterceptor` (from `client-mapping-fixes`) → `ErrorService`. `ChatViewPageComponent` does not catch `HttpErrorResponse` directly. For `sendMessage` failure, the component keeps `messageText` (so user can retry) and lets `ErrorService` show the toast. For `details`/`messages` load failure, `ErrorService` shows the toast; the component shows empty state (no crash).

## Risks / Trade-offs

- **[Risk] `client-mapping-fixes` not yet applied.** → Mitigation: this change's tasks assume those artifacts exist; apply `client-mapping-fixes` first.
- **[Risk] Virtual scroll scroll-position jump when prepending older messages.** → Mitigation: after prepend, call `viewport.scrollToIndex(previousFirstIndex + addedCount)` to preserve viewport. Test this scenario.
- **[Risk] SSE `MessagePublished` payload shape not in backend Spec.** → Mitigation: `SseService` is neutral; component narrows via `@type` and `chat.id`. Label as observed behavior, not contract. If backend changes payload, only component filter adapts.
- **[Risk] `chatId` from route binding is `string | undefined` before navigation completes.** → Mitigation: guard with `filter(it => it !== undefined)` in the load pipeline.
- **[Trade-off] No optimistic send.** → User sees round-trip latency; acceptable for now; follow-up if needed.
- **[Trade-off] One `SseService` subscription per component instance.** → If user navigates between chats, subscription closes and reopens (DestroyRef). Acceptable; reconnect logic lives in `SseService`.

## Migration Plan

1. Apply `client-mapping-fixes` first (prerequisite).
2. Rewrite `ChatViewPageComponent`: remove parent injection, add signals, load `details` + messages, implement `sendMessage`, wire `SseService` `MessagePublished`, remove `randomMessage()`.
3. Update `chat-view-page.component.html`: render details name, message list with `DatePipe`, message input + send button, "load more" control.
4. Update `chat-view-page.component.spec.ts`: cover open, pagination, send success/failure, SSE append/dedup/filter.
5. Update `src/testing/fakes.ts`: ensure `FakeSseService` emits typed events; `FakeChatService` returns paginated messages.
6. `npm run build` + `npm test -- --watch=false --browsers=ChromeHeadless` pass.

Rollback: revert the change commit; no backend migration; no persisted state affected.

## Open Questions

None. (Q-D1 owner-add and Q-D2 message ordering were resolved in the original `chat-list-view-create` design and carry over: backend does not auto-add requester; messages are newest-first — see Resolved section below for the carry-over record.)

## Resolved (carry-over from `chat-list-view-create`)

- **Backend `POST /chats` does not auto-add requester; owner is `null` with `// TODO`.** Not directly relevant to this change (no create-chat here), but informs `chat-list-create`.
- **Messages are newest-first (`OrderByIdDesc`).** Drives D3: reverse each page, prepend older on "load more".