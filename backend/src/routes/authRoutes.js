import express from "express";

import {
  getCurrentUser,
  loginUser,
  registerUser,
} from "../controllers/authController.js";
import { authorizeRoles, protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public authentication routes
router.post("/register", registerUser);
router.post("/login", loginUser);

// Protected user & RBAC verification routes
router.get("/me", protect, getCurrentUser);
router.get("/admin-test", protect, authorizeRoles("ADMIN"), (_req, res) => {
  return res.status(200).json({ message: "Welcome, Admin! RBAC is working." });
});

export default router;
