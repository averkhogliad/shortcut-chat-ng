# Design

## Context

Current state (see proposal.md for motivation): `ChatPageComponent` (`src/app/pages/chat-page/chat-page.component.ts:33-87`) keeps `chats: Signal<Array<Chat> | undefined>` (undefined before first response), applies `delay(500)` in `loadNextPortion` (line 66), uses `tokens$` + accumulator pipeline. `ChatService.create` throws `Not implemented` (`chat.service.ts:58-66`). `TestPageComponent` duplicates list/SSE logic with hardcoded `USER_ID`/`CHAT_ID` and direct `EventSource`. Backend facts (verified): `ChatController.create` passes only `ChatRequest` body (no `X-User-Id` use); `ChatConverter.toEntity` merges `chat.members` only and does not set `owner` (`ChatListItem.owner` is `null // TODO`); chat list is ordered by `id` ascending (`findByMembersContainsOrderById`). Depends on `client-mapping-fixes` for `ChatListItem`, `ChatDetails`, `SseService`, `ErrorService`; co-applied with `chat-view-page` (TestPage removal assumes production view page works).

## Goals / Non-Goals

**Goals:**
- Production chat list: empty-array init, `Slice.next` pagination, skeleton loading, no artificial delay.
- Create-chat modal flow against `POST /chats` with member email search.
- SSE `ChatCreated` appends with dedup.
- Remove `TestPageComponent` and `/test` route.

**Non-Goals:**
- Chat view page (messages/send/`MessagePublished`) — `chat-view-page` change.
- Shared store extraction — follow-up refactor.
- Backend owner assignment (backend `// TODO`) — backend concern.
- SSE payload contract (pending backend Spec).

## Decisions

### D1. List state: signals, drop the accumulator pipeline

Replace the `tokens$`/`switchMap`/accumulator pipeline with straightforward signal state:
- `chats = signal<Array<ChatListItem>>([])`.
- `loading = signal(false)`.
- `hasMore = signal(false)`.
- private `lastToken: string | null = null`.

`loadFirst()` on init: `chatService.list()`, write `data` to `chats`, set `lastToken`/`hasMore` from `next`. `loadNext()`: `chatService.list(lastToken)`, concat `data` to `chats`. Remove `delay(500)`. The `chats` signal starts at `[]` — no `undefined` state.

**Alternatives considered:**
- Keep `BehaviorSubject` pipeline: harder to reason about, `undefined`-prone. Rejected.
- Global `ChatStore`: architecture rule prohibits without a task requiring it. Rejected.

### D2. Create-chat: `CreateChatDialogComponent` modal

New standalone component in `src/app/pages/chat-page/create-chat-dialog/`. PrimeNG `Dialog` (`pDialog`), controlled by `[(visible)]` binding from `ChatPageComponent`.

Form:
- `name: string` — PrimeNG `InputText`, required.
- `members: Array<User>` — starts with the current principal (from `SecurityService`); "add member" input performs `UserService.findByEmail(email)`; found user appended to `members`; not-found surfaces an inline "user not found" message. Members removable via chip/button.
- Validation: submit disabled when `name.trim()` empty or `members.length < 1`.

Submit → `ChatService.create({ name, members: members.map(m => new Ref(m.id)) })`. Success: emit the returned `ChatDetails` via `Output` to `ChatPageComponent` (prepends to `chats`, closes dialog). Error: `problemInterceptor` (from `client-mapping-fixes`) publishes `ProblemDetail` to `ErrorService`; dialog stays open, input preserved.

Backend does not auto-add the requester (verified: `ChatController.create` ignores `X-User-Id` for membership), so the default principal-in-members is required for the user to see their own chat in `GET /chats` (which filters by `findByMembersContains`).

**Alternatives considered:**
- Separate route `/chat/new`: modal is lighter, keeps context. Rejected.
- Free-text UUID entry: bad UX. Rejected.
- Not defaulting self into members: user would create a chat they cannot see. Rejected.

### D3. `ChatService.create` implementation

```ts
create(name: string, members: Array<Ref<string, User>>): Observable<ChatDetails>
```
`POST /chats` with body `{ name, members: members.map(m => ({ id: m.id })) }`; `X-User-Id` header from security principal (consistent with other chat operations even though backend create currently ignores it); return `Observable<ChatDetails>`. Note: `ChatRequest` on backend is `{ name, members: Collection<UserRef> }` — body shape matches.

**Alternatives considered:**
- Accept a raw `ChatDetails`-ish object: a typed narrow signature (name + refs) prevents sending server-derived fields. Chose the narrow signature.

### D4. SSE `ChatCreated` wiring

`ChatPageComponent` injects `SseService` + `SecurityService`; in constructor subscribes `sseService.subscribe(principalId)` piped through `takeUntilDestroyed(destroyRef)`; filter `ChatCreated` events; dedup by `id` against `chats()`; append via `chats.update`.

Note: `ChatCreated` event arrives also for the user's own creation (outbox event) — dedup by `id` covers the overlap with the D2 prepend: if the SSE event lands before the HTTP response, the HTTP prepend must also dedup (prepend only if `id` not already present).

**Alternatives considered:**
- Skip SSE in list, rely on HTTP response only: other users' chats would not appear live. Rejected.

### D5. TestPage removal

Delete `src/app/pages/test-page/` (ts/html/scss/spec), remove the `/test` route and import from `app.routes.ts`. `login` redirect (`authorizeByEmail` success → `/test` in `LoginPageComponent`/`AuthServiceImpl` flow) must be updated to `/chat` — verify with grep for `'/test'` across `src/app/**`. Clean `fakes.ts` of `TestPage`-only helpers.

### D6. Loading indicator

PrimeNG `Skeleton` rows while `loading()` is true (already imported in `ChatPageComponent`). After the first page, "load more" shows a small inline spinner or disabled state; no full-list skeleton on subsequent pages.

## Risks / Trade-offs

- **[Risk] `client-mapping-fixes` / `chat-view-page` not yet applied.** → Mitigation: apply order fixed — `client-mapping-fixes` → `chat-view-page` → `chat-list-create` (TestPage removal last).
- **[Risk] Login flow redirects to `/test`.** → Mitigation: D5 includes grep + update to `/chat`; covered by tasks.
- **[Risk] `ChatCreated` SSE race with HTTP create response (double entry).** → Mitigation: dedup by `id` on both paths (SSE append and HTTP prepend). Test both orders.
- **[Risk] `UserService.findByEmail` errors surface raw.** → Mitigation: inline "user not found" in the dialog; other errors go through `ErrorService`.
- **[Risk] SSE `ChatCreated` payload shape not in backend Spec.** → Mitigation: `SseService` neutral; component narrows via `@type`. Label as observed behavior.
- **[Trade-off] Modal vs route for create.]** Modal chosen; URL not shareable — acceptable for a short flow.
- **[Trade-off] Members search is by exact email only (no fuzzy/autocomplete).** Backend has only `by-email` lookup; fuzzy search would need a new backend endpoint. Deferred.

## Migration Plan

1. Apply `client-mapping-fixes` (prerequisite), then `chat-view-page`.
2. Rewrite `ChatPageComponent` list state (signals, no delay, `ChatListItem`).
3. Implement `ChatService.create`; update `chat.service.spec.ts`.
4. Add `CreateChatDialogComponent` + wire to `ChatPageComponent`.
5. Wire SSE `ChatCreated` with dedup.
6. Remove `TestPageComponent`, `/test` route, `/test` login redirect → `/chat`; clean `fakes.ts`.
7. `npm run build` + `npm test -- --watch=false --browsers=ChromeHeadless` pass.

Rollback: revert the change commit; no backend migration; no persisted state affected.

## Open Questions

None. (Owner-add behavior and list ordering were verified against backend code: `ChatController.create` does not use `X-User-Id`; list is `OrderById` ascending.)