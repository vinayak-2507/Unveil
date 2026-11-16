document.addEventListener('DOMContentLoaded', () => {
  const button = document.getElementById('locate-user');
  if (!button) return;
  const status = document.getElementById('location-status');
  const nearest = document.getElementById('nearest-gem');
  let watchId = null, position = null, marker = null, started = false;
  const format = meters => meters < 1000 ? `${Math.round(meters)} m` : `${(meters/1000).toFixed(1)} km`;
  function update() {
    const explore = window.Unveil.explore;
    if (!position || !explore) return;
    for (const item of explore.items) {
      let badge = item.card.querySelector('.gem-distance');
      if (!badge) { badge = document.createElement('span'); badge.className='gem-distance'; item.card.querySelector('.discovery-meta')?.append(badge); }
      const distance = window.UnveilDistance.distanceMeters(position, item.data);
      badge.hidden = distance === null;
      if (distance !== null) badge.textContent = `${format(distance)} away`;
    }
    const visible = explore.items.filter(item => !item.card.classList.contains('is-filtered-out')).map(item => ({ ...item.data }));
    const result = window.UnveilDistance.nearest(position, visible);
    nearest.hidden = false;
    nearest.textContent = result ? `Nearest Gem: ${result.item.title} · ${format(result.distance)} away (straight-line distance, not a route).` : 'No visible Gems have map coordinates.';
  }
  function stop(message='Live location stopped.') {
    if (watchId !== null) navigator.geolocation?.clearWatch(watchId);
    watchId = null; started = false; position = null;
    if (marker) window.Unveil.explore?.map?.removeLayer(marker);
    marker = null; button.textContent = 'Show my live location'; button.setAttribute('aria-pressed','false'); status.textContent = message; nearest.hidden = true;
    document.querySelectorAll('.gem-distance').forEach(el => el.hidden=true);
  }
  button.addEventListener('click', () => {
    if (started) { stop(); return; }
    if (!window.Unveil.explore?.map) { status.textContent = 'The map is unavailable. Check your connection and reload.'; return; }
    if (!navigator.geolocation || !window.isSecureContext) { status.textContent = 'Location requires localhost or HTTPS and a browser that supports location.'; return; }
    started = true; button.textContent = 'Stop live location'; button.setAttribute('aria-pressed','true'); status.textContent = 'Waiting for location permission…';
    watchId = navigator.geolocation.watchPosition(result => {
      if (!started) return;
      position = { latitude:result.coords.latitude, longitude:result.coords.longitude };
      const map=window.Unveil.explore.map; const point=[position.latitude,position.longitude];
      if (!marker) { marker = window.L.circleMarker(point,{radius:9,color:'#2563eb',fillColor:'#60a5fa',fillOpacity:.9}).bindPopup('You are here').addTo(map); map.setView(point,Math.max(map.getZoom(),8)); }
      else marker.setLatLng(point);
      status.textContent = `Live location on · accuracy about ${Math.round(result.coords.accuracy)} m.`; update();
    }, error => stop(error.code === 1 ? 'Location access was denied. You can keep browsing without it.' : error.code === 2 ? 'Your location is unavailable. Try again later.' : 'Location took too long. Try again.'), {enableHighAccuracy:true,maximumAge:10000,timeout:20000});
  });
  window.addEventListener('unveil:explore-updated', update);
  window.addEventListener('pagehide',()=>stop());
});
