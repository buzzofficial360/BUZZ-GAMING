/**
 * Shared session-wide cache for OpenStreetMap city JSON files (/assets/maps/*.json).
 * Prevents re-downloading the same map multiple times when switching between
 * garage, hub selection, minimap, GPS graph, and race loading.
 */
const mapJsonCache = new Map<string, Promise<any>>();

export function fetchCityMapJson(cityId: string): Promise<any> {
  const key = cityId.toLowerCase();
  const existing = mapJsonCache.get(key);
  if (existing) return existing;
  const promise = fetch(`/assets/maps/${key}.json`).then((res) => {
    if (!res.ok) throw new Error(`Carte indisponible (${res.status})`);
    return res.json();
  });
  mapJsonCache.set(key, promise);
  promise.catch(() => {
    if (mapJsonCache.get(key) === promise) mapJsonCache.delete(key);
  });
  return promise;
}

export function isCityMapCached(cityId: string): boolean {
  return mapJsonCache.has(cityId.toLowerCase());
}
