/**
 * UNVEIL — CREATE A CREW & MEMBERSHIP FEATURE (crew.js)
 * Frontend JavaScript: DOM Manipulation, Validation, Fetch API
 */

(function () {
  "use strict";

  // --- 1. CONFIGURATION & API BASE RESOLUTION ---
  const API_BASE =
    window.location.protocol === "file:" || window.location.port === "5500"
      ? "http://localhost:3000/api/crews"
      : "/api/crews";

  // State
  let allCrews = [];
  let currentFilter = "all";
  let searchQuery = "";
  let toastTimeout = null;

  // --- 2. SINGLE-USER MEMBERSHIP MODEL ---
  // Retrieves or initializes persistent demo user identity
  function getCurrentUser() {
    // 1. Check if user is logged in via Unveil login.html
    try {
      const stored = localStorage.getItem("loggedInUser");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && (parsed.fullName || parsed.email)) {
          return {
            id: String(parsed.id || parsed.email),
            name: parsed.fullName || parsed.email.split("@")[0],
            isLoggedIn: true
          };
        }
      }
    } catch (e) {
      console.warn("Could not read loggedInUser:", e);
    }

    // 2. Fallback to demo explorer persona
    try {
      const demoPersona = localStorage.getItem("unveil_demo_persona");
      if (demoPersona) {
        const parsed = JSON.parse(demoPersona);
        if (parsed && parsed.id && parsed.name) {
          return { ...parsed, isLoggedIn: false };
        }
      }
    } catch (e) {}

    // 3. Default demo user
    let defaultId = localStorage.getItem("unveil_demo_user_id");
    if (!defaultId) {
      defaultId = "demo_" + Math.random().toString(36).substring(2, 9);
      localStorage.setItem("unveil_demo_user_id", defaultId);
    }

    const defaultUser = {
      id: defaultId,
      name: "Solo Explorer",
      isLoggedIn: false
    };

    localStorage.setItem("unveil_demo_persona", JSON.stringify(defaultUser));
    return defaultUser;
  }

  function setDemoUser(id, name) {
    const user = { id, name, isLoggedIn: false };
    localStorage.setItem("unveil_demo_persona", JSON.stringify(user));
    updateUserDisplay();
    renderCrews();
    showToast(`Switched user persona to "${name}"`, "success");
  }

  function updateUserDisplay() {
    const user = getCurrentUser();
    const nameDisplay = document.getElementById("currentUserNameDisplay");
    const authLink = document.getElementById("headerAuthLink");

    if (nameDisplay) {
      nameDisplay.textContent = user.name + (user.isLoggedIn ? " ✓" : "");
    }

    if (authLink) {
      if (user.isLoggedIn) {
        authLink.textContent = "Logout";
        authLink.href = "#";
        authLink.onclick = function (e) {
          e.preventDefault();
          localStorage.removeItem("loggedInUser");
          updateUserDisplay();
          renderCrews();
          showToast("Logged out of session", "info");
        };
      } else {
        authLink.textContent = "Login";
        authLink.href = "login.html";
        authLink.onclick = null;
      }
    }
  }

  // --- 3. DOM ELEMENTS ---
  const createCrewForm = document.getElementById("createCrewForm");
  const formAlert = document.getElementById("formAlert");
  const submitCrewBtn = document.getElementById("submitCrewBtn");
  const resetCrewFormBtn = document.getElementById("resetCrewFormBtn");
  const crewsGrid = document.getElementById("crewsGrid");
  const crewSearchInput = document.getElementById("crewSearchInput");
  const filterPills = document.querySelectorAll(".filter-pill");

  // Stats Elements
  const statActiveCrews = document.getElementById("statActiveCrews");
  const statTotalMembers = document.getElementById("statTotalMembers");
  const statOpenSpots = document.getElementById("statOpenSpots");

  // Persona Modal Elements
  const switchUserBtn = document.getElementById("switchUserBtn");
  const personaModal = document.getElementById("personaModal");
  const closePersonaModalBtn = document.getElementById("closePersonaModalBtn");
  const personaOptBtns = document.querySelectorAll(".persona-opt-btn");
  const saveCustomUserBtn = document.getElementById("saveCustomUserBtn");
  const customUserNameInput = document.getElementById("customUserName");

  // --- 4. DATE VALIDATION HELPERS ---
  function getTodayString() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function formatDateRange(startDateStr, endDateStr) {
    try {
      const options = { month: "short", day: "numeric", year: "numeric" };
      const start = new Date(startDateStr);
      const end = new Date(endDateStr);

      const diffTime = Math.abs(end - start);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

      const formattedStart = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const formattedEnd = end.toLocaleDateString("en-US", options);

      return {
        rangeText: `${formattedStart} – ${formattedEnd}`,
        durationText: `${diffDays} ${diffDays === 1 ? "day" : "days"}`
      };
    } catch (e) {
      return {
        rangeText: `${startDateStr} to ${endDateStr}`,
        durationText: "Trip"
      };
    }
  }

  // Set min attribute on date inputs to prevent past dates
  function initDateInputs() {
    const today = getTodayString();
    const startInput = document.getElementById("startDate");
    const endInput = document.getElementById("endDate");

    if (startInput) startInput.min = today;
    if (endInput) endInput.min = today;

    if (startInput && endInput) {
      startInput.addEventListener("change", function () {
        if (startInput.value) {
          endInput.min = startInput.value;
          if (endInput.value && endInput.value < startInput.value) {
            endInput.value = startInput.value;
          }
        }
      });
    }
  }

  // --- 5. ALERTS & TOASTS ---
  function showFormAlert(message, type = "error") {
    if (!formAlert) return;
    formAlert.textContent = message;
    formAlert.className = `form-alert ${type}`;
    formAlert.style.display = "block";
    formAlert.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function hideFormAlert() {
    if (!formAlert) return;
    formAlert.textContent = "";
    formAlert.style.display = "none";
  }

  function showToast(message, type = "success") {
    const toast = document.getElementById("crewToast");
    const toastIcon = document.getElementById("toastIcon");
    const toastMessage = document.getElementById("toastMessage");

    if (!toast || !toastMessage) return;

    if (toastTimeout) clearTimeout(toastTimeout);

    toastMessage.textContent = message;
    toast.className = `crew-toast toast-${type}`;
    if (toastIcon) {
      toastIcon.textContent = type === "success" ? "✓" : type === "error" ? "⚠" : "ℹ";
    }

    toast.style.display = "flex";

    toastTimeout = setTimeout(() => {
      toast.style.display = "none";
    }, 3500);
  }

  // --- 6. FETCH CREWS FROM BACKEND ---
  async function fetchCrews() {
    try {
      const response = await fetch(API_BASE);

      if (!response.ok) {
        throw new Error(`Failed to load crews (HTTP ${response.status})`);
      }

      const result = await response.json();
      allCrews = Array.isArray(result.data) ? result.data : Array.isArray(result) ? result : [];

      renderCrews();
      updateStats();
    } catch (error) {
      console.error("Error fetching crews:", error);
      if (crewsGrid) {
        crewsGrid.innerHTML = `
          <div class="crews-empty-state">
            <div class="empty-icon">⚠️</div>
            <h3>Unable to Load Travel Crews</h3>
            <p>${error.message}. Make sure your Node.js backend server is running at <code>http://localhost:3000</code>.</p>
            <button type="button" class="primary" style="margin-top:14px; padding:8px 16px;" onclick="window.location.reload()">Retry Connection</button>
          </div>
        `;
      }
    }
  }

  // --- 7. UPDATE STATS STRIP ---
  function updateStats() {
    if (!allCrews) return;

    const totalCrews = allCrews.length;
    let totalJoined = 0;
    let totalLimit = 0;

    allCrews.forEach((c) => {
      const membersCount = Array.isArray(c.members) ? c.members.length : 0;
      const limit = parseInt(c.memberLimit, 10) || 0;
      totalJoined += membersCount;
      totalLimit += limit;
    });

    const openSpots = Math.max(0, totalLimit - totalJoined);

    if (statActiveCrews) statActiveCrews.textContent = totalCrews;
    if (statTotalMembers) statTotalMembers.textContent = totalJoined;
    if (statOpenSpots) statOpenSpots.textContent = openSpots;
  }

  // --- 8. RENDER CREWS DYNAMICALLY ---
  function renderCrews() {
    if (!crewsGrid) return;

    const user = getCurrentUser();

    // Filter by search query and category pill
    const filtered = allCrews.filter((crew) => {
      const members = Array.isArray(crew.members) ? crew.members : [];
      const isMember = members.some((m) =>
        typeof m === "object" && m !== null ? String(m.id) === String(user.id) : String(m) === String(user.id)
      );
      const isFull = members.length >= (parseInt(crew.memberLimit, 10) || 0);

      // Category Pill filter
      if (currentFilter === "open" && isFull) return false;
      if (currentFilter === "joined" && !isMember) return false;

      // Text search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = (crew.name || "").toLowerCase().includes(q);
        const matchesDest = (crew.destination || "").toLowerCase().includes(q);
        const matchesDesc = (crew.description || "").toLowerCase().includes(q);
        return matchesName || matchesDest || matchesDesc;
      }

      return true;
    });

    if (filtered.length === 0) {
      const isSearch = searchQuery.trim().length > 0;
      crewsGrid.innerHTML = `
        <div class="crews-empty-state">
          <div class="empty-icon">${currentFilter === "joined" ? "🏕️" : "🔭"}</div>
          <h3>${
            currentFilter === "joined"
              ? "You haven't joined any crews yet"
              : isSearch
              ? "No matching travel crews found"
              : "No Available Crews"
          }</h3>
          <p>${
            currentFilter === "joined"
              ? "Browse available crews below and click 'Join Crew' to become part of an expedition!"
              : isSearch
              ? "Try adjusting your search terms or filter to see more options."
              : "Be the first explorer to create a crew using the form on the left!"
          }</p>
        </div>
      `;
      return;
    }

    // Build Crew Cards HTML
    crewsGrid.innerHTML = filtered
      .map((crew) => {
        const crewId = String(crew.id || crew._id || "");
        const members = Array.isArray(crew.members) ? crew.members : [];
        const currentCount = members.length;
        const maxLimit = parseInt(crew.memberLimit, 10) || 6;
        const isFull = currentCount >= maxLimit;

        // Check if current user is already a member
        const isMember = members.some((m) =>
          typeof m === "object" && m !== null ? String(m.id) === String(user.id) : String(m) === String(user.id)
        );

        // Dates formatting
        const datesInfo = formatDateRange(crew.startDate, crew.endDate);

        // Calculate progress percentage
        const progressPct = Math.min(100, Math.round((currentCount / maxLimit) * 100));

        // Status Badge
        let statusBadgeHtml = "";
        if (isMember) {
          statusBadgeHtml = `<span class="status-badge joined">Joined ✓</span>`;
        } else if (isFull) {
          statusBadgeHtml = `<span class="status-badge full">Full</span>`;
        } else {
          statusBadgeHtml = `<span class="status-badge open">Open to Join</span>`;
        }

        // Action Button
        let actionButtonHtml = "";
        if (isMember) {
          actionButtonHtml = `
            <button 
              type="button" 
              class="btn-leave js-leave-btn" 
              data-crew-id="${crewId}" 
              data-crew-name="${escapeHtml(crew.name)}"
            >
              ✕ Leave Crew
            </button>
          `;
        } else if (isFull) {
          actionButtonHtml = `
            <button type="button" class="btn-full" disabled title="This crew has reached its maximum member limit">
              Crew Full
            </button>
          `;
        } else {
          actionButtonHtml = `
            <button 
              type="button" 
              class="btn-join js-join-btn" 
              data-crew-id="${crewId}" 
              data-crew-name="${escapeHtml(crew.name)}"
            >
              + Join Crew
            </button>
          `;
        }

        // Member Chips Preview
        let membersPreviewHtml = "";
        if (members.length > 0) {
          const previewList = members.slice(0, 3).map((m) => {
            const memberName = typeof m === "object" && m !== null ? m.name : "Explorer";
            const isSelf = typeof m === "object" && m !== null && String(m.id) === String(user.id);
            return `<span class="member-chip ${isSelf ? "you" : ""}">👤 ${escapeHtml(memberName)}${isSelf ? " (You)" : ""}</span>`;
          });

          if (members.length > 3) {
            previewList.push(`<span class="member-chip">+${members.length - 3} more</span>`);
          }

          membersPreviewHtml = `
            <div class="members-avatars-row">
              ${previewList.join("")}
            </div>
          `;
        }

        return `
          <article class="crew-card ${isMember ? "joined-card" : ""}" data-crew-id="${crewId}">
            <div>
              <!-- Meta Row -->
              <div class="crew-card-meta">
                <span class="destination-badge" title="${escapeHtml(crew.destination)}">
                  📍 ${escapeHtml(crew.destination)}
                </span>
                ${statusBadgeHtml}
              </div>

              <!-- Title -->
              <h3 class="crew-card-title">${escapeHtml(crew.name)}</h3>

              <!-- Dates Pill -->
              <div class="crew-dates-pill">
                <span class="calendar-icon">📅</span>
                <span class="dates-text">${datesInfo.rangeText}</span>
                <span class="duration-tag">${datesInfo.durationText}</span>
              </div>

              <!-- Description -->
              <p class="crew-card-desc">${escapeHtml(crew.description)}</p>

              <!-- Capacity & Progress -->
              <div class="crew-capacity-wrap">
                <div class="capacity-head">
                  <span class="capacity-label">Crew Capacity</span>
                  <span class="capacity-numbers">
                    <strong>${currentCount}</strong> / ${maxLimit} Members
                  </span>
                </div>
                <div class="capacity-bar-track">
                  <div 
                    class="capacity-bar-fill ${isFull ? "is-full" : ""}" 
                    style="width: ${progressPct}%;"
                    aria-label="${currentCount} of ${maxLimit} members"
                  ></div>
                </div>
                ${membersPreviewHtml}
              </div>
            </div>

            <!-- Action Button Row -->
            <div class="crew-card-actions">
              ${actionButtonHtml}
            </div>
          </article>
        `;
      })
      .join("");

    // Attach event listeners to Join and Leave buttons
    attachCardActionListeners();
  }

  // --- 9. MEMBERSHIP ACTION LISTENERS (JOIN / LEAVE) ---
  function attachCardActionListeners() {
    // Join buttons
    document.querySelectorAll(".js-join-btn").forEach((btn) => {
      btn.addEventListener("click", async function () {
        const crewId = btn.dataset.crewId;
        const crewName = btn.dataset.crewName;
        await handleMembershipAction(crewId, "join", crewName, btn);
      });
    });

    // Leave buttons
    document.querySelectorAll(".js-leave-btn").forEach((btn) => {
      btn.addEventListener("click", async function () {
        const crewId = btn.dataset.crewId;
        const crewName = btn.dataset.crewName;
        await handleMembershipAction(crewId, "leave", crewName, btn);
      });
    });
  }

  async function handleMembershipAction(crewId, action, crewName, buttonElement) {
    const user = getCurrentUser();

    // Disable button to prevent double-clicks
    if (buttonElement) {
      buttonElement.disabled = true;
      buttonElement.textContent = action === "join" ? "Joining..." : "Leaving...";
    }

    try {
      const response = await fetch(`${API_BASE}/membership`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          crewId: crewId,
          action: action,
          memberId: user.id,
          memberName: user.name
        })
      });

      const result = await response.json();

      if (!response.ok) {
        showToast(result.message || `Failed to ${action} crew.`, "error");
        renderCrews(); // Reset buttons
        return;
      }

      // Update the crew in local state
      const updatedCrew = result.data;
      const idx = allCrews.findIndex((c) => String(c.id || c._id) === String(crewId));

      if (idx !== -1 && updatedCrew) {
        allCrews[idx] = updatedCrew;
      } else {
        // Fallback: re-fetch
        await fetchCrews();
        return;
      }

      // Re-render and show toast
      renderCrews();
      updateStats();

      if (action === "join") {
        showToast(`✓ You have joined "${crewName}"!`, "success");
      } else {
        showToast(`You left "${crewName}".`, "info");
      }
    } catch (error) {
      console.error(`Error in ${action} membership:`, error);
      showToast(`Network error: could not connect to server.`, "error");
      renderCrews();
    }
  }

  // --- 10. FORM SUBMISSION & VALIDATION ---
  function initForm() {
    if (!createCrewForm) return;

    createCrewForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      hideFormAlert();

      const nameInput = document.getElementById("crewName");
      const destInput = document.getElementById("destination");
      const descInput = document.getElementById("description");
      const startInput = document.getElementById("startDate");
      const endInput = document.getElementById("endDate");
      const limitInput = document.getElementById("memberLimit");

      const name = nameInput.value.trim();
      const destination = destInput.value.trim();
      const description = descInput.value.trim();
      const startDate = startInput.value;
      const endDate = endInput.value;
      const memberLimit = parseInt(limitInput.value, 10);

      // Validation 1: Required Fields
      if (!name || !destination || !description || !startDate || !endDate) {
        showFormAlert("Please fill in all required fields marked with an asterisk (*).");
        return;
      }

      // Validation 2: String lengths
      if (name.length < 2) {
        showFormAlert("Crew name must be at least 2 characters long.");
        nameInput.focus();
        return;
      }

      if (destination.length < 2) {
        showFormAlert("Destination must be at least 2 characters long.");
        destInput.focus();
        return;
      }

      if (description.length < 5) {
        showFormAlert("Description must be at least 5 characters long to explain the trip.");
        descInput.focus();
        return;
      }

      // Validation 3: Member Limit
      if (isNaN(memberLimit) || memberLimit < 2 || memberLimit > 50) {
        showFormAlert("Maximum members must be a number between 2 and 50.");
        limitInput.focus();
        return;
      }

      // Validation 4: Dates Validation
      const start = new Date(startDate);
      const end = new Date(endDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        showFormAlert("Please select valid travel dates.");
        return;
      }

      if (start < today) {
        showFormAlert("Start date cannot be in the past. Please select today or a future date.");
        startInput.focus();
        return;
      }

      if (end < start) {
        showFormAlert("End date cannot be earlier than your Start date.");
        endInput.focus();
        return;
      }

      // Current user details
      const user = getCurrentUser();

      // Submit via Fetch API
      submitCrewBtn.disabled = true;
      submitCrewBtn.innerHTML = `<span>Creating Crew...</span>`;

      try {
        const response = await fetch(API_BASE, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            name,
            destination,
            description,
            startDate,
            endDate,
            memberLimit,
            creatorId: user.id,
            creatorName: user.name
          })
        });

        const result = await response.json();

        if (!response.ok) {
          showFormAlert(result.message || "Failed to create crew.");
          submitCrewBtn.disabled = false;
          submitCrewBtn.innerHTML = `<span>+ Create Crew</span>`;
          return;
        }

        // Successful Submission
        showFormAlert("✓ Crew created successfully! Your expedition is live below.", "success");
        showToast(`✓ Crew "${name}" created!`, "success");

        // Form Reset
        createCrewForm.reset();
        initDateInputs();

        // Dynamically add to the top of the list
        if (result.data) {
          allCrews.unshift(result.data);
          renderCrews();
          updateStats();
        } else {
          await fetchCrews();
        }

        // Scroll Available Crews into view smoothly if on small screens
        if (window.innerWidth <= 900 && crewsGrid) {
          crewsGrid.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } catch (error) {
        console.error("Error creating crew:", error);
        showFormAlert("Could not connect to the backend server. Make sure server.js is running.");
      } finally {
        submitCrewBtn.disabled = false;
        submitCrewBtn.innerHTML = `<span>+ Create Crew</span>`;
      }
    });

    // Reset button handler
    if (resetCrewFormBtn) {
      resetCrewFormBtn.addEventListener("click", function () {
        createCrewForm.reset();
        hideFormAlert();
        initDateInputs();
      });
    }
  }

  // --- 11. TOOLBAR & FILTER HANDLERS ---
  function initToolbar() {
    // Search input
    if (crewSearchInput) {
      crewSearchInput.addEventListener("input", function () {
        searchQuery = crewSearchInput.value;
        renderCrews();
      });
    }

    // Filter pills
    filterPills.forEach((pill) => {
      pill.addEventListener("click", function () {
        filterPills.forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        currentFilter = pill.dataset.filter || "all";
        renderCrews();
      });
    });
  }

  // --- 12. DEMO PERSONA SWITCHER MODAL ---
  function initPersonaModal() {
    if (switchUserBtn && personaModal) {
      switchUserBtn.addEventListener("click", function () {
        personaModal.style.display = "flex";
        personaModal.setAttribute("aria-hidden", "false");
      });
    }

    if (closePersonaModalBtn && personaModal) {
      closePersonaModalBtn.addEventListener("click", function () {
        personaModal.style.display = "none";
        personaModal.setAttribute("aria-hidden", "true");
      });
    }

    if (personaModal) {
      personaModal.addEventListener("click", function (e) {
        if (e.target === personaModal) {
          personaModal.style.display = "none";
          personaModal.setAttribute("aria-hidden", "true");
        }
      });
    }

    personaOptBtns.forEach((btn) => {
      btn.addEventListener("click", function () {
        const id = btn.dataset.id;
        const name = btn.dataset.name;
        setDemoUser(id, name);
        if (personaModal) {
          personaModal.style.display = "none";
          personaModal.setAttribute("aria-hidden", "true");
        }
      });
    });

    if (saveCustomUserBtn && customUserNameInput) {
      saveCustomUserBtn.addEventListener("click", function () {
        const customName = customUserNameInput.value.trim();
        if (customName) {
          const customId = "user_" + customName.toLowerCase().replace(/\s+/g, "_");
          setDemoUser(customId, customName);
          customUserNameInput.value = "";
          if (personaModal) {
            personaModal.style.display = "none";
            personaModal.setAttribute("aria-hidden", "true");
          }
        }
      });
    }
  }

  // Escape HTML helper to prevent XSS
  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // --- 13. INITIALIZATION ---
  document.addEventListener("DOMContentLoaded", function () {
    updateUserDisplay();
    initDateInputs();
    initForm();
    initToolbar();
    initPersonaModal();
    fetchCrews();
  });
})();
