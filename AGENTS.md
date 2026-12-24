# Календарь звонков

- Для бекенда используем Go.
- Для этого курса храним `AGENTS.md` в корне репозитория. Для остальных проектов рабочие инструкции храним только в `/Users/edd/codex`.
- Оформляем сообщения коммитов по Conventional Commits, например `feat: добавить календарь`.
- Создаём коммиты и выполняем `git push` только по отдельной явной просьбе пользователя для каждого действия.

## Команды

- Локальный запуск — `docker compose up -d`. Фронтенд открывается на `http://localhost:5173`, API доступен через него по пути `/api/health`. При старте фронтенд устанавливает зависимости и генерирует SDK из `api/main.tsp`.
- Логи — `docker compose logs -f`. Остановка — `docker compose down`.
- Все проверки локально и в GitHub Actions — `sh scripts/check.sh`. Команда поднимает временные контейнеры, запускает линтеры, Go-тесты, сборку с проверкой типов и дымовой HTTP-тест.
- Отдельно в работающих контейнерах — `docker compose exec api go test ./...`, `docker compose exec api go vet ./...`, `docker compose exec web npm run lint`, `docker compose exec web npm run build` и `docker compose exec web npm run test:smoke`.

## Agent skills

В Codex вызывайте скилл по имени, например «Запусти скилл wayfinder». Установленные инструкции находятся в `.agents/skills/`.

- Карты решений, спецификации и тикеты ведём в [GitHub Issues проекта](docs/agents/issue-tracker.md).
- Для разбора задач используем [пять стандартных меток](docs/agents/triage-labels.md).
- Термины и архитектурные решения записываем по [правилам предметной области](docs/agents/domain.md).
