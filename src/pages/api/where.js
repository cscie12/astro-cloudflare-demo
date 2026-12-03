// GET /api/where
// Returns the visitor's approximate location, as Cloudflare sees it:
//   { lat, lon, city, region, country }   or 404 if Cloudflare doesn't know.
import { locationFromRequest } from '../../lib/cfLocation.js';

// Must run on every request: a prerendered (build-time) file has no visitor.
export const prerender = false;

export function GET({ request }) {
  const where = locationFromRequest(request);
  if (!where) {
    return Response.json({ error: 'Location unknown.' }, { status: 404 });
  }
  return Response.json(where, {
    // Each visitor gets a different answer, so never cache it.
    headers: { 'Cache-Control': 'no-store' },
  });
}
