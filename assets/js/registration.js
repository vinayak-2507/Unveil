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

  const USERS_KEY = "unveil_users";
  const SESSION_KEY = "unveil_session";
  const HASH_ITERATIONS = 210000;
  const nameField = nameInput.closest(".registration-field");
  const emailField = emailInput.closest(".registration-field");
  const passwordField = password.closest(".registration-field");
  const confirmField = confirmPassword.closest(".registration-field");
  let mode = "register";
  let isSubmitting = false;

  const showMessage = (text) => {
    message.textContent = text;
    message.hidden = !text;
  };

  const readUsers = () => {
    const storedUsers = localStorage.getItem(USERS_KEY);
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

  const createUserId = () => Array.from(
    window.crypto.getRandomValues(new Uint8Array(16)),
    (byte) => byte.toString(16).padStart(2, "0")
  ).join("");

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
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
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
      const users = readUsers();
      const email = emailInput.value.trim().toLowerCase();
      const existingUser = users.find((user) => user.email === email);

      if (mode === "register") {
        if (existingUser) {
          showMessage("An account with this email already exists. Log in instead.");
          emailInput.focus();
          return;
        }

        const salt = window.crypto.getRandomValues(new Uint8Array(16));
        const passwordHash = await derivePasswordHash(password.value, salt);
        const user = {
          id: createUserId(),
          name: nameInput.value.trim(),
          email,
          passwordSalt: bytesToBase64(salt),
          passwordHash: bytesToBase64(passwordHash)
        };
        users.push(user);
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
        createSession(user);
        return;
      }

      if (!existingUser?.passwordSalt || !existingUser?.passwordHash) {
        showMessage("Invalid email or password.");
        password.focus();
        return;
      }

      const salt = Uint8Array.from(atob(existingUser.passwordSalt), (character) => character.charCodeAt(0));
      const expectedHash = Uint8Array.from(atob(existingUser.passwordHash), (character) => character.charCodeAt(0));
      const actualHash = await derivePasswordHash(password.value, salt);
      const hashesMatch = actualHash.length === expectedHash.length
        && actualHash.every((byte, index) => byte === expectedHash[index]);

      if (!hashesMatch) {
        showMessage("Invalid email or password.");
        password.focus();
        return;
      }

      createSession(existingUser);
    } catch (error) {
      console.error("Unable to complete the local Unveil authentication flow.", error);
      showMessage(error instanceof Error
        ? `${error.message} This frontend-only prototype stores account data in this browser and is not production authentication.`
        : "Unable to access local account storage. This frontend-only prototype is not production authentication.");
    } finally {
      isSubmitting = false;
      submitButton.disabled = false;
    }
  });
})();
