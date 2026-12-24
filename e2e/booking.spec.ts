import { expect, test, type Page } from "@playwright/test";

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

// dayMatching — день окна записи (сегодня и следующие 13), удовлетворяющий условию: первый от начала или от конца.
function dayMatching(today: string, matches: (date: string) => boolean, from: "start" | "end"): string {
  const offsets = Array.from({ length: 14 }, (_, offset) => offset);
  if (from === "end") offsets.reverse();
  for (const offset of offsets) {
    const date = addDays(today, offset);
    if (matches(date)) return date;
  }
  throw new Error("в окне записи нет такого дня");
}

function firstDayMatching(today: string, matches: (date: string) => boolean): string {
  return dayMatching(today, matches, "start");
}

// lastWeekday — последний будний день окна записи: сценарии записи уходят туда, чтобы не трогать
// первый будний день, на который опирается проверка 33 слотов «Консультации».
function lastWeekday(today: string): string {
  return dayMatching(today, (date) => !isWeekend(date), "end");
}

// dayLabel — подпись дня, как на странице (formatDayLabel): «пт, 16 января».
function dayLabel(date: string): string {
  return new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "long" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

// addMinutes — календарное время через minutes минут: «09:45» → «10:15».
function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(":").map(Number);
  const total = hours * 60 + mins + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// moscowTimestamp — метка UTC (ISO) для календарных времени и даты по Москве; у Москвы нет перехода на летнее время.
function moscowTimestamp(date: string, time: string): string {
  return new Date(`${date}T${time}:00+03:00`).toISOString();
}

// chooseDay открывает день окна записи на странице выбора времени.
async function chooseDay(page: Page, date: string) {
  await page.locator("button", { has: page.locator(`time[datetime="${date}"]`) }).click();
}

// startsWith — кнопки-времена выбранного дня.
function startsWith(page: Page) {
  return page.getByRole("group", { name: /^Время начала/ }).getByRole("button");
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
  await chooseDay(page, weekday);
  const times = startsWith(page);
  await expect(times).toHaveCount(33);
  await expect(times.first()).toHaveText("09:00");
  await expect(times.last()).toHaveText("17:00");

  // Выбранное время помечается; запись на него появится в следующем тикете.
  await page.getByRole("button", { name: "10:00", exact: true }).click();
  await expect(page.getByRole("button", { name: "10:00", exact: true })).toHaveAttribute("aria-pressed", "true");

  // Выходной внутри окна — свободного времени нет.
  const weekend = firstDayMatching(today, isWeekend);
  await chooseDay(page, weekend);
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

test("гость записывается на выбранное время и видит подтверждение", async ({ page, request }) => {
  // Свой тип встречи с уникальным идентификатором и длительностью 30 минут: сценарии повторяемы против того же
  // сервера без перезапуска и не мешают проверкам каталога, которые ищут «15 минут» и «60 минут» строго.
  const id = `session-${Date.now()}`;
  const created = await request.post("/api/event-types", {
    data: { id, title: "Стратегическая сессия", description: "Разберём цели и наметим шаги", durationMinutes: 30 },
  });
  expect(created.status()).toBe(201);

  await page.goto("/meetings");
  // Карточку находим по ссылке с уникальным идентификатором: от прошлых запусков в каталоге могут остаться одноимённые.
  const card = page.locator("li").filter({ has: page.locator(`a[href="/booking?type=${id}"]`) });
  await expect(card).toHaveCount(1);
  await expect(card.getByText("30 минут", { exact: true })).toBeVisible();
  await card.getByRole("link", { name: "Выбрать «Стратегическая сессия»" }).click();
  await expect(page).toHaveURL(new RegExp(`/booking\\?type=${id}$`));

  // Последний будний день окна: гость берёт первое свободное время — от прошлых запусков могли остаться записи.
  const today = moscowDate(new Date());
  const weekday = lastWeekday(today);
  await chooseDay(page, weekday);
  const times = startsWith(page);
  await expect(times.first()).toBeVisible();
  const start = (await times.first().textContent()) ?? "";
  expect(start).toMatch(/^\d{2}:\d{2}$/);

  // До выбора времени формы нет; после выбора гость указывает имя и email.
  await expect(page.getByRole("button", { name: "Записаться" })).toHaveCount(0);
  await times.first().click();
  await page.getByLabel("Имя").fill("Анна Смирнова");
  await page.getByLabel("Email").fill("anna@example.com");
  await page.getByRole("button", { name: "Записаться" }).click();

  const confirmation = page.getByRole("status");
  await expect(confirmation).toContainText("Стратегическая сессия");
  await expect(confirmation).toContainText(dayLabel(weekday));
  await expect(confirmation).toContainText(`${start}–${addMinutes(start, 30)} по Москве`);
  await expect(confirmation).toContainText("Анна Смирнова");
  await page.getByRole("link", { name: "Записаться на другую встречу" }).click();
  await expect(page).toHaveURL(/\/meetings$/);
});

test("гость видит понятное сообщение, если выбранное время успели занять", async ({ page, request }) => {
  const id = `clash-${Date.now()}`;
  // Длительность 45 минут не встречается у демо-типов: каталог ищет «15 минут» и «60 минут» строго.
  const created = await request.post("/api/event-types", {
    data: { id, title: "Разбор задачи", description: "Сорок пять минут на одну задачу", durationMinutes: 45 },
  });
  expect(created.status()).toBe(201);

  // Страница открыта и показывает свободные времена; затем это же время занимает другой гость через настоящий API.
  await page.goto(`/booking?type=${id}`);
  const weekday = lastWeekday(moscowDate(new Date()));
  await chooseDay(page, weekday);
  const times = startsWith(page);
  const start = (await times.first().textContent()) ?? "";
  const booked = await request.post("/api/bookings", {
    data: { meetingTypeId: id, startsAt: moscowTimestamp(weekday, start), guestName: "Борис", guestEmail: "boris@example.com" },
  });
  expect(booked.status()).toBe(201);

  // На открытой странице гость выбирает уже занятое время и отправляет форму.
  await page.getByRole("button", { name: start, exact: true }).click();
  await page.getByLabel("Имя").fill("Анна");
  await page.getByLabel("Email").fill("anna@example.com");
  await page.getByRole("button", { name: "Записаться" }).click();

  await expect(page.getByRole("alert")).toHaveText("Это время уже заняли. Выберите другой слот.");
  // Список времён обновился: занятое время исчезло, выбор сброшен — формы нет.
  await expect(page.getByRole("button", { name: start, exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Записаться" })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("форма гостя показывает ошибки у полей", async ({ page }) => {
  await page.goto("/booking?type=express");
  await chooseDay(page, lastWeekday(moscowDate(new Date())));
  await startsWith(page).first().click();

  // Пустые имя и email форма замечает до отправки: ошибки видны у тех же полей.
  await page.getByRole("button", { name: "Записаться" }).click();
  await expect(page.getByLabel("Имя")).toHaveAttribute("aria-describedby", "guestName-error");
  await expect(page.getByText("Имя обязательно")).toBeVisible();
  await expect(page.getByLabel("Имя")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-describedby", "guestEmail-error");
  await expect(page.getByText("Email обязателен")).toBeVisible();
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);

  // Email без точки в домене форма замечает тоже; имя уже верное, и форма снова готова к отправке.
  await page.getByLabel("Имя").fill("Анна");
  await page.getByLabel("Email").fill("anna@localhost");
  await page.getByRole("button", { name: "Записаться" }).click();
  await expect(page.getByText("Email должен выглядеть как адрес: текст, «@» и домен с точкой, без пробелов")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Имя")).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Записаться" })).toBeEnabled();
});
