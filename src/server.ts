
import dotenv from "dotenv";
dotenv.config();

import app from "./app";

import { connectDB, pool } from "./config/db";
import { createAdminSchema } from "./models/adminSchema";
import { createCustomerSchema } from "./models/customerSchema";
import { createLoanSchema } from "./models/loanSchema";
const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    await connectDB();

    await createAdminSchema();
    await createCustomerSchema();
    await createLoanSchema();

    app.listen(PORT,"0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });

  } catch (error) {
    console.error("Server startup failed:", error);

    await pool.end();

    process.exit(1);
  }
};

startServer();
