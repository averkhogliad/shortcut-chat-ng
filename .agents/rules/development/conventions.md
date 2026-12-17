# Соглашения разработки

Обязательные соглашения проекта.

## Компоненты

- Соблюдай текущий стек и DI-механизм; не заменяй их без задачи.
- Компонент standalone; зависимости в `imports`, шаблон и стили через `templateUrl`/`styleUrl`.
- Не создавай `NgModule` и не переводи существующие компоненты на модульный стиль без задачи.
- Следуй стилю окружающего файла: импорты, именование, отступы, порядок членов класса.

## Состояние и данные

- Локальное состояние: `BehaviorSubject`, `signal`, `toSignal`; допускаются мутабельные аккумуляторы в компонентах.
- Не добавляй NgRx, Akita или собственный store без обоснования задачей.
- Модели — классы в `src/app/model/**`. Не превращай их в интерфейсы без необходимости.
- Формы преимущественно template-driven (`ngModel`, template refs). Reactive forms допустимы, если так проще в задаче.

## HTTP и API

- База URL — `environment.services.{users,chats,messages,notifications}`; не хардкодь адреса сервисов.
- Заголовок identity — `environment.security.header`; значение — `accountId` из principal.
- Production-значение — `''`: пути имеют вид `/users/...`, `/chats`, `/messages`, `/subscribe?...` без ведущего `//`. Публичный origin завершает внешний reverse proxy (стратегия A); префиксы и слэши в коде не добавляй.

## Окружение и инструменты

- Node.js — `26.15.0` (`.nvmrc`, `engines.node`). Зависимости ставь через `npm ci` по lockfile; версии не поднимай без задачи.
- `engine-strict` остаётся advisory: другая версия Node даёт `EBADENGINE`, установка не блокируется. Не добавляй `.npmrc` и не меняй pin попутно.
- Проверки: `npm run lint`, `npm run typecheck`, `npm run build`, `npm test`; форматирование — `npm run format` и `npm run format:check`. Команды бери из `package.json`, не выдумывай.
- CI — `.github/workflows/ci.yml`, job `quality`: те же проверки (`npm ci`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build`, `npm test`), Node из `.nvmrc` (`node-version-file`). Локально зелёная проверка не означает, что удалённый прогон зелёный.

## Стиль

- `.editorconfig`: UTF-8, 2 пробела, final newline, trim trailing whitespace; для TS — single quotes.
- Формат — Prettier (`.prettierrc`): single quotes, `printWidth: 100`, `trailingComma: "all"`, `endOfLine: auto`; `.prettierignore` исключает `node_modules/`, `dist/`, `.angular/`, `coverage/`, `package-lock.json`, `.execution/`.
- Prettier применяется только к новым и изменённым файлам (`scripts/format-changed.mjs`); база — `FORMAT_BASE`, в CI — base SHA события, локально — `main`. Массовое переформатирование репозитория не выполняется.
- Не переформатируй существующие файлы ради единообразия.
- `npm run lint` должен оставаться без errors. 59 warn-level baseline findings задокументированы в `eslint.config.js`; фактический результат — 0 errors / 55 warnings. Не добавляй `eslint-disable` и не повышай правила до `error` без задачи.
- `npm run typecheck` должен проходить без диагностик.

## Безопасные изменения

- Не делай несвязанный рефакторинг и массовое переформатирование.
- Не меняй поведение соседних функций ради «чистоты».
- Сохраняй незакоммиченные изменения. Перед правкой проверь `git status` и diff целевых файлов; не откатывай и не перезаписывай чужие правки.
- Не добавляй в правила, конфигурацию и код секреты, токены, пароли и реальные идентификаторы пользователей.
- Не создавай коммиты без явной просьбы.
- Не исправляй технический долг вне отдельной задачи.
