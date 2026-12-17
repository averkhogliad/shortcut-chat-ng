# Frontend: Domain Profile

Справочная карта текущего состояния. Не Rules и не Spec. Нормы — в `.agents/rules/`, требования — в Specs, факты — в коде и тестах.

Audit baseline: commit `7ad8e00`, дата 2026-11-01, плюс рабочее дерево. Факты проверены по исходникам, `package.json`, `angular.json`, `tsconfig*.json` и `package-lock.json`. Tooling-факты раздела «Стек и проверки» сверены с веткой `exec/tooling-baseline` на коммите `9ee47eb` (2026-11-04) и обновлены после апгрейда стека до Angular 21 / PrimeNG 21 и t9 (lazy routes, selective Aura, native shell). Сборка `npm run build` проходит без warning: initial `431.12 kB` raw / `116.27 kB` transfer; `npm run lint` — 0 errors / 55 warnings; `npm run typecheck` — без диагностик; тесты `npm test` (Vitest/jsdom, non-watch) — 68 tests в 16 файлах. Приложение не запускалось.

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
- PrimeNG 21.1.10 (`@primeuix/themes` 2.0.3): selective Aura preset `AuraSelective` в `src/app/app.config.ts` — `@primeuix/themes/aura/base` плюс токены только используемых компонентов (`button`, `inputgroup`, `inputtext`, `ripple`, `skeleton`, `textarea`); опции `cssLayer` (`theme, base, primeng`), `prefix: 'p'`, `darkModeSelector: 'system'` и `ripple: true` сохранены. PrimeIcons 8, Tailwind 4.3, `tailwindcss-primeui` 0.6, PostCSS, SCSS.
- `@angular/cdk` объявлен в `dependencies` как `^21.2.14`; lockfile резолвит 21.2.14. Импортируется напрямую в `chat-page`, `chat-view-page` и `test-page`.
- Сборка: `angular.json` использует `@angular/build:application` (build), `@angular/build:dev-server` (serve), `@angular/build:extract-i18n` и `@angular-eslint/builder:lint` (lint); production-конфигурация по умолчанию, `outputPath: dist/client-ng`. Production build проходит без budget warning: initial total `431.12 kB` raw / `116.27 kB` transfer. Пороги budgets в `angular.json` не менялись: `initial.maximumWarning` `500kB`, `initial.maximumError` `1MB`, `anyComponentStyle` `4kB` warning / `8kB` error (запас до warning `68.88 kB` / `13.78%`).
- Тесты: `@angular/build:unit-test` + Vitest 4.1.12 на jsdom 31.3.0 (`setupFiles: ["src/testing/vitest-setup.ts"]`, `watch: false`); Karma/Jasmine удалены. 68 поведенческих specs в 16 файлах `src/app/**/*.spec.ts`; `npm test` — однократный non-watch прогон. Coverage не настроен.
- Команды: `npm ci` — установка по lockfile; `npm run build` (`ng build`); `npm test` (`ng test`, Vitest single-run); `npm run lint` (`ng lint`, ESLint 10 flat config; фактический результат — 0 errors / 55 warnings, 59 warn-level baseline findings задокументированы в `eslint.config.js`, `no-debugger` остаётся `error`); `npm run typecheck` (`tsc --noEmit` для `tsconfig.app.json` и `tsconfig.spec.json`); `npm run format` и `npm run format:check` (Prettier только по изменённым файлам). `npm run serve` — dev-server. e2e не настроен.
- CI — `.github/workflows/ci.yml`: workflow `CI`, один job `quality` (`Quality`) на `ubuntu-latest`; шаги Checkout, Setup Node (`node-version-file: .nvmrc`, npm cache), Install dependencies (`npm ci`), Lint (`npm run lint`), Typecheck (`npm run typecheck`), Check formatting of changed files (`npm run format:check`), Build (`npm run build`), Test (`npm test`).
- Аудит зависимостей: `npm audit` — 1 high severity vulnerability (`tar <=8.0.1`, 22 advisories), не исправима в стеке Angular 21 (`pacote@21.5.1` и `node-gyp@12.4.0` требуют tar 7); отдельный follow-up. 18 moderate findings закрыты overrides t5.
- Тестовые дублёры — `src/testing/fakes.ts`; в production-граф не входят.
- Node.js зафиксирован: `.nvmrc` и `engines.node` — `26.15.0` (latest LTS). `engine-strict` остаётся advisory (`.npmrc` не переопределяет default `false`): другая версия даёт `EBADENGINE`, установка не блокируется. Node 26.15.0 входит в официальную матрицу Angular 21 (`^20.19.0 || ^22.12.0 || >=24.0.0`); смена pin — отдельное решение.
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

Маршрут `/` загружается eager (`component: HomePageComponent`). Остальные page routes (`/chat`, `/chat/:chatId`, `/login`, `/test`, `/error/401`, `/error/403`, `/error/500`, `**`) загружаются lazy через `loadComponent`. Guards и `withComponentInputBinding()` не изменились: `IsAuthorized` на `/chat` (`canActivate` и `canActivateChild`) и `/test` (`canActivate`); `/chat/:chatId` наследует guard родителя.

## Слои

### UI

`src/app/pages/**`: `AppComponent` (native Tailwind shell: header, Home link, Login link, account `<details>` с displayName и logout), `HomePageComponent`, `LoginPageComponent`, `ChatPageComponent`, `ChatViewPageComponent`, `TestPageComponent`, `Error*Component`. PrimeNG и Tailwind используются прямо в шаблонах.

### Тема и оболочка

- `providePrimeNG` в `src/app/app.config.ts` использует selective Aura preset `AuraSelective` (`@primeuix/themes/aura/base` плюс `button`, `inputgroup`, `inputtext`, `ripple`, `skeleton`, `textarea`); полный preset Aura не импортируется. Страницы с PrimeNG-компонентами вынесены в lazy chunks.
- `AppComponent` переработан на нативные Tailwind-элементы без PrimeNG shell-стека (кнопок, меню и иконок PrimeNG): Home link `routerLink="/"` с `aria-label="Home"`, анонимный Login `routerLink="/login"`, авторизованный `<details>/<summary>` с `displayName` и logout-кнопкой, вызывающей `AuthService.signOut()` с переходом на `/`. Наблюдаемые взаимодействия и `currentPrincipal` сохранены; PrimeNG-части оболочки заменены и не загружаются eager.

### Сервисы и DI

Сервисы регистрируются через `InjectionToken` + `*Impl` в `app.config.ts`; потребители используют `inject(TOKEN)`.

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
- Фактическое поведение `ng serve`, CORS/SSE и production reverse proxy не проверялось. `npm run build`, `npm run lint`, `npm run typecheck`, `npm run format:check` и `npm test` проходят; production proxy проверен только статически.
- Реальные схемы ответов и коды ошибок backend не проверялись в runtime; источник — backend Spec и код.

## Карта файлов

- `src/main.ts` — bootstrap.
- `src/app/app.config.ts` — DI, providers, router, PrimeNG (selective Aura).
- `src/app/app.routes.ts` — маршруты (`/` eager, остальные lazy через `loadComponent`).
- `src/app/pages/**` — UI-компоненты.
- `src/app/service/**` — HTTP-сервисы и токены.
- `src/app/security/**` — principal, guards, директивы.
- `src/app/http/HttpSecurityInterceptor.ts` — глобальная обработка 401/403.
- `src/app/model/**` — модели и пагинация.
- `src/environments/**` — адреса сервисов и заголовок identity.
- `src/app/**/*.spec.ts` — поведенческие тесты.
- `src/testing/fakes.ts` — тестовые дублёры сервисов, `FakeEventSource`, фабрики данных.
- `src/testing/vitest-setup.ts` — setup для Vitest (jsdom).
