import { expect, test } from "@playwright/test";

test("гость переходит с главной к каталогу и видит типы встреч", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Записаться" }).click();
  await expect(page).toHaveURL(/\/meetings$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Выберите тип встречи");

  await expect(page.getByRole("heading", { name: "Консультация" })).toBeVisible();
  await expect(page.getByText("Разберём вопрос и наметим шаги")).toBeVisible();
  await expect(page.getByText("60 минут", { exact: true })).toBeVisible();

  await expect(page.getByRole("heading", { name: "Экспресс-встреча" })).toBeVisible();
  await expect(page.getByText("Короткий разговор на 15 минут")).toBeVisible();
  await expect(page.getByText("15 минут", { exact: true })).toBeVisible();

  await expect(page.getByText("Пока нет доступных типов встреч")).toBeHidden();
});
