import mongoose from "mongoose";

/**
 * AccessRequest schema tracking user requests to view or download a document.
 */
const accessRequestSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
    },
  },
  {
    timestamps: true,
  }
);

// Prevent a user from submitting duplicate requests for the same document
accessRequestSchema.index({ user: 1, document: 1 }, { unique: true });

const AccessRequest = mongoose.model("AccessRequest", accessRequestSchema);

export default AccessRequest;
