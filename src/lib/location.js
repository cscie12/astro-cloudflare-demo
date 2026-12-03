// Where is the visitor?
//
// 1. Ask the SERVER first: /api/where (src/pages/api/where.js) returns the
//    approximate location Cloudflare worked out from the visitor's IP address.
//    No permission popup, but only city-level accuracy.
// 2. If the server doesn't know, fall back to the BROWSER's geolocation API
//    (more accurate, but the visitor must click "Allow").
//
// Whatever calls getLocation() doesn't need to know which one answered:
// it always gets { lat, lon }, plus `source` saying where it came from.

/** @returns {Promise<{lat:number, lon:number, source:'server'|'browser'}>} */
export async function getLocation() {
  try {
    return { ...(await getServerLocation()), source: 'server' };
  } catch {
    return { ...(await getBrowserLocation()), source: 'browser' };
  }
}

/** Ask our Cloudflare Worker. @returns {Promise<{lat:number, lon:number}>} */
export async function getServerLocation() {
  const response = await fetch('/api/where');
  if (!response.ok) {
    throw new Error('The server does not know where you are.');
  }
  const { lat, lon } = await response.json();
  return { lat, lon };
}

/** Ask the browser (shows a permission popup). @returns {Promise<{lat:number, lon:number}>} */
export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser does not support geolocation.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({ lat: position.coords.latitude, lon: position.coords.longitude }),
      (error) => reject(error),
      { timeout: 10000 }
    );
  });
}

// Fallback for people who say "Block" (and an easy path for tests).
export const CITIES = [
  { name: 'Boston, MA', lat: 42.3601, lon: -71.0589 },
  { name: 'Chicago, IL', lat: 41.8781, lon: -87.6298 },
  { name: 'Denver, CO', lat: 39.7392, lon: -104.9903 },
  { name: 'Honolulu, HI', lat: 21.3069, lon: -157.8583 },
  { name: 'Los Angeles, CA', lat: 34.0522, lon: -118.2437 },
  { name: 'Miami, FL', lat: 25.7617, lon: -80.1918 },
  { name: 'New Orleans, LA', lat: 29.9511, lon: -90.0715 },
  { name: 'Seattle, WA', lat: 47.6062, lon: -122.3321 },
];
