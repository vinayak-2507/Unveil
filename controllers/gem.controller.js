
const Gem = require("../models/gem.model");

// 1. CREATE a new Gem
const createGem = async (req, res) => {
    try {
        const { name, description, location, category } = req.body;

        const gem = await Gem.create({
            name,
            description,
            location,
            category
        });

        res.status(201).json({
            message: "Gem created successfully!",
            data: gem
        });

    } catch (error) {
        res.status(500).json({
            message: "Error creating Gem",
            error: error.message
        });
    }
};

// 2. READ all Gems
const getGems = async (req, res) => {
    try {
        const gems = await Gem.find();

        res.status(200).json({
            message: "Gems fetched successfully!",
            data: gems
        });

    } catch (error) {
        res.status(500).json({
            message: "Error fetching Gems",
            error: error.message
        });
    }
};

// 3. UPDATE a Gem
const updateGem = async (req, res) => {
    try {
        const updatedGem = await Gem.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedGem) {
            return res.status(404).json({
                message: "Gem not found"
            });
        }

        res.status(200).json({
            message: "Gem updated successfully!",
            data: updatedGem
        });

    } catch (error) {
        res.status(500).json({
            message: "Error updating Gem",
            error: error.message
        });
    }
};

// 4. DELETE a Gem
const deleteGem = async (req, res) => {
    try {
        const deletedGem = await Gem.findByIdAndDelete(req.params.id);

        if (!deletedGem) {
            return res.status(404).json({
                message: "Gem not found"
            });
        }

        res.status(200).json({
            message: "Gem deleted successfully!"
        });

    } catch (error) {
        res.status(500).json({
            message: "Error deleting Gem",
            error: error.message
        });
    }
};

module.exports = {
    createGem,
    getGems,
    updateGem,
    deleteGem
};
