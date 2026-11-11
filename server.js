const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;

const DATA_FILE = path.join(__dirname, "guides.json");

app.use(express.json());
app.use(express.static(__dirname));

// Create JSON file if it doesn't exist
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

// GET: Fetch all guides
app.get("/api/guides", (req, res) => {
    try {
        const guides = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
        res.json(guides);
    } catch (error) {
        res.status(500).json({ message: "Unable to fetch guides." });
    }
});

// POST: Save a new guide
app.post("/api/guides", (req, res) => {
    try {
        const { title, destination, duration, category, description, budget } = req.body;

        if (!title || !destination || !duration || !category || !description) {
            return res.status(400).json({
                message: "Please fill in all required fields."
            });
        }

        const guides = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));

        const newGuide = {
            id: Date.now(),
            title,
            destination,
            duration,
            category,
            description,
            budget: budget || "Not specified",
            createdAt: new Date().toISOString()
        };

        guides.push(newGuide);

        fs.writeFileSync(DATA_FILE, JSON.stringify(guides, null, 2));

        res.status(201).json({
            message: "Guide created successfully!",
            guide: newGuide
        });

    } catch (error) {
        console.error("Save guide error:", error);
        res.status(500).json({ message: "Unable to save guide." });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`Unveil server running at http://localhost:${PORT}`);
});