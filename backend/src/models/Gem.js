import mongoose from "mongoose";

const gemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Gem name is required"],
      trim: true
    },
    description: {
      type: String,
      required: [true, "Gem description is required"],
      trim: true
    },
    location: {
      type: String,
      required: [true, "Gem location is required"],
      trim: true
    },
    category: {
      type: String,
      required: [true, "Gem category is required"],
      trim: true
    }
  },
  {
    timestamps: true
  }
);

gemSchema.set("toJSON", {
  virtuals: true,
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    delete ret.__v;
    return ret;
  }
});

const Gem = mongoose.models.Gem || mongoose.model("Gem", gemSchema);

export default Gem;
