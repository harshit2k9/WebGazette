const express = require("express");
const path = require("path");
const axios = require("axios");

const app = express();
const port = Number(process.env.PORT) || 8080;
const apiKey = process.env.NEWS_API_KEY;
const cache = new Map();
const requestLog = new Map();
const CACHE_TTL_MS = 3 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT = 45;

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use(express.static(path.join(__dirname, "public"), {
  etag: true,
  maxAge: process.env.NODE_ENV === "production" ? "1h" : 0
}));
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.get("/api", async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim().replace(/\s+/g, " ") : "";
  const page = Number.parseInt(req.query.page, 10) || 1;
  if (!query || query.length > 100 || !Number.isInteger(page) || page < 1 || page > 100) {
    return res.status(400).json({ error: "Enter a search term and a page number between 1 and 100." });
  }
  if (!apiKey) return res.status(503).json({ error: "The news feed is not configured yet. Add NEWS_API_KEY to the server environment." });

  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const recent = (requestLog.get(ip) || []).filter(timestamp => now - timestamp < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) return res.status(429).json({ error: "Too many requests. Please wait a moment and try again." });
  recent.push(now);
  requestLog.set(ip, recent);

  const cacheKey = query.toLowerCase() + ":" + page;
  const cached = cache.get(cacheKey);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    res.setHeader("X-News-Cache", "HIT");
    return res.json(cached.data);
  }

  try {
    const response = await axios.get("https://newsapi.org/v2/everything", {
      params: { q: query, pageSize: 12, page, sortBy: "publishedAt", language: "en", apiKey },
      timeout: 12000,
      headers: { "User-Agent": "WebGazette/2.0" }
    });
    const data = response.data;
    if (data.status !== "ok") return res.status(502).json({ error: "The news provider returned an unexpected response." });
    cache.set(cacheKey, { timestamp: now, data });
    if (cache.size > 250) {
      for (const [key, value] of cache) if (now - value.timestamp > CACHE_TTL_MS) cache.delete(key);
      while (cache.size > 250) cache.delete(cache.keys().next().value);
    }
    res.setHeader("X-News-Cache", "MISS");
    return res.json(data);
  } catch (error) {
    const upstreamStatus = error.response?.status;
    console.error("News provider request failed:", upstreamStatus || error.code || "unknown");
    return res.status(upstreamStatus === 429 ? 429 : 502).json({
      error: upstreamStatus === 429
        ? "The news provider is receiving too many requests. Please try again shortly."
        : "The news provider is temporarily unavailable. Please try again."
    });
  }
});

app.use((req, res) => {
  if (req.path.startsWith("/api")) return res.status(404).json({ error: "API endpoint not found." });
  return res.status(404).send("Page not found.");
});
app.listen(port, () => console.log("WebGazette listening on port " + port));