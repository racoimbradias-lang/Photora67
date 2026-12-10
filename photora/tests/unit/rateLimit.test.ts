import { test } from "node:test";
import assert from "node:assert/strict";
import { clientIp, rateLimit } from "../../src/lib/rateLimit.ts";

test("bloqueia depois do limite e informa o tempo de espera", () => {
  const key = `t-${Math.random()}`;
  assert.equal(rateLimit(key, 2, 60_000).ok, true);
  assert.equal(rateLimit(key, 2, 60_000).ok, true);
  const third = rateLimit(key, 2, 60_000);
  assert.equal(third.ok, false);
  assert.ok(third.retryAfter > 0 && third.retryAfter <= 60);
});

test("libera de novo quando a janela expira", async () => {
  const key = `t-${Math.random()}`;
  assert.equal(rateLimit(key, 1, 30).ok, true);
  assert.equal(rateLimit(key, 1, 30).ok, false);
  await new Promise(r => setTimeout(r, 50));
  assert.equal(rateLimit(key, 1, 30).ok, true);
});

test("chaves diferentes não se afetam", () => {
  const a = `t-${Math.random()}`, b = `t-${Math.random()}`;
  assert.equal(rateLimit(a, 1, 60_000).ok, true);
  assert.equal(rateLimit(a, 1, 60_000).ok, false);
  assert.equal(rateLimit(b, 1, 60_000).ok, true);
});

test("clientIp usa o primeiro IP de x-forwarded-for", () => {
  assert.equal(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })), "203.0.113.7");
  assert.equal(clientIp(new Headers({ "x-real-ip": "198.51.100.2" })), "198.51.100.2");
  assert.equal(clientIp(new Headers()), "desconhecido");
});
