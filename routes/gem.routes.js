
const express = require("express");
const router = express.Router();

const {
    createGem,
    getGems,
    updateGem,
    deleteGem
} = require("../controllers/gem.controller");

// CREATE a Gem
router.post("/", createGem);

// READ all Gems
router.get("/", getGems);

// UPDATE a Gem
router.put("/:id", updateGem);

// DELETE a Gem
router.delete("/:id", deleteGem);

module.exports = router;
