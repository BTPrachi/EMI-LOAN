
import { Pool } from "pg";

export const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT) || 5432,
});

export const connectDB = async (): Promise<void> => {
  try {
    const client = await pool.connect();

    console.log("PostgreSQL connected successfully!");

    client.release();
  } catch (error) {
    console.error("Database connection failed:", error);
    throw error;
  }
};
