
document.addEventListener("DOMContentLoaded", () => {
    const searchInput = document.getElementById("explore-search-input");
    const cards = Array.from(document.querySelectorAll(".explore-discovery-card"));
    window.unveilExploreCards = cards;
    const filters = document.querySelectorAll(
        '.explore-filters input[name="explore-filter"]'
    );
    const countElement = document.querySelector(".explore-count");
    const grid = document.querySelector(".explore-grid");

    if (!grid) return;

    function safeGet(key) {
      try {
        const value = localStorage.getItem(key);
        if (value !== null) return value;
        const kind = key.startsWith('unveil-saved-') ? 'saved' : key.startsWith('unveil-liked-') ? 'likes' : null;
        const index = cards.findIndex(card => key.endsWith(card.querySelector('h4')?.textContent.trim()));
        return kind && JSON.parse(localStorage.getItem('unveil-' + kind) || '[]').includes('explore-' + index) ? 'true' : null;
      } catch { return null; }
    }
    function safeSet(key, value) {
      try {
        localStorage.setItem(key, value);
        const kind = key.startsWith('unveil-saved-') ? 'saved' : 'likes';
        const index = cards.findIndex(card => key.endsWith(card.querySelector('h4')?.textContent.trim()));
        const stored = JSON.parse(localStorage.getItem('unveil-' + kind) || '[]');
        const rows = stored.filter(id => id !== 'explore-' + index);
        if (value === 'true') rows.push('explore-' + index);
        localStorage.setItem('unveil-' + kind, JSON.stringify(rows));
      } catch { window.Unveil.notice('Your browser could not save this interaction.'); }
    }
    document.querySelector('.search-wrap input')?.addEventListener('input', event => {
      searchInput.value = event.target.value;
      window.unveilFilterExploreGems?.();
    });
    // Empty search message
    const noResults = document.createElement("p");
    noResults.className = "explore-no-results";
    noResults.textContent =
        "No hidden gems found. Try another search or category.";
    noResults.style.display = "none";
    grid.insertAdjacentElement("afterend", noResults);

    // SEARCH AND CATEGORY FILTERS
    function filterGems() {
        const searchText = searchInput
            ? searchInput.value.trim().toLowerCase()
            : "";

        const selectedFilter = document.querySelector(
            '.explore-filters input[name="explore-filter"]:checked'
        );

        const category = selectedFilter
            ? selectedFilter.id.replace("filter-", "")
            : "all";

        let visibleCount = 0;

        cards.forEach(card => {
            const text = card.textContent.toLowerCase();
            const matchesSearch = text.includes(searchText);

            const matchesCategory =
                category === "all" ||
                card.classList.contains(category + "-card");

            const visible = matchesSearch && matchesCategory;

            card.classList.toggle("is-filtered-out", !visible);

            if (visible) visibleCount++;
        });

        if (countElement) {
            countElement.textContent =
                `${visibleCount} ${visibleCount === 1 ? "discovery" : "discoveries"}`;
        }

        noResults.style.display =
            visibleCount === 0 ? "block" : "none";
    }

    window.unveilFilterExploreGems = filterGems;

    if (searchInput) {
        searchInput.addEventListener("input", filterGems);
    }

    filters.forEach(filter => {
        filter.addEventListener("change", filterGems);
    });

    filterGems();

    // CREATE GEM DETAILS POPUP
    const modal = document.createElement("div");
    modal.className = "gem-details-modal";
    modal.innerHTML = `
        <div class="gem-details-box" role="dialog"
             aria-modal="true" aria-labelledby="gem-details-title">
            <button class="gem-modal-close" aria-label="Close">&times;</button>
            <img class="gem-modal-image" src="" alt="">
            <div class="gem-modal-content">
                <span class="gem-modal-category"></span>
                <h2 id="gem-details-title"></h2>
                <p class="gem-modal-location"></p>
                <p class="gem-modal-description"></p>
                <div class="gem-modal-actions"></div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    function closeModal() {
        modal.classList.remove("active");
        document.body.classList.remove("modal-open");
    }

    window.unveilOpenGemDetails = data => {
        const modalImage = modal.querySelector(".gem-modal-image");
        modalImage.src = data.image || "";
        modalImage.alt = data.image ? (data.title || "") : "";
        modalImage.hidden = !data.image;
        modal.querySelector(".gem-modal-category").textContent = data.category || "";
        modal.querySelector("#gem-details-title").textContent = data.title || "Hidden gem";
        modal.querySelector(".gem-modal-location").textContent = data.location ? `📍 ${data.location}` : "";
        modal.querySelector(".gem-modal-description").textContent = data.description || "";
        const source = cards.find(card => data.id && card.dataset.gemId === data.id) || cards.find(card => card.querySelector('h4')?.textContent.trim() === data.title);
        const actions = modal.querySelector('.gem-modal-actions'); actions.replaceChildren();
        source?.querySelectorAll('.gem-like-btn, .gem-save-btn').forEach(original => {
          const button = document.createElement('button'); button.type = 'button'; button.className = 'secondary';
          const sync = () => { button.textContent = original.textContent; button.setAttribute('aria-pressed', original.getAttribute('aria-pressed')); };
          sync(); button.addEventListener('click', () => { original.click(); sync(); }); actions.append(button);
        });
        modal.classList.add("active");
        document.body.classList.add("modal-open");
        modal.querySelector(".gem-modal-close").focus();
    };

    modal.querySelector(".gem-modal-close")
        .addEventListener("click", closeModal);

    modal.addEventListener("click", event => {
        if (event.target === modal) closeModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
    });

    // LIKE AND SAVE INTERACTIONS
    cards.forEach((card, index) => {
        card.id = `featured-${index}`;
        const content = card.querySelector(".discovery-content");
        if (!content) return;

        const title = content.querySelector("h4")?.textContent.trim()
            || `Gem ${index + 1}`;

        const actions = document.createElement("div");
        actions.className = "gem-card-actions";

        actions.innerHTML = `
            <button class="gem-like-btn" type="button">♡ Like</button>
            <button class="gem-save-btn" type="button">☆ Save</button>
        `;

        content.appendChild(actions);

        const likeButton = actions.querySelector(".gem-like-btn");
        const saveButton = actions.querySelector(".gem-save-btn");

        const likeKey = "unveil-liked-" + title;
        const saveKey = "unveil-saved-" + title;

        function updateButton(button, active, type) {
            button.classList.toggle("active", active);
            button.setAttribute("aria-pressed", String(active));

            if (type === "like") {
                button.textContent = active ? "♥ Liked" : "♡ Like";
            } else {
                button.textContent = active ? "★ Saved" : "☆ Save";
            }
        }

        updateButton(likeButton, safeGet(likeKey) === "true", "like");
        updateButton(saveButton, safeGet(saveKey) === "true", "save");

        likeButton.addEventListener("click", event => {
            event.stopPropagation();
            const active = safeGet(likeKey) !== "true";
            safeSet(likeKey, String(active));
            updateButton(likeButton, active, "like");
        });

        saveButton.addEventListener("click", event => {
            event.stopPropagation();
            const active = safeGet(saveKey) !== "true";
            safeSet(saveKey, String(active));
            updateButton(saveButton, active, "save");
        });

        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `View details for ${title}`);
        card.addEventListener('keydown', event => {
          if (event.target === card && ['Enter', ' '].includes(event.key)) { event.preventDefault(); card.click(); }
        });
        card.addEventListener('click', event => {
          if (event.target.closest('button, a')) return;
          window.unveilOpenGemDetails({ title, image: card.querySelector('img')?.src || '', category: content.querySelector('.discovery-category')?.textContent || '', location: content.querySelector('.discovery-meta span')?.textContent.replace(/^📍\s*/, '') || '', description: content.querySelector('p')?.textContent || '' });
        });
    });
    const linked = document.getElementById(location.hash.slice(1));
    if (linked?.matches('.explore-discovery-card')) { linked.scrollIntoView({block:'center'}); linked.click(); }
});
