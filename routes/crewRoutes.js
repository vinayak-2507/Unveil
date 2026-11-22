const express = require("express");
const router = express.Router();
const {
    getAllCrews,
    getCrewById,
    createCrew,
    manageMembership
} = require("../controllers/crewController");

// Retrieve all crews
router.get("/", getAllCrews);

// Create a new crew
router.post("/", createCrew);

// Join or leave a crew
router.post("/membership", manageMembership);

// Retrieve a particular crew by ID
router.get("/:id", getCrewById);

module.exports = router;
