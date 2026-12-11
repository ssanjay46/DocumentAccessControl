import "dotenv/config";
import cors from "cors";
import express from "express";
import mongoose from "mongoose";

import connectDB from "./config/db.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware for CORS and JSON request body parsing
app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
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

// Connect to MongoDB before starting the HTTP server
async function startServer() {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
