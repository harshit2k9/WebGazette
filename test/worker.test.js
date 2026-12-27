import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/worker.js";

test("health endpoint returns a Worker health response", async () => {
  const response = await worker.fetch(new Request("https://example.com/health"), {}, {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", runtime: "cloudflare-workers" });
});

test("API rejects missing search terms", async () => {
  const response = await worker.fetch(new Request("https://example.com/api"), {}, {});
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /search term/);
});

test("API rejects invalid page values", async () => {
  const response = await worker.fetch(new Request("https://example.com/api?q=india&page=0"), {}, {});
  assert.equal(response.status, 400);
});

test("API explains missing server secret without leaking anything", async () => {
  const response = await worker.fetch(new Request("https://example.com/api?q=india"), {}, {});
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /NEWS_API_KEY/);
});

test("unknown routes are delegated to static assets", async () => {
  const env = { ASSETS: { fetch: async () => new Response("static asset", { status: 200 }) } };
  const response = await worker.fetch(new Request("https://example.com/"), env, {});
  assert.equal(await response.text(), "static asset");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
});
