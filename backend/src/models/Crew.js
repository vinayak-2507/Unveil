import mongoose from "mongoose";

const memberSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const crewSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Crew name is required"],
      trim: true,
      minlength: [2, "Crew name must be at least 2 characters"]
    },
    destination: {
      type: String,
      required: [true, "Destination is required"],
      trim: true,
      minlength: [2, "Destination must be at least 2 characters"]
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      minlength: [5, "Description must be at least 5 characters"]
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
      type: [memberSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

crewSchema.set("toJSON", {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret.__v;
    return ret;
  }
});

const Crew = mongoose.models.Crew || mongoose.model("Crew", crewSchema);

export default Crew;
