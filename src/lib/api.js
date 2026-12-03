// Small helpers shared by the API endpoints in src/pages/api/.

// Send a JSON response with a status code.
export function json(status, body) {
  return Response.json(body, { status });
}

// Read the request body as JSON. Returns null if it isn't valid JSON.
export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// Check a text field from the request: trimmed, not empty, not too long.
// Returns the cleaned string, or null if it isn't acceptable.
export function cleanText(value, maxLength = 200) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (text === '' || text.length > maxLength) return null;
  return text;
}

// SQLite has no boolean type, so `done` is stored as 0 or 1.
// Convert a database row into the shape the browser gets.
export function toItem(row) {
  return { id: row.id, text: row.text, done: row.done === 1 };
}
