const express = require("express");
const bcrypt = require("bcrypt");
const db = require("./database");

const app = express();
const PORT = 3000;

app.use(express.json());

// Test route
app.get("/", (req, res) => {
    res.send("Unveil backend is running!");
});

// Registration route
app.post("/register", async (req, res) => {
    try {
        const { fullName, email, password } = req.body;

        if (!fullName || !email || !password) {
            return res.status(400).json({
                message: "Please fill in all fields."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must be at least 8 characters long."
            });
        }

        const existingUser = db
            .prepare("SELECT id FROM users WHERE email = ?")
            .get(email.toLowerCase());

        if (existingUser) {
            return res.status(409).json({
                message: "An account with this email already exists."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        db.prepare(`
            INSERT INTO users (full_name, email, password_hash)
            VALUES (?, ?, ?)
        `).run(fullName.trim(), email.toLowerCase(), passwordHash);

        return res.status(201).json({
            message: "Account created successfully!"
        });

    } catch (error) {
        console.error("Registration error:", error);

        return res.status(500).json({
            message: "Something went wrong. Please try again."
        });
    }
});

app.listen(PORT, () => {
    console.log(`Unveil server running at http://localhost:${PORT}`);
});
