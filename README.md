# Astro on Cloudflare: static pages and on-demand pages

A small Astro site that runs on **Cloudflare Workers**. It shows two ways a web page can be made:

| Page | Kind | When is the HTML made? |
|---|---|---|
| `/` (Home) | **Static** (prerendered) | Once, when you run `npm run build` |
| `/randomnumber/` | **On-demand** (server-side rendered, SSR) | Every time someone asks for the page |
| `/where/` | **On-demand** | Every time, and it uses information Cloudflare adds to the request (the visitor's location) |
| `/lists/` | **Static** page + Vue island | At build time; the island then talks to a database through an API (section 4) |
| `/lists/<id>` | **On-demand** + Vue island | Every time, because each list's id lives only in the database |

---

## 1. Run the project

You need [Node.js](https://nodejs.org/) (version 22.23 or later; check with `node --version`) and a terminal.

```bash
npm install      # download Astro, Vue, Wrangler, ... into node_modules/
npm run dev      # start the development server
```

Open <http://localhost:4321>. Leave `npm run dev` running while you edit: when you save a file, the browser updates. Press `Ctrl+C` to stop it.

### Build and preview

`npm run dev` is for writing code. To see what will actually be deployed:

```bash
npm run build            # make the production version in dist/
npm run preview          # serve dist/ at http://localhost:4321
```

### Deploy to Cloudflare

You need a free Cloudflare account.

```bash
npx wrangler login    # once: opens a browser to sign in to Cloudflare
npm run build         # build
npx wrangler deploy   # deploy build files to Cloudflare
```

Wrangler prints the URL of your site, something like `https://test1.<your-subdomain>.workers.dev`. The `test1` part comes from `"name"` in `wrangler.jsonc`. Change it to name your own Worker.

### What's in the project

```
astro.config.mjs          Astro settings: use Vue, and use the Cloudflare adapter
wrangler.jsonc            Cloudflare settings: the Worker's name, where the files are, the database
migrations/
  0001_create_lists.sql   The database tables for the lists app (section 4)
src/
  layouts/Layout.astro    The header, nav and footer shared by every page
  pages/                  One file = one URL
    index.astro             /               static
    randomnumber.astro      /randomnumber/  on-demand
    where.astro             /where/         on-demand, uses the visitor's location
    lists/index.astro       /lists/         static page with a Vue island
    lists/[id].astro        /lists/<id>     on-demand page with a Vue island
    api/where.js            /api/where      on-demand, returns JSON instead of HTML
    api/lists/...           /api/lists/...  on-demand JSON API that reads and writes the database
  components/
    NewListForm.vue       Vue island: "create a list" form
    ListEditor.vue        Vue island: show a list, add / check off / delete items
  lib/
    cfLocation.js         Reads the location Cloudflare attached to the request
    nearest.js            Distance math (haversine formula)
    location.js           Browser-side helper: asks /api/where, falls back to the browser's GPS
    api.js                Small helpers shared by the lists API
  data/sites.json         UNESCO World Heritage Sites in the US, with lat/lon
```

> The lists app needs one setup command before it works: see [section 4](#4-a-lists-app-with-a-database-cloudflare-d1), Step 2.

---

## 2. Static pages vs. on-demand pages

### Static (the default)

Every Astro page is **static** unless you say otherwise. Look at `src/pages/index.astro`:

```astro
---
import Layout from '../layouts/Layout.astro';
---
<Layout>
  <h2>Home</h2>
  This is the home page.
</Layout>
```

The code between the `---` fences runs **once, during `npm run build`**. The result is a plain HTML file, `dist/client/index.html`. When a visitor asks for `/`, Cloudflare sends that file as it is. No code runs.

- ✅ Very fast, and cheap to serve.
- ❌ Every visitor gets exactly the same page, until you build and deploy again.

### On-demand (`prerender = false`)

Now look at `src/pages/randomnumber.astro`:

```astro
---
import Layout from '../layouts/Layout.astro';
export const prerender = false;     // 👈 this one line makes it on-demand

const randomNumber = Math.random();
---
<Layout>
  <h2>Random Number</h2>
  <p><code>{randomNumber}</code></p>
</Layout>
```

`export const prerender = false` tells Astro: **don't build this page ahead of time.** Every time a visitor asks for `/randomnumber/`, the code between the `---` fences runs **on Cloudflare's server**. It picks a new random number and makes fresh HTML.

- ✅ The page can be different for every request: new data, the current time, who or where the visitor is.
- ❌ Some code runs for every visit, so it's a little slower and costs more than sending a file.

### See the difference yourself

**Experiment 1: refresh.** Reload `/randomnumber/` a few times: the number changes. Reload `/` a few times: nothing changes.

**Experiment 2: the footer.** Every page's footer shows `Built <time>`. That time comes from `src/layouts/Layout.astro`:

```astro
---
const builtAt = new Date().toISOString();
---
```

Run `npm run build` and `npm run preview`, then compare:

| Page | What the footer time means |
|---|---|
| `/` | The time you ran `npm run build`. It never changes. |
| `/randomnumber/` | The time of *this request*. It changes on every reload. |

It's the same layout and the same line of code. The only difference is **when** the code runs.

> In `npm run dev`, every page is made fresh on each request, so this experiment only works with `npm run build` + `npm run preview` (or on the deployed site).

**Experiment 3: look in `dist/`.** After `npm run build`:

```bash
ls dist/client       # index.html is here: the static page, ready to send
ls dist/server       # the code Cloudflare runs for the on-demand pages
```

There is **no** `randomnumber/index.html` in `dist/client`. That page doesn't exist until someone asks for it.

The build output also tells you which pages it prerendered:

```
 prerendering static routes
   ├─ /lists/index.html
   ├─ /index.html
```

`/randomnumber/`, `/where/` and `/lists/<id>` aren't in that list. They're made on demand.

### How a request is handled on Cloudflare

```
Visitor asks for /                ──►  Cloudflare  ──►  sends dist/client/index.html  (no code runs)

Visitor asks for /randomnumber/   ──►  Cloudflare  ──►  runs randomnumber.astro on a Worker
                                                         └─► sends the freshly made HTML
```

A **Worker** is Cloudflare's name for a small program that runs on its servers (in data centers all over the world) when a request comes in. The `@astrojs/cloudflare` adapter in `astro.config.mjs` turns your on-demand pages into that program.

---

## 3. What Cloudflare tells you about the request

When a page is on-demand, your code receives the visitor's **request**: the URL, the headers, cookies, and so on. Cloudflare adds extra information to every request, in **`request.cf`**. It works out the visitor's approximate location from their IP address:

| Field | Example | Notes |
|---|---|---|
| `latitude`, `longitude` | `"42.36260"`, `"-71.08430"` | **Strings**, not numbers |
| `city` | `"Cambridge"` | |
| `regionCode` / `region` | `"MA"` / `"Massachusetts"` | |
| `country` | `"US"` | |
| `postalCode` | `"02139"` | |
| `timezone` | `"America/New_York"` | |
| `colo` | `"BOS"` | Which Cloudflare data center handled the request |

### The `/where/` page

`src/pages/where.astro` is an on-demand page that uses this:

```astro
---
import { locationFromRequest } from '../lib/cfLocation.js';
export const prerender = false;

const where = locationFromRequest(Astro.request);   // { lat, lon, city, region, country }
const nearest = where ? findNearest(sites, where, 5) : [];
---
```

1. `Astro.request` is the visitor's request. On Cloudflare it carries `request.cf`.
2. `locationFromRequest()` (in `src/lib/cfLocation.js`) reads `request.cf`, turns the latitude and longitude into numbers, and returns `null` if Cloudflare doesn't know where the visitor is.
3. `findNearest()` (in `src/lib/nearest.js`) sorts the World Heritage Sites by distance from the visitor.
4. The result is HTML made just for this visitor. No JavaScript is sent to the browser.

### The `/api/where` endpoint

Pages don't have to return HTML. `src/pages/api/where.js` returns **JSON**:

```js
export const prerender = false;

export function GET({ request }) {
  const where = locationFromRequest(request);
  if (!where) {
    return Response.json({ error: 'Location unknown.' }, { status: 404 });
  }
  return Response.json(where, { headers: { 'Cache-Control': 'no-store' } });
}
```

```bash
curl http://localhost:4321/api/where
# {"lat":42.36,"lon":-71.08,"city":"Cambridge","region":"MA","country":"US"}
```

Browser JavaScript can `fetch('/api/where')` to get the location. That's what `getLocation()` in `src/lib/location.js` does. `Cache-Control: no-store` matters here: every visitor gets a different answer, so no browser or server should save a copy and hand it to someone else.

### Why does this need an on-demand page?

A static page is made during `npm run build`, on *your* computer, before any visitor exists. There is no visitor request, so there is no `request.cf`. Location only exists when a real person asks for the page, so the code has to run then.

---

## 4. A lists app with a database (Cloudflare D1)

So far, nothing is *remembered*: reload `/randomnumber/` and the old number is gone. Real apps need to store data. Cloudflare's database is called **D1**, and it is a [SQLite](https://www.sqlite.org/) database.

The lists app lets you:

1. Go to `/lists/`, type a title ("Groceries") and click **Create list**.
2. Land on `/lists/<id>`, a page for that list. The `<id>` is a long random string like `f900ff7a-482a-495c-9233-9f28a29c3b6a`.
3. Add items, check them off, delete them. Reload the page: everything is still there.
4. Send the link to someone else: they see (and can edit) the same list. There are no accounts. Anyone with the link can use the list, and the random id makes it hard to guess.

### How the pieces fit together

```
  BROWSER                           CLOUDFLARE WORKER                        D1 DATABASE
  ───────                           ─────────────────                        ───────────
  ListEditor.vue  ── fetch() ──►   src/pages/api/lists/...  ── SQL ──►    lists, items tables
  (Vue island)    ◄── JSON ─────   (on-demand endpoints)    ◄── rows ──
```

- The **browser** never talks to the database directly. It only calls URLs under `/api/lists/...`.
- The **API endpoints** run on Cloudflare (they're on-demand, `prerender = false`). They check the input, run SQL, and send back JSON.
- The **database** holds the data. Your code reaches it through a variable called `env.DB`.

### Step 1: The database is already set up

You don't need a Cloudflare account for this part. Open `wrangler.jsonc` and find this section:

```jsonc
"d1_databases": [
  {
    "binding": "DB",                  // the name your code uses: env.DB
    "database_name": "lists-db",      // the name used in wrangler commands
    "database_id": "53f33ae8-...",    // which database at Cloudflare (for deploying)
    "migrations_dir": "migrations"    // where the table definitions live
  }
]
```

This is called a **binding**: it *binds* a database to a name in your code (`DB`). Every API file gets the database like this:

```js
import { env } from 'cloudflare:workers';
// ...
env.DB.prepare('SELECT ...')
```

Notice there's no password or connection URL anywhere. On Cloudflare, the platform connects your Worker to its database. On your laptop, Wrangler gives you a **local** database instead: a SQLite file inside `.wrangler/state/` in this folder. When you work locally, the `database_id` is only used to name that file, so you don't need to change it.

### Step 2: Create the tables (migration)

Your local database starts out **empty**. The tables are described in `migrations/0001_create_lists.sql`:

```sql
CREATE TABLE lists (
  id TEXT PRIMARY KEY,         -- the random id in the URL
  title TEXT NOT NULL
);

CREATE TABLE items (
  id INTEGER PRIMARY KEY,      -- SQLite picks 1, 2, 3, ... automatically
  list_id TEXT NOT NULL,       -- which list this item belongs to
  text TEXT NOT NULL,
  done INTEGER DEFAULT 0       -- 0 = not done, 1 = done (SQLite has no true/false type)
);

CREATE INDEX items_by_list
  ON items (list_id);          -- makes "find all items in list X" fast
```

A file like this is called a **migration**: a numbered step that changes the database's structure. Wrangler records which migrations have already run, so each one runs only once. If you ever need a new column, you'd add `0002_...sql` instead of editing `0001`.

Run the migration against your local database:

```bash
npx wrangler d1 migrations apply lists-db --local
```

Wrangler shows the migration it's about to run and asks you to confirm. Answer `y`. You should see `0001_create_lists.sql ✅`.

> Getting `D1_ERROR: no such table: lists`? You skipped this step (or ran it in a different folder). Run the command above and restart `npm run dev`.

### Step 3: Run it

```bash
npm run dev
```

Open <http://localhost:4321/lists/>, create a list, and add some items.

Now look at the data **directly in the database**, using SQL from the terminal:

```bash
npx wrangler d1 execute lists-db --local --command "SELECT * FROM lists"
npx wrangler d1 execute lists-db --local --command "SELECT * FROM items"
```

Check off an item in the browser and run the second command again: `done` changes from `0` to `1`.

Your data belongs to you alone: it lives in `.wrangler/state/` on your laptop, so nobody else sees your lists and you don't see theirs. To start over with an empty database, stop `npm run dev`, delete the `.wrangler` folder, and run Step 2 again.

### Local vs. remote databases

Every D1 database has two sides:

| | Used by | Stored in | Needs a Cloudflare login? |
|---|---|---|---|
| **Local** database | `npm run dev` | `.wrangler/state/` in this folder | No |
| **Remote** database | the deployed site | Cloudflare | Yes, an account that owns the database |

They are **completely separate**. A list made on your laptop never appears on the deployed site, and the other way round. Every `wrangler d1` command needs either `--local` or `--remote` to say which one you mean.

The `database_id` in `wrangler.jsonc` points to the instructor's remote database. That's safe to share: an id is **not** a password. Only someone logged in to the Cloudflare account that owns the database can deploy to it or run `--remote` commands on it.

### Optional: deploy it with your own database

If you want your own copy of the app online, you need a free Cloudflare account and your own remote database:

```bash
npx wrangler login                    # once
npx wrangler d1 create lists-db       # prints a database_id for YOUR new database
```

1. Copy the `database_id` it prints into `wrangler.jsonc`, replacing the one that's there. Keep `"binding": "DB"`.
   (If Wrangler offers to add the database to your config for you, say **no**: it would add a *second* entry, with a different binding name, and the code wouldn't find `env.DB`.)
2. Change `"name"` in `wrangler.jsonc` to something of your own, for example `"lists-yourname"`.
3. Create the tables in your **remote** database, then build and deploy:

```bash
npx wrangler d1 migrations apply lists-db --remote
npm run build
npx wrangler deploy
```

Use `--remote` instead of `--local` to look at the data on your deployed site.

### Walkthrough: what happens when you create a list

**1. The `/lists/` page is static.** `src/pages/lists/index.astro` has no `prerender = false`, so it's built once. It's just a heading and a Vue component:

```astro
<NewListForm client:load />
```

`client:load` makes it an **island**: Astro sends the component's JavaScript to the browser so the form can run there.

**2. The form calls the API.** In `src/components/NewListForm.vue`, clicking **Create list** runs:

```js
const response = await fetch('/api/lists', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: title.value }),
});
const data = await response.json();          // { id: "f900ff7a-...", title: "Groceries" }
window.location.href = `/lists/${data.id}`;  // go to the new list's page
```

**3. The endpoint saves it.** `src/pages/api/lists/index.js` runs on Cloudflare:

```js
import { env } from 'cloudflare:workers';      // env.DB is the binding from wrangler.jsonc

export const prerender = false;

export async function POST({ request }) {
  const body = await readJson(request);
  const title = cleanText(body?.title);         // trim it; reject empty or too long
  if (!title) {
    return json(400, { error: 'Title is required (1-200 characters).' });
  }

  const id = crypto.randomUUID();               // random, hard-to-guess id

  await env.DB.prepare('INSERT INTO lists (id, title) VALUES (?, ?)')
    .bind(id, title)
    .run();

  return json(201, { id, title });              // 201 = "Created"
}
```

The function is named `POST`, so it answers `POST` requests to this URL. A function named `GET` would answer `GET` requests.

**4. The list page is on-demand.** `src/pages/lists/[id].astro`: the `[id]` in the file name means "any value here". `/lists/abc` and `/lists/xyz` both use this file, and `Astro.params.id` holds the value from the URL. It can't be static, because Astro can't know at build time which ids will exist, so it has `prerender = false`.

**5. The editor loads the list.** `src/components/ListEditor.vue` calls `GET /api/lists/<id>` when it starts, then shows the items. Each checkbox click or delete button sends another `fetch()` to the API, waits for the answer, and then updates the page.

### The API

You can try every endpoint with `curl` while `npm run dev` is running (or use your browser's **Network** tab in the developer tools to watch the Vue islands make these calls):

| Method | URL | Body (JSON) | Returns | File |
|---|---|---|---|---|
| `POST` | `/api/lists` | `{"title": "Groceries"}` | `201` `{id, title}` | `api/lists/index.js` |
| `GET` | `/api/lists/<id>` | | `{list, items}`, or `404` | `api/lists/[id]/index.js` |
| `POST` | `/api/lists/<id>/items` | `{"text": "Milk"}` | `201` `{id, text, done}` | `api/lists/[id]/items/index.js` |
| `PATCH` | `/api/lists/<id>/items/<itemId>` | `{"done": true}` | the updated item | `api/lists/[id]/items/[itemId].js` |
| `DELETE` | `/api/lists/<id>/items/<itemId>` | | `204` (no content) | `api/lists/[id]/items/[itemId].js` |

```bash
# create a list; copy the id from the answer
curl -X POST http://localhost:4321/api/lists \
  -H 'Content-Type: application/json' -d '{"title":"Groceries"}'

# add an item (replace LIST_ID)
curl -X POST http://localhost:4321/api/lists/LIST_ID/items \
  -H 'Content-Type: application/json' -d '{"text":"Milk"}'

# see the whole list
curl http://localhost:4321/api/lists/LIST_ID

# what does a mistake look like?
curl -X POST http://localhost:4321/api/lists \
  -H 'Content-Type: application/json' -d '{"title":""}'
```

### Talking to D1 from code

Every endpoint follows the same pattern: **prepare** the SQL, **bind** the values, then **run** it.

```js
// one row (or null):
const list = await env.DB.prepare('SELECT id, title FROM lists WHERE id = ?')
  .bind(params.id)
  .first();

// many rows:
const { results } = await env.DB.prepare('SELECT * FROM items WHERE list_id = ?')
  .bind(params.id)
  .all();

// change something; RETURNING sends back the row as it is now:
const item = await env.DB.prepare(
  'UPDATE items SET done = ? WHERE id = ? AND list_id = ? RETURNING id, text, done'
).bind(1, params.itemId, params.id).first();
```

| Method | Use it when | You get |
|---|---|---|
| `.first()` | you expect one row | the row, or `null` |
| `.all()` | you expect many rows | `{ results: [ ...rows ] }` |
| `.run()` | you don't need rows back (`INSERT`, `DELETE`) | `{ meta: { changes, ... } }` (how many rows changed) |

### Why the `?` placeholders matter: SQL injection

Never build SQL by pasting user input into the string:

```js
// ❌ DANGEROUS
env.DB.prepare(`INSERT INTO lists (id, title) VALUES ('${id}', '${title}')`)
```

If someone types a title like `x'); DROP TABLE lists; --`, it becomes part of the SQL and runs as a command. With `?` and `.bind()`, the database always treats the value as **data**, never as SQL, whatever it contains:

```js
// ✅ SAFE
env.DB.prepare('INSERT INTO lists (id, title) VALUES (?, ?)').bind(id, title)
```

### Other details worth noticing

- **Check input on the server.** The form has `required` and `maxlength`, but anyone can skip the form and send a request with `curl`. So the API checks everything again (`cleanText()` in `src/lib/api.js`) and answers `400` if it's wrong.
- **Status codes mean something.** `201` Created, `204` No Content, `400` Bad Request (your input was wrong), `404` Not Found. The Vue code looks at `response.ok` and shows the error message.
- **Items can only be changed through their own list.** The update and delete queries say `WHERE id = ? AND list_id = ?`. Without `AND list_id = ?`, someone could change item 5 of *any* list by guessing numbers.
- **Booleans.** SQLite stores `done` as `0` or `1`. `toItem()` in `src/lib/api.js` turns it into `true`/`false` before sending it to the browser.

### Things to try

1. Look in `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/`. One of the `.sqlite` files (they have long, hashed names) *is* your local database. If you have a SQLite viewer, open the largest one and look at the tables.
2. Open the same list in two browser windows. Add an item in one. What do you see in the other until you reload? (Hint: the page only asks the API when it loads.)
3. Use the Network tab to watch the `POST`, `PATCH` and `DELETE` requests when you use the page.
4. Add a "Delete list" button. You'll need a new `DELETE` function in `src/pages/api/lists/[id]/index.js`, and it should delete the list's items too.

---

## Commands at a glance

| Command | What it does |
|---|---|
| `npm install` | Install dependencies (once, or after `package.json` changes) |
| `npm run dev` | Development server with live reload, at <http://localhost:4321> |
| `npm run build` | Make the production site in `dist/` |
| `npm run preview` | Serve the built `dist/` locally (`npx astro preview stop` to stop) |
| `npx wrangler login` | Sign in to Cloudflare (once) |
| `npx wrangler deploy` | Upload `dist/` to Cloudflare (run `npm run build` first) |
| `npx wrangler d1 migrations apply lists-db --local` | Create the tables in your local database (once, before `npm run dev`) |
| `npx wrangler d1 execute lists-db --local --command "SELECT * FROM items"` | Run SQL against your local database |
| `npx wrangler d1 create lists-db` | *Optional:* create your own remote database, for deploying |
| `npx wrangler d1 migrations apply lists-db --remote` | *Optional:* create the tables in a remote database |
| `npm run generate-types` | Regenerate `worker-configuration.d.ts` after changing `wrangler.jsonc` |

