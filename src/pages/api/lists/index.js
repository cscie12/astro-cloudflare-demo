// POST /api/lists   body: { "title": "Groceries" }
// Creates a new list and returns { id, title }.
import { env } from 'cloudflare:workers';
import { json, readJson, cleanText } from '../../../lib/api.js';

export const prerender = false;

export async function POST({ request }) {
  const body = await readJson(request);
  const title = cleanText(body?.title);
  if (!title) {
    return json(400, { error: 'Title is required (1-200 characters).' });
  }

  // A random, hard-to-guess id: whoever has the link can see the list.
  const id = crypto.randomUUID();

  // The ? placeholders are filled in by bind(). Never build SQL by
  // gluing strings together: that is how SQL injection happens.
  await env.DB.prepare('INSERT INTO lists (id, title) VALUES (?, ?)')
    .bind(id, title)
    .run();

  return json(201, { id, title });
}
