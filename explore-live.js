document.addEventListener("DOMContentLoaded", () => {
  const grid = document.querySelector(".explore-grid");
  const search = document.getElementById("explore-search-input");
  const apiStatus = document.getElementById("explore-api-status");
  const mapNote = document.getElementById("explore-map-note");
  const mapElement = document.getElementById("explore-map");
  const gemForm = document.getElementById("gem-submit-form");
  const items = [];
  let map = null;
  let geocodeQueue = Promise.resolve();

  if (!grid) return;

  const cards = window.unveilExploreCards || [];
  const titleSlug = value => String(value || "gem").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const categoryType = value => {
    const category = String(value || "").toLowerCase();
    if (/food|cafe|café|restaurant|street/.test(category)) return "food";
    if (/nature|mountain|valley|trail|lake|forest/.test(category)) return "nature";
    return "heritage";
  };

  function storageGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function storageSet(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Storage is optional. */ }
  }

  function cardDetails(card) {
    const content = card.querySelector(".discovery-content");
    const metas = card.querySelectorAll(".discovery-meta span");
    const title = content?.querySelector("h4")?.textContent.trim() || "Hidden gem";
    const image = card.querySelector("img");
    return {
      id: card.dataset.gemId || `sample-${titleSlug(title)}`,
      storageKey: card.dataset.gemId || title,
      title,
      category: content?.querySelector(".discovery-category")?.textContent.trim() || "Heritage",
      location: metas[0]?.textContent.replace(/^📍\s*/, "").trim() || "India",
      description: content?.querySelector("p")?.textContent.trim() || "",
      image: image?.src || "",
      latitude: Number(card.dataset.lat),
      longitude: Number(card.dataset.lng)
    };
  }

  function popupContent(data) {
    const wrapper = document.createElement("div");
    wrapper.className = "explore-marker-popup";
    const title = document.createElement("strong");
    title.textContent = data.title;
    const location = document.createElement("span");
    location.textContent = `📍 ${data.location}`;
    const description = document.createElement("p");
    description.textContent = data.description;
    const detailsButton = document.createElement("button");
    detailsButton.type = "button";
    detailsButton.textContent = "View details";
    detailsButton.addEventListener("click", () => window.unveilOpenGemDetails?.(data));
    wrapper.append(title, location, description, detailsButton);
    return wrapper;
  }

  function addMarker(item, lat, lng) {
    if (!map || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    item.data.latitude = lat;
    item.data.longitude = lng;
    item.card.dataset.lat = lat;
    item.card.dataset.lng = lng;
    if (item.marker) {
      item.marker.setLatLng([lat, lng]).setPopupContent(popupContent(item.data));
    } else {
      item.marker = window.L.marker([lat, lng]).bindPopup(popupContent(item.data));
      if (!item.card.classList.contains("is-filtered-out")) item.marker.addTo(map);
    }
  }

  function initMap() {
    if (!mapElement) return;
    if (!window.L) {
      mapElement.innerHTML = '<p class="map-unavailable">The map could not load. Check your internet connection, then refresh.</p>';
      if (mapNote) mapNote.textContent = "Map unavailable";
      return;
    }
    map = window.L.map(mapElement, { scrollWheelZoom: false }).setView([22.8, 79], 4.5);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    items.forEach(item => addMarker(item, item.data.latitude, item.data.longitude));
    requestAnimationFrame(() => map.invalidateSize());
  }

  function syncMapFilters() {
    if (!map) return;
    const term = (search?.value || "").trim().toLowerCase();
    const selected = document.querySelector('.explore-filters input[name="explore-filter"]:checked');
    const category = selected ? selected.id.replace("filter-", "") : "all";
    items.forEach(item => {
      const visible = item.card.textContent.toLowerCase().includes(term) &&
        (category === "all" || item.card.classList.contains(`${category}-card`));
      if (visible && item.marker && !map.hasLayer(item.marker)) item.marker.addTo(map);
      if (!visible && item.marker && map.hasLayer(item.marker)) map.removeLayer(item.marker);
    });
  }

  function bindDynamicCard(card, gem) {
    const content = card.querySelector(".discovery-content");
    const actions = document.createElement("div");
    actions.className = "gem-card-actions";
    const like = document.createElement("button");
    like.type = "button";
    like.className = "gem-like-btn";
    const save = document.createElement("button");
    save.type = "button";
    save.className = "gem-save-btn";
    actions.append(like, save);
    content.appendChild(actions);

    const likeKey = `unveil-liked-${gem.id}`;
    const saveKey = `unveil-saved-${gem.id}`;
    function refresh(button, active, kind) {
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
      button.textContent = kind === "like"
        ? (active ? "♥ Liked" : "♡ Like")
        : (active ? "★ Saved" : "☆ Save");
    }
    refresh(like, storageGet(likeKey) === "true", "like");
    refresh(save, storageGet(saveKey) === "true", "save");
    like.addEventListener("click", event => {
      event.stopPropagation();
      const active = storageGet(likeKey) !== "true";
      storageSet(likeKey, String(active));
      refresh(like, active, "like");
    });
    save.addEventListener("click", event => {
      event.stopPropagation();
      const active = storageGet(saveKey) !== "true";
      storageSet(saveKey, String(active));
      refresh(save, active, "save");
    });
    card.addEventListener("click", event => {
      if (!event.target.closest("button, a")) window.unveilOpenGemDetails?.(cardDetails(card));
    });
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `View details for ${gem.title}`);
    card.addEventListener("keydown", event => {
      if (event.target === card && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        window.unveilOpenGemDetails?.(cardDetails(card));
      }
    });
    const item = { card, data: cardDetails(card), marker: null };
    items.push(item);
    return item;
  }

  function appendGem(rawGem) {
    if (!rawGem || typeof rawGem !== "object") return false;
    const title = String(rawGem.title || rawGem.name || "").trim();
    const location = String(rawGem.location || rawGem.place || "").trim();
    const description = String(rawGem.description || "").trim();
    if (!title || !location || !description) return false;
    const id = String(rawGem.id || `${titleSlug(title)}-${titleSlug(location)}`);
    if (items.some(item => item.data.id === id)) return false;

    const category = String(rawGem.category || "Heritage").trim();
    const type = categoryType(category);
    const card = document.createElement("article");
    card.className = `explore-discovery-card ${type}-card`;
    card.dataset.gemId = id;
    card.dataset.dynamicGem = "true";
    if (Number.isFinite(Number(rawGem.latitude))) card.dataset.lat = Number(rawGem.latitude);
    if (Number.isFinite(Number(rawGem.longitude))) card.dataset.lng = Number(rawGem.longitude);

    const imageUrl = String(rawGem.imageUrl || rawGem.image || "");
    if (/^https?:\/\//i.test(imageUrl)) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = title;
      image.loading = "lazy";
      card.appendChild(image);
    } else {
      const placeholder = document.createElement("div");
      placeholder.className = "discovery-image-placeholder";
      placeholder.setAttribute("aria-hidden", "true");
      placeholder.textContent = "📍";
      card.appendChild(placeholder);
    }
    const content = document.createElement("div");
    content.className = "discovery-content";
    const label = document.createElement("span");
    label.className = "discovery-category";
    label.textContent = category;
    const heading = document.createElement("h4");
    heading.textContent = title;
    const summary = document.createElement("p");
    summary.textContent = description;
    const meta = document.createElement("div");
    meta.className = "discovery-meta";
    const place = document.createElement("span");
    place.textContent = `📍 ${location}`;
    const likes = document.createElement("span");
    likes.textContent = `♥ ${Number(rawGem.likes) || 0}`;
    meta.append(place, likes);
    content.append(label, heading, summary, meta);
    card.appendChild(content);
    grid.appendChild(card);

    const gem = { id, title, location, description, category };
    if (Number.isFinite(Number(rawGem.latitude)) && Number.isFinite(Number(rawGem.longitude))) {
      gem.latitude = Number(rawGem.latitude);
      gem.longitude = Number(rawGem.longitude);
    }
    const item = bindDynamicCard(card, gem);
    item.data.id = id;
    item.data.storageKey = id;
    if (map && Number.isFinite(item.data.latitude) && Number.isFinite(item.data.longitude)) {
      addMarker(item, item.data.latitude, item.data.longitude);
    } else {
      geocodeItem(item);
    }
    cards.push(card);
    window.unveilFilterExploreGems?.();
    return true;
  }

  async function geocodeItem(item) {
    if (!map || (Number.isFinite(item.data.latitude) && Number.isFinite(item.data.longitude))) return;
    const cacheKey = `unveil-map-point-${titleSlug(item.data.location)}`;
    try {
      const saved = storageGet(cacheKey);
      if (saved) {
        const point = JSON.parse(saved);
        if (Number.isFinite(point.lat) && Number.isFinite(point.lng)) {
          addMarker(item, point.lat, point.lng);
          return;
        }
      }
    } catch { /* Ignore invalid cached data. */ }
    const lookup = geocodeQueue.then(async () => {
      await new Promise(resolve => setTimeout(resolve, 1100));
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(item.data.location)}`;
      const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(7000) });
      if (!response.ok) throw new Error("Location lookup failed");
      const results = await response.json();
      if (!results.length) throw new Error("No location result");
      const point = { lat: Number(results[0].lat), lng: Number(results[0].lon) };
      storageSet(cacheKey, JSON.stringify(point));
      addMarker(item, point.lat, point.lng);
    });
    geocodeQueue = lookup.catch(() => {});
    try { await lookup; } catch {
      if (mapNote) mapNote.textContent = "A submitted location could not be placed; add a more specific city or area.";
    }
  }

  async function fetchGems() {
    if (apiStatus) apiStatus.textContent = "Loading submitted gems…";
    try {
      const response = await fetch("/api/gems", { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error(`API returned ${response.status}`);
      const payload = await response.json();
      const gems = Array.isArray(payload) ? payload : (payload.gems || []);
      const added = gems.reduce((count, gem) => count + (appendGem(gem) ? 1 : 0), 0);
      if (apiStatus) apiStatus.textContent = added
        ? `${added} submitted ${added === 1 ? "gem is" : "gems are"} included with the six featured discoveries.`
        : "Submitted gems are connected. The six featured discoveries stay available below.";
    } catch {
      if (apiStatus) apiStatus.textContent = "Submitted gems could not be loaded. Run node server.js and refresh the page.";
    }
  }

  function initMap() {
    if (!mapElement) return;
    if (!window.L) {
      mapElement.innerHTML = '<p class="map-unavailable">The map library could not load. Check your internet connection, then refresh.</p>';
      if (mapNote) mapNote.textContent = "Map unavailable";
      return;
    }
    map = window.L.map(mapElement, { scrollWheelZoom: false }).setView([22.8, 79], 4.5);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    items.forEach(item => addMarker(item, item.data.latitude, item.data.longitude));
    requestAnimationFrame(() => map.invalidateSize());
  }

  // Register the six curated cards without changing their existing markup or action state.
  cards.forEach(card => {
    if (card.dataset.dynamicGem === "true") return;
    items.push({ card, data: cardDetails(card), marker: null });
  });
  initMap();
  items.forEach(item => addMarker(item, item.data.latitude, item.data.longitude));
  document.getElementById("tab-explore")?.addEventListener("change", () => {
    if (map) requestAnimationFrame(() => map.invalidateSize());
  });
  window.addEventListener("resize", () => { if (map) map.invalidateSize(); });
  search?.addEventListener("input", syncMapFilters);
  document.querySelectorAll('.explore-filters input[name="explore-filter"]').forEach(filter => {
    filter.addEventListener("change", syncMapFilters);
  });
  const originalFilter = window.unveilFilterExploreGems;
  if (originalFilter) {
    window.unveilFilterExploreGems = () => {
      originalFilter();
      syncMapFilters();
    };
  }
  fetchGems();

  if (gemForm) {
    gemForm.addEventListener("submit", async event => {
      event.preventDefault();
      const submitButton = gemForm.querySelector('[type="submit"]');
      const status = gemForm.querySelector(".gem-submit-status");
      const values = new FormData(gemForm);
      const body = {
        title: String(values.get("title") || "").trim(),
        location: String(values.get("location") || "").trim(),
        category: String(values.get("category") || "").trim(),
        description: String(values.get("description") || "").trim()
      };
      if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Saving…"; }
      if (status) {
        status.classList.remove("show", "error");
        status.textContent = "Saving your gem…";
        status.classList.add("show");
      }
      try {
        // Use OpenStreetMap's public geocoder so new gems can be pinned when possible.
        try {
          const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(body.location)}`;
          const response = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000) });
          const points = response.ok ? await response.json() : [];
          if (points.length) { body.latitude = Number(points[0].lat); body.longitude = Number(points[0].lon); }
        } catch { /* A missing coordinate does not block saving the gem. */ }
        const response = await fetch("/api/gems", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(body)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || `Could not save the gem (${response.status}).`);
        const savedGem = result.gem || result;
        appendGem(savedGem);
        const submittedCount = grid.querySelectorAll('.explore-discovery-card[data-dynamic-gem="true"]').length;
        if (apiStatus) apiStatus.textContent = `${submittedCount} submitted ${submittedCount === 1 ? "gem is" : "gems are"} included with the six featured discoveries.`;
        if (status) { status.textContent = "✓ Saved. Your gem now appears in Explore."; status.classList.add("show"); }
        gemForm.reset();
        const overlay = document.getElementById("gem-modal");
        if (overlay) { overlay.classList.remove("is-open"); overlay.setAttribute("aria-hidden", "true"); }
        if (!document.querySelector(".modal-overlay.is-open")) document.body.classList.remove("modal-open");
      } catch (error) {
        if (status) { status.textContent = error.message || "Could not save the gem. Please try again."; status.classList.add("show", "error"); }
      } finally {
        if (submitButton) { submitButton.disabled = false; submitButton.textContent = "Share Gem"; }
      }
    });
  }
});
