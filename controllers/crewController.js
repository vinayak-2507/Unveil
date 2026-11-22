const fs = require("fs").promises;
const path = require("path");
const mongoose = require("mongoose");
const Crew = require("../models/Crew");

const filePath = path.join(__dirname, "../data/crews.json");

// Helper to check if MongoDB connection is active
const isMongoConnected = () => {
    return mongoose.connection && mongoose.connection.readyState === 1;
};

// Helper: Read crews from JSON file fallback
const readJsonCrews = async () => {
    try {
        const fileData = await fs.readFile(filePath, "utf8");
        return JSON.parse(fileData);
    } catch (error) {
        if (error.code === "ENOENT") {
            const initial = [];
            await fs.writeFile(filePath, JSON.stringify(initial, null, 2));
            return initial;
        }
        throw error;
    }
};

// Helper: Write crews to JSON file
const writeJsonCrews = async (crews) => {
    await fs.writeFile(filePath, JSON.stringify(crews, null, 2));
};

// 1. GET ALL CREWS
const getAllCrews = async (req, res) => {
    try {
        if (isMongoConnected()) {
            const mongoCrews = await Crew.find().sort({ createdAt: -1 });
            const normalized = mongoCrews.map((c) => {
                const doc = c.toObject();
                doc.id = c._id.toString();
                return doc;
            });
            return res.status(200).json({
                success: true,
                message: "Crews fetched successfully!",
                data: normalized
            });
        }

        // Fallback to JSON file storage
        const crews = await readJsonCrews();
        return res.status(200).json({
            success: true,
            message: "Crews fetched successfully!",
            data: crews
        });
    } catch (error) {
        console.error("Error fetching crews:", error);
        return res.status(500).json({
            success: false,
            message: "Error fetching crews",
            error: error.message
        });
    }
};

// 2. GET CREW BY ID
const getCrewById = async (req, res) => {
    try {
        const { id } = req.params;

        if (isMongoConnected() && mongoose.Types.ObjectId.isValid(id)) {
            const crew = await Crew.findById(id);
            if (crew) {
                const doc = crew.toObject();
                doc.id = crew._id.toString();
                return res.status(200).json({
                    success: true,
                    message: "Crew fetched successfully!",
                    data: doc
                });
            }
        }

        const crews = await readJsonCrews();
        const found = crews.find((c) => String(c.id) === String(id) || String(c._id) === String(id));

        if (!found) {
            return res.status(404).json({
                success: false,
                message: "Crew not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Crew fetched successfully!",
            data: found
        });
    } catch (error) {
        console.error("Error fetching crew by ID:", error);
        return res.status(500).json({
            success: false,
            message: "Error fetching crew details",
            error: error.message
        });
    }
};

// 3. CREATE A NEW CREW
const createCrew = async (req, res) => {
    try {
        const { name, destination, description, startDate, endDate, memberLimit, creatorId, creatorName } = req.body;

        // Validation: Required fields
        if (!name || !destination || !description || !startDate || !endDate || memberLimit === undefined || memberLimit === null) {
            return res.status(400).json({
                success: false,
                message: "Please fill in all required fields (Name, Destination, Description, Start Date, End Date, Member Limit)."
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

        // Validation: Member limit
        if (isNaN(parsedLimit) || parsedLimit < 2) {
            return res.status(400).json({
                success: false,
                message: "Maximum number of members must be at least 2."
            });
        }

        // Validation: Dates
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

        // Prepare initial members list (include creator if provided)
        const initialMembers = [];
        if (creatorId) {
            initialMembers.push({
                id: String(creatorId),
                name: String(creatorName || "Creator").trim(),
                joinedAt: new Date().toISOString()
            });
        }

        // Save to MongoDB if available
        if (isMongoConnected()) {
            const crewDoc = await Crew.create({
                name: trimmedName,
                destination: trimmedDest,
                description: trimmedDesc,
                startDate,
                endDate,
                memberLimit: parsedLimit,
                members: initialMembers
            });

            const doc = crewDoc.toObject();
            doc.id = crewDoc._id.toString();

            return res.status(201).json({
                success: true,
                message: "Crew created successfully!",
                data: doc
            });
        }

        // Save to JSON storage
        const crews = await readJsonCrews();
        const newCrew = {
            id: Date.now().toString(),
            name: trimmedName,
            destination: trimmedDest,
            description: trimmedDesc,
            startDate,
            endDate,
            memberLimit: parsedLimit,
            members: initialMembers,
            createdAt: new Date().toISOString()
        };

        crews.unshift(newCrew);
        await writeJsonCrews(crews);

        return res.status(201).json({
            success: true,
            message: "Crew created successfully!",
            data: newCrew
        });
    } catch (error) {
        console.error("Error creating crew:", error);
        return res.status(500).json({
            success: false,
            message: "Error creating crew",
            error: error.message
        });
    }
};

// 4. JOIN OR LEAVE A CREW (MEMBERSHIP)
const manageMembership = async (req, res) => {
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

        const targetMemberId = String(memberId).trim();

        // Helper to check member match
        const findMemberIndex = (membersList) => {
            return membersList.findIndex((m) => {
                if (typeof m === "object" && m !== null) {
                    return String(m.id) === targetMemberId;
                }
                return String(m) === targetMemberId;
            });
        };

        // MongoDB handling
        if (isMongoConnected() && mongoose.Types.ObjectId.isValid(crewId)) {
            const crew = await Crew.findById(crewId);
            if (!crew) {
                return res.status(404).json({
                    success: false,
                    message: "Crew not found"
                });
            }

            const existingIdx = findMemberIndex(crew.members);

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
                    joinedAt: new Date().toISOString()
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
            const doc = crew.toObject();
            doc.id = crew._id.toString();

            return res.status(200).json({
                success: true,
                message: action === "join" ? "Joined crew successfully!" : "Left crew successfully!",
                data: doc
            });
        }

        // JSON storage handling
        const crews = await readJsonCrews();
        const crewIndex = crews.findIndex((c) => String(c.id) === String(crewId) || String(c._id) === String(crewId));

        if (crewIndex === -1) {
            return res.status(404).json({
                success: false,
                message: "Crew not found"
            });
        }

        const crew = crews[crewIndex];
        if (!Array.isArray(crew.members)) {
            crew.members = [];
        }

        const existingIdx = findMemberIndex(crew.members);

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
                joinedAt: new Date().toISOString()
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

        crews[crewIndex] = crew;
        await writeJsonCrews(crews);

        return res.status(200).json({
            success: true,
            message: action === "join" ? "Joined crew successfully!" : "Left crew successfully!",
            data: crew
        });
    } catch (error) {
        console.error("Error managing membership:", error);
        return res.status(500).json({
            success: false,
            message: "Error processing crew membership",
            error: error.message
        });
    }
};

module.exports = {
    getAllCrews,
    getCrewById,
    createCrew,
    manageMembership
};
