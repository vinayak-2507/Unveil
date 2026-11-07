
const registrationForm = document.getElementById("registrationForm");

registrationForm.addEventListener("submit", async function (event) {
   console.log("Registration form submitted");
 event.preventDefault();

    const fullName = document.getElementById("fullName").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword =
        document.getElementById("confirmPassword").value;

    // Check required fields
    if (!fullName || !email || !password || !confirmPassword) {
        alert("Please fill in all the required fields.");
        return;
    }

    // Check password length
    if (password.length < 8) {
        alert("Password must contain at least 8 characters.");
        return;
    }

    // Check password confirmation
    if (password !== confirmPassword) {
        alert("Passwords do not match. Please try again.");
        return;
    }

    try {
        // Send registration details to the Node.js backend
        const response = await fetch("http://localhost:3000/register", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                fullName,
                email,
                password
            })
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.message || "Registration failed.");
            return;
        }

        alert(result.message);

        // Clear the form after successful registration
        registrationForm.reset();

    } catch (error) {
        console.error("Connection error:", error);
        alert("Could not connect to the server. Make sure your backend is running.");
    }
});
