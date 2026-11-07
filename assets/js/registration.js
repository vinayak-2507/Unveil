(() => {
  const form = document.getElementById("registration-form");
  const password = document.getElementById("registration-password");
  const confirmPassword = document.getElementById("registration-confirm-password");
  const toggle = document.querySelector(".registration-password-toggle");

  if (!form || !password || !confirmPassword || !toggle) return;

  toggle.addEventListener("click", () => {
    const showPassword = password.type === "password";
    password.type = showPassword ? "text" : "password";
    toggle.setAttribute("aria-pressed", String(showPassword));
    toggle.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
  });

  [password, confirmPassword].forEach((input) => {
    input.addEventListener("input", () => confirmPassword.setCustomValidity(""));
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (password.value !== confirmPassword.value) {
      confirmPassword.setCustomValidity("Passwords do not match.");
      confirmPassword.reportValidity();
      return;
    }

    window.location.href = "discover.html";
  });
})();
