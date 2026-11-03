# Proposal

## Why

`ChatViewPageComponent` (`src/app/pages/chat-page/chat-view-page/chat-view-page.component.ts`) is a shell: it injects the parent `ChatPageComponent` directly, renders a single `randomMessage()` placeholder, has an empty `sendMessage`, and has commented-out message pagination. Real-time message events (`MessagePublished`) are not wired here — only in `TestPageComponent` via direct `EventSource`. Users cannot read or send messages in the production route.

## What Changes

- **Open chat**: `ChatViewPageComponent` reads `chatId` from the route binding only (`withComponentInputBinding`); removes the direct `ChatPageComponent` parent injection; loads `ChatDetails` via `ChatService.details(chatId)` into a `details` signal.
- **Display messages**: load messages via `ChatService.messages(chatId, token?)` with `Slice.next` pagination; reverse each page for oldest-top → newest-bottom display (backend returns newest-first via `OrderByIdDesc`); prepend older pages at top on "load more"; render `text`, `author` reference, and `createdAt` (via `DatePipe`); remove `randomMessage()` placeholder.
- **Send message**: `sendMessage(text)` calls `ChatService.sendMessage(chatId, text)`, appends the returned `Message`, clears the input on success; on error preserves the input and routes the `ProblemDetail` through `ErrorService`.
- **Receive `MessagePublished` events**: inject `SseService` (from `client-mapping-fixes`), subscribe with `takeUntilDestroyed(destroyRef)`, filter for `MessagePublished` events whose `chat.id === currentChatId`, append to the message list with dedup by `id`. No direct `EventSource` construction.

## Capabilities

### New Capabilities

- `frontend/chat-view`: behavior contract for the chat view page — opening a chat, reading paginated messages, sending a message, and receiving real-time `MessagePublished` events.

### Modified Capabilities

None. Consumes service operations and models from `frontend/client-api-mapping` (via `client-mapping-fixes`).

## Impact

- **Code**: `src/app/pages/chat-page/chat-view-page/chat-view-page.component.ts`, `chat-view-page.component.html`, `chat-view-page.component.scss`, `chat-view-page.component.spec.ts`, `src/testing/fakes.ts` (FakeSseService, FakeChatService message factories). Depends on `client-mapping-fixes` artifacts: `ChatDetails`, `Message.createdAt: string`, `SseService`, `ErrorService`.
- **Dependencies**: no new runtime libraries. PrimeNG components already in stack; `@angular/cdk` virtual scroll already used.
- **APIs**: consumes existing backend endpoints (`GET /chats/{id}`, `GET /messages`, `POST /messages`, `GET /subscribe`). No backend changes.
- **Tests**: behavioral specs for open-chat, message pagination, send success/failure, SSE `MessagePublished` append + dedup + filter-by-chat.
- **Breaking (internal)**: `ChatViewPageComponent` public shape changes (no parent injection, no `randomMessage`).