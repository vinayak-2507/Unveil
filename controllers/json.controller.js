
const fs = require("fs").promises;
const path = require("path");

const filePath = path.join(__dirname, "../data/gems.json");

// 1. SAVE Gems to JSON file
const saveGems = async (req, res) => {
    try {
        const { name, description, location, category } = req.body;

        if (!name || !description || !location || !category) {
            return res.status(400).json({
                message: "Please provide all Gem details."
            });
        }

        const fileData = await fs.readFile(filePath, "utf8");
        const gems = JSON.parse(fileData);

        const newGem = {
            id: Date.now().toString(),
            name,
            description,
            location,
            category
        };

        gems.push(newGem);

        await fs.writeFile(
            filePath,
            JSON.stringify(gems, null, 2)
        );

        res.status(201).json({
            message: "Gem saved to JSON file successfully!",
            data: newGem
        });

    } catch (error) {
        res.status(500).json({
            message: "Error saving Gem",
            error: error.message
        });
    }
};

// 2. FETCH Gems from JSON file
const getJsonGems = async (req, res) => {
    try {
        const fileData = await fs.readFile(filePath, "utf8");
        const gems = JSON.parse(fileData);

        res.status(200).json({
            message: "Gems fetched from JSON file successfully!",
            data: gems
        });

    } catch (error) {
        res.status(500).json({
            message: "Error fetching Gems",
            error: error.message
        });
    }
};

module.exports = {
    saveGems,
    getJsonGems
};
