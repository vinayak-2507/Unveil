
const mongoose = require("mongoose");
require("dotenv").config();

const connectMongoDB = async () => {
    try {
        let uri = process.env.MONGODB_URI;
        if (!uri) {
            console.log("ℹ Note: MONGODB_URI not set in .env — running with local JSON/SQLite storage.");
            return;
        }

        if (uri.startsWith("MONGODB_URI=")) {
            uri = uri.replace("MONGODB_URI=", "").trim();
        }

        await mongoose.connect(uri);

        console.log("MongoDB connected successfully!");
    } catch (error) {
        console.error("MongoDB connection error:", error.message);
        console.log("ℹ Running with local JSON/SQLite storage fallback.");
    }
};

module.exports = connectMongoDB;
