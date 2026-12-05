// POST /api/lists/:id/items   body: { "text": "Milk" }
// Adds an item to a list and returns it.
import { env } from 'cloudflare:workers';
import { json, readJson, cleanText, toItem } from '../../../../../lib/api.js';

export const prerender = false;

export async function POST({ params, request }) {
  const body = await readJson(request);
  const text = cleanText(body?.text);
  if (!text) {
    return json(400, { error: 'Item text is required (1-200 characters).' });
  }

  const list = await env.DB.prepare('SELECT id FROM lists WHERE id = ?')
    .bind(params.id)
    .first();
  if (!list) {
    return json(404, { error: 'List not found.' });
  }

  // RETURNING gives back the new row, including the id SQLite chose.
  const row = await env.DB.prepare(
    'INSERT INTO items (list_id, text) VALUES (?, ?) RETURNING id, text, done'
  )
    .bind(params.id, text)
    .first();

  return json(201, toItem(row));
}
