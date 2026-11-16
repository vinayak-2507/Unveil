(function (root) {
  function distanceMeters(a, b) {
    if (![a.latitude,a.longitude,b.latitude,b.longitude].every(Number.isFinite)) return null;
    const radians = degrees => degrees * Math.PI / 180;
    const deltaLat = radians(b.latitude-a.latitude), deltaLon = radians(b.longitude-a.longitude);
    const term = Math.sin(deltaLat/2)**2 + Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*Math.sin(deltaLon/2)**2;
    return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, term))));
  }
  function nearest(position, items) {
    return items.map(item => ({ item, distance: distanceMeters(position, item) })).filter(result => result.distance !== null).sort((a,b) => a.distance-b.distance)[0] || null;
  }
  const value = { distanceMeters, nearest };
  if (typeof module !== 'undefined' && module.exports) module.exports = value;
  else root.UnveilDistance = value;
})(typeof window !== 'undefined' ? window : globalThis);
