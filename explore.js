(() => {
  const page = document.querySelector('.explore-page');
  if (!page) return;
  const cards = [...page.querySelectorAll('.explore-discovery-card')];
  const filters = [...page.querySelectorAll('input[name="explore-filter"]')];
  const exploreSearch = document.getElementById('explore-search');
  const headerSearch = document.querySelector('.search-wrap input[type="search"]');
  const count = page.querySelector('.explore-count');
  const grid = page.querySelector('.explore-grid');
  const locationButton = document.getElementById('locate-user');
  const locationStatus = document.getElementById('location-status');
  const nearestGemNote = document.getElementById('nearest-gem');
  let userLocationMarker = null;
  let currentUserLocation = null;
  let locationWatchId = null;
  const emptyState = document.createElement('div');
  emptyState.className = 'explore-empty';
  emptyState.textContent = 'No hidden gems match your search. Try another place or category.';
  emptyState.hidden = true;
  grid.append(emptyState);

  const gems = cards.map((card, index) => {
    const title = card.querySelector('h4')?.textContent.trim() || 'Hidden gem';
    const description = card.querySelector('.discovery-content p')?.textContent.trim() || '';
    const location = card.querySelector('.discovery-meta span')?.textContent.replace(/^📍\s*/, '').trim() || '';
    const category = ['heritage', 'food', 'nature'].find((name) => card.classList.contains(`${name}-card`)) || 'heritage';
    const image = card.querySelector('img')?.src || '';
    const likes = card.querySelector('.discovery-meta span:last-child')?.textContent.trim() || '';
    const distance = document.createElement('span'); distance.className = 'gem-distance'; distance.hidden = true;
    card.querySelector('.discovery-meta').append(distance);
    return { id: `explore-${index}`, title, description, location, category, image, likes, card, marker: window.unveilMarkers?.[index], distance, distancePopup: null, distanceMeters: null };
  });

  function getState(kind) {
    try { return new Set(JSON.parse(localStorage.getItem(`unveil-${kind}`) || '[]')); }
    catch { return new Set(); }
  }
  function setState(gem, kind, active) {
    const state = getState(kind);
    active ? state.add(gem.id) : state.delete(gem.id);
    try { localStorage.setItem(`unveil-${kind}`, JSON.stringify([...state])); } catch { /* Storage is optional. */ }
  }
  function syncAction(button, gem, kind) {
    const active = getState(kind).has(gem.id);
    button.setAttribute('aria-pressed', String(active));
    button.textContent = kind === 'likes' ? (active ? '♥ Liked' : '♡ Like') : (active ? '🔖 Saved' : '♧ Save');
  }
  function showDetails(gem) {
    document.querySelector('.gem-details-backdrop')?.remove();
    const backdrop = document.createElement('div'); backdrop.className = 'gem-details-backdrop';
    const dialog = document.createElement('section'); dialog.className = 'gem-details';
    dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.setAttribute('aria-labelledby', 'gem-details-title');
    const close = document.createElement('button'); close.type = 'button'; close.className = 'gem-details-close'; close.setAttribute('aria-label', 'Close place details'); close.textContent = '×';
    const closeDetails = () => { backdrop.remove(); document.removeEventListener('keydown', onKeydown); };
    close.addEventListener('click', closeDetails);
    const image = document.createElement('img'); image.src = gem.image; image.alt = gem.title;
    const copy = document.createElement('div'); copy.className = 'gem-details-copy';
    const category = document.createElement('span'); category.className = 'discovery-category'; category.textContent = `${gem.category[0].toUpperCase()}${gem.category.slice(1)}`;
    const title = document.createElement('h2'); title.id = 'gem-details-title'; title.textContent = gem.title;
    const description = document.createElement('p'); description.textContent = gem.description;
    const meta = document.createElement('div'); meta.className = 'gem-details-meta';
    const place = document.createElement('span'); place.textContent = `📍 ${gem.location}`;
    const likes = document.createElement('span'); likes.textContent = gem.likes;
    meta.append(place, likes); copy.append(category, title, description, meta);
    const actions = gem.card.querySelector('.gem-actions');
    if (actions) {
      const modalActions = actions.cloneNode(true);
      modalActions.querySelector('.gem-details-action')?.remove();
      [...modalActions.querySelectorAll('.gem-action')].forEach((button, index) => {
        const kind = index === 0 ? 'likes' : 'saved';
        button.addEventListener('click', () => {
          setState(gem, kind, !getState(kind).has(gem.id));
          syncAction(button, gem, kind);
          const cardButton = [...gem.card.querySelectorAll('.gem-action')][index];
          if (cardButton) syncAction(cardButton, gem, kind);
          if (kind === 'saved') renderSavedGems();
        });
      });
      copy.append(modalActions);
    }
    dialog.append(close, image, copy); backdrop.append(dialog);
    backdrop.addEventListener('click', (event) => { if (event.target === backdrop) closeDetails(); });
    function onKeydown(event) { if (event.key === 'Escape') closeDetails(); }
    document.addEventListener('keydown', onKeydown);
    document.body.append(backdrop); close.focus();
  }

  function formatDistance(meters) {
    return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
  }

  function updateDistances() {
    if (!currentUserLocation) return;
    gems.forEach((gem) => {
      if (!gem.marker) return;
      gem.distanceMeters = currentUserLocation.distanceTo(gem.marker.getLatLng());
      gem.distance.textContent = `📍 ${formatDistance(gem.distanceMeters)} away`;
      gem.distance.hidden = false;
      if (gem.distancePopup) gem.distancePopup.textContent = `${formatDistance(gem.distanceMeters)} away`;
    });

    const nearest = gems
      .filter((gem) => gem.marker && gem.card.style.display !== 'none')
      .sort((a, b) => a.distanceMeters - b.distanceMeters)[0];
    if (nearest) {
      nearestGemNote.textContent = `Nearest gem: ${nearest.title} · ${formatDistance(nearest.distanceMeters)} away (straight-line distance).`;
      nearestGemNote.hidden = false;
    } else {
      nearestGemNote.textContent = 'No gems match the current search or category.';
      nearestGemNote.hidden = false;
    }
  }

  function stopLocationWatch(message) {
    if (locationWatchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(locationWatchId);
    locationWatchId = null;
    locationButton.textContent = '📍 Show my live location';
    locationButton.setAttribute('aria-pressed', 'false');
    locationStatus.textContent = message || 'Live location sharing stopped.';
    if (userLocationMarker && window.unveilMap) window.unveilMap.removeLayer(userLocationMarker);
    userLocationMarker = null;
    currentUserLocation = null;
    gems.forEach((gem) => { gem.distance.hidden = true; gem.distanceMeters = null; });
    gems.forEach((gem) => { if (gem.distancePopup) gem.distancePopup.textContent = ''; });
    nearestGemNote.hidden = true;
  }

  function startLocationWatch() {
    if (!navigator.geolocation) {
      locationStatus.textContent = 'Live location is not available in this browser.';
      return;
    }
    locationButton.textContent = 'Stop live location';
    locationButton.setAttribute('aria-pressed', 'true');
    locationStatus.textContent = 'Waiting for your location…';
    locationWatchId = navigator.geolocation.watchPosition((position) => {
      currentUserLocation = L.latLng(position.coords.latitude, position.coords.longitude);
      if (!userLocationMarker) {
        userLocationMarker = L.circleMarker(currentUserLocation, { radius: 9, color: '#2563eb', weight: 3, fillColor: '#60a5fa', fillOpacity: .9 }).addTo(window.unveilMap);
        userLocationMarker.bindPopup('You are here');
      } else {
        userLocationMarker.setLatLng(currentUserLocation);
      }
      window.unveilMap.setView(currentUserLocation, Math.max(window.unveilMap.getZoom(), 8));
      locationStatus.textContent = `Live location on · accuracy about ${Math.round(position.coords.accuracy)} m.`;
      updateDistances();
    }, (error) => {
      const message = error.code === error.PERMISSION_DENIED
        ? 'Location access was denied. Allow it in your browser if you want to find nearby gems.'
        : error.code === error.POSITION_UNAVAILABLE
          ? 'Your location is temporarily unavailable. Try again in a moment.'
          : 'Location took too long to load. Try again.';
      stopLocationWatch(message);
    }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
  }

  locationButton?.addEventListener('click', () => {
    if (locationWatchId !== null) stopLocationWatch();
    else startLocationWatch();
  });

  function renderSavedGems() {
    const list = document.getElementById('savedGemsList');
    const count = document.getElementById('savedGemCount');
    if (!list || !count) return;

    const savedGems = gems.filter((gem) => getState('saved').has(gem.id));
    count.textContent = `${savedGems.length} saved ${savedGems.length === 1 ? 'gem' : 'gems'}`;
    list.replaceChildren();

    if (!savedGems.length) {
      const empty = document.createElement('p');
      empty.className = 'saved-gems-empty';
      empty.textContent = 'Gems you save in Explore will appear here.';
      list.append(empty);
      return;
    }

    savedGems.forEach((gem) => {
      const card = document.createElement('article'); card.className = 'saved-gem-card';
      const image = document.createElement('img'); image.src = gem.image; image.alt = gem.title;
      const copy = document.createElement('div'); copy.className = 'saved-gem-copy';
      const category = document.createElement('span'); category.className = 'discovery-category'; category.textContent = `${gem.category[0].toUpperCase()}${gem.category.slice(1)}`;
      const title = document.createElement('h4'); title.textContent = gem.title;
      const location = document.createElement('p'); location.className = 'saved-gem-location'; location.textContent = `📍 ${gem.location}`;
      const description = document.createElement('p'); description.textContent = gem.description;
      const actions = document.createElement('div'); actions.className = 'saved-gem-actions';
      const details = document.createElement('button'); details.type = 'button'; details.className = 'primary'; details.textContent = 'View details'; details.addEventListener('click', () => showDetails(gem));
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'secondary'; remove.textContent = 'Remove saved';
      remove.addEventListener('click', () => {
        setState(gem, 'saved', false);
        const saveButton = [...gem.card.querySelectorAll('.gem-action')].find((button) => button.getAttribute('aria-label') === 'Save this gem');
        if (saveButton) syncAction(saveButton, gem, 'saved');
        renderSavedGems();
      });
      actions.append(details, remove); copy.append(category, title, location, description, actions); card.append(image, copy); list.append(card);
    });
  }

  gems.forEach((gem) => {
    gem.card.tabIndex = 0; gem.card.setAttribute('role', 'group'); gem.card.setAttribute('aria-label', `View details for ${gem.title}`);
    const actions = document.createElement('div'); actions.className = 'gem-actions';
    [['likes', 'Like this gem'], ['saved', 'Save this gem']].forEach(([kind, label]) => {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'gem-action'; button.setAttribute('aria-label', label); syncAction(button, gem, kind);
      button.addEventListener('click', (event) => { event.stopPropagation(); setState(gem, kind, !getState(kind).has(gem.id)); syncAction(button, gem, kind); if (kind === 'saved') renderSavedGems(); });
      actions.append(button);
    });
    const detailsButton = document.createElement('button'); detailsButton.type = 'button'; detailsButton.className = 'gem-action gem-details-action'; detailsButton.textContent = 'Details'; detailsButton.setAttribute('aria-haspopup', 'dialog');
    detailsButton.addEventListener('click', (event) => { event.stopPropagation(); showDetails(gem); });
    actions.append(detailsButton);
    gem.card.querySelector('.discovery-content').append(actions);
    gem.card.addEventListener('click', (event) => { if (!event.target.closest('button')) showDetails(gem); });
    gem.card.addEventListener('keydown', (event) => { if (event.target === gem.card && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); showDetails(gem); } });
  });
  renderSavedGems();

  function updateResults() {
    const query = (exploreSearch?.value || '').trim().toLocaleLowerCase();
    const selected = filters.find((filter) => filter.checked)?.id || 'filter-all';
    const category = selected.replace('filter-', '');
    let visible = 0;
    gems.forEach((gem) => {
      const matches = (category === 'all' || gem.category === category) && (!query || `${gem.title} ${gem.description} ${gem.location} ${gem.category}`.toLocaleLowerCase().includes(query));
      gem.card.style.display = matches ? '' : 'none';
      if (matches) visible++;
      if (gem.marker && window.unveilMap) {
        if (matches && !window.unveilMap.hasLayer(gem.marker)) gem.marker.addTo(window.unveilMap);
        if (!matches && window.unveilMap.hasLayer(gem.marker)) window.unveilMap.removeLayer(gem.marker);
      }
    });
    count.textContent = `${visible} ${visible === 1 ? 'discovery' : 'discoveries'}`;
    emptyState.hidden = visible !== 0;
    if (currentUserLocation) updateDistances();
  }
  filters.forEach((filter) => filter.addEventListener('change', updateResults));
  exploreSearch?.addEventListener('input', () => { if (headerSearch && headerSearch.value !== exploreSearch.value) headerSearch.value = exploreSearch.value; updateResults(); });
  headerSearch?.addEventListener('input', () => { if (exploreSearch && exploreSearch.value !== headerSearch.value) exploreSearch.value = headerSearch.value; updateResults(); });

  gems.forEach((gem) => {
    if (!gem.marker) return;
    const popup = document.createElement('div'); popup.className = 'gem-popup';
    const title = document.createElement('h3'); title.textContent = gem.title;
    const location = document.createElement('p'); location.textContent = `📍 ${gem.location} · ${gem.category}`;
    const distance = document.createElement('p'); distance.className = 'gem-popup-distance';
    gem.distancePopup = distance;
    const button = document.createElement('button'); button.type = 'button'; button.className = 'popup-details'; button.textContent = 'View place details'; button.addEventListener('click', () => showDetails(gem));
    popup.append(title, location, distance, button); gem.marker.bindPopup(popup);
  });
  updateResults();
})();
