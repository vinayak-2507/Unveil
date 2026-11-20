(() => {
  const overlays = document.querySelectorAll(".modal-overlay");
  let clearGemImage = () => {};

  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;

    if (id === "gem-modal") {
      document.getElementById("gem-form")?.reset();
      const successMessage = document.getElementById("gem-form-success");
      const errorMessage = document.getElementById("gem-form-error");
      if (successMessage) {
        successMessage.textContent = "";
        successMessage.classList.remove("show");
        successMessage.style.display = "none";
      }
      if (errorMessage) {
        errorMessage.textContent = "";
        errorMessage.style.display = "none";
      }
    }

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    const firstInput = modal.querySelector("input, textarea, select");
    if (firstInput) window.setTimeout(() => firstInput.focus(), 50);
  }

  function closeModal(modal) {
    if (!modal) return;

    if (modal.id === "gem-modal") clearGemImage();
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
  }

  document.querySelectorAll(".js-open-modal").forEach((button) => {
    button.addEventListener("click", () => openModal(button.dataset.modal));
  });

  overlays.forEach((overlay) => {
    overlay.querySelectorAll(".modal-close, .modal-cancel").forEach((button) => {
      button.addEventListener("click", () => closeModal(overlay));
    });

    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) closeModal(overlay);
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      document.querySelectorAll(".modal-overlay.is-open").forEach(closeModal);
    }
  });

  document.querySelectorAll(".js-follow").forEach((button) => {
    button.addEventListener("click", () => {
      const isFollowing = button.classList.toggle("is-following");
      button.setAttribute("aria-pressed", String(isFollowing));
      button.textContent = isFollowing ? "Following" : "Follow";
    });
  });

  const discoverFeed = document.querySelector(".page-discover .feed");
  const discoverSearch = document.querySelector(".page-discover .search-wrap input");
  const feedEmptyState = document.getElementById("feed-empty-state");
  const fallbackGemImage = discoverFeed?.querySelector(".gem-card .gem-image")?.getAttribute("src") || "";
  const commentsList = document.querySelector("#comment-modal .comments-list");
  const legacyCommentSeed = commentsList
    ? Array.from(commentsList.querySelectorAll(".comment-item")).map((item, index) => ({
      id: `legacy-comment-${index + 1}`,
      author: item.querySelector("strong")?.textContent.trim() || "Traveler",
      text: item.querySelector("p")?.textContent || "",
      createdAt: new Date().toISOString(),
      timeLabel: item.querySelector("span")?.textContent || "",
      seed: true
    }))
    : [];
  const interactionStores = {
    likes: readInteractionStore("unveil_gem_likes", isValidLikesStore, {}),
    bookmarks: readInteractionStore("unveil_gem_bookmarks", isValidBookmarksStore, []),
    comments: readInteractionStore("unveil_gem_comments", isValidCommentsStore, {})
  };
  let activeCommentGemId = null;
  let activeCommentTitle = "";
  let legacyCommentGemId = null;

  function readInteractionStore(key, isValid, emptyValue) {
    let storedValue;
    try {
      storedValue = window.localStorage.getItem(key);
    } catch (error) {
      console.warn(`Interaction data (${key}) is unavailable; changes will not persist.`, error);
      return { value: emptyValue, writable: false };
    }

    if (storedValue === null) return { value: emptyValue, writable: true };

    try {
      const value = JSON.parse(storedValue);
      if (!isValid(value)) throw new Error("Stored interaction data has an invalid format.");
      return { value, writable: true };
    } catch (error) {
      console.warn(`Interaction data (${key}) could not be read; existing data was left unchanged.`, error);
      return { value: emptyValue, writable: false };
    }
  }

  function isValidLikesStore(value) {
    return Boolean(value && typeof value === "object" && !Array.isArray(value) &&
      Object.values(value).every((entry) =>
        entry && typeof entry === "object" &&
        Number.isSafeInteger(entry.baseCount) && entry.baseCount >= 0 &&
        typeof entry.baseLiked === "boolean" &&
        typeof entry.liked === "boolean"
      ));
  }

  function isValidBookmarksStore(value) {
    return Array.isArray(value) && value.every((id) => typeof id === "string");
  }

  function isValidCommentsStore(value) {
    return Boolean(value && typeof value === "object" && !Array.isArray(value) &&
      Object.values(value).every((entries) => Array.isArray(entries) &&
        entries.every((entry) =>
          entry && typeof entry === "object" &&
          typeof entry.id === "string" &&
          typeof entry.author === "string" &&
          typeof entry.text === "string" &&
          typeof entry.createdAt === "string" &&
          !Number.isNaN(Date.parse(entry.createdAt)) &&
          (entry.seed === undefined || typeof entry.seed === "boolean") &&
          (entry.timeLabel === undefined || typeof entry.timeLabel === "string")
        )
      ));
  }

  function persistInteractionStore(name, key) {
    const store = interactionStores[name];
    if (!store.writable) return false;
    try {
      window.localStorage.setItem(key, JSON.stringify(store.value));
      return true;
    } catch (error) {
      store.writable = false;
      console.warn(`Interaction data (${key}) could not be saved; changes will not persist.`, error);
      return false;
    }
  }

  function stableStaticGemId(card) {
    const title = card.querySelector(".gem-copy h3")?.textContent.trim() || "";
    const author = card.querySelector(".author-name-row a")?.textContent.trim() || "";
    const location = Array.from(card.querySelectorAll(".author-meta"))
      .map((element) => element.textContent.trim())
      .join(" ");
    return `static-${encodeURIComponent(title)}-${encodeURIComponent(author)}-${encodeURIComponent(location)}`;
  }

  function ensureStableGemIds() {
    if (!discoverFeed) return;
    const staticCards = discoverFeed.querySelectorAll(".gem-card:not([data-created-gem='true'])");
    staticCards.forEach((card, index) => {
      if (!card.dataset.gemId) card.dataset.gemId = stableStaticGemId(card);
      card.id = `sample-${index + 1}`;
    });
    legacyCommentGemId = staticCards[0]?.dataset.gemId || null;
  }

  function getInteractionGemId(card) {
    return card.dataset.createdGem === "true"
      ? `created-${card.dataset.gemId}`
      : card.dataset.gemId;
  }

  function getCardLikeState(card) {
    const id = getInteractionGemId(card);
    const button = card.querySelector(".gem-foot .engagement .action");
    if (!button) return null;

    button.classList.add("js-like");
    const countElement = button.querySelector("span");
    const currentCount = Number.parseInt((countElement?.textContent || "0").replace(/,/g, ""), 10) || 0;
    const currentLiked = button.classList.contains("liked") ||
      button.classList.contains("is-liked") ||
      button.getAttribute("aria-pressed") === "true";
    let state = interactionStores.likes.value[id];

    if (!state) {
      state = { baseCount: currentCount, baseLiked: currentLiked, liked: currentLiked };
      interactionStores.likes.value[id] = state;
    }

    button.setAttribute("aria-pressed", String(state.liked));
    button.classList.toggle("liked", state.liked);
    button.classList.toggle("is-liked", state.liked);
    if (countElement) {
      countElement.textContent = String(Math.max(
        0,
        state.baseCount + Number(state.liked) - Number(state.baseLiked)
      ));
    }
    if (button.firstChild?.nodeType === Node.TEXT_NODE) {
      button.firstChild.textContent = state.liked ? "♥ " : "♡ ";
    }
    return { id, button, state };
  }

  function getGemComments(id) {
    if (Object.prototype.hasOwnProperty.call(interactionStores.comments.value, id)) {
      return interactionStores.comments.value[id];
    }
    return id === legacyCommentGemId ? legacyCommentSeed : [];
  }

  function updateCommentCount(card) {
    const button = card.querySelector(".js-comment");
    const count = button?.querySelector("span");
    if (!button || !count) return;

    const id = getInteractionGemId(card);
    if (button.dataset.baseComments === undefined) {
      button.dataset.baseComments = String(
        Number.parseInt(button.dataset.comments || count.textContent || "0", 10) || 0
      );
    }
    const newComments = getGemComments(id).filter((comment) => !comment.seed).length;
    count.textContent = String(Number(button.dataset.baseComments) + newComments);
  }

  function initializeCardInteractions(card) {
    if (!card.dataset.gemId && card.dataset.createdGem !== "true") {
      card.dataset.gemId = stableStaticGemId(card);
    }

    getCardLikeState(card);

    const bookmark = card.querySelector(".bookmark");
    if (bookmark) {
      const id = getInteractionGemId(card);
      const bookmarked = interactionStores.bookmarks.value.includes(id);
      bookmark.setAttribute("role", "button");
      bookmark.setAttribute("aria-pressed", String(bookmarked));
      bookmark.setAttribute("aria-label", bookmarked ? "Remove bookmark" : "Bookmark");
      bookmark.classList.toggle("is-bookmarked", bookmarked);
      bookmark.textContent = bookmarked ? "★" : "☆";
      bookmark.style.color = bookmarked ? "#d97706" : "";
    }

    updateCommentCount(card);
  }

  function initializeFeedInteractions() {
    if (!discoverFeed) return;
    ensureStableGemIds();
    discoverFeed.querySelectorAll(".gem-card").forEach(initializeCardInteractions);
  }

  function applyDiscoverSearch() {
    if (!discoverFeed || !discoverSearch) return;

    const query = discoverSearch.value.trim().toLowerCase();
    let visibleCount = 0;
    discoverFeed.querySelectorAll(".gem-card").forEach((card) => {
      const searchableFields = [
        card.querySelector(".gem-copy h3")?.textContent,
        card.querySelector(".author-name-row a")?.textContent,
        card.querySelector(".author-meta")?.textContent,
        card.querySelector(".gem-meta .category")?.textContent,
        ...Array.from(card.querySelectorAll(".gem-meta > span:not(.rating)"))
          .map((field) => field.textContent),
        card.querySelector(".gem-copy > p")?.textContent
      ];
      const matches = !query || searchableFields
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
      card.hidden = !matches;
      if (matches) visibleCount += 1;
    });

    if (feedEmptyState) feedEmptyState.hidden = !query || visibleCount > 0;
  }

  function renderComments(gemId) {
    if (!commentsList) return;
    commentsList.replaceChildren();

    getGemComments(gemId).forEach((comment) => {
      const item = document.createElement("div");
      item.className = "comment-item";
      const avatar = document.createElement("div");
      avatar.className = "comment-avatar";
      avatar.textContent = comment.author.trim().charAt(0).toUpperCase() || "T";
      const body = document.createElement("div");
      const author = document.createElement("strong");
      author.textContent = comment.author;
      const text = document.createElement("p");
      text.textContent = comment.text;
      const time = document.createElement("span");
      time.textContent = comment.timeLabel || new Date(comment.createdAt).toLocaleString();
      body.append(author, text, time);
      item.append(avatar, body);
      commentsList.append(item);
    });
  }

  function isValidStoredGem(gem) {
    return Boolean(
      gem &&
      typeof gem === "object" &&
      !Array.isArray(gem) &&
      typeof gem.id === "string" &&
      gem.id.trim() &&
      typeof gem.title === "string" &&
      typeof gem.location === "string" &&
      typeof gem.category === "string" &&
      typeof gem.description === "string" &&
      typeof gem.createdAt === "string" &&
      !Number.isNaN(Date.parse(gem.createdAt)) &&
      (gem.image === null ||
        (typeof gem.image === "string" &&
          /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(gem.image)))
    );
  }

  let serverGems = [];
  let pendingDeleteGem = null;
  async function api(url, payload, method = payload === undefined ? "GET" : "POST") {
    let response;
    try {
      response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
        signal: AbortSignal.timeout(15000)
      });
    } catch {
      throw new Error("Could not reach Unveil. Open the website through its local server and try again. Your form has been kept.");
    }
    if (!response.headers.get("content-type")?.includes("application/json")) throw new Error("Open Unveil at http://localhost:3000 after running npm start. Live Server cannot save submissions.");
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Your submission could not be saved. Please try again.");
    return result;
  }
  async function loadServerData() {
    if (!discoverFeed) return;
    try {
      const [gems, comments] = await Promise.all([api("/api/gems"), api("/api/comments")]);
      const saved = new Map(serverGems.map(gem => [gem.id, gem]));
      gems.gems.filter(isValidStoredGem).forEach(gem => saved.set(gem.id, gem));
      serverGems = [...saved.values()];
      for (const comment of comments.comments) {
        const list = interactionStores.comments.value[comment.gemId] || [];
        if (!list.some(item => item.id === comment.id)) list.push(comment);
        interactionStores.comments.value[comment.gemId] = list;
      }
      renderSavedGems();
      if (activeCommentGemId) renderComments(activeCommentGemId);
    } catch (error) {
      const status = document.getElementById("discover-save-status");
      status.textContent = "Saved submissions could not be loaded. Check that the Unveil server is running and reload the page.";
      status.hidden = false;
    }
  }

  function readGemsForRendering() {
    let storedValue;
    try {
      storedValue = window.localStorage.getItem("unveil_gems");
    } catch (error) {
      console.warn("Saved gems are unavailable in browser storage.", error);
      return [];
    }

    if (storedValue === null) return [];

    let gems;
    try {
      gems = JSON.parse(storedValue);
    } catch (error) {
      console.warn("Saved gems could not be displayed because their stored data is damaged.", error);
      return [];
    }

    if (!Array.isArray(gems)) {
      console.warn("Saved gems could not be displayed because their stored data is not a list.");
      return [];
    }

    const validGems = gems.filter(isValidStoredGem);
    if (validGems.length !== gems.length) {
      console.warn("Some saved gems were skipped because their stored data is invalid.");
    }
    return validGems.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
  }

  function createSavedGemCard(gem) {
    const card = document.createElement("article");
    card.className = "gem-card";
    card.dataset.createdGem = "true";
    card.dataset.gemId = gem.id;
    card.id = `gem-${gem.id}`;

    const header = document.createElement("header");
    header.className = "gem-head";
    const authorWrap = document.createElement("div");
    authorWrap.className = "author-wrap";
    const avatar = document.createElement("img");
    avatar.className = "avatar";
    avatar.src = discoverFeed.querySelector(".gem-card .avatar")?.getAttribute("src") || "";
    avatar.alt = "Your profile";
    const authorInfo = document.createElement("div");
    authorInfo.className = "author-info";
    const authorNameRow = document.createElement("div");
    authorNameRow.className = "author-name-row";
    const authorLink = document.createElement("a");
    authorLink.href = "profile.html";
    authorLink.textContent = gem.author || "You";
    const badge = document.createElement("span");
    badge.className = "mini-badge";
    badge.textContent = gem.category;
    authorNameRow.append(authorLink, badge);
    const authorMeta = document.createElement("div");
    authorMeta.className = "author-meta";
    const locationIcon = document.createElement("span");
    locationIcon.textContent = "⌖";
    const createdDate = document.createElement("span");
    createdDate.textContent = new Date(gem.createdAt).toLocaleDateString();
    authorMeta.append(locationIcon, document.createTextNode(` ${gem.location} • `), createdDate);
    authorInfo.append(authorNameRow, authorMeta);
    authorWrap.append(avatar, authorInfo);

    const bookmark = document.createElement("a");
    bookmark.href = "#";
    bookmark.className = "bookmark";
    bookmark.setAttribute("role", "button");
    bookmark.setAttribute("aria-label", "Bookmark");
    bookmark.setAttribute("aria-pressed", "false");
    bookmark.textContent = "☆";
    header.append(authorWrap, bookmark);

    const body = document.createElement("div");
    body.className = "gem-body";
    const copy = document.createElement("div");
    copy.className = "gem-copy";
    const title = document.createElement("h3");
    title.textContent = gem.title;
    const description = document.createElement("p");
    description.textContent = gem.description;
    const meta = document.createElement("div");
    meta.className = "gem-meta";
    const category = document.createElement("span");
    category.className = "category";
    category.textContent = gem.category;
    const location = document.createElement("span");
    location.textContent = `⌖ ${gem.location}`;
    meta.append(category, location);
    copy.append(title, description, meta);

    const image = document.createElement("img");
    image.className = "gem-image";
    image.alt = gem.title;
    image.src = gem.image || fallbackGemImage;
    image.addEventListener("error", () => {
      if (image.src !== fallbackGemImage && fallbackGemImage) image.src = fallbackGemImage;
    }, { once: true });
    body.append(copy, image);

    const footer = document.createElement("footer");
    footer.className = "gem-foot";
    const engagement = document.createElement("div");
    engagement.className = "engagement";
    const like = document.createElement("button");
    like.type = "button";
    like.className = "action js-like";
    like.setAttribute("aria-pressed", "false");
    like.append(document.createTextNode("♡ "), document.createElement("span"));
    like.querySelector("span").textContent = "0";
    const comment = document.createElement("button");
    comment.type = "button";
    comment.className = "action js-comment";
    comment.dataset.comments = "0";
    comment.setAttribute("aria-label", "Open comments");
    comment.append(document.createTextNode("◌ "), document.createElement("span"));
    comment.querySelector("span").textContent = "0";
    engagement.append(like, comment);
    const share = document.createElement("a");
    share.href = "#";
    share.className = "share";
    share.setAttribute("aria-label", "Share");
    share.textContent = "↗";
    footer.append(engagement, share);

    if (window.Unveil?.user?.id === gem.authorId && serverGems.some(row => row.id === gem.id)) {
      const manage = document.createElement('div'); manage.className = 'gem-manage';
      for (const [label, action] of [['Edit Gem', () => window.Unveil.editGem(gem)], ['Delete Gem', () => {
        pendingDeleteGem = gem; document.getElementById('delete-gem-message').textContent = `Delete “${gem.title}”? This permanently removes your published Gem.`; openModal('delete-gem-modal');
      }]]) { const button = document.createElement('button'); button.type='button'; button.className='secondary';button.textContent=label;button.addEventListener('click',action);manage.append(button); }
      body.append(manage);
    }
    card.append(header, body, footer);
    return card;
  }

  let revealedLinkedGem = false;
  function renderSavedGems() {
    if (!discoverFeed) return;

    discoverFeed.querySelectorAll(":scope > article[data-created-gem='true']")
      .forEach((card) => card.remove());
    const fragment = document.createDocumentFragment();
    const combined = new Map(readGemsForRendering().map(gem => [gem.id, gem]));
    serverGems.forEach(gem => combined.set(gem.id, gem));
    [...combined.values()].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .forEach(gem => fragment.append(createSavedGemCard(gem)));
    discoverFeed.prepend(fragment);
    initializeFeedInteractions();
    applyDiscoverSearch();
    if (location.hash && !revealedLinkedGem) {
      let id;
      try { id = decodeURIComponent(location.hash.slice(1)); } catch { id = ''; }
      const linked = document.getElementById(id);
      if (linked && discoverFeed.contains(linked)) { linked.scrollIntoView({ block: 'center' }); revealedLinkedGem = true; }
    }
  }

  discoverFeed?.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const card = target.closest(".gem-card");
    if (!card || !discoverFeed.contains(card)) return;

    const like = target.closest(".js-like");
    if (like) {
      event.preventDefault();
      const likeState = getCardLikeState(card);
      if (!likeState) return;
      likeState.state.liked = !likeState.state.liked;
      likeState.button.setAttribute("aria-pressed", String(likeState.state.liked));
      likeState.button.classList.toggle("liked", likeState.state.liked);
      likeState.button.classList.toggle("is-liked", likeState.state.liked);
      const count = likeState.button.querySelector("span");
      if (count) {
        count.textContent = String(Math.max(
          0,
          likeState.state.baseCount +
            Number(likeState.state.liked) -
            Number(likeState.state.baseLiked)
        ));
      }
      if (likeState.button.firstChild?.nodeType === Node.TEXT_NODE) {
        likeState.button.firstChild.textContent = likeState.state.liked ? "♥ " : "♡ ";
      }
      persistInteractionStore("likes", "unveil_gem_likes");
      return;
    }

    const bookmark = target.closest(".bookmark");
    if (bookmark) {
      event.preventDefault();
      const id = getInteractionGemId(card);
      const bookmarks = interactionStores.bookmarks.value;
      const bookmarkIndex = bookmarks.indexOf(id);
      const isBookmarked = bookmarkIndex === -1;
      if (isBookmarked) {
        bookmarks.push(id);
      } else {
        bookmarks.splice(bookmarkIndex, 1);
      }
      bookmark.setAttribute("aria-pressed", String(isBookmarked));
      bookmark.setAttribute("aria-label", isBookmarked ? "Remove bookmark" : "Bookmark");
      bookmark.classList.toggle("is-bookmarked", isBookmarked);
      bookmark.style.color = isBookmarked ? "#d97706" : "";
      bookmark.textContent = isBookmarked ? "★" : "☆";
      persistInteractionStore("bookmarks", "unveil_gem_bookmarks");
      return;
    }

    const comment = target.closest(".js-comment");
    if (comment) {
      const modal = document.getElementById("comment-modal");
      const title = modal?.querySelector("#comment-modal-title");
      if (!modal || !title) return;
      activeCommentGemId = getInteractionGemId(card);
      activeCommentTitle = card.querySelector(".gem-copy h3")?.textContent.trim() || "Hidden Gem";
      title.textContent = `Comments for ${activeCommentTitle}`;
      const input = document.getElementById("comment-input");
      const error = document.getElementById("comment-error");
      const success = modal.querySelector(".comment-success");
      if (input) input.value = "";
      if (error) {
        error.textContent = "";
        error.style.display = "none";
      }
      if (success) success.textContent = "";
      renderComments(activeCommentGemId);
      openModal("comment-modal");
    }
  });

  const commentForm = document.getElementById("comment-form");
  if (commentForm) {
    const commentInput = document.getElementById("comment-input");
    const commentError = document.getElementById("comment-error");
    const commentSuccess = document.querySelector("#comment-modal .comment-success");

    commentInput.addEventListener("input", () => {
      if (commentInput.getAttribute("aria-invalid") === "true" && commentInput.value.trim()) {
        commentInput.setAttribute("aria-invalid", "false");
        commentError.textContent = "";
        commentError.style.display = "none";
      }
    });

    commentForm.addEventListener("submit", async (event) => {
      if (commentForm.dataset.submitting) { event.preventDefault(); return; }
      event.preventDefault();
      const text = commentInput.value.trim();
      if (!text || text.length > 1000) {
        commentInput.setAttribute("aria-invalid", "true");
        commentError.textContent = "Enter a comment between 1 and 1000 characters.";
        commentError.style.display = "block";
        commentInput.focus();
        return;
      }
      if (!activeCommentGemId) {
        commentError.textContent = "Choose a gem before posting a comment.";
        commentError.style.display = "block";
        return;
      }

      const gemId = activeCommentGemId;
      const title = activeCommentTitle;
      const submit = commentForm.querySelector('button[type="submit"]');
      commentForm.dataset.submitting = "true";
      submit.disabled = true;
      try {
        const { comment } = await api("/api/comments", { gemId, text });
        const comments = getGemComments(gemId).slice();
        comments.push(comment);
        interactionStores.comments.value[gemId] = comments;
        persistInteractionStore("comments", "unveil_gem_comments");
        if (activeCommentGemId !== gemId) return;
        commentInput.value = "";
        commentInput.setAttribute("aria-invalid", "false");
        commentError.textContent = "";
        commentError.style.display = "none";
        if (commentSuccess) {
          commentSuccess.textContent = `Comment added to ${title}.`;
        }
        renderComments(activeCommentGemId);
        const selectedCard = Array.from(discoverFeed?.querySelectorAll(".gem-card") || [])
          .find((card) => getInteractionGemId(card) === activeCommentGemId);
        if (selectedCard) updateCommentCount(selectedCard);
      } catch (error) {
        commentError.textContent = error.message;
        commentError.style.display = "block";
      } finally {
        delete commentForm.dataset.submitting;
        submit.disabled = false;
      }
    });
  }

  document.querySelectorAll(".modal-form, .comment-form").forEach((form) => {
    form.addEventListener("submit", (event) => {
      if (form.id === "gem-form") return;
      event.preventDefault();
    });
  });

  const gemForm = document.getElementById("gem-form");
  if (gemForm) {
    const gemModal = document.getElementById("gem-modal");
    const successMessage = document.getElementById("gem-form-success");
    const submissionError = document.getElementById("gem-form-error");
    const submitButton = gemForm.querySelector('button[type="submit"]');
    const imageInput = document.getElementById("gem-image");
    const imagePicker = document.getElementById("gem-image-picker");
    const imagePreviewContainer = document.getElementById("gem-image-preview-container");
    const imagePreview = document.getElementById("gem-image-preview");
    const imageError = document.getElementById("gem-image-error");
    const replaceImageButton = document.getElementById("gem-image-replace");
    const removeImageButton = document.getElementById("gem-image-remove");
    const fields = {
      title: {
        input: gemForm.elements.namedItem("title"),
        error: document.getElementById("gem-title-error")
      },
      location: {
        input: gemForm.elements.namedItem("location"),
        error: document.getElementById("gem-location-error")
      },
      category: {
        input: gemForm.elements.namedItem("category"),
        error: document.getElementById("gem-category-error")
      },
      description: {
        input: gemForm.elements.namedItem("description"),
        error: document.getElementById("gem-description-error")
      }
    };
    let closeSuccessTimeout;
    let previewUrl = null;
    let selectedImage = null;
    let imageErrorMessage = "";
    let isSubmitting = false;
    let editingGem = null;
    let existingImage = null;

    function showSubmissionError(message) {
      submissionError.textContent = message;
      submissionError.style.display = "block";
    }

    function readImageAsDataUrl(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener("load", () => {
          if (typeof reader.result === "string") {
            resolve(reader.result);
          } else {
            reject(new Error("The selected image could not be read. Please choose it again."));
          }
        });
        reader.addEventListener("error", () => {
          reject(new Error("The selected image could not be read. Please choose it again."));
        });
        reader.addEventListener("abort", () => {
          reject(new Error("Reading the selected image was interrupted. Please try again."));
        });
        reader.readAsDataURL(file);
      });
    }

    function setImageError(message) {
      imageErrorMessage = message;
      imageError.textContent = message;
      imageError.style.display = message ? "block" : "none";
      imageInput.setAttribute("aria-invalid", String(Boolean(message)));
      imagePicker.setAttribute("aria-invalid", String(Boolean(message)));
      if (message) {
        imagePicker.style.borderColor = "#b91c1c";
        imagePicker.style.boxShadow = "0 0 0 3px rgba(185, 28, 28, 0.12)";
      } else {
        imagePicker.style.removeProperty("border-color");
        imagePicker.style.removeProperty("box-shadow");
      }
    }

    function clearSelectedImage() {
      existingImage = null;
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
      }
      selectedImage = null;
      imageInput.value = "";
      imagePreview.removeAttribute("src");
      imagePreviewContainer.hidden = true;
      setImageError("");
    }

    function selectImage(file) {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
      }
      selectedImage = file;
      imagePreview.removeAttribute("src");
      imagePreviewContainer.hidden = true;

      if (!file) {
        setImageError("");
        return;
      }
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setImageError("Choose a JPG, PNG, or WEBP image.");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setImageError("Image must be 5 MB or smaller.");
        return;
      }

      setImageError("");
      previewUrl = URL.createObjectURL(file);
      imagePreview.src = previewUrl;
      imagePreviewContainer.hidden = false;
    }

    clearGemImage = clearSelectedImage;
    imageInput.addEventListener("change", () => {
      selectImage(imageInput.files[0] || null);
    });
    imagePicker.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        imageInput.click();
      }
    });
    imagePicker.addEventListener("dragover", (event) => {
      event.preventDefault();
      imagePicker.style.borderColor = "#d97706";
      imagePicker.style.background = "#fffaf1";
    });
    imagePicker.addEventListener("dragleave", () => {
      imagePicker.style.removeProperty("border-color");
      imagePicker.style.removeProperty("background");
    });
    imagePicker.addEventListener("drop", (event) => {
      event.preventDefault();
      imagePicker.style.removeProperty("border-color");
      imagePicker.style.removeProperty("background");
      selectImage(event.dataTransfer.files[0] || null);
    });
    replaceImageButton.addEventListener("click", () => {
      imageInput.value = "";
      imageInput.click();
    });
    removeImageButton.addEventListener("click", clearSelectedImage);

    function validateGemField(name) {
      const { input } = fields[name];
      const value = input.value.trim();

      if (name === "title") {
        if (!value) return "Enter a title.";
        if (value.length < 3) return "Title must be at least 3 characters.";
        if (value.length > 80) return "Title must be 80 characters or fewer.";
      }

      if (name === "location") {
        if (!value) return "Enter a location.";
        if (value.length < 2) return "Location must be at least 2 characters.";
        if (value.length > 120) return "Location must be 120 characters or fewer.";
      }

      if (name === "category") {
        const validCategories = Array.from(input.options)
          .slice(1)
          .map((option) => option.value);
        if (!validCategories.includes(input.value)) return "Select a category.";
      }

      if (name === "description") {
        if (!value) return "Enter a description.";
        if (value.length < 20) return "Description must be at least 20 characters.";
        if (value.length > 1000) return "Description must be 1000 characters or fewer.";
      }

      return "";
    }

    function updateGemField(name) {
      const { input, error } = fields[name];
      if (!input || !error) return "";

      const message = validateGemField(name);
      error.textContent = message;
      error.style.display = message ? "block" : "none";
      input.setAttribute("aria-invalid", String(Boolean(message)));
      if (message) {
        input.style.borderColor = "#b91c1c";
        input.style.boxShadow = "0 0 0 3px rgba(185, 28, 28, 0.12)";
      } else {
        input.style.removeProperty("border-color");
        input.style.removeProperty("box-shadow");
      }
      return message;
    }

    window.Unveil.editGem = gem => {
      openModal('gem-modal'); editingGem = gem; existingImage = gem.image;
      for (const name of Object.keys(fields)) fields[name].input.value = gem[name] || '';
      document.getElementById('gem-modal-title').textContent='Edit your Gem';submitButton.textContent='Save Changes';
      if (existingImage) {imagePreview.src=existingImage;imagePreviewContainer.hidden=false;}
    };
    window.Unveil.restoreGemDraft = draft => {
      openModal('gem-modal');for (const name of Object.keys(fields)) fields[name].input.value=draft[name]||'';
    };
    gemForm.addEventListener("reset", () => {
      editingGem=null;document.getElementById('gem-modal-title').textContent='Share a Hidden Gem';submitButton.textContent='Share Gem';
      clearSelectedImage();
      Object.values(fields).forEach(({ input, error }) => {
        error.textContent = "";
        error.style.display = "none";
        input.setAttribute("aria-invalid", "false");
        input.style.removeProperty("border-color");
        input.style.removeProperty("box-shadow");
      });
    });

    Object.keys(fields).forEach((name) => {
      const { input } = fields[name];
      input.addEventListener("input", () => {
        if (input.getAttribute("aria-invalid") === "true") updateGemField(name);
      });
      input.addEventListener("change", () => {
        if (input.getAttribute("aria-invalid") === "true") updateGemField(name);
      });
    });

    gemForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (isSubmitting) return;
      window.clearTimeout(closeSuccessTimeout);
      submissionError.textContent = "";
      submissionError.style.display = "none";
      if (successMessage) {
        successMessage.textContent = "";
        successMessage.classList.remove("show");
        successMessage.style.display = "none";
      }

      const invalidFields = Object.keys(fields)
        .filter((name) => updateGemField(name));

      if (invalidFields.length > 0) {
        fields[invalidFields[0]].input.focus();
        return;
      }
      if (imageErrorMessage) {
        imagePicker.focus();
        return;
      }

      isSubmitting = true;
      submitButton.disabled = true;
      try {

        const imageData = selectedImage ? await readImageAsDataUrl(selectedImage) : existingImage;
        const gem = {
          title: fields.title.input.value.trim(),
          location: fields.location.input.value.trim(),
          category: fields.category.input.value,
          description: fields.description.input.value.trim(),
          image: imageData,
          latitude: gemForm.elements.namedItem("latitude")?.value || (editingGem?.latitude ?? null),
          longitude: gemForm.elements.namedItem("longitude")?.value || (editingGem?.longitude ?? null),
          createdAt: new Date().toISOString()
        };
        const wasEditing = Boolean(editingGem);
        const saved = await api(editingGem ? `/api/gems/${editingGem.id}` : '/api/gems', gem, editingGem ? 'PUT' : 'POST');
        if (editingGem) serverGems = serverGems.map(row => row.id===editingGem.id ? saved.gem : row);
        else serverGems.push(saved.gem);
        window.dispatchEvent(new CustomEvent("unveil:gem-saved", { detail: saved.gem }));
        renderSavedGems();
        gemForm.reset();

        if (successMessage) {
          successMessage.textContent = wasEditing ? "Your Gem has been updated." : "Your hidden gem has been shared successfully.";
          successMessage.style.display = "block";
          successMessage.classList.add("show");
        }

        closeSuccessTimeout = window.setTimeout(() => closeModal(gemModal), 1400);
      } catch (error) {
        showSubmissionError(error instanceof Error
          ? error.message
          : "Your gem could not be saved. The form and selected image have been kept; please try again.");
      } finally {
        isSubmitting = false;
        submitButton.disabled = false;
      }
    });

    gemModal?.addEventListener("click", (event) => {
      if (event.target.closest(".modal-close, .modal-cancel") || event.target === gemModal) {
        window.clearTimeout(closeSuccessTimeout);
      }
    });
  }

  document.getElementById('confirm-delete-gem')?.addEventListener('click', async event => {
    if (!pendingDeleteGem) return;const gem=pendingDeleteGem;const button=event.currentTarget;button.disabled=true;
    const status=document.getElementById('delete-gem-status');status.textContent='';
    try {
      await api(`/api/gems/${gem.id}`,undefined,'DELETE');serverGems=serverGems.filter(row=>row.id!==gem.id);
      try {const old=JSON.parse(localStorage.getItem('unveil_gems')||'[]');if(Array.isArray(old))localStorage.setItem('unveil_gems',JSON.stringify(old.filter(row=>row.id!==gem.id)));}catch{}
      renderSavedGems();closeModal(document.getElementById('delete-gem-modal'));pendingDeleteGem=null;window.Unveil.notice('Your Gem was deleted.');
    }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
  });
  window.Unveil?.ready.then(()=>renderSavedGems());
  renderSavedGems();
  void loadServerData();

  discoverSearch?.addEventListener("input", applyDiscoverSearch);
})();
