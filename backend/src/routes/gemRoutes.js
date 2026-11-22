import express from "express";
import {
  createGem,
  getGems,
  getGemById,
  updateGem,
  deleteGem
} from "../controllers/gemController.js";

const router = express.Router();

router.route("/")
  .get(getGems)
  .post(createGem);

router.route("/:id")
  .get(getGemById)
  .put(updateGem)
  .delete(deleteGem);

export default router;
