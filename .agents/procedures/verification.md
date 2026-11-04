# Проверка изменений

Процедура. Не Rule и не отдельная категория документации; процессная часть `AGENTS.md`. Объём проверки выбирай соразмерно риску; полную проверку для мелкой правки не запускай.

## Команды

- Установка: `npm ci` по `package-lock.json`. Нужна перед проверками, если `node_modules` отсутствует или устарел.
- Сборка: `npm run build` (`ng build`, production-конфигурация по умолчанию).
- Тесты: `npm test -- --watch=false --browsers=ChromeHeadless` — однократный headless-прогон, текущий baseline 68 specs. `npm test` без флагов запускает watch и GUI Chrome.
- Линтер: `npm run lint` (`ng lint`, ESLint 9 flat config). Гейт зелёный при 0 errors; 59 предсуществующих warnings — задокументированный baseline в `eslint.config.js`.
- Typecheck: `npm run typecheck` (`tsc --noEmit` для `tsconfig.app.json` и `tsconfig.spec.json`).
- Форматирование: `npm run format` (write) и `npm run format:check` (check) — Prettier только по новым и изменённым файлам через `scripts/format-changed.mjs`.
- База для changed-file проверки: `FORMAT_BASE`; в CI — base SHA события; локально — fallback `main`. PowerShell:
  `$env:FORMAT_BASE='main'; npm run format:check`. Неразрешимая база — ненулевой exit, не молчаливый pass.

Соответствие шагам CI (`.github/workflows/ci.yml`, workflow `CI`, job `quality`): Install dependencies — `npm ci`; Lint — `npm run lint`; Typecheck — `npm run typecheck`; Check formatting of changed files — `npm run format:check`; Build — `npm run build`; Provision Chrome; Test — `npm test -- --watch=false --browsers=ChromeHeadless`.

Других гейтов нет: e2e, a11y, визуальная регрессия и coverage не настроены. Удалённый статус CI проверяется пользователем после push; локальные команды его не подтверждают.

## Выбор проверки

- Только документация или правила — приложение не запускай; для изменённых `.md` достаточно `FORMAT_BASE=<base> npm run format:check`.
- Локальная правка без изменения поведения (типы, имена, текст) — `npm run typecheck` и `npm run lint`.
- Изменение поведения компонента, сервиса, guard, interceptor или модели — `npm run typecheck`, `npm run lint`, `npm run build` и релевантные specs; при сомнении — весь headless-набор.
- Изменение конфигурации сборки, окружений, зависимостей или скриптов — полный набор гейтов: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`, headless-тесты.
- Не запускай весь набор тестов, если можно ограничиться затронутыми файлами. Готового фильтра Karma в проекте нет; если ограничить нельзя, зафиксируй это.

## Правила отчёта

- Не утверждай, что проверка прошла, если команда не запускалась.
- Указывай точную команду и результат.
- Если проверка недоступна или упала по инфраструктурной причине, отделяй это от результата изменения.

Состояние тестовой инфраструктуры и известные ограничения фиксируются отдельно как факты текущей реализации; процедура их не дублирует.
