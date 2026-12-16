import { pool } from "../config/db";

export const createAdminSchema = async (): Promise<void> => {
  try {
    await pool.query(`
      CREATE SCHEMA IF NOT EXISTS admin_schema;

      CREATE TABLE IF NOT EXISTS admin_schema.admins (
        id SERIAL PRIMARY KEY,
        email VARCHAR(150) UNIQUE NOT NULL,
        password TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log("Admin schema created successfully!");
  } catch (error) {
    console.error("Schema creation failed:", error);
    throw error;
  }
};