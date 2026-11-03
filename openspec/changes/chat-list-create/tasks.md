# Tasks

## 1. Prerequisite

- [ ] 1.1 Confirm `client-mapping-fixes` is applied (`ChatListItem`, `ChatDetails`, `SseService`, `ErrorService` exist) and `chat-view-page` is applied (production view page works). Verify by grepping `src/app/model/chat.ts` for `ChatListItem` and `src/app/service/sse.service.ts` for `SseService`.

## 2. Chat list rewrite (`ChatPageComponent`)

- [ ] 2.1 Rewrite `src/app/pages/chat-page/chat-page.component.ts`: `chats = signal<Array<ChatListItem>>([])`, `loading = signal(false)`, `hasMore = signal(false)`, private `lastToken`; `loadFirst()` on init calls `chatService.list()`; `loadNext()` calls `chatService.list(lastToken)` and concats; remove `tokens$` accumulator pipeline and `delay(500)`. Verify `chat-page.component.spec.ts` asserts `chats()` is `[]` before first response, no artificial delay, and load-next concats items.

## 3. Create chat service + dialog

- [ ] 3.1 Implement `ChatService.create(name, members)` in `src/app/service/chat.service.ts`: `POST /chats` with body `{ name, members: Array<{ id }> }`; `X-User-Id` header from security principal; return `Observable<ChatDetails>`. Verify `chat.service.spec.ts` asserts the request body shape, header, and return type (captured argument compared against expected body — command-method verification).
- [ ] 3.2 Create `src/app/pages/chat-page/create-chat-dialog/create-chat-dialog.component.ts` + template + styles: PrimeNG `Dialog` with `name` input (required) and `members` list defaulting to the current principal (from `SecurityService`); "add member" by email via `UserService.findByEmail` with inline "user not found" on lookup failure; members removable; submit disabled when `name.trim()` empty or `members.length < 1`. Verify `create-chat-dialog.component.spec.ts` asserts defaults include the principal, validation disables submit, email search calls `findByEmail`, and not-found shows inline message.
- [ ] 3.3 Wire `CreateChatDialogComponent` to `ChatPageComponent`: "create chat" action opens the dialog; on `ChatService.create` success, emit the `ChatDetails` to the parent which prepends it to `chats` (dedup by `id`) and closes the dialog; on error, keep the dialog open with input preserved (errors flow via `ErrorService`). Verify spec asserts successful creation prepends + closes, validation failure does not call `create`, and server failure keeps the dialog open.

## 4. SSE ChatCreated integration

- [ ] 4.1 In `ChatPageComponent`, inject `SseService` + `SecurityService`; subscribe via `sseService.subscribe(principalId)` with `takeUntilDestroyed(destroyRef)`; filter `ChatCreated` events; dedup by `id` against `chats()`; append via `chats.update`. Verify spec asserts an event adds a chat, a duplicate `id` does not double-add, and an SSE event arriving before the HTTP create response causes the HTTP prepend to dedup (using `FakeSseService`).

## 5. TestPage removal

- [ ] 5.1 Delete `src/app/pages/test-page/test-page.component.ts`, `.html`, `.scss`, `.spec.ts`. Remove the `/test` route and `TestPageComponent` import from `src/app/app.routes.ts`. Verify `npm run build` compiles and grep for `TestPageComponent` in `src/app/**` returns zero matches.
- [ ] 5.2 Update the login success redirect from `/test` to `/chat` (grep `'/test'` across `src/app/**` to find all references, e.g. `LoginPageComponent`/`AuthServiceImpl` flow). Verify spec asserts post-login navigation lands on `/chat`.
- [ ] 5.3 Clean `src/testing/fakes.ts`: remove helpers used only by `TestPageComponent` tests; keep/extend `FakeSseService` with `ChatCreated` emissions for list specs. Verify `npm test -- --watch=false --browsers=ChromeHeadless` passes with no `TestPage` references.

## 6. Integration verification

- [ ] 6.1 Run `npm run build` and confirm it passes with no new warnings beyond pre-existing.
- [ ] 6.2 Run `npm test -- --watch=false --browsers=ChromeHeadless` and confirm all specs pass.
- [ ] 6.3 Grep `src/app/**` for residual `delay(500)`, direct `new EventSource` outside `sse.service.ts`, `'/test'` references, `TestPageComponent`; confirm zero matches.