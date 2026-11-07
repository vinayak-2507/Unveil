
const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    message.textContent = "Logging in...";
    message.style.color = "#777";

    try {
        const response = await fetch("/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email,
                password: password
            })
        });

        const data = await response.json();

       if (response.ok) {
    message.textContent = data.message;
    message.style.color = "green";

    // Save the logged-in user's details
    localStorage.setItem("loggedInUser", JSON.stringify(data.user));
sessionStorage.setItem("showWelcome", "true");
    loginForm.reset();

    // Redirect to the home page
    setTimeout(() => {
        window.location.href = "index.html";
    }, 1500);

        } else {
            message.textContent = data.message;
            message.style.color = "red";
        }

    } catch (error) {
        console.error("Login error:", error);
        message.textContent = "Unable to connect to the server.";
        message.style.color = "red";
    }
});
