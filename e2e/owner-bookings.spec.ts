import { expect, test } from "@playwright/test";
import { addMinutes, chooseDay, dayLabel, lastWeekday, moscowDate, startsWith } from "./helpers";

// Время на странице владельца — московское независимо от пояса браузера: сценарий идёт в чужом поясе.
test.use({ timezoneId: "Pacific/Honolulu" });

test("владелец видит запись гостя в списке предстоящих встреч", async ({ page, request }) => {
  // Свой тип встречи с уникальными идентификатором и названием: карточку в списке владельца ищем по названию,
  // поэтому оно не должно повторяться от запуска к запуску.
  const stamp = Date.now();
  const id = `owner-${stamp}`;
  const title = `Стратегическая сессия ${stamp}`;
  const created = await request.post("/api/event-types", {
    data: { id, title, description: "Разберём цели и наметим шаги", durationMinutes: 30 },
  });
  expect(created.status()).toBe(201);

  // Гость записывается через интерфейс на последний будний день окна — первое свободное время.
  await page.goto(`/booking?type=${id}`);
  const weekday = lastWeekday(moscowDate(new Date()));
  await chooseDay(page, weekday);
  const times = startsWith(page);
  await expect(times.first()).toBeVisible();
  const start = (await times.first().textContent()) ?? "";
  expect(start).toMatch(/^\d{2}:\d{2}$/);
  await times.first().click();
  await page.getByLabel("Имя").fill("Анна Смирнова");
  await page.getByLabel("Email").fill("anna@example.com");
  await page.getByRole("button", { name: "Записаться" }).click();
  await expect(page.getByRole("status")).toContainText("вы записаны");

  // Владелец открывает свою страницу: список загружается сам, встреча — с типом, временем и контактами гостя.
  await page.goto("/owner");
  const list = page.getByRole("region", { name: "Предстоящие встречи" });
  const card = list.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(dayLabel(weekday));
  await expect(card).toContainText(`${start}–${addMinutes(start, 30)}`);
  await expect(card).toContainText("по Москве");
  await expect(card).toContainText("Анна Смирнова");
  await expect(card).toContainText("anna@example.com");

  // Кнопка «Обновить» перезагружает список, не теряя встречу.
  await list.getByRole("button", { name: "Обновить" }).click();
  await expect(list.getByRole("button", { name: "Обновить" })).toBeEnabled();
  await expect(card).toContainText("anna@example.com");
});
