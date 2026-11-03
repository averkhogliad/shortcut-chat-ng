# Tasks

## 1. Prerequisite

- [ ] 1.1 Confirm `client-mapping-fixes` is applied: `ChatDetails`, `Message.createdAt: string`, `SseService`, `ErrorService` exist in `src/app/`. Verify by grepping `src/app/model/chat.ts` for `ChatDetails` and `src/app/service/sse.service.ts` for `SseService`.

## 2. Decouple from parent + load details

- [ ] 2.1 Rewrite `src/app/pages/chat-page/chat-view-page/chat-view-page.component.ts`: remove `ChatPageComponent` parent injection (constructor param + `this.parent.chatId = chatId`); read `chatId` from `@Input()` only. Add `details = signal<ChatDetails | null>(null)`. On `chatId` change, call `chatService.details(chatId)` and write to `details`. Verify `chat-view-page.component.spec.ts` asserts no `ChatPageComponent` dependency and that `details` loads on `chatId` set (using `FakeChatService`).
- [ ] 2.2 Render `details()?.name` in `chat-view-page.component.html`. Verify spec asserts the chat name is rendered.

## 3. Message list + pagination

- [ ] 3.1 Implement message loading in `ChatViewPageComponent`: `messages = signal<Array<Message>>([])`, `loadingMessages = signal(false)`, `hasMoreMessages = signal(false)`, private `lastMessageToken`. On `chatId` change (after details), call `chatService.messages(chatId)`; reverse the page (`res.data.reverse()`); write to `messages`; set `lastMessageToken` from `Slice.next`; set `hasMoreMessages` from presence of `next`. Verify spec asserts initial load renders messages in oldest-top order.
- [ ] 3.2 Implement "load more": call `chatService.messages(chatId, lastMessageToken)`; reverse the page; prepend to `messages`; update `lastMessageToken` and `hasMoreMessages`. Disable/hide "load more" when `hasMoreMessages()` is false. Verify spec asserts "load more" prepends older entries and is disabled when `next` is absent.
- [ ] 3.3 Render each message's `text`, `author` reference, and `createdAt` (via `DatePipe`) in `chat-view-page.component.html`. Use `CdkVirtualScrollViewport` for scroll. Verify spec asserts rendered fields.
- [ ] 3.4 Remove `randomMessage()` function and its usage; initialize `messages` to `[]`. Verify spec asserts no `randomMessage` is rendered and grep for `randomMessage` in `src/app/pages/chat-page/**` returns zero.
- [ ] 3.5 Handle scroll position on prepend: after prepending older messages, call `viewport.scrollToIndex(previousFirstIndex + addedCount)` to preserve viewport. Verify spec asserts scroll position is preserved across a "load more" (using `FakeChatService` with two pages).

## 4. Send message

- [ ] 4.1 Implement `sendMessage(text: string)`: guard empty/whitespace; call `chatService.sendMessage(chatId, text)`; on success append returned `Message` to `messages` and clear `messageText`; on error keep `messageText` (let `ErrorService` handle). Add `sending = signal(false)` to disable the send button while in flight. Verify spec asserts successful send appends + clears input, empty send is a no-op, and failure preserves input + does not append.
- [ ] 4.2 Add message input (`p-textarea` or `input`) + send button to `chat-view-page.component.html`; bind to `messageText` signal; disable button when `messageText().trim()` is empty or `sending()` is true. Verify spec asserts the button is disabled for empty input and during send.

## 5. SSE MessagePublished integration

- [ ] 5.1 Inject `SseService` and `SecurityService` into `ChatViewPageComponent`; subscribe via `sseService.subscribe(principalId)` piped through `takeUntilDestroyed(destroyRef)`; filter for `MessagePublished` events where `event.chat.id === currentChatId`; dedup by `message.id` against `messages()`; append via `messages.update`. Verify spec asserts an event for the current chat appends, an event for another chat does not, and a duplicate `id` does not double-add (using `FakeSseService`).
- [ ] 5.2 Confirm no direct `EventSource` construction in `ChatViewPageComponent`: grep `src/app/pages/chat-page/chat-view-page/**` for `new EventSource` returns zero. Verify spec asserts the component does not construct `EventSource`.

## 6. Integration verification

- [ ] 6.1 Run `npm run build` and confirm it passes with no new warnings beyond pre-existing.
- [ ] 6.2 Run `npm test -- --watch=false --browsers=ChromeHeadless` and confirm all specs pass.
- [ ] 6.3 Grep `src/app/pages/chat-page/chat-view-page/**` for residual `randomMessage`, `ChatPageComponent` injection, `new EventSource`; confirm zero matches.