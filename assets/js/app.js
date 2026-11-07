(() => {
  const overlays = document.querySelectorAll(".modal-overlay");

  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    const firstInput = modal.querySelector("input, textarea, select");
    if (firstInput) window.setTimeout(() => firstInput.focus(), 50);
  }

  function closeModal(modal) {
    if (!modal) return;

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

  document.querySelectorAll(".js-like").forEach((button) => {
    button.addEventListener("click", () => {
      const count = button.querySelector("span");
      if (!count) return;

      const wasLiked = button.classList.contains("liked") || button.classList.contains("is-liked");
      const isLiked = !wasLiked;
      const value = Number.parseInt(count.textContent.replace(/,/g, ""), 10) || 0;

      button.classList.toggle("liked", isLiked);
      button.classList.toggle("is-liked", isLiked);
      button.setAttribute("aria-pressed", String(isLiked));
      count.textContent = String(isLiked ? value + 1 : Math.max(0, value - 1));
      button.firstChild.textContent = isLiked ? "♥ " : "♡ ";
    });
  });

  document.querySelectorAll(".js-follow").forEach((button) => {
    button.addEventListener("click", () => {
      const isFollowing = button.classList.toggle("is-following");
      button.setAttribute("aria-pressed", String(isFollowing));
      button.textContent = isFollowing ? "Following" : "Follow";
    });
  });

  document.querySelectorAll(".js-comment").forEach((button) => {
    button.addEventListener("click", () => {
      const modal = document.getElementById("comment-modal");
      const title = modal?.querySelector("#comment-modal-title");
      if (!modal || !title) return;

      title.textContent = `Comments (${button.dataset.comments || "0"})`;
      openModal("comment-modal");
    });
  });

  document.querySelectorAll(".modal-form, .comment-form").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
    });
  });

  const search = document.querySelector(".search-wrap input");
  if (search && document.body.classList.contains("page-discover")) {
    search.addEventListener("input", () => {
      const query = search.value.trim().toLowerCase();
      document.querySelectorAll(".gem-card").forEach((card) => {
        card.hidden = !card.textContent.toLowerCase().includes(query);
      });
    });
  }
})();
