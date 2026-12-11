import express from "express";

import {
  createAccessRequest,
  getAllRequests,
  getMyRequests,
  updateRequestStatus,
} from "../controllers/requestController.js";
import { authorizeRoles, protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// All access request routes require an authenticated user
router.use(protect);

// Standard user routes
router.post("/", authorizeRoles("USER"), createAccessRequest);
router.get("/my", authorizeRoles("USER"), getMyRequests);

// Admin management routes
router.get("/", authorizeRoles("ADMIN"), getAllRequests);
router.patch("/:id", authorizeRoles("ADMIN"), updateRequestStatus);

export default router;
