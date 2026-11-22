import express from "express";
import cors from "cors";
import authRoutes from "./routes/authRoutes.js";
import gemRoutes from "./routes/gemRoutes.js";
import crewRoutes from "./routes/crewRoutes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const app = express();

// Core Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check / Root
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Unveil API is running successfully!",
    version: "1.0.0"
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString()
  });
});

// Primary API Routes
app.use("/api/auth", authRoutes);
app.use("/api/gems", gemRoutes);
app.use("/api/crews", crewRoutes);

// Compatibility aliases for frontend clients
app.post("/register", (req, res, next) => {
  req.url = "/register";
  authRoutes(req, res, next);
});

app.post("/login", (req, res, next) => {
  req.url = "/login";
  authRoutes(req, res, next);
});

// 404 & Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
