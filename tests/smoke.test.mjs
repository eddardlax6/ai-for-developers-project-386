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
