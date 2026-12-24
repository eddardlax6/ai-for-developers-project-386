import { expect, test } from "@playwright/test";

// Время на странице — московское независимо от пояса браузера: сценарий идёт в чужом поясе.
test.use({ timezoneId: "Pacific/Honolulu" });

// moscowDate — календарная дата момента по Москве в виде YYYY-MM-DD.
function moscowDate(moment: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(moment);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function isWeekend(date: string): boolean {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return weekday === 0 || weekday === 6;
}

// firstDayMatching — первый день окна записи (сегодня и следующие 13), удовлетворяющий условию.
function firstDayMatching(today: string, matches: (date: string) => boolean): string {
  for (let offset = 0; offset < 14; offset += 1) {
    const date = addDays(today, offset);
    if (matches(date)) return date;
  }
  throw new Error("в окне записи нет такого дня");
}

test("гость выбирает тип встречи в каталоге и видит свободное время", async ({ page }) => {
  await page.goto("/meetings");
  await page.getByRole("link", { name: "Выбрать «Консультация»" }).click();
  await expect(page).toHaveURL(/\/booking\?type=consultation$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Выбор времени");
  await expect(page.getByRole("heading", { level: 2, name: "Консультация" })).toBeVisible();
  await expect(page.getByText("60 минут", { exact: true })).toBeVisible();

  // Окно записи начинается с сегодняшнего дня по Москве и занимает 14 дней.
  const today = moscowDate(new Date());
  const days = page.getByRole("group", { name: "День встречи" }).getByRole("button");
  await expect(days).toHaveCount(14);
  await expect(days.first().locator("time")).toHaveAttribute("datetime", today);

  // Будний день впереди: целые рабочие сутки «Консультации» — с 09:00 до 17:00 по Москве.
  const weekday = firstDayMatching(today, (date) => date !== today && !isWeekend(date));
  await page.locator("button", { has: page.locator(`time[datetime="${weekday}"]`) }).click();
  const times = page.getByRole("group", { name: /^Время начала/ }).getByRole("button");
  await expect(times).toHaveCount(33);
  await expect(times.first()).toHaveText("09:00");
  await expect(times.last()).toHaveText("17:00");

  // Выбранное время помечается; запись на него появится в следующем тикете.
  await page.getByRole("button", { name: "10:00", exact: true }).click();
  await expect(page.getByRole("button", { name: "10:00", exact: true })).toHaveAttribute("aria-pressed", "true");

  // Выходной внутри окна — свободного времени нет.
  const weekend = firstDayMatching(today, isWeekend);
  await page.locator("button", { has: page.locator(`time[datetime="${weekend}"]`) }).click();
  await expect(page.getByRole("status")).toHaveText("На этот день свободного времени нет");
  await expect(times).toHaveCount(0);

  await page.getByRole("link", { name: "Все типы встреч" }).click();
  await expect(page).toHaveURL(/\/meetings$/);
});

test("неизвестный тип встречи объясняет ошибку и возвращает в каталог", async ({ page }) => {
  await page.goto("/booking?type=no-such-type");

  await expect(page.getByRole("status")).toContainText("Этот тип встречи не найден");
  await page.getByRole("link", { name: "Все типы встреч" }).click();
  await expect(page).toHaveURL(/\/meetings$/);
});
