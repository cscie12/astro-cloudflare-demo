// GET /api/lists/:id
// Returns { list: { id, title }, items: [ { id, text, done }, ... ] }.
import { env } from 'cloudflare:workers';
import { json, toItem } from '../../../../lib/api.js';

export const prerender = false;

export async function GET({ params }) {
  // first() returns one row, or null if there is none.
  const list = await env.DB.prepare('SELECT id, title FROM lists WHERE id = ?')
    .bind(params.id)
    .first();
  if (!list) {
    return json(404, { error: 'List not found.' });
  }

  // all() returns { results: [rows...] }.
  const { results } = await env.DB.prepare(
    'SELECT id, text, done FROM items WHERE list_id = ? ORDER BY id'
  )
    .bind(params.id)
    .all();

  return json(200, { list, items: results.map(toItem) });
}
