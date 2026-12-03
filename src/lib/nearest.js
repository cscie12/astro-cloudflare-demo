// Pure functions: no browser, no Vue, no network.
// That makes them the easiest thing in the project to test (see tests/nearest.test.js).

const EARTH_RADIUS_MILES = 3958.8;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * Great-circle distance between two points using the haversine formula.
 * @param {{lat:number, lon:number}} a
 * @param {{lat:number, lon:number}} b
 * @returns {number} distance in miles
 */
export function distanceMiles(a, b) {
  const dLat = toRadians(b.lat - a.lat);
  const dLon = toRadians(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(h));
}

/**
 * Return the `count` sites closest to `here`, nearest first,
 * each with a `miles` property added.
 * @param {Array<{lat:number, lon:number}>} sites
 * @param {{lat:number, lon:number}} here
 * @param {number} [count=3]
 */
export function findNearest(sites, here, count = 5) {
  return sites
    .map((site) => ({ ...site, miles: distanceMiles(here, site) }))
    .sort((a, b) => a.miles - b.miles)
    .slice(0, count);
}
