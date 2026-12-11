import bcrypt from "bcryptjs";

import User from "../models/User.js";

/**
 * Seeds a default ADMIN user on server startup if one does not already exist.
 */
export async function seedAdmin() {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    console.warn(
      "Admin seeding skipped: ADMIN_NAME, ADMIN_EMAIL, or ADMIN_PASSWORD is missing in .env"
    );
    return;
  }

  const existingAdmin = await User.findOne({ email });
  if (existingAdmin) {
    console.log(`Default admin already exists: ${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await User.create({
    name,
    email,
    passwordHash,
    role: "ADMIN",
  });

  console.log(`Default admin created: ${email}`);
}

export default seedAdmin;
