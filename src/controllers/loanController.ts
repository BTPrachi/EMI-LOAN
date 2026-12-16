import { Request, Response } from "express";
import { pool } from "../config/db";

// ==========================================
// 1. CREATE LOAN
// ==========================================
export const createLoan = async (req: Request, res: Response) => {
  try {
    const {
      customer_id,
      principal_amount,
      flat_interest_rate,
      tenure_months,
    } = req.body;

    const customerId = Number(customer_id);
    const principal = Number(principal_amount);
    const rate = Number(flat_interest_rate);
    const tenure = Number(tenure_months);

    // Validate input
    if (
      !Number.isInteger(customerId) ||
      customerId <= 0 ||
      !Number.isFinite(principal) ||
      principal <= 0 ||
      !Number.isFinite(rate) ||
      rate < 0 ||
      !Number.isInteger(tenure) ||
      tenure <= 0
    ) {
      return res.status(400).json({
        message: "Please provide valid loan details",
      });
    }

    // Check customer exists
    const customer = await pool.query(
      `SELECT id
       FROM admin_schema.customers
       WHERE id = $1::integer`,
      [customerId]
    );

    if (customer.rows.length === 0) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    // Calculate interest and EMI
  
const result = await pool.query(
  `WITH calculation AS (
    SELECT
      ROUND($1::numeric, 2) AS principal,
      ROUND($1::numeric * $2::numeric / 100, 2) AS interest,
      $3::integer AS customer_id,
      $4::integer AS tenure
  )
  INSERT INTO admin_schema.loans (
    customer_id,
    principal_amount,
    flat_interest_rate,
    tenure_months,
    interest_amount,
    total_repayment,
    monthly_emi,
    status
  )
  SELECT
    customer_id,
    principal,
    $2::numeric,
    tenure,
    interest,
    principal + interest,
    ROUND(
      (principal + interest) / tenure::numeric,
      2
    ),
    'pending'
  FROM calculation
  RETURNING *`,
  [principal, rate, customerId, tenure]
);


    return res.status(201).json({
      message: "Loan created successfully. Awaiting approval.",
      loan: result.rows[0],
    });

  } catch (error) {
    console.error("Create loan error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};


// ==========================================
// 2. GET ALL LOANS
// ==========================================
export const getLoans = async (req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT
        l.*,
        c.full_name,
        c.email,
        c.phone
       FROM admin_schema.loans l
       JOIN admin_schema.customers c
         ON l.customer_id = c.id
       ORDER BY l.created_at DESC`
    );

    return res.status(200).json({
      message: "Loans fetched successfully",
      total: result.rows.length,
      loans: result.rows,
    });

  } catch (error) {
    console.error("Get loans error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};


// ==========================================
// 3. GET LOAN BY ID
// ==========================================
export const getLoanById = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid loan ID",
      });
    }

    const loan = await pool.query(
      `SELECT
        l.*,
        c.full_name,
        c.email,
        c.phone
       FROM admin_schema.loans l
       JOIN admin_schema.customers c
         ON l.customer_id = c.id
       WHERE l.id = $1::integer`,
      [id]
    );

    if (loan.rows.length === 0) {
      return res.status(404).json({
        message: "Loan not found",
      });
    }

    // Get EMI installments
    const installments = await pool.query(
      `SELECT *
       FROM admin_schema.installments
       WHERE loan_id = $1::integer
       ORDER BY installment_number ASC`,
      [id]
    );

    return res.status(200).json({
      message: "Loan details fetched successfully",
      loan: loan.rows[0],
      installments: installments.rows,
    });

  } catch (error) {
    console.error("Get loan error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};


// ==========================================
// 4. APPROVE LOAN
// ==========================================
export const approveLoan = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid loan ID",
      });
    }

    const result = await pool.query(
      `UPDATE admin_schema.loans
       SET
         status = 'approved',
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $1::integer
         AND status = 'pending'
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      const existing = await pool.query(
        `SELECT id, status
         FROM admin_schema.loans
         WHERE id = $1::integer`,
        [id]
      );

      if (existing.rows.length === 0) {
        return res.status(404).json({
          message: "Loan not found",
        });
      }

      return res.status(409).json({
        message: `Cannot approve loan with status: ${existing.rows[0].status}`,
      });
    }

    return res.status(200).json({
      message: "Loan approved successfully",
      loan: result.rows[0],
    });

  } catch (error) {
    console.error("Approve loan error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};


// ==========================================
// 5. REJECT LOAN
// ==========================================
export const rejectLoan = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid loan ID",
      });
    }

    const result = await pool.query(
      `UPDATE admin_schema.loans
       SET
         status = 'rejected',
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $1::integer
         AND status = 'pending'
       RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      const existing = await pool.query(
        `SELECT id, status
         FROM admin_schema.loans
         WHERE id = $1::integer`,
        [id]
      );

      if (existing.rows.length === 0) {
        return res.status(404).json({
          message: "Loan not found",
        });
      }

      return res.status(409).json({
        message: `Cannot reject loan with status: ${existing.rows[0].status}`,
      });
    }

    return res.status(200).json({
      message: "Loan rejected successfully",
      loan: result.rows[0],
    });

  } catch (error) {
    console.error("Reject loan error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};


// ==========================================
// 6. DISBURSE LOAN AND GENERATE EMI SCHEDULE
// ==========================================
export const disburseLoan = async (req: Request, res: Response) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid loan ID",
    });
  }

  const client = await pool.connect();

  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    // Lock loan to prevent simultaneous disbursement
    const loanResult = await client.query(
      `SELECT *
       FROM admin_schema.loans
       WHERE id = $1::integer
       FOR UPDATE`,
      [id]
    );

    if (loanResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        message: "Loan not found",
      });
    }

    const loan = loanResult.rows[0];

    // Only approved loans can be disbursed
    if (loan.status !== "approved") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        message: "Only approved loans can be disbursed",
        current_status: loan.status,
      });
    }

    // Check existing installments
    const existingSchedule = await client.query(
      `SELECT id
       FROM admin_schema.installments
       WHERE loan_id = $1::integer
       LIMIT 1`,
      [id]
    );

    if (existingSchedule.rows.length > 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(409).json({
        message: "EMI schedule already exists for this loan",
      });
    }

    // Update loan status
    const updatedLoan = await client.query(
      `UPDATE admin_schema.loans
       SET
         status = 'disbursed',
         disbursed_at = CURRENT_DATE,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $1::integer
       RETURNING *`,
      [id]
    );

    // Generate EMI schedule
  
const schedule = await client.query(
  `INSERT INTO admin_schema.installments (
    loan_id,
    installment_number,
    due_date,
    amount
  )
  SELECT
    l.id,
    s.n::integer,
    (
      l.disbursed_at::date +
      make_interval(months => s.n::integer)
    )::date,
    CASE
      WHEN s.n < l.tenure_months
        THEN l.monthly_emi::numeric
      ELSE ROUND(
        l.total_repayment::numeric -
        (
          l.monthly_emi::numeric *
          (l.tenure_months::numeric - 1::numeric)
        ),
        2
      )
    END
  FROM admin_schema.loans l
  CROSS JOIN generate_series(
    1,
    l.tenure_months::integer
  ) AS s(n)
  WHERE l.id = $1::integer
  RETURNING *
  `,
  [id]
);


    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(200).json({
      message: "Loan disbursed and EMI schedule generated successfully",
      loan: updatedLoan.rows[0],
      total_installments: schedule.rows.length,
      installments: schedule.rows,
    });

  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback error:", rollbackError);
      }
    }

    console.error("Disbursement error:", error);

    return res.status(500).json({
      message: "Loan disbursement failed",
    });

  } finally {
    client.release();
  }
};
 
export const closeLoan = async (
    req: Request,
    res: Response
) => {
    const loanId = Number(req.params.loanId);

    if (!Number.isInteger(loanId) || loanId <= 0) {
        return res.status(400).json({
            message: "Invalid loan ID"
        });
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Find loan
        const loanResult = await client.query(
            `SELECT *
             FROM admin_schema.loans
             WHERE id = $1
             FOR UPDATE`,
            [loanId]
        );

        if (loanResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Loan not found"
            });
        }

        const loan = loanResult.rows[0];

        // Check loan status
        if (loan.status !== "disbursed") {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: "Only disbursed loans can be closed"
            });
        }

        // Check installments
        const result = await client.query(
            `SELECT
                COUNT(*) AS total,
                COUNT(*) FILTER (
                    WHERE status = 'paid'
                ) AS paid,
                COUNT(*) FILTER (
                    WHERE status = 'pending'
                ) AS pending,
                COUNT(*) FILTER (
                    WHERE status = 'paid'
                    AND paid_at IS NOT NULL
                ) AS valid_paid,
                COALESCE(
                    SUM(
                        CASE
                            WHEN status = 'pending'
                            THEN amount
                            ELSE 0
                        END
                    ), 0
                ) AS outstanding
             FROM admin_schema.installments
             WHERE loan_id = $1`,
            [loanId]
        );

        const data = result.rows[0];

        if (
            Number(data.total) === 0 ||
            Number(data.pending) > 0 ||
            Number(data.paid) !== Number(data.total) ||
            Number(data.valid_paid) !== Number(data.total) ||
            Number(data.outstanding) > 0
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                message: "All installments must be paid before closing loan",
                totalInstallments: Number(data.total),
                paidInstallments: Number(data.paid),
                pendingInstallments: Number(data.pending),
                outstandingAmount: Number(data.outstanding)
            });
        }

        // Update loan status
        const updateResult = await client.query(
            `UPDATE admin_schema.loans
             SET status = 'closed',
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING id, status, updated_at`,
            [loanId]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Loan closed successfully",
            loan: updateResult.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Close loan error:", error);

        return res.status(500).json({
            message: "Failed to close loan"
        });

    } finally {
        client.release();
    }
};
