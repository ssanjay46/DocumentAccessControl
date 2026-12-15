import './config/env.js';
import cors from "cors";
import express from "express";
import mongoose from "mongoose";

import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import requestRoutes from "./routes/requestRoutes.js";
import seedAdmin from "./utils/seedAdmin.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Parse comma-separated frontend origins and strip any trailing slashes
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// Middleware for CORS (including Content-Disposition for cross-domain file downloads) and JSON parsing
app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    exposedHeaders: ["Content-Disposition"],
  })
);
app.use(express.json());

// Health check endpoint to verify server and MongoDB connection status
app.get("/health", (_req, res) => {
  const isConnected = mongoose.connection.readyState === 1;

  if (!isConnected) {
    return res.status(500).json({
      status: "error",
      database: "disconnected",
    });
  }

  return res.status(200).json({
    status: "ok",
    database: "connected",
  });
});

// Authentication and RBAC routes
app.use("/api/auth", authRoutes);

// Document management and access request routes
app.use("/api/documents", documentRoutes);
app.use("/api/requests", requestRoutes);

// Handle unmatched routes with JSON 404
app.use((_req, res) => {
  return res.status(404).json({ message: "Route not found" });
});

// Global error-handling middleware (returns safe JSON without stack traces)
app.use((err, _req, res, _next) => {
  console.error(err);

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ message: "Invalid JSON payload" });
  }

  if (err.code === 11000) {
    return res.status(409).json({ message: "Resource already exists" });
  }

  if (err.name === "ValidationError") {
    return res.status(400).json({ message: err.message });
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode < 500 && err.message ? err.message : "Internal server error";

  return res.status(statusCode).json({ message });
});

// Connect to MongoDB, seed default admin, and start the HTTP server
async function startServer() {
  await connectDB();
  await seedAdmin();

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Server startup failed:", err);
  process.exit(1);
});
