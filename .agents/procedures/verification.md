# Проверка изменений

Процедура. Не Rule и не отдельная категория документации; процессная часть `AGENTS.md`. Объём проверки выбирай соразмерно риску; полную проверку для мелкой правки не запускай.

## Команды

- Установка: `npm ci` по `package-lock.json`. Нужна перед проверками, если `node_modules` отсутствует или устарел.
- Node.js: pin `26.15.0` в `.nvmrc` и `engines.node`; CI ставит Node по `node-version-file: .nvmrc`. `engine-strict` advisory.
- Сборка: `npm run build` (`ng build`, `@angular/build:application`, production-конфигурация по умолчанию) — проходит без budget warning; initial `431.12 kB` raw / `116.27 kB` transfer. Пороги production budgets в `angular.json` без изменений: initial `500kB` warning / `1MB` error, `anyComponentStyle` `4kB` warning / `8kB` error.
- Тесты: `npm test` (`ng test` через `@angular/build:unit-test`, Vitest + jsdom, `watch: false` в `angular.json`) — однократный non-watch прогон; текущий baseline — 68 tests в 16 файлах.
- Линтер: `npm run lint` (`ng lint`, ESLint 10 flat config). Гейт зелёный при 0 errors; фактический результат — 0 errors / 55 warnings; 59 warn-level baseline findings задокументированы в `eslint.config.js`.
- Typecheck: `npm run typecheck` (`tsc --noEmit` для `tsconfig.app.json` и `tsconfig.spec.json`).
- Форматирование: `npm run format` (write) и `npm run format:check` (check) — Prettier только по новым и изменённым файлам через `scripts/format-changed.mjs`.
- База для changed-file проверки: `FORMAT_BASE`; в CI — base SHA события; локально — fallback `main`. PowerShell:
  `$env:FORMAT_BASE='main'; npm run format:check`. Неразрешимая база — ненулевой exit, не молчаливый pass.

Соответствие шагам CI (`.github/workflows/ci.yml`, workflow `CI`, job `quality`): Checkout — `actions/checkout@v4`; Setup Node — `actions/setup-node@v4` (`node-version-file: .nvmrc`, npm cache); Install dependencies — `npm ci`; Lint — `npm run lint`; Typecheck — `npm run typecheck`; Check formatting of changed files — `npm run format:check`; Build — `npm run build`; Test — `npm test`.

Других гейтов нет: e2e, a11y, визуальная регрессия и coverage не настроены. `npm audit` не входит в гейты; остаётся t5 residual — 1 high (`tar <=8.0.1`), не исправим в стеке Angular 21, отдельный follow-up. Удалённый статус CI проверяется пользователем после push; локальные команды его не подтверждают.

## Выбор проверки

- Только документация или правила — приложение не запускай; для изменённых `.md` достаточно `FORMAT_BASE=<base> npm run format:check`.
- Локальная правка без изменения поведения (типы, имена, текст) — `npm run typecheck` и `npm run lint`.
- Изменение поведения компонента, сервиса, guard, interceptor или модели — `npm run typecheck`, `npm run lint`, `npm run build` и релевантные specs; при сомнении — весь набор `npm test`.
- Изменение конфигурации сборки, окружений, зависимостей или скриптов — полный набор гейтов: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`, `npm test`.
- Не запускай весь набор тестов, если можно ограничиться затронутыми файлами; если готового способа ограничить прогон нет, зафиксируй это.

## Правила отчёта

- Не утверждай, что проверка прошла, если команда не запускалась.
- Указывай точную команду и результат.
- Если проверка недоступна или упала по инфраструктурной причине, отделяй это от результата изменения.

Состояние тестовой инфраструктуры и известные ограничения фиксируются отдельно как факты текущей реализации; процедура их не дублирует.
