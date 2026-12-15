import mongoose from "mongoose";

import AccessRequest from "../models/AccessRequest.js";
import Document from "../models/Document.js";

/**
 * POST /api/documents (ADMIN only)
 * Uploads a document and stores its binary payload in MongoDB.
 */
export async function uploadDocument(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Document file is required" });
    }

    if (req.file.size === 0 || req.file.buffer.length === 0) {
      return res.status(400).json({ message: "Uploaded file cannot be empty" });
    }

    const { title, description } = req.body;
    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ message: "Document title is required" });
    }

    const trimmedTitle = title.trim();
    const trimmedDescription =
      typeof description === "string" ? description.trim() : "";

    if (trimmedTitle.length > 200) {
      return res
        .status(400)
        .json({ message: "Document title must not exceed 200 characters" });
    }

    if (trimmedDescription.length > 1000) {
      return res
        .status(400)
        .json({ message: "Description must not exceed 1000 characters" });
    }

    const createdDoc = await Document.create({
      title: trimmedTitle,
      description: trimmedDescription,
      fileName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      fileData: req.file.buffer,
      uploadedBy: req.user._id,
    });

    // Fetch metadata without binary fileData for the JSON response
    const documentMetadata = await Document.findById(createdDoc._id)
      .select("-fileData")
      .populate("uploadedBy", "name email");

    return res.status(201).json({
      message: "Document uploaded successfully",
      document: documentMetadata,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/documents (Authenticated USER or ADMIN)
 * Lists all documents without binary fileData.
 * Attaches the user's accessStatus for USER role, or request counts for ADMIN role.
 */
export async function getDocuments(req, res, next) {
  try {
    const documents = await Document.find()
      .select("-fileData")
      .populate("uploadedBy", "name email")
      .sort({ createdAt: -1 });

    if (req.user.role === "USER") {
      const userRequests = await AccessRequest.find({
        user: req.user._id,
      }).select("document status");

      const statusByDocId = new Map(
        userRequests.map((item) => [item.document.toString(), item.status])
      );

      const documentsWithStatus = documents.map((doc) => ({
        ...doc.toObject(),
        accessStatus: statusByDocId.get(doc._id.toString()) || "NONE",
      }));

      return res.status(200).json({ documents: documentsWithStatus });
    }

    // For ADMIN, include total access request counts per document
    const requestCounts = await AccessRequest.aggregate([
      { $group: { _id: "$document", count: { $sum: 1 } } },
    ]);
    const countByDocId = new Map(
      requestCounts.map((entry) => [entry._id.toString(), entry.count])
    );

    const adminDocuments = documents.map((doc) => ({
      ...doc.toObject(),
      requestCount: countByDocId.get(doc._id.toString()) || 0,
    }));

    return res.status(200).json({ documents: adminDocuments });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/documents/:id (ADMIN only)
 * Deletes a document and cascade-deletes all associated access requests.
 */
export async function deleteDocument(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid document ID" });
    }

    const doc = await Document.findById(id).select("_id");
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }

    await AccessRequest.deleteMany({ document: id });
    await doc.deleteOne();

    return res.status(200).json({
      message: "Document and related access requests deleted",
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/documents/:id/download (Authenticated USER or ADMIN)
 * Secure download gatekeeper: allows ADMIN or users with an APPROVED AccessRequest.
 */
export async function downloadDocument(req, res, next) {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid document ID" });
    }

    // Explicitly include fileData (which has select: false on the schema)
    const doc = await Document.findById(id).select("+fileData");
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }

    if (req.user.role !== "ADMIN") {
      const accessRequest = await AccessRequest.findOne({
        user: req.user._id,
        document: doc._id,
      });

      if (!accessRequest || accessRequest.status !== "APPROVED") {
        return res.status(403).json({
          message: "Access denied: document download requires admin approval",
        });
      }
    }

    // Strip quotes/newlines from filename to keep the Content-Disposition header valid
    const safeFileName = doc.fileName.replace(/["\r\n]/g, "_");
    res.setHeader("Content-Type", doc.mimeType);
    res.setHeader("Content-Length", doc.fileData.length);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeFileName}"`
    );

    return res.status(200).send(doc.fileData);
  } catch (error) {
    return next(error);
  }
}
