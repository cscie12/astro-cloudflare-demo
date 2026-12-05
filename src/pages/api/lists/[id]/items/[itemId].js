// PATCH  /api/lists/:id/items/:itemId   body: { "done": true }
// DELETE /api/lists/:id/items/:itemId
//
// Both queries include `list_id = ?`, so an item can only be changed
// through the URL of the list it belongs to.
import { env } from 'cloudflare:workers';
import { json, readJson, toItem } from '../../../../../lib/api.js';

export const prerender = false;

export async function PATCH({ params, request }) {
  const body = await readJson(request);
  if (typeof body?.done !== 'boolean') {
    return json(400, { error: '"done" must be true or false.' });
  }

  const row = await env.DB.prepare(
    'UPDATE items SET done = ? WHERE id = ? AND list_id = ? RETURNING id, text, done'
  )
    .bind(body.done ? 1 : 0, params.itemId, params.id)
    .first();

  if (!row) {
    return json(404, { error: 'Item not found.' });
  }
  return json(200, toItem(row));
}

export async function DELETE({ params }) {
  const result = await env.DB.prepare('DELETE FROM items WHERE id = ? AND list_id = ?')
    .bind(params.itemId, params.id)
    .run();

  // meta.changes is how many rows the statement deleted.
  if (result.meta.changes === 0) {
    return json(404, { error: 'Item not found.' });
  }
  return new Response(null, { status: 204 });
}
