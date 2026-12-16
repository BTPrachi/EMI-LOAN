
import { pool } from "../config/db";

export const createLoanSchema = async (): Promise<void> => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS admin_schema.loans (
        id SERIAL PRIMARY KEY,

        customer_id INTEGER NOT NULL
          REFERENCES admin_schema.customers(id),

        principal_amount NUMERIC(12,2) NOT NULL
          CHECK (principal_amount > 0),

        flat_interest_rate NUMERIC(7,4) NOT NULL
          CHECK (flat_interest_rate >= 0),

        tenure_months INTEGER NOT NULL
          CHECK (tenure_months > 0),

        interest_amount NUMERIC(12,2) NOT NULL,

        total_repayment NUMERIC(12,2) NOT NULL,

        monthly_emi NUMERIC(12,2) NOT NULL,

        status VARCHAR(20) NOT NULL DEFAULT 'pending'
          CHECK (
            status IN (
              'pending',
              'approved',
              'rejected',
              'disbursed',
              'closed'
            )
          ),

        disbursed_at DATE,

        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS admin_schema.installments (
        id SERIAL PRIMARY KEY,

        loan_id INTEGER NOT NULL
          REFERENCES admin_schema.loans(id),

        installment_number INTEGER NOT NULL,

        due_date DATE NOT NULL,

        amount NUMERIC(12,2) NOT NULL
          CHECK (amount > 0),

        status VARCHAR(20) NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'paid')),

        paid_at DATE,

        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        UNIQUE (loan_id, installment_number)
      );

      CREATE INDEX IF NOT EXISTS idx_loans_customer_id
      ON admin_schema.loans(customer_id);

      CREATE INDEX IF NOT EXISTS idx_installments_loan_id
      ON admin_schema.installments(loan_id);
    `);

    console.log("Loan and installment tables created successfully!");

  } catch (error) {
    console.error("Loan schema creation failed:", error);
    throw error;
  }
};
