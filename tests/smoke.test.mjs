import assert from "node:assert/strict";
import test from "node:test";

const origin = "http://127.0.0.1:5173";

const homeHeading = "<h1>Запись на звонок</h1>";
const catalogHeading = "<h1>Выберите тип встречи</h1>";
const emptyCatalog = '<p class="empty">Пока нет доступных типов встреч</p>';

test("календарь открывается и получает ответ API через фронтенд", async () => {
  const page = await fetch(origin);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<title>Календарь звонков<\/title>/);

  const health = await fetch(new URL("/api/health", origin));
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });
});

test("каталог типов встреч отдаётся через фронтенд по контракту", async () => {
  const response = await fetch(new URL("/api/event-types", origin));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^application\/json/);

  const types = await response.json();
  assert.equal(types.length, 2);
  assert.deepEqual(
    types.map(({ id, title, description, durationMinutes }) => ({ id, title, description, durationMinutes })),
    [
      { id: "consultation", title: "Консультация", description: "Разберём вопрос и наметим шаги", durationMinutes: 60 },
      { id: "express", title: "Экспресс-встреча", description: "Короткий разговор на 15 минут", durationMinutes: 15 },
    ],
  );
});

test("страница каталога подключает скрипт и показывает пустое состояние до загрузки", async () => {
  const meetings = await fetch(new URL("/meetings", origin));
  assert.equal(meetings.status, 200);
  const content = await meetings.text();
  assert.ok(content.includes(catalogHeading));
  assert.ok(content.includes(emptyCatalog), "Пустое состояние каталога видно без JavaScript");
  assert.match(content, /<script\b[^>]*type="module"[^>]*src="\/src\/meetings\.tsx"[^>]*><\/script>/);
});

test("гость переходит к выбору типа встречи и возвращается на главную", async () => {
  const home = await fetch(origin);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.ok(html.includes(homeHeading));
  assert.ok(html.includes("<p>Выберите тип встречи и удобное время. Регистрация не нужна</p>"));

  const booking = html.match(/<a\b[^>]*\shref="([^"]+)"[^>]*>Записаться<\/a>/);
  assert.ok(booking, "На главной есть ссылка «Записаться»");
  const destination = new URL(booking[1], home.url);
  assert.equal(destination.href, origin + "/meetings");
  const meetings = await fetch(destination);
  assert.equal(meetings.status, 200);
  const content = await meetings.text();
  assert.ok(content.includes(catalogHeading));
  assert.ok(content.includes(emptyCatalog));

  const back = content.match(/<a\b[^>]*\shref="([^"]+)"[^>]*>На главную<\/a>/);
  assert.ok(back, "На странице выбора есть ссылка «На главную»");
  const returned = await fetch(new URL(back[1], meetings.url));
  assert.equal(returned.url, origin + "/");
  const returnedHtml = await returned.text();
  assert.ok(returnedHtml.includes(homeHeading));
});

test("владелец приходит с главной на страницу создания типа встречи", async () => {
  const home = await fetch(origin);
  assert.equal(home.status, 200);
  const html = await home.text();
  const owner = html.match(/<a\b[^>]*\shref="([^"]+)"[^>]*>Для владельца<\/a>/);
  assert.ok(owner, "На главной есть ссылка «Для владельца»");
  const destination = new URL(owner[1], home.url);
  assert.equal(destination.href, origin + "/owner");

  const page = await fetch(destination);
  assert.equal(page.status, 200);
  const content = await page.text();
  assert.ok(content.includes("<h1>Для владельца</h1>"));
  assert.match(content, /<script\b[^>]*type="module"[^>]*src="\/src\/owner\.tsx"[^>]*><\/script>/);
});
