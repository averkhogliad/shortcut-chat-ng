# Spec Delta

## Purpose

Defines the externally observable behavior of the Angular client chat list page at `/chat` (browsing the user's chats with pagination and real-time `ChatCreated` updates) and the create-chat flow (form, submission, and list integration). Consumes service operations and models from `frontend/client-api-mapping`.

## ADDED Requirements

### Requirement: Chat list view

The client SHALL render the authenticated user's chats at `/chat` using `ChatListItem` entries from `ChatService.list`. The list SHALL start empty (`[]`, not `undefined`) before the first response. The client SHALL display each item's `name` and `createdAt` (formatted via `DatePipe`). The client SHALL show a loading indicator while a page request is in flight and SHALL NOT apply any artificial delay.

#### Scenario: Initial load

- **WHEN** the user navigates to `/chat`
- **THEN** the client SHALL request the first page from `ChatService.list` and render a loading indicator until the response arrives.

#### Scenario: Empty list before first response

- **WHEN** the list component initializes
- **THEN** its chats collection SHALL be an empty array, not `undefined`.

#### Scenario: Rendered item

- **WHEN** a `ChatListItem` is rendered
- **THEN** the item SHALL display `name` and `createdAt` (formatted via `DatePipe`).

#### Scenario: No artificial delay

- **WHEN** a list page request is in flight
- **THEN** the client SHALL NOT introduce any artificial delay between response arrival and state update.

### Requirement: Chat list pagination

The client SHALL paginate the chat list using the `Slice.next` cursor as `lastId` for the next `ChatService.list` request. The client SHALL expose a "load more" control that is disabled or hidden when `Slice.next` is absent or null.

#### Scenario: Load next page

- **WHEN** the user triggers "load more" and `Slice.next` is present
- **THEN** the client SHALL call `ChatService.list(lastId)` with the current cursor and append the returned items to the existing list.

#### Scenario: No more pages

- **WHEN** `Slice.next` is absent or null
- **THEN** the "load more" control SHALL be disabled or hidden and the client SHALL NOT issue another list request.

### Requirement: Create chat

The client SHALL provide UI to create a new chat by submitting a `name` and a non-empty `members` list (user references). The client SHALL call `ChatService.create` against backend `POST /chats` with `{ name, members: Array<UserRef> }` and SHALL prepend the returned `ChatDetails` to the chat list and close the create-chat UI on success. The client SHALL surface validation and server errors via `ErrorService`.

#### Scenario: Open create-chat UI

- **WHEN** the user opens the create-chat UI
- **THEN** the client SHALL present a form with `name` and `members` inputs.

#### Scenario: Default members include current principal

- **WHEN** the create-chat UI opens
- **THEN** the `members` list SHALL default to include the currently authenticated principal.

#### Scenario: Successful creation

- **WHEN** the user submits a valid name and at least one member
- **THEN** the client SHALL call `ChatService.create` and prepend the returned chat to the list and close the create-chat UI.

#### Scenario: Validation failure

- **WHEN** the user submits without a name or without members
- **THEN** the client SHALL NOT call `ChatService.create` and SHALL show inline validation errors.

#### Scenario: Server rejection

- **WHEN** `POST /chats` returns an error
- **THEN** the client SHALL surface the `ProblemDetail` via `ErrorService` and SHALL keep the create-chat UI open with the user's input preserved.

### Requirement: Real-time chat list updates

The client SHALL subscribe to `SseService` on the chat list page and SHALL add a chat to the list when a `ChatCreated` event arrives for a chat not already in the list. The client SHALL NOT construct `EventSource` directly in components.

#### Scenario: New chat event

- **WHEN** a `ChatCreated` event arrives and the chat `id` is not in the list
- **THEN** the client SHALL add the chat to the list.

#### Scenario: Duplicate event

- **WHEN** a `ChatCreated` event arrives and the chat `id` is already in the list
- **THEN** the client SHALL NOT duplicate the entry.

### Requirement: TestPage removal

The client SHALL remove `TestPageComponent` (component, template, styles, spec) and the `/test` route. The chat list, message view, send, and SSE scenarios previously prototyped in `TestPageComponent` SHALL be covered by `/chat` (this change) and `/chat/:chatId` (the `chat-view-page` change).

#### Scenario: No `/test` route

- **WHEN** the route table is inspected after the change
- **THEN** no `/test` route SHALL exist and `TestPageComponent` SHALL not be referenced anywhere in `src/app/**`.

#### Scenario: Production pages cover prototype scenarios

- **WHEN** the user authenticates and navigates to `/chat`
- **THEN** list browsing, create-chat, and `ChatCreated` SSE updates SHALL work without requiring `/test`.