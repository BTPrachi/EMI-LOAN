
import dotenv from "dotenv";
dotenv.config();

import bcrypt from "bcrypt";
import { pool } from "../config/db";

const createSuperAdmin = async () => {
  const client = await pool.connect();

  try {
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password) {
      throw new Error(
        "ADMIN_EMAIL or ADMIN_PASSWORD missing in .env"
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    await client.query("BEGIN");

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Find existing account
    const existing = await client.query(
      `SELECT id
       FROM admin_schema.admins
       WHERE LOWER(email) = $1
       FOR UPDATE`,
      [normalizedEmail]
    );

    let result;

    if (existing.rows.length > 0) {
      // Update existing account
      result = await client.query(
        `UPDATE admin_schema.admins
         SET password = $1,
             is_superadmin = TRUE
         WHERE id = $2
         RETURNING id, email, is_superadmin`,
        [hashedPassword, existing.rows[0].id]
      );
    } else {
      // Create new Superadmin
      result = await client.query(
        `INSERT INTO admin_schema.admins
         (email, password, is_superadmin)
         VALUES ($1, $2, TRUE)
         RETURNING id, email, is_superadmin`,
        [normalizedEmail, hashedPassword]
      );
    }

    const superAdmin = result.rows[0];

    // Make all other accounts normal admins
    await client.query(
      `UPDATE admin_schema.admins
       SET is_superadmin = FALSE
       WHERE id != $1`,
      [superAdmin.id]
    );

    await client.query("COMMIT");

    console.log("Superadmin created successfully!");
    console.log(superAdmin);

  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Error creating Superadmin:", error);

  } finally {
    client.release();
    await pool.end();
  }
};

createSuperAdmin();
