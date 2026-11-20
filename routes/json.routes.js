
const express = require("express");
const router = express.Router();

const {
    saveGems,
    getJsonGems
} = require("../controllers/json.controller");

// SAVE a Gem to JSON file
router.post("/", saveGems);

// FETCH Gems from JSON file
router.get("/", getJsonGems);

module.exports = router;
