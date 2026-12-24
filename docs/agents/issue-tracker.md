# GitHub Issues

Карты решений, спецификации и тикеты публикуем в [eddardlax6/ai-for-developers-project-386](https://github.com/eddardlax6/ai-for-developers-project-386/issues). Работаем через GitHub CLI из корня проекта.

- Проверить репозиторий — `gh repo view --json nameWithOwner`.
- Прочитать задачу — `gh issue view <номер> --comments`. Получить список открытых — `gh issue list`.
- Создать задачу — `gh issue create --title "Заголовок" --body-file описание.md`. Связывайте тикеты со спецификацией через подзадачи GitHub, зависимости указывайте через связи блокировки.

PRs as a request surface: no.

Подробные команды для карт решений и зависимостей приведены в [инструкции набора](../../.agents/skills/setup-matt-pocock-skills/issue-tracker-github.md).
