# Astro and Server Side

Demonstrating Astro + Cloudflare for server side rendering and database

## 0. Setup

```bash
npm install
npm run dev          # http://localhost:4321  (for developing only)
```

## 1. Lists app (Cloudflare D1)

A small to-do/list app at `/lists/`. You create a list, get a shareable link (`/lists/<random-uuid>`), and add, check off and delete items. The data lives in **D1**, Cloudflare's SQLite database.

How the pieces fit:

```
Browser (Vue island)  --fetch()-->  /api/... endpoint (runs on the Worker)  --SQL-->  D1 (env.DB)
```

- `migrations/0001_create_lists.sql`: the tables (`lists`, `items`).
- `wrangler.jsonc` → `d1_databases`: the **binding** that connects the database to the Worker as `env.DB`.
- `src/pages/api/lists/...`: JSON API. Each file does `import { env } from 'cloudflare:workers'` and runs `env.DB.prepare('... ? ...').bind(value)`. The `?` placeholders keep user input out of the SQL text, which prevents SQL injection.
- `src/components/NewListForm.vue` and `src/components/ListEditor.vue`: the Vue islands that call the API.

| Method | URL | Body | Returns |
|---|---|---|---|
| `POST` | `/api/lists` | `{"title": "Groceries"}` | `201 {id, title}` |
| `GET` | `/api/lists/:id` | | `{list, items}` or `404` |
| `POST` | `/api/lists/:id/items` | `{"text": "Milk"}` | `201 {id, text, done}` |
| `PATCH` | `/api/lists/:id/items/:itemId` | `{"done": true}` | the updated item |
| `DELETE` | `/api/lists/:id/items/:itemId` | | `204` |

### Set up

```bash
npx wrangler login                                   # once
npx wrangler d1 create lists-db                      # copy the database_id it prints into wrangler.jsonc
npx wrangler d1 migrations apply lists-db --local    # create tables in the local copy (.wrangler/state)
npx wrangler d1 migrations apply lists-db --remote   # create tables in the real D1 database
npm run generate-types                               # so your editor knows env.DB is a D1Database
```

### Run and deploy

```bash
npm run dev                                          # uses the LOCAL database
npm run build && npx wrangler deploy                 # the deployed site uses the REMOTE database
```

### Look at the data

```bash
npx wrangler d1 execute lists-db --local  --command "SELECT * FROM lists"
npx wrangler d1 execute lists-db --remote --command "SELECT * FROM items"
```

Or try the API from the terminal:

```bash
curl -X POST http://localhost:4321/api/lists -H 'content-type: application/json' -d '{"title":"Groceries"}'
```

## 2. Where am I? (`request.cf`)

Cloudflare looks up every visitor's IP address and attaches the result to the request as `request.cf`: `latitude`, `longitude`, `city`, `regionCode`, `country`, `timezone`, and more. The visitor doesn't see a permission popup.

- `src/lib/cfLocation.js`: `locationFromRequest(request)` turns `request.cf` into `{ lat, lon, city, region, country }`, or `null` if Cloudflare doesn't know. (`latitude`/`longitude` arrive as **strings**.)
- `src/pages/api/where.js`: `GET /api/where` returns that as JSON (or `404`).
- `src/pages/where.astro`: server-rendered page that shows your location and the 5 nearest World Heritage Sites (using `src/lib/nearest.js` and `src/data/sites.json`). It sends no JavaScript to the browser.
- `src/lib/location.js`: `getLocation()` for browser code. It asks `/api/where` first and falls back to the browser's geolocation API.

Both the page and the endpoint need `export const prerender = false`: a page built ahead of time has no visitor, so it has no `request.cf`.

```bash
curl http://localhost:4321/api/where
```

Things to try and discuss:

- **Accuracy.** It's IP-based, so it's city-level at best. Compare it with your phone's GPS, or turn on a VPN and reload.
- **Server vs. browser.** `request.cf` needs no permission but is less accurate. `navigator.geolocation` is accurate but asks first.
- **Privacy.** The server knows roughly where every visitor is, whether or not they agreed.
