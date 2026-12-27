import { } from "cloudflare:workers";

const CACHE_TTL_SECONDS = 180;
const MAX_QUERY_LENGTH = 100;
const MAX_PAGE = 100;

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin", "permissions-policy": "camera=(), microphone=(), geolocation=()", ...extraHeaders }
  });
}

function normalizeQuery(value) {
  return typeof value === "string" ? value.trim().replace(/\\s+/g, " ") : "";
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ status: "ok", runtime: "cloudflare-workers" });
    if (url.pathname === "/api") {
      if (request.method !== "GET") return json({ error: "Method not allowed." }, 405, { allow: "GET" });
      const query = normalizeQuery(url.searchParams.get("q"));
      const rawPage = url.searchParams.get("page") || "1";
      const page = Number(rawPage);
      if (!query || query.length > MAX_QUERY_LENGTH || !/^[1-9]\\d*$/.test(rawPage) || !Number.isSafeInteger(page) || page > MAX_PAGE) {
        return json({ error: "Enter a search term and a page number between 1 and 100." }, 400);
      }
      if (!env.NEWS_API_KEY) return json({ error: "The news feed is not configured yet. Add NEWS_API_KEY as a Worker secret." }, 503);

      const cacheKeyUrl = new URL(request.url);
      cacheKeyUrl.searchParams.set("q", query.toLowerCase());
      cacheKeyUrl.searchParams.set("page", String(page));
      const cacheKey = new Request(cacheKeyUrl.toString(), { method: "GET" });
      const cache = caches.default;
      const cached = await cache.match(cacheKey);
      if (cached) return new Response(cached.body, { status: cached.status, headers: { ...Object.fromEntries(cached.headers), "x-news-cache": "HIT" } });

      const upstream = new URL("https://newsapi.org/v2/everything");
      upstream.search = new URLSearchParams({ q: query, pageSize: "12", page: String(page), sortBy: "publishedAt", language: "en", apiKey: env.NEWS_API_KEY }).toString();
      try {
        const response = await fetch(upstream, { headers: { "accept": "application/json", "user-agent": "WebGazette/2.0" }, signal: AbortSignal.timeout(12000) });
        if (!response.ok) {
          if (response.status === 429) return json({ error: "The news provider is receiving too many requests. Please try again shortly." }, 429);
          return json({ error: "The news provider is temporarily unavailable. Please try again." }, 502);
        }
        const data = await response.json();
        if (data.status !== "ok" || !Array.isArray(data.articles)) return json({ error: "The news provider returned an unexpected response." }, 502);
        const result = json(data, 200, { "cache-control": `public, max-age=${CACHE_TTL_SECONDS}`, "x-news-cache": "MISS" });
        ctx.waitUntil(cache.put(cacheKey, result.clone()));
        return result;
      } catch (error) {
        console.error("News provider request failed:", error?.name || "unknown");
        return json({ error: "The news provider is temporarily unavailable. Please try again." }, 502);
      }
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    headers.set("x-content-type-options", "nosniff");
    headers.set("referrer-policy", "strict-origin-when-cross-origin");
    headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
    return new Response(assetResponse.body, { status: assetResponse.status, statusText: assetResponse.statusText, headers });
  }
}