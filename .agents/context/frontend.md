# Frontend: Domain Profile

Справочная карта текущего состояния. Не Rules и не Spec. Нормы — в `.agents/rules/`, требования — в Specs, факты — в коде и тестах.

Audit baseline: commit `7ad8e00`, дата 2026-11-01, плюс рабочее дерево. Факты проверены по исходникам, `package.json`, `angular.json`, `tsconfig*.json` и `package-lock.json`. Tooling-факты раздела «Стек и проверки» сверены с веткой `exec/tooling-baseline` на коммите `9ee47eb` (2026-11-04) и обновлены после апгрейда стека до Angular 21 / PrimeNG 21. Сборка `npm run build` проходит; `npm run lint` — 0 errors / 94 warnings; `npm run typecheck` — без диагностик; тесты `npm test -- --watch=false --browsers=ChromeHeadless` — 68 SUCCESS. Приложение не запускалось.

## Источники истины

- Нормы и ограничения — `.agents/rules/`.
- Требования frontend — `openspec/specs/frontend/client-api-mapping/spec.md`.
- REST/SSE-контракты backend — `../../../backend/openspec/specs/system/rest-api/spec.md`.
- Стек, сборка, зависимости — `package.json`, `package-lock.json`, `angular.json`, `tsconfig*.json`.
- Фактическое поведение — `src/**` и тесты.
- Проверка изменений — `.agents/procedures/verification.md`.

## Стек и проверки

- Angular 21.2, standalone, `bootstrapApplication`, zone.js 0.16.
- TypeScript 5.9.3, `strict`, `strictTemplates`; RxJS 7.8; сигналы Angular.
- PrimeNG 21.1.10 (Aura, `@primeuix/themes`), PrimeIcons 8, Tailwind 4.3, `tailwindcss-primeui` 0.6, PostCSS, SCSS.
- `@angular/cdk` объявлен в `dependencies` как `^21.2.14`; lockfile резолвит 21.2.14. Импортируется напрямую в `chat-page`, `chat-view-page` и `test-page`.
- Тесты: Karma 6.4 + Jasmine 6.3 (`jasmine-core` 6.3.0, `@types/jasmine` 6.0.0; `karma-jasmine` 5.1.0 использует вложенный `jasmine-core` 4.6.1), 68 поведенческих specs в `src/app/**/*.spec.ts`; headless single-run — `npm test -- --watch=false --browsers=ChromeHeadless`. `karma.conf.js` нет; coverage не настроен.
- Команды: `npm ci` — установка по lockfile; `npm run build` (`ng build`); тесты — headless single-run как выше; `npm run lint` (`ng lint`, ESLint 10 flat config; 0 errors, 94 предсуществующих warnings, `no-debugger` остаётся `error`); `npm run typecheck` (`tsc --noEmit` для `tsconfig.app.json` и `tsconfig.spec.json`); `npm run format` и `npm run format:check` (Prettier только по изменённым файлам). `npm test` без флагов запускает watch и GUI Chrome. e2e не настроен.
- CI — `.github/workflows/ci.yml`: workflow `CI`, один job `quality` (`Quality`) на `ubuntu-latest`; шаги Install dependencies (`npm ci`), Lint, Typecheck, Check formatting of changed files, Build, Provision Chrome, Test.
- Тестовые дублёры — `src/testing/fakes.ts`; в production-граф не входят.
- Node.js зафиксирован: `.nvmrc` и `engines.node` — `26.4.0`. `engine-strict` остаётся advisory (`.npmrc` не переопределяет default `false`): другая версия даёт `EBADENGINE`, установка не блокируется. Node 26.4.0 входит в официальную матрицу Angular 21 (`^20.19.0 || ^22.12.0 || >=24.0.0`); смена pin — отдельное решение.
- `.editorconfig` и `.prettierrc` согласованы: single quotes для TS, 2 пробела, `printWidth: 100`, `trailingComma: "all"`, final newline. Prettier запускается только для новых и изменённых файлов; массовое переформатирование не выполняется.

## Точки входа и маршруты

- `src/main.ts` — `bootstrapApplication(AppComponent, appConfig)`.
- `src/app/app.config.ts` — провайдеры сервисов, guards, interceptor, router, PrimeNG.
- `src/app/app.routes.ts` — централизованные маршруты, `withComponentInputBinding()`.

| Путь            | Компонент               | Guard             | Примечание                                       |
| --------------- | ----------------------- | ----------------- | ------------------------------------------------ |
| `/`             | `HomePageComponent`     | —                 | заглушка                                         |
| `/chat`         | `ChatPageComponent`     | `IsAuthorized`    | `canActivate` и `canActivateChild`; список чатов |
| `/chat/:chatId` | `ChatViewPageComponent` | наследует `/chat` | дочерний маршрут                                 |
| `/login`        | `LoginPageComponent`    | —                 | вход по email                                    |
| `/test`         | `TestPageComponent`     | `IsAuthorized`    | прототип чата                                    |
| `/error/401`    | `Error401Component`     | —                 | переход из interceptor                           |
| `/error/403`    | `Error403Component`     | —                 | переход из interceptor                           |
| `/error/500`    | `Error500Component`     | —                 | нигде не используется                            |
| `**`            | `Error404Component`     | —                 | fallback                                         |

Маршруты плоские и eager; lazy loading нет.

## Слои

### UI

`src/app/pages/**`: `AppComponent` (header, principal, logout), `HomePageComponent`, `LoginPageComponent`, `ChatPageComponent`, `ChatViewPageComponent`, `TestPageComponent`, `Error*Component`. PrimeNG и Tailwind используются прямо в шаблонах.

### Сервисы и DI

Сервисы регистрируются через `InjectionToken` + `*Impl` в `app.config.ts`; потребители используют `@Inject(TOKEN)`.

| Token              | Реализация            | Файл                                   | Роль                                                                                          |
| ------------------ | --------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------- |
| `USER_SERVICE`     | `UserServiceImpl`     | `src/app/service/user.service.ts`      | `findById`, `findByEmail`, `create`; `X-User-Id` не передаёт                                  |
| `CHAT_SERVICE`     | `ChatServiceImpl`     | `src/app/service/chat.service.ts`      | список, детали, сообщения, отправка; `create` бросает `Not implemented`; передаёт `X-User-Id` |
| `AUTH_SERVICE`     | `AuthServiceImpl`     | `src/app/service/auth.service.ts`      | вход по email, восстановление сессии, выход                                                   |
| `SECURITY_SERVICE` | `SecurityServiceImpl` | `src/app/security/security.service.ts` | `Principal` в `BehaviorSubject`; `current`, `observe`, `authenticate`, `clear`                |

### Безопасность

- `src/app/security/data.ts` — `Principal { accountId, displayName, authorities }`.
- `src/app/security/filters.ts` — guards `IsAuthorized`, `IsAnonymous`, `HasAuthority`.
- `src/app/security/directives.ts` — одноимённые структурные директивы.
- `src/app/http/HttpSecurityInterceptor.ts` — глобальные переходы на 401/403.
- `IsAuthorized` подключён к `/chat` и `/test`.
- `IsAnonymous`, `HasAuthority` и директивы не подключены к маршрутам и UI.
- `displayName` формируется из email, а не из `User.name`.
- `localStorage` ключ `token` хранит `accountId`, не токен; срока действия нет.
- HTTP-сервисы `ChatService` передают `X-User-Id`; `UserService` — нет; SSE использует query `userId`.

### Модели

`src/app/model/**`: `Identified`, `Ref`, `Chat`, `Participant`, `Message`, `User`, `Slice`, `Page`. Runtime-маппинга ответов в классы нет, кроме SSE через `Object.assign`.

| Модель          | Поля                                                         |
| --------------- | ------------------------------------------------------------ |
| `Identified<I>` | `id`                                                         |
| `Ref<I, T>`     | `id`; ссылка на сущность                                     |
| `Chat`          | `id?`, `name`, `participants`                                |
| `Participant`   | `id?`, `name`, `email`                                       |
| `Message`       | `id?`, `chat: Ref`, `author: Ref`, `text`, `createdAt: Date` |
| `User`          | `id?`, `name`, `email`                                       |
| `Slice<E>`      | `data`, `next`                                               |
| `Page<E>`       | `data`, `total`; в UI не используется                        |

### Окружения

- `src/environments/environment.development.ts`: users — `localhost:8080`, chats — `8081`, messages — `8082`, notifications — `8888`.
- `src/environments/environment.ts`: все сервисы — `''` (production, стратегия A). Конкатенация даёт `/users/...`, `/chats`, `/messages`, `/subscribe?...` — без ведущего `//` и без дублированного сегмента; публичный origin завершает внешний reverse proxy. Конфигурации proxy в репозитории нет; приёмка статическая, runtime-smoke не выполнялся.
- Заголовок identity — `environment.security.header`, сейчас `X-User-Id`.

## Потоки данных

### Сессия

`AuthServiceImpl` в конструкторе читает `localStorage['token']`. Если значение есть, вызывает `UserService.findById(accountId)` и `SecurityService.authenticate`; при ошибке — `clear`. Если значения нет — `clear`.

### Вход

`LoginPageComponent` → `AuthService.authorizeByEmail(email)` → `UserService.findByEmail`; любая ошибка поиска ведёт к `UserService.create` с `name = email`. Затем `SecurityService.authenticate`, запись `accountId` в `localStorage`, переход на `/test`. `returnUrl` игнорируется. Если principal уже есть, login-page ведёт на `/`.

### Список чатов

`ChatPageComponent` держит `tokens$` и accumulator. `ngOnInit` отправляет `null`; `ChatService.list` возвращает `Slice`; данные добавляются в accumulator; `lastToken` и `hasMore` берутся из `next`. `loadNext()` отправляет `lastToken`.

### Просмотр чата

`ChatViewPageComponent` получает `chatId` через `@Input`, передаёт его родительскому `ChatPageComponent`, запрашивает `ChatService.details`. Сообщения — фиксированный `randomMessage()`; `sendMessage` пуст.

### Прототип `/test`

`TestPageComponent` в конструкторе загружает список чатов, детали и сообщения; `CHAT_ID` и `USER_ID` зашиты константами. SSE создаётся в конструкторе через `EventSource`. События `ChatCreated` и `MessagePublished` разбираются по `@type` и добавляются в сигналы; `DebugEvent` только логируется. Битый JSON игнорируется с предупреждением; загрузка сообщений не влияет на индикатор списка чатов. Реконнекта нет; при `error` и `ngOnDestroy` источник закрывается.

### Ошибки

`HttpSecurityInterceptor`: 401 — `SecurityService.clear()`, переход `/error/401`, возврат `NEVER`; 403 — переход `/error/403`, возврат `NEVER`; остальные ошибки пробрасываются. В UI ошибки обрабатываются через `alert`/`console.log`; единого слоя ошибок нет. `/error/500` не используется.

## Подтверждённые ограничения

- Глобального store/repository нет; состояние локальное (`BehaviorSubject`, `signal`, `toSignal`).
- HTTP-доступ сосредоточен в `src/app/service/**` и interceptor.
- `ChatService.create` бросает `Error("Not implemented")`; UI создания чата нет.
- `ChatViewPageComponent.sendMessage` пуст; реальная загрузка сообщений и SSE не подключены.
- `Page` и `Participant[]` в UI не задействованы.
- `@angular/cdk` объявлен в `dependencies` (`^21.2.14`); версия из lockfile — 21.2.14.
- Нет OpenAPI/Connekt и отдельного API-клиента: URL, типы и маппинг заданы вручную.
- Покрытие поведенческое, но неполное: 68 specs по header, login, guards, interceptor, сервисам, списку чатов, просмотру чата и `/test`. E2E/smoke, a11y, визуальной регрессии и coverage нет. Пустой или whitespace-only текст не отправляется: `TestPageComponent.sendMessage` делает ранний возврат.
- `README.md` описывает фактические команды и окружение. E2E-фреймворк в проекте не настроен.
- `Message.createdAt` типизирован `Date`, но runtime-преобразование из строки не выполняется.
- `UserService` не передаёт `X-User-Id`; SSE не передаёт кастомные заголовки и использует query `userId`.
- `IsAnonymous`, `HasAuthority` и security-директивы не подключены.
- Вход игнорирует `returnUrl` и ведёт на `/test`.
- `displayName` — email, а не `User.name`.
- `authorizeByEmail` ловит любую ошибку поиска и создаёт пользователя; interceptor на 401/403 возвращает `NEVER`, подписка может зависнуть.
- `HasAuthority` сравнивает массив со строкой; роли всегда `[]`.
- `ChatPageComponent.chats` может быть `undefined` до первого ответа; `loading` выставляется после ответа и держится 500 мс.
- Virtual scroll использует фиксированный `itemSize="50"` при многострочных сообщениях; `ChatViewPageComponent` напрямую внедряет родительский `ChatPageComponent`.
- Логика списка, сообщений и SSE дублируется между страницами.

## Расхождения и открытые вопросы

Это не решения и не новые требования. Нужно отдельное согласование.

| Тема            | Backend Spec / код                                                                                    | Frontend                                                                   | Последствие                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Размер страницы | `pageSize` — параметр списков, default 10                                                             | Не передаётся                                                              | Client API Mapping Spec фиксирует `pageSize` как optional; при изменении backend Spec потребуется отдельное решение      |
| DTO чата        | `ChatListItem {id,name,owner,createdAt}`, `ChatDetails {id,name,owner,members,createdAt}`             | `Chat {id,name,participants}`                                              | Client API Mapping Spec допускает отдельные представления и не требует `participants`; точные поля требуют подтверждения |
| Создание чата   | Backend `POST /chats` реализован                                                                      | `ChatService.create` бросает `Not implemented`                             | Backend endpoint есть; клиентская реализация не завершена. Это нужно описывать раздельно                                 |
| Ошибки          | `ProblemDetail`                                                                                       | Клиент не разбирает; UI — `alert`/`console.log`                            | Client API Mapping Spec фиксирует `ProblemDetail` как серверный формат; клиентское поведение UI пока не согласовано      |
| CORS/proxy      | Backend CORS настроен частично (`notifications` — `allowedOrigins("*")`, MVC — `allowedMethods("*")`) | Dev-proxy нет; production рассчитан на внешний reverse proxy (стратегия A) | Утверждение «нет CORS-конфигурации» было слишком широким; это operational-факт, не API-контракт                          |
| Директивы       | —                                                                                                     | Ранее `conventions.md` утверждал регистрацию в `app.config.ts`             | Утверждение удалено; директивы не импортируются и не подключены                                                          |

## Открытые вопросы

- Какие именно поля `ChatListItem` и `ChatDetails` нужны UI; входит ли `participants` в клиентскую модель.
- Нужно ли явное преобразование `createdAt` из строки в `Date`; сейчас его нет.
- Входят ли `PUT /users/{id}` и `GET /members` в клиентский объём.
- Как обрабатывать `ProblemDetail` в UI и допустимо ли поведение interceptor с `NEVER`.
- SSE payload, имена событий, порядок, reconnect и гарантии доставки не определены в backend REST Spec; нужен отдельный контракт.
- Auth/session и chat UI не специфицированы; создавать их Specs преждевременно без согласованных требований.
- Фактическое поведение `ng serve`, CORS/SSE и production reverse proxy не проверялось. `npm run build`, `npm run lint`, `npm run typecheck`, `npm run format:check` и headless-тесты проходят; production proxy проверен только статически.
- Реальные схемы ответов и коды ошибок backend не проверялись в runtime; источник — backend Spec и код.

## Карта файлов

- `src/main.ts` — bootstrap.
- `src/app/app.config.ts` — DI, providers, router, PrimeNG.
- `src/app/app.routes.ts` — маршруты.
- `src/app/pages/**` — UI-компоненты.
- `src/app/service/**` — HTTP-сервисы и токены.
- `src/app/security/**` — principal, guards, директивы.
- `src/app/http/HttpSecurityInterceptor.ts` — глобальная обработка 401/403.
- `src/app/model/**` — модели и пагинация.
- `src/environments/**` — адреса сервисов и заголовок identity.
- `src/app/**/*.spec.ts` — поведенческие тесты.
- `src/testing/fakes.ts` — тестовые дублёры сервисов, `FakeEventSource`, фабрики данных.
