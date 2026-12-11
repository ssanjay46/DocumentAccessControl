import path from "path";
import multer from "multer";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

// Allowed file extensions mapped to their valid MIME types
const ALLOWED_EXTENSION_MIMES = {
  ".pdf": ["application/pdf"],
  ".txt": ["text/plain"],
  ".doc": ["application/msword"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".csv": ["text/csv", "application/csv", "application/vnd.ms-excel"],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
};

// Store uploaded files in memory as a Buffer (no local disk writes)
const storage = multer.memoryStorage();

/**
 * Validates uploaded files against allowed document extensions and MIME types.
 */
function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedMimes = ALLOWED_EXTENSION_MIMES[ext];

  if (!allowedMimes || !allowedMimes.includes(file.mimetype)) {
    return cb(
      new Error(
        "Unsupported file type. Allowed types: PDF, TXT, DOC, DOCX, PNG, JPG/JPEG, CSV, XLSX"
      )
    );
  }

  return cb(null, true);
}

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter,
});

/**
 * Express middleware for handling single-file uploads under the 'file' field
 * and returning clean 400 JSON errors for Multer or file-type rejections.
 */
export function uploadSingle(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res
          .status(400)
          .json({ message: "File size exceeds the 5 MB limit" });
      }
      return res.status(400).json({ message: err.message });
    }

    return res.status(400).json({ message: err.message });
  });
}

export default uploadSingle;
