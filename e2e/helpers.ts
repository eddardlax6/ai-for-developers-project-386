import type { Page } from "@playwright/test";

/*
Общие помощники браузерных сценариев: календарные даты и времена по Москве и локаторы страницы
выбора времени. Сценарии записи берут свой тип встречи с уникальным идентификатором и последний
будний день окна — первый будний день занят проверкой 33 слотов «Консультации».
*/

// moscowDate — календарная дата момента по Москве в виде YYYY-MM-DD.
export function moscowDate(moment: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(moment);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function isWeekend(date: string): boolean {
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

export function firstDayMatching(today: string, matches: (date: string) => boolean): string {
  return dayMatching(today, matches, "start");
}

// lastWeekday — последний будний день окна записи: сценарии записи уходят туда, чтобы не трогать
// первый будний день, на который опирается проверка 33 слотов «Консультации».
export function lastWeekday(today: string): string {
  return dayMatching(today, (date) => !isWeekend(date), "end");
}

// dayLabel — подпись дня, как на странице (formatDayLabel): «пт, 16 января».
export function dayLabel(date: string): string {
  return new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "long" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

// addMinutes — календарное время через minutes минут: «09:45» → «10:15».
export function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(":").map(Number);
  const total = hours * 60 + mins + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

// moscowTimestamp — метка UTC (ISO) для календарных времени и даты по Москве; у Москвы нет перехода на летнее время.
export function moscowTimestamp(date: string, time: string): string {
  return new Date(`${date}T${time}:00+03:00`).toISOString();
}

// chooseDay открывает день окна записи на странице выбора времени.
export async function chooseDay(page: Page, date: string) {
  await page.locator("button", { has: page.locator(`time[datetime="${date}"]`) }).click();
}

// startsWith — кнопки-времена выбранного дня.
export function startsWith(page: Page) {
  return page.getByRole("group", { name: /^Время начала/ }).getByRole("button");
}
