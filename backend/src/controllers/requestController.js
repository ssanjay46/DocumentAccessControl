import mongoose from "mongoose";

import AccessRequest from "../models/AccessRequest.js";
import Document from "../models/Document.js";

const VALID_STATUSES = ["PENDING", "APPROVED", "REJECTED"];

/**
 * POST /api/requests (USER only)
 * Submits a document access request, or resubmits if previously REJECTED.
 */
export async function createAccessRequest(req, res, next) {
  try {
    const { documentId } = req.body;

    if (
      typeof documentId !== "string" ||
      !mongoose.Types.ObjectId.isValid(documentId)
    ) {
      return res
        .status(400)
        .json({ message: "Valid documentId is required" });
    }

    const docExists = await Document.findById(documentId).select("_id");
    if (!docExists) {
      return res.status(404).json({ message: "Document not found" });
    }

    const existingRequest = await AccessRequest.findOne({
      user: req.user._id,
      document: documentId,
    });

    if (existingRequest) {
      if (
        existingRequest.status === "PENDING" ||
        existingRequest.status === "APPROVED"
      ) {
        return res.status(409).json({
          message: `Access request is already ${existingRequest.status.toLowerCase()} for this document`,
        });
      }

      // Allow users to re-request access if their prior request was REJECTED
      existingRequest.status = "PENDING";
      await existingRequest.save();
      await existingRequest.populate("document", "title description fileName");

      return res.status(200).json({
        message: "Access request resubmitted",
        request: existingRequest,
      });
    }

    const newRequest = await AccessRequest.create({
      user: req.user._id,
      document: documentId,
      status: "PENDING",
    });

    await newRequest.populate("document", "title description fileName");

    return res.status(201).json({
      message: "Access request submitted",
      request: newRequest,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/requests (ADMIN only)
 * Lists all access requests with optional ?status=PENDING|APPROVED|REJECTED filter.
 */
export async function getAllRequests(req, res, next) {
  try {
    const filter = {};
    const { status } = req.query;

    if (status !== undefined) {
      const normalizedStatus =
        typeof status === "string" ? status.trim().toUpperCase() : "";
      if (!VALID_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({
          message: "Invalid status filter. Use PENDING, APPROVED, or REJECTED",
        });
      }
      filter.status = normalizedStatus;
    }

    const requests = await AccessRequest.find(filter)
      .populate("user", "name email")
      .populate("document", "title fileName mimeType fileSize")
      .sort({ createdAt: -1 });

    return res.status(200).json({ requests });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/requests/my (USER only)
 * Lists all access requests submitted by the currently authenticated user.
 */
export async function getMyRequests(req, res, next) {
  try {
    const requests = await AccessRequest.find({ user: req.user._id })
      .populate("document", "title description fileName")
      .sort({ createdAt: -1 });

    return res.status(200).json({ requests });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/requests/:id (ADMIN only)
 * Approves or rejects a user's access request.
 */
export async function updateRequestStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID" });
    }

    if (status !== "APPROVED" && status !== "REJECTED") {
      return res.status(400).json({
        message: "Status must be either 'APPROVED' or 'REJECTED'",
      });
    }

    const accessRequest = await AccessRequest.findById(id);
    if (!accessRequest) {
      return res.status(404).json({ message: "Access request not found" });
    }

    accessRequest.status = status;
    await accessRequest.save();

    await accessRequest.populate("user", "name email");
    await accessRequest.populate("document", "title fileName mimeType fileSize");

    return res.status(200).json({
      message: `Access request ${status.toLowerCase()}`,
      request: accessRequest,
    });
  } catch (error) {
    return next(error);
  }
}
