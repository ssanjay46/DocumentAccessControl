import express from "express";

import {
  deleteDocument,
  downloadDocument,
  getDocuments,
  uploadDocument,
} from "../controllers/documentController.js";
import { authorizeRoles, protect } from "../middleware/authMiddleware.js";
import { uploadSingle } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// All document routes require an authenticated user
router.use(protect);

router.get("/", getDocuments);
router.post("/", authorizeRoles("ADMIN"), uploadSingle, uploadDocument);
router.get("/:id/download", downloadDocument);
router.delete("/:id", authorizeRoles("ADMIN"), deleteDocument);

export default router;
