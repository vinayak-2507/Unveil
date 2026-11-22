import mongoose from "mongoose";

/**
 * Connect to MongoDB cluster using Mongoose.
 */
export const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI;

    if (!mongoURI) {
      console.warn("⚠️ Warning: MONGODB_URI is not defined in environment variables.");
      return;
    }

    const conn = await mongoose.connect(mongoURI);

    console.log(`✅ MongoDB Connected successfully: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
  }
};

mongoose.connection.on("disconnected", () => {
  console.log("ℹ MongoDB disconnected");
});

export default connectDB;
