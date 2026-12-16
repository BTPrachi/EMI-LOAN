
import dotenv from "dotenv";
dotenv.config();

import bcrypt from "bcrypt";
import { pool } from "./config/db";

const seedAdmin = async () => {
  try {
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password) {
      throw new Error("Admin credentials missing");
    }

    const normalizedEmail = email.trim().toLowerCase();

    const hashedPassword = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO admin_schema.admins (email, password)
       VALUES ($1, $2)
       ON CONFLICT (email)
       DO UPDATE SET password = EXCLUDED.password
       RETURNING id, email`,
      [normalizedEmail, hashedPassword]
    );

    console.log("Admin credentials updated successfully!");
    console.log(result.rows[0]);

  } catch (error) {
    console.error("Admin creation failed:", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

seedAdmin();
