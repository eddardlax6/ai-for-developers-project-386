import { expect, test } from "@playwright/test";

test("владелец создаёт тип встречи, и гость видит его в каталоге", async ({ page }) => {
  // Идентификатор уникален на запуск: данные живут в памяти сервера, и повторный запуск
  // сценария против того же сервера не должен спотыкаться о повторный идентификатор.
  const id = `intro-${Date.now()}`;
  await page.goto("/");
  await page.getByRole("link", { name: "Для владельца" }).click();
  await expect(page).toHaveURL(/\/owner$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Для владельца");

  await page.getByLabel("Идентификатор").fill(id);
  await page.getByLabel("Название").fill("Знакомство");
  await page.getByLabel("Описание").fill("Обсудим задачу");
  await page.getByLabel("Длительность в минутах").fill("30");
  await page.getByRole("button", { name: "Создать" }).click();

  await expect(page.getByRole("status")).toContainText("Тип встречи «Знакомство» создан");
  await page.getByRole("link", { name: "Показать в каталоге" }).click();
  await expect(page).toHaveURL(/\/meetings$/);
  // Карточку находим по ссылке с уникальным идентификатором: от прошлых запусков в каталоге могут быть другие «Знакомства».
  const card = page.locator("li").filter({ has: page.locator(`a[href="/booking?type=${id}"]`) });
  await expect(card).toHaveCount(1);
  await expect(card.getByRole("heading", { name: "Знакомство" })).toBeVisible();
  await expect(card.getByText("Обсудим задачу")).toBeVisible();
  await expect(card.getByText("30 минут", { exact: true })).toBeVisible();
  await expect(card.getByRole("link", { name: "Выбрать «Знакомство»" })).toBeVisible();
});

test("форма владельца показывает ошибки у полей", async ({ page }) => {
  await page.goto("/owner");

  // Пустое название форма замечает до отправки: идентификатор не обязан существовать, но берём уникальный.
  await page.getByLabel("Идентификатор").fill(`intro-form-${Date.now()}`);
  await page.getByLabel("Название").fill("   ");
  await page.getByLabel("Описание").fill("Обсудим задачу");
  await page.getByLabel("Длительность в минутах").fill("30");
  await page.getByRole("button", { name: "Создать" }).click();

  await expect(page.getByLabel("Название")).toHaveAttribute("aria-describedby", "title-error");
  await expect(page.getByText("Название обязательно")).toBeVisible();
  await expect(page.getByLabel("Название")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("status")).toHaveCount(0);

  // Повторный идентификатор знает только сервер: демо-тип «Консультация» существует всегда.
  await page.getByLabel("Идентификатор").fill("consultation");
  await page.getByLabel("Название").fill("Ещё одна консультация");
  await page.getByRole("button", { name: "Создать" }).click();

  await expect(page.getByText("Тип встречи с идентификатором «consultation» уже существует")).toBeVisible();
  await expect(page.getByLabel("Идентификатор")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("status")).toHaveCount(0);
  // После ошибки сервера форма снова готова к отправке.
  await expect(page.getByRole("button", { name: "Создать" })).toBeEnabled();
});
