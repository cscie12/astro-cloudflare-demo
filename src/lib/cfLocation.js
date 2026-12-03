// Read the visitor's approximate location from a Cloudflare request.
//
// Cloudflare looks up the visitor's IP address and attaches the result to
// every request as `request.cf`. It is city-level at best (not GPS), and
// may be missing or wrong for VPNs, mobile networks, iCloud Private Relay...
//
// Note: latitude/longitude arrive as STRINGS, e.g. "42.36260".

/**
 * @param {Request} request
 * @returns {{lat:number, lon:number, city?:string, region?:string, country?:string} | null}
 */
export function locationFromRequest(request) {
  const cf = request.cf ?? {};
  const lat = Number(cf.latitude);
  const lon = Number(cf.longitude);

  // Number(undefined) is NaN, so this also catches "field missing".
  if (!cf.latitude || !cf.longitude || Number.isNaN(lat) || Number.isNaN(lon)) {
    return null;
  }

  return {
    lat,
    lon,
    city: cf.city,
    region: cf.regionCode,
    country: cf.country,
  };
}
