const mongoose = require("mongoose");

const crewSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Crew name is required"],
            trim: true
        },
        destination: {
            type: String,
            required: [true, "Destination is required"],
            trim: true
        },
        description: {
            type: String,
            required: [true, "Description is required"],
            trim: true
        },
        startDate: {
            type: String,
            required: [true, "Start date is required"]
        },
        endDate: {
            type: String,
            required: [true, "End date is required"]
        },
        memberLimit: {
            type: Number,
            required: [true, "Member limit is required"],
            min: [2, "Maximum members limit must be at least 2"]
        },
        members: {
            type: [mongoose.Schema.Types.Mixed],
            default: []
        }
    },
    {
        timestamps: true
    }
);

// Virtual id field matching JSON schema
crewSchema.set("toJSON", {
    virtuals: true,
    transform: (doc, ret) => {
        ret.id = ret._id.toString();
        return ret;
    }
});

const Crew = mongoose.models.Crew || mongoose.model("Crew", crewSchema);

module.exports = Crew;
