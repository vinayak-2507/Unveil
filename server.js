const express = require("express");
const bcrypt = require("bcrypt");
const cors = require("cors");
const db = require("./database");
const connectMongoDB = require("./mongo");
const gemRoutes = require("./routes/gem.routes");
const jsonRoutes = require("./routes/json.routes");
const crewRoutes = require("./routes/crewRoutes");

const app = express();
const PORT = 3000;
app.use(cors({
    origin: "http://127.0.0.1:5500"
}));
app.use(express.json());

app.use("/api/gems", gemRoutes);

app.use("/api/json-gems", jsonRoutes);

app.use("/api/crews", crewRoutes);

app.use(express.static(__dirname));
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
// Login route
app.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Please enter email and password."
            });
        }

        const user = db
            .prepare("SELECT * FROM users WHERE email = ?")
            .get(email.trim().toLowerCase());

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        return res.status(200).json({
            message: "Login successful!",
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            message: "Something went wrong. Please try again."
        });
    }
});

connectMongoDB();

app.listen(PORT, () => {
    console.log(`Unveil server running at http://localhost:${PORT}`);
});
