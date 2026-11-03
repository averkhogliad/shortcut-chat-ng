# Spec Delta

## Purpose

Defines the externally observable behavior of the Angular client chat view page at `/chat/:chatId`: opening a chat, reading paginated messages, sending a message, and receiving real-time `MessagePublished` events via SSE. Consumes service operations and models from `frontend/client-api-mapping`.

## ADDED Requirements

### Requirement: Chat details view

The client SHALL render chat details at `/chat/:chatId` using `ChatDetails` from `ChatService.details`. The view SHALL display the chat `name`. The client SHALL NOT inject the parent `ChatPageComponent` into `ChatViewPageComponent`; the `chatId` route parameter is the only input.

#### Scenario: Open chat

- **WHEN** the user navigates to `/chat/:chatId`
- **THEN** the client SHALL request `ChatService.details(chatId)` and render the chat `name`.

#### Scenario: No parent coupling

- **WHEN** `ChatViewPageComponent` is constructed
- **THEN** it SHALL NOT depend on `ChatPageComponent` directly; the `chatId` comes from the route binding.

### Requirement: Message list view

The client SHALL render messages for the opened chat using `ChatService.messages(chatId)` and paginate via `Slice.next`. The client SHALL display each message's `author` reference, `text`, and `createdAt` (formatted via `DatePipe`). The client SHALL NOT render a placeholder `randomMessage()`.

#### Scenario: Load messages

- **WHEN** the user opens a chat
- **THEN** the client SHALL request `ChatService.messages(chatId)` and render the returned messages.

#### Scenario: Oldest-top display order

- **WHEN** a message page arrives from `ChatService.messages` (backend returns newest-first via `OrderByIdDesc`)
- **THEN** the client SHALL reverse the page so messages display oldest-at-top to newest-at-bottom.

#### Scenario: Load older messages

- **WHEN** the user triggers "load more" and `Slice.next` is present
- **THEN** the client SHALL request the next page and prepend the reversed page at the top of the list.

#### Scenario: No more messages

- **WHEN** `Slice.next` is absent or null
- **THEN** the "load more" control SHALL be disabled or hidden and the client SHALL NOT issue another request.

#### Scenario: Message rendering

- **WHEN** a `Message` is rendered
- **THEN** the view SHALL display `text` and `createdAt` (formatted via `DatePipe`).

#### Scenario: No placeholder message

- **WHEN** the messages collection is empty or loading
- **THEN** the client SHALL NOT synthesize a `randomMessage()` placeholder.

### Requirement: Send message

The client SHALL let the user send a message in the open chat. The client SHALL call `ChatService.sendMessage(chatId, text)` and SHALL append the returned `Message` to the message list. The client SHALL clear the input on success and SHALL keep the input value on error so the user can retry.

#### Scenario: Successful send

- **WHEN** the user submits a non-empty message
- **THEN** the client SHALL call `ChatService.sendMessage` and append the returned `Message` to the list and clear the input.

#### Scenario: Empty message

- **WHEN** the user submits an empty message
- **THEN** the client SHALL NOT call `ChatService.sendMessage`.

#### Scenario: Send failure

- **WHEN** `ChatService.sendMessage` fails
- **THEN** the client SHALL preserve the input value and SHALL surface the error via `ErrorService`.

### Requirement: Real-time message updates

The client SHALL subscribe to `SseService` on the chat view page filtered to the current `chatId` and SHALL append a message when a `MessagePublished` event arrives for that chat and the message `id` is not already in the message list. The client SHALL NOT construct `EventSource` directly in components.

#### Scenario: New message event for current chat

- **WHEN** a `MessagePublished` event arrives with `chat.id` equal to the current `chatId` and the message `id` is not in the list
- **THEN** the client SHALL append the message to the list.

#### Scenario: Duplicate event

- **WHEN** a `MessagePublished` event arrives and the message `id` is already in the list
- **THEN** the client SHALL NOT duplicate the entry.

#### Scenario: Event for another chat

- **WHEN** a `MessagePublished` event arrives for a different chat
- **THEN** the client SHALL NOT append it to the current chat's message list.