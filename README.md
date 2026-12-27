# WebGazette

**The world, in perspective.** A responsive news-reading experience with an editorial-inspired interface and an Express API that keeps the NewsAPI credential on the server.

This is the canonical home of the projects formerly maintained as **WebGazette** and **Newszzz**. Their overlapping implementations have been consolidated here.

## Highlights
- Search news by topic, place, or keyword.
- Browse topic shortcuts: world, India, technology, business, science, sports, and culture.
- Responsive editorial layout with a featured lead story.
- Dark and light themes.
- Save articles to a local reading list.
- Pagination, refresh, loading, empty, and error states.
- Safe external article links and text-based DOM rendering.
- Server-side NewsAPI proxy with validation, timeout, short-lived in-memory caching, and basic per-IP throttling.
- No frontend framework or build step.

## Requirements
- Node.js 18+
- npm
- A NewsAPI key with access to the Everything endpoint

## Run locally
```bash
git clone https://github.com/harshit2k9/webgazette.git
cd webgazette
npm install
```

Set the key in your environment. Never put it in browser code or commit it.

**macOS / Linux**
```bash
export NEWS_API_KEY="your_newsapi_key"
npm start
```

**PowerShell**
```powershell
$env:NEWS_API_KEY="your_newsapi_key"
npm start
```

Open http://localhost:8080. The server uses `PORT` when supplied and otherwise listens on port 8080. Check `/health` for a basic health response.

## API
```http
GET /api?q=technology&page=1
```
- `q`: required search string, up to 100 characters.
- `page`: optional page number from 1 to 100.
- Results are requested in English, sorted by publication date, with 12 articles per page.

The browser never receives the API credential.

## Configuration and operational notes
Set `NEWS_API_KEY` as a server-side environment variable in your hosting provider. Do not add secrets to source files, frontend bundles, or Git history. If a key has ever been exposed, rotate it with NewsAPI.

The cache and request throttling are in-memory and reset when the process restarts. They suit a small single-instance deployment, not a large multi-instance service. Confirm NewsAPI's current plan, endpoint access, and usage terms before deploying publicly; some plans restrict live or delayed data.

## Project structure
| File | Responsibility |
| --- | --- |
| `index.html` | Accessible page structure |
| `public/styles.css` | Responsive editorial design |
| `public/app.js` | Search, article rendering, saved stories, themes, pagination |
| `index.js` | Express server and NewsAPI proxy |

## Validation
```bash
npm test
```
This runs JavaScript syntax checks. It does not replace integration tests against a configured NewsAPI account.

## License
No license is currently declared. Add an explicit license before accepting external reuse or contributions.
