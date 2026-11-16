(() => {
  const form = document.getElementById("registration-form");
  const screen = document.getElementById("registration-screen");
  const title = document.getElementById("registration-title");
  const subtitle = document.getElementById("registration-subtitle");
  const message = document.getElementById("registration-message");
  const modeToggle = document.getElementById("registration-mode-toggle");
  const modePrompt = document.getElementById("registration-switch-prompt");
  const nameInput = document.getElementById("registration-name");
  const emailInput = document.getElementById("registration-email");
  const password = document.getElementById("registration-password");
  const confirmPassword = document.getElementById("registration-confirm-password");
  const passwordToggle = screen?.querySelector(".registration-password-toggle");
  const submitButton = form?.querySelector(".registration-submit");

  if (
    !form || !screen || !title || !subtitle || !message || !modeToggle
    || !modePrompt || !nameInput || !emailInput || !password
    || !confirmPassword || !passwordToggle || !submitButton
  ) return;

  const SESSION_KEY = "unveil_session";
  const HASH_ITERATIONS = 210000;
  const nameField = nameInput.closest(".registration-field");
  const confirmField = confirmPassword.closest(".registration-field");
  let mode = "register";
  let isSubmitting = false;

  const showMessage = (text) => {
    message.textContent = text;
    message.hidden = !text;
  };

  const readUsers = () => {
    const storedUsers = localStorage.getItem("unveil_users");
    if (!storedUsers) return [];

    const users = JSON.parse(storedUsers);
    if (!Array.isArray(users)) throw new Error("Saved account data is invalid.");
    return users;
  };

  const bytesToBase64 = (bytes) => {
    let binary = "";
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary);
  };

  const derivePasswordHash = async (value, salt) => {
    if (!window.crypto?.subtle || !window.crypto?.getRandomValues) {
      throw new Error("Password protection is unavailable in this browser context.");
    }

    const keyMaterial = await window.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(value),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const hash = await window.crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations: HASH_ITERATIONS },
      keyMaterial,
      256
    );
    return new Uint8Array(hash);
  };

  const createSession = (user) => {
    const session = { id: user.id, name: user.name, email: user.email };
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch {}
    window.location.replace("discover.html");
  };

  const clearCustomValidity = () => {
    nameInput.setCustomValidity("");
    emailInput.setCustomValidity("");
    password.setCustomValidity("");
    confirmPassword.setCustomValidity("");
  };

  const setMode = (nextMode) => {
    mode = nextMode;
    const isRegistering = mode === "register";

    nameField.hidden = !isRegistering;
    nameField.style.display = isRegistering ? "" : "none";
    confirmField.hidden = !isRegistering;
    confirmField.style.display = isRegistering ? "" : "none";
    nameInput.disabled = !isRegistering;
    nameInput.required = isRegistering;
    confirmPassword.disabled = !isRegistering;
    confirmPassword.required = isRegistering;
    password.autocomplete = isRegistering ? "new-password" : "current-password";
    title.textContent = isRegistering ? "Create your account" : "Log in";
    subtitle.textContent = isRegistering
      ? "Start discovering places worth remembering."
      : "Log in to continue discovering hidden gems.";
    submitButton.textContent = isRegistering ? "Create Account" : "Log in";
    modePrompt.textContent = isRegistering ? "Already have an account?" : "New to Unveil?";
    modeToggle.textContent = isRegistering ? "Log in" : "Create an account";
    form.reset();
    clearCustomValidity();
    showMessage("");
  };

  modeToggle.addEventListener("click", () => {
    setMode(mode === "register" ? "login" : "register");
  });

  passwordToggle.addEventListener("click", () => {
    const showPassword = password.type === "password";
    password.type = showPassword ? "text" : "password";
    passwordToggle.setAttribute("aria-pressed", String(showPassword));
    passwordToggle.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
  });

  [nameInput, emailInput, password, confirmPassword].forEach((input) => {
    input.addEventListener("input", () => {
      input.setCustomValidity("");
      showMessage("");
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    clearCustomValidity();
    if (mode === "register" && !nameInput.value.trim()) {
      nameInput.setCustomValidity("Please enter your full name.");
    }
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    if (mode === "register" && password.value !== confirmPassword.value) {
      confirmPassword.setCustomValidity("Passwords do not match.");
      confirmPassword.reportValidity();
      return;
    }

    isSubmitting = true;
    submitButton.disabled = true;
    showMessage("");

    try {
      const email = emailInput.value.trim().toLowerCase();
      let result;
      if (mode === "register") {
        result = await window.Unveil.api("/api/register", { name: nameInput.value.trim(), email, password: password.value });
      } else {
        try {
          result = await window.Unveil.api("/api/login", { email, password: password.value });
        } catch (error) {
          // Move a verified browser-only prototype account to the shared server on its first login.
          if (error.status !== 401) throw error;
          let existingUser;
          try { existingUser = readUsers().find(user => user.email === email); } catch { throw error; }
          if (!existingUser?.passwordSalt || !existingUser?.passwordHash) throw error;
          const salt = Uint8Array.from(atob(existingUser.passwordSalt), c => c.charCodeAt(0));
          const actual = bytesToBase64(await derivePasswordHash(password.value, salt));
          if (actual !== existingUser.passwordHash) throw error;
          result = await window.Unveil.api("/api/register", { name: existingUser.name, email, password: password.value });
        }
      }
      createSession(result.user);
    } catch (error) {
      showMessage(error.message || "Unable to complete registration. Please try again.");
    } finally {
      isSubmitting = false;
      submitButton.disabled = false;
    }
  });
  if (location.pathname.endsWith("/login.html")) setMode("login");
})();
