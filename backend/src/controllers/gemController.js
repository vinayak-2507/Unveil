import Gem from "../models/Gem.js";
import mongoose from "mongoose";

/**
 * Create a new Gem
 * POST /api/gems
 */
export const createGem = async (req, res, next) => {
  try {
    const { name, description, location, category } = req.body;

    if (!name || !description || !location || !category) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, description, location, and category."
      });
    }

    const gem = await Gem.create({
      name: name.trim(),
      description: description.trim(),
      location: location.trim(),
      category: category.trim()
    });

    return res.status(201).json({
      success: true,
      message: "Gem created successfully!",
      data: gem
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all Gems
 * GET /api/gems
 */
export const getGems = async (req, res, next) => {
  try {
    const gems = await Gem.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Gems fetched successfully!",
      count: gems.length,
      data: gems
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get single Gem by ID
 * GET /api/gems/:id
 */
export const getGemById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Gem ID format."
      });
    }

    const gem = await Gem.findById(id);
    if (!gem) {
      return res.status(404).json({
        success: false,
        message: "Gem not found."
      });
    }

    return res.status(200).json({
      success: true,
      data: gem
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update a Gem
 * PUT /api/gems/:id
 */
export const updateGem = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Gem ID format."
      });
    }

    const updatedGem = await Gem.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true
    });

    if (!updatedGem) {
      return res.status(404).json({
        success: false,
        message: "Gem not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Gem updated successfully!",
      data: updatedGem
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a Gem
 * DELETE /api/gems/:id
 */
export const deleteGem = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Gem ID format."
      });
    }

    const deletedGem = await Gem.findByIdAndDelete(id);
    if (!deletedGem) {
      return res.status(404).json({
        success: false,
        message: "Gem not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Gem deleted successfully!"
    });
  } catch (error) {
    next(error);
  }
};
