import assert from "node:assert/strict";
import test from "node:test";

const origin = "http://127.0.0.1:5173";

test("календарь открывается и получает ответ API через фронтенд", async () => {
  const page = await fetch(origin);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<title>Календарь звонков<\/title>/);

  const health = await fetch(new URL("/api/health", origin));
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: "ok" });
});

test("гость переходит к выбору типа встречи и возвращается на главную", async () => {
  const home = await fetch(origin);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /<h1>Запись на звонок<\/h1>/);
  assert.ok(html.includes("<p>Выберите тип встречи и удобное время. Регистрация не нужна</p>"));

  const booking = html.match(/<a\b[^>]*\shref="([^"]+)"[^>]*>Записаться<\/a>/);
  assert.ok(booking, "На главной есть ссылка «Записаться»");
  const destination = new URL(booking[1], home.url);
  assert.equal(destination.href, origin + "/meetings");
  const meetings = await fetch(destination);
  assert.equal(meetings.status, 200);
  const content = await meetings.text();
  assert.match(content, /<h1>Выберите тип встречи<\/h1>/);
  assert.ok(content.includes("<p>Здесь появятся доступные типы встреч</p>"));

  const back = content.match(/<a\b[^>]*\shref="([^"]+)"[^>]*>На главную<\/a>/);
  assert.ok(back, "На странице выбора есть ссылка «На главную»");
  const returned = await fetch(new URL(back[1], meetings.url));
  assert.equal(returned.url, origin + "/");
  assert.match(await returned.text(), /<h1>Запись на звонок<\/h1>/);
});
