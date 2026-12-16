
import { pool } from "../config/db";

export const createCustomerSchema = async (): Promise<void> => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS admin_schema.customers (
        id SERIAL PRIMARY KEY,
        full_name VARCHAR(150) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        phone VARCHAR(20) NOT NULL,
        address TEXT NOT NULL,
        monthly_income NUMERIC(12,2) NOT NULL
          CHECK (monthly_income >= 0),
        employment_type VARCHAR(50) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log("Customer table created successfully!");
  } catch (error) {
    console.error("Customer schema creation failed:", error);
    throw error;
  }
};
