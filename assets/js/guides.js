(() => {
  const cards = Array.from(document.querySelectorAll(".itinerary-card"));
  const categoryButtons = Array.from(document.querySelectorAll(".trip-filter"));
  const durationButtons = Array.from(document.querySelectorAll(".trip-length-filters button"));
  const destination = document.getElementById("guide-destination");
  const duration = document.getElementById("guide-duration");
  const resultsHeading = document.querySelector(".guides-results-header h2");
  const resultsSummary = document.querySelector(".guides-results-header p");
  const sort = document.querySelector(".guide-recommended-sort select");
  const search = document.querySelector(".search-wrap input");
  let activeCategory = "all";
  let activeDuration = "";
  let query = "";

  function applyFilters() {
    cards.forEach((card) => {
      const text = card.textContent.toLowerCase();
      const tags = card.querySelector(".itinerary-tag")?.textContent.toLowerCase() || "";
      const budget = card.querySelector(".itinerary-details")?.textContent.toLowerCase() || "";
      const categoryMatches = activeCategory === "all"
        || (activeCategory === "budget" ? budget.includes("moderate") : tags.includes(activeCategory));
      const durationMatches = !activeDuration || text.includes(`${activeDuration} days`);
      const searchMatches = !query || text.includes(query);
      card.hidden = !(categoryMatches && durationMatches && searchMatches);
    });
  }

  categoryButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeCategory = button.textContent.trim().toLowerCase();
      categoryButtons.forEach((item) => item.classList.toggle("active", item === button));
      applyFilters();
    });
  });

  durationButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const match = button.textContent.match(/\d+/);
      activeDuration = match ? match[0] : "";
      durationButtons.forEach((item) => item.classList.toggle("active", item === button));
      applyFilters();
    });
  });

  document.querySelector(".find-guides-btn")?.addEventListener("click", () => {
    const selectedDestination = destination?.value || "your destination";
    const selectedDuration = duration?.value || "your trip";
    const selectedDays = selectedDuration.match(/\d+/)?.[0] || "";
    activeDuration = selectedDays;
    durationButtons.forEach((button) => {
      const isSelected = button.textContent.match(/\d+/)?.[0] === selectedDays;
      button.classList.toggle("active", isSelected);
    });
    if (resultsHeading) resultsHeading.textContent = `Guides for ${selectedDestination}`;
    if (resultsSummary) {
      resultsSummary.textContent = `Mumbai → ${selectedDestination} · ${selectedDuration}`;
    }
    applyFilters();
  });

  document.querySelector(".change-trip-btn")?.addEventListener("click", () => {
    destination?.focus();
  });

  search?.addEventListener("input", () => {
    query = search.value.trim().toLowerCase();
    applyFilters();
  });

  sort?.addEventListener("change", () => {
    const list = document.querySelector(".itinerary-grid");
    if (!list) return;

    const sortedCards = [...cards];
    if (sort.value === "Budget") {
      sortedCards.sort((a, b) => {
        const price = (card) => (card.textContent.match(/₹+/)?.[0].length || 0);
        return price(a) - price(b);
      });
    } else if (sort.value === "Shortest Trip") {
      sortedCards.sort((a, b) => {
        const days = (card) => Number(card.querySelector(".itinerary-duration")?.textContent.match(/\d+/)?.[0] || 0);
        return days(a) - days(b);
      });
    }
    sortedCards.forEach((card) => list.appendChild(card));
  });
})();
