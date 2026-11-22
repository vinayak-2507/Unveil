import Crew from "../models/Crew.js";
import mongoose from "mongoose";

/**
 * Get all crews
 * GET /api/crews
 */
export const getAllCrews = async (req, res, next) => {
  try {
    const crews = await Crew.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Crews fetched successfully!",
      count: crews.length,
      data: crews
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get crew by ID
 * GET /api/crews/:id
 */
export const getCrewById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Crew ID format."
      });
    }

    const crew = await Crew.findById(id);
    if (!crew) {
      return res.status(404).json({
        success: false,
        message: "Crew not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Crew fetched successfully!",
      data: crew
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new crew
 * POST /api/crews
 */
export const createCrew = async (req, res, next) => {
  try {
    const {
      name,
      destination,
      description,
      startDate,
      endDate,
      memberLimit,
      creatorId,
      creatorName
    } = req.body;

    if (!name || !destination || !description || !startDate || !endDate || memberLimit === undefined || memberLimit === null) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required fields (name, destination, description, startDate, endDate, memberLimit)."
      });
    }

    const trimmedName = String(name).trim();
    const trimmedDest = String(destination).trim();
    const trimmedDesc = String(description).trim();
    const parsedLimit = parseInt(memberLimit, 10);

    if (trimmedName.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Crew name must be at least 2 characters long."
      });
    }

    if (trimmedDest.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Destination must be at least 2 characters long."
      });
    }

    if (trimmedDesc.length < 5) {
      return res.status(400).json({
        success: false,
        message: "Description must be at least 5 characters long."
      });
    }

    if (isNaN(parsedLimit) || parsedLimit < 2) {
      return res.status(400).json({
        success: false,
        message: "Maximum number of members must be at least 2."
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid travel dates."
      });
    }

    if (end < start) {
      return res.status(400).json({
        success: false,
        message: "End date cannot be earlier than start date."
      });
    }

    const initialMembers = [];
    if (creatorId) {
      initialMembers.push({
        id: String(creatorId),
        name: String(creatorName || "Creator").trim(),
        joinedAt: new Date()
      });
    }

    const newCrew = await Crew.create({
      name: trimmedName,
      destination: trimmedDest,
      description: trimmedDesc,
      startDate,
      endDate,
      memberLimit: parsedLimit,
      members: initialMembers
    });

    return res.status(201).json({
      success: true,
      message: "Crew created successfully!",
      data: newCrew
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Join or leave crew membership
 * POST /api/crews/membership
 */
export const manageMembership = async (req, res, next) => {
  try {
    const { crewId, action, memberId, memberName } = req.body;

    if (!crewId || !action || !memberId) {
      return res.status(400).json({
        success: false,
        message: "Please provide crewId, action ('join' or 'leave'), and memberId."
      });
    }

    if (action !== "join" && action !== "leave") {
      return res.status(400).json({
        success: false,
        message: "Invalid action. Must be 'join' or 'leave'."
      });
    }

    if (!mongoose.Types.ObjectId.isValid(crewId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Crew ID format."
      });
    }

    const crew = await Crew.findById(crewId);
    if (!crew) {
      return res.status(404).json({
        success: false,
        message: "Crew not found"
      });
    }

    const targetMemberId = String(memberId).trim();
    const existingIdx = crew.members.findIndex(
      (m) => String(m.id) === targetMemberId
    );

    if (action === "join") {
      if (existingIdx !== -1) {
        return res.status(400).json({
          success: false,
          message: "You have already joined this crew."
        });
      }
      if (crew.members.length >= crew.memberLimit) {
        return res.status(400).json({
          success: false,
          message: "Cannot join. This crew has reached its maximum member limit."
        });
      }

      crew.members.push({
        id: targetMemberId,
        name: String(memberName || "Explorer").trim(),
        joinedAt: new Date()
      });
    } else if (action === "leave") {
      if (existingIdx === -1) {
        return res.status(400).json({
          success: false,
          message: "You are not currently a member of this crew."
        });
      }

      crew.members.splice(existingIdx, 1);
    }

    await crew.save();

    return res.status(200).json({
      success: true,
      message: action === "join" ? "Joined crew successfully!" : "Left crew successfully!",
      data: crew
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Delete a crew
 * DELETE /api/crews/:id
 */
export const deleteCrew = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Crew ID format."
      });
    }

    const deleted = await Crew.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Crew not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Crew deleted successfully!"
    });
  } catch (error) {
    next(error);
  }
};
