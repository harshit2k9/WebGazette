# WebGazette

**The world, in perspective.** A responsive editorial news reader with a Cloudflare Workers API and a server-side NewsAPI credential.

WebGazette is the canonical home of the projects formerly maintained as WebGazette and Newszzz. Their overlapping implementations have been consolidated here.

## Features
- Search news by topic, place, or keyword.
- Browse topic shortcuts: world, India, technology, business, science, sports, and culture.
- Responsive editorial layout with a featured lead story.
- Dark and light themes.
- Save articles to a local reading list.
- Pagination, refresh, loading, empty, and error states.
- Safe external article links and text-based DOM rendering.
- Cloudflare Worker API with input validation, upstream timeout, short-lived edge caching, and server-side secrets.
- Static assets and API served from one Worker deployment.

## Deploy to Cloudflare Workers

1. Connect this repository to Cloudflare Workers Builds.
2. Set the root directory to `/`.
3. Set the deploy command to `npx wrangler deploy`.
4. Leave the build command empty; Wrangler deploys the Worker and static assets.
5. In the Worker settings, add `NEWS_API_KEY` as a **Secret** (not a plain-text variable).
6. Trigger a deployment from the `main` branch.

The repository includes `wrangler.jsonc`. It configures the Worker entry point and the `public/` directory as static assets with the `ASSETS` binding. Do not put the NewsAPI key in GitHub, source files, build variables, or frontend JavaScript.

## Local development

```sh
npm install
npx wrangler secret put NEWS_API_KEY
npm run dev
```

Open the local URL printed by Wrangler. For local API requests, Wrangler reads secrets from its local secrets configuration; do not commit `.dev.vars`.

## Tests and deployment

```sh
npm test
npm run deploy
```

The automated tests cover the health endpoint, invalid API requests, missing-secret handling, and static asset delegation. Live NewsAPI integration should also be verified after adding the production secret.

## API

`GET /api?q=technology&page=1`
- `q`: required search string, up to 100 characters.
- `page`: optional page number from 1 to 100.
- Results are requested in English, sorted by publication date, with 12 articles per page.
- `GET /health` returns a simple health response.

## Operational notes

Edge caching uses the Cloudflare Cache API and a three-minute TTL. Cache entries are shared at the edge according to Cloudflare cache behavior. No in-memory per-IP rate limiter is claimed: if additional abuse protection is needed, configure a Cloudflare WAF rate-limiting rule for `/api` in the dashboard.

Check NewsAPI current plan, endpoint access, and usage terms before public deployment. Some plans restrict live or delayed data.

## Project structure

| File | Responsibility |
| --- | --- |
| `public/index.html` | Page structure |
| `public/styles.css` | Responsive editorial design |
| `public/app.js` | Search, article rendering, saved stories, themes, pagination |
| `src/worker.js` | Cloudflare Worker API and static asset routing |
| `wrangler.jsonc` | Worker and static asset configuration |
| `test/worker.test.js` | Worker unit tests |

## License

No license is currently declared. Add an explicit license before accepting external reuse or contributions.
