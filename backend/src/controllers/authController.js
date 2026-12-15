import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "../models/User.js";

/**
 * Generates a signed JWT containing the user's ID and role.
 */
function generateToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    { userId: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
}

/**
 * Formats a User document for safe API responses (excluding passwordHash).
 */
function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

/**
 * POST /api/auth/register
 * Registers a new standard user account (always assigned role: 'USER').
 */
export async function registerUser(req, res, next) {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res
        .status(400)
        .json({ message: "Name, email, and password are required" });
    }

    if (password.length < 6 || password.length > 128) {
      return res
        .status(400)
        .json({ message: "Password must be between 6 and 128 characters" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(normalizedEmail)) {
      return res
        .status(400)
        .json({ message: "Please provide a valid email address" });
    }

    if (name.trim().length > 100) {
      return res
        .status(400)
        .json({ message: "Name must not exceed 100 characters" });
    }
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res
        .status(409)
        .json({ message: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Force role: 'USER' regardless of any role field provided by the client
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: "USER",
    });

    const token = generateToken(user);

    return res.status(201).json({
      token,
      user: formatUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/login
 * Authenticates an existing user with email and password and returns a JWT.
 */
export async function loginUser(req, res, next) {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const isPasswordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = generateToken(user);

    return res.status(200).json({
      token,
      user: formatUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/auth/me
 * Returns the currently authenticated user attached by the protect middleware.
 */
export function getCurrentUser(req, res) {
  return res.status(200).json({
    user: formatUser(req.user),
  });
}
