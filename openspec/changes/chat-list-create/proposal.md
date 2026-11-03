# Proposal

## Why

`ChatPageComponent` (`src/app/pages/chat-page/chat-page.component.ts`) renders the chat list with an artificial `delay(500)`, initializes `chats` to `undefined` before the first response, and has no real-time updates. `ChatService.create` throws `Not implemented` even though backend `POST /chats` exists. `TestPageComponent` duplicates list/messages/SSE logic with hardcoded `USER_ID`/`CHAT_ID` constants and is a dead-end prototype — the production `/chat` route should cover its scenarios once list + create + SSE `ChatCreated` land. There is no UI to create a chat.

## What Changes

- **Chat list (`/chat`)**: `ChatPageComponent` consumes `ChatListItem` (from `client-mapping-fixes`); removes `delay(500)`; initializes `chats` to `[]` (not `undefined`); paginates via `Slice.next` cursor; skeleton loading state via PrimeNG `Skeleton`; displays chat `name` and `createdAt` (via `DatePipe`).
- **Create chat**: new `CreateChatDialogComponent` (PrimeNG `Dialog` modal) with `name` (required) and `members` (email-search via `UserService.findByEmail`, default includes the current principal, min 1 member). `ChatService.create` implemented against `POST /chats` sending `{ name, members: Array<UserRef> }` with `X-User-Id` header. On success, the returned `ChatDetails` is prepended to the list and the dialog closes; on error, the dialog stays open with input preserved and `ProblemDetail` routed through `ErrorService`.
- **Real-time chat list updates**: `ChatPageComponent` subscribes to `SseService` (from `client-mapping-fixes`) for `ChatCreated` events; appends new chats with dedup by `id`. No direct `EventSource` in components.
- **Remove `TestPageComponent`**: delete component, template, styles, spec, and `/test` route. Its list/messages/SSE scenarios are covered by `/chat` (this change) and `/chat/:chatId` (the `chat-view-page` change).

## Capabilities

### New Capabilities

- `frontend/chat-list`: behavior contract for the chat list page (browsing, pagination, real-time `ChatCreated` updates) and the create-chat flow.

### Modified Capabilities

None. Consumes service operations and models from `frontend/client-api-mapping` (via `client-mapping-fixes`).

## Impact

- **Code**: `src/app/pages/chat-page/chat-page.component.ts`, `chat-page.component.html`, `chat-page.component.spec.ts`; new `src/app/pages/chat-page/create-chat-dialog/create-chat-dialog.component.ts` + template + styles + spec; `src/app/service/chat.service.ts` (`create` implemented) + `chat.service.spec.ts`; `src/app/app.routes.ts` (`/test` removed); `src/app/pages/test-page/**` deleted; `src/testing/fakes.ts` (FakeSseService ChatCreated emissions, CreateChat factories). Depends on `client-mapping-fixes` artifacts (`ChatListItem`, `ChatDetails`, `SseService`, `ErrorService`) and is co-applied with `chat-view-page` (TestPage removal assumes the production view page works).
- **Dependencies**: no new runtime libraries. PrimeNG `Dialog`, `Button`, `Skeleton`, `InputText`/`Textarea` already in stack.
- **APIs**: consumes existing backend endpoints (`GET /chats`, `POST /chats`, `GET /users/by-email`, `GET /subscribe`). No backend changes.
- **Tests**: behavioral specs for list pagination, create-chat flow (validation, success, server rejection), SSE `ChatCreated` append + dedup, and TestPage removal (route table + zero references).
- **Breaking (internal)**: `/test` route removed; `TestPageComponent` deleted; `ChatPageComponent` public shape changes (no `undefined` chats, no `delay(500)`, no parent-injection setter usage); `ChatService.create` signature changes from throwing to returning `Observable<ChatDetails>`.