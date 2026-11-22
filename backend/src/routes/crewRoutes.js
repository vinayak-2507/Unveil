import express from "express";
import {
  getAllCrews,
  getCrewById,
  createCrew,
  manageMembership,
  deleteCrew
} from "../controllers/crewController.js";

const router = express.Router();

router.route("/")
  .get(getAllCrews)
  .post(createCrew);

router.post("/membership", manageMembership);

router.route("/:id")
  .get(getCrewById)
  .delete(deleteCrew);

export default router;
