(() => {
  const mapElement = document.getElementById("unveil-map");
  if (!mapElement || typeof L === "undefined") return;

  const map = L.map(mapElement).setView([22.5, 78.9], 5);
  const tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    subdomains: ["a", "b", "c"],
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  const gems = [
    { name: "Hidden Heritage Haveli", location: "Rajasthan", category: "Heritage", coordinates: [27.0238, 74.2179] },
    { name: "Local Food Corner", location: "Mumbai", category: "Food", coordinates: [19.076, 72.8777] },
    { name: "Quiet Mountain Escape", location: "Himachal Pradesh", category: "Nature", coordinates: [32.2432, 77.1892] },
    { name: "Forgotten Monument", location: "Delhi", category: "Heritage", coordinates: [28.6139, 77.209] },
    { name: "Street Food Secret", location: "Delhi", category: "Food", coordinates: [28.6508, 77.23] },
    { name: "Hidden Valley Trail", location: "Uttarakhand", category: "Nature", coordinates: [30.0668, 79.0193] }
  ];

  const markers = gems.map((gem) => {
    const marker = L.marker(gem.coordinates).addTo(map);
    marker.bindPopup(
      `<div class="gem-popup"><h3>${gem.name}</h3><p>📍 ${gem.location}</p><span>${gem.category}</span></div>`
    );
    marker.gemCategory = gem.category.toLowerCase();
    return marker;
  });
  const group = L.featureGroup(markers);
  const search = document.querySelector(".search-wrap input");
  let activeCategory = "all";
  let query = "";

  function filterDiscoveries() {
    document.querySelectorAll(".explore-discovery-card").forEach((card) => {
      const categoryMatches = activeCategory === "all" || card.classList.contains(`${activeCategory}-card`);
      const searchMatches = !query || card.textContent.toLowerCase().includes(query);
      card.hidden = !(categoryMatches && searchMatches);
    });
  }

  function resizeMap() {
    map.invalidateSize(true);
    tiles.redraw();
    map.fitBounds(group.getBounds(), { padding: [40, 40] });
  }

  window.setTimeout(resizeMap, 300);
  window.addEventListener("resize", () => map.invalidateSize());

  document.querySelectorAll(".explore-filters input").forEach((input) => {
    input.addEventListener("change", () => {
      const category = input.id.replace("filter-", "");
      activeCategory = category;
      filterDiscoveries();

      markers.forEach((marker) => {
        const visible = category === "all" || marker.gemCategory === category;
        if (visible && !map.hasLayer(marker)) marker.addTo(map);
        if (!visible && map.hasLayer(marker)) map.removeLayer(marker);
      });
      if (category === "all") resizeMap();
    });
  });

  search?.addEventListener("input", () => {
    query = search.value.trim().toLowerCase();
    filterDiscoveries();
  });
})();
