import { Request, Response } from "express";
import { pool } from "../config/db";

export const getDashboard = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const query = `
      SELECT

        -- 1. Total Customers
        (
          SELECT COUNT(*)::int
          FROM admin_schema.customers
        ) AS "totalCustomers",

        -- 2. Total Loans
        (
          SELECT COUNT(*)::int
          FROM admin_schema.loans
        ) AS "totalLoans",

        -- 3. Pending Payments
        (
          SELECT COALESCE(SUM(amount), 0)
          FROM admin_schema.installments
          WHERE LOWER(COALESCE(status, '')) <> 'paid'
        ) AS "pendingPayments",

        -- 4. Total Disbursed Amount
        (
          SELECT COALESCE(SUM(principal_amount), 0)
          FROM admin_schema.loans
          WHERE disbursed_at IS NOT NULL
        ) AS "totalDisbursed",

        -- 5. Loan Summary
       (
  SELECT json_build_object(

    'active', COUNT(*) FILTER (
      WHERE LOWER(COALESCE(status, '')) = 'disbursed'
      AND disbursed_at IS NOT NULL
    ),

    'closed', COUNT(*) FILTER (
      WHERE LOWER(COALESCE(status, '')) = 'closed'
    ),

    'pending', COUNT(*) FILTER (
      WHERE LOWER(COALESCE(status, '')) = 'pending'
    ),

    'rejected', COUNT(*) FILTER (
      WHERE LOWER(COALESCE(status, '')) = 'rejected'
    )

  )
  FROM admin_schema.loans
) AS "loanSummary",

        -- 6. Recent Loan Applications
        (
          SELECT COALESCE(
            json_agg(
              recent_loans
              ORDER BY recent_loans."appliedAt" DESC
            ),
            '[]'::json
          )
          FROM (
            SELECT
              l.id AS "loanId",
              c.full_name AS "customerName",
              c.email AS "customerEmail",
              l.principal_amount AS "loanAmount",
              l.monthly_emi AS "monthlyEmi",
              l.tenure_months AS "tenureMonths",
              l.status AS "status",
              l.created_at AS "appliedAt"

            FROM admin_schema.loans l

            LEFT JOIN admin_schema.customers c
              ON c.id = l.customer_id

            ORDER BY l.created_at DESC
            LIMIT 4

          ) AS recent_loans
        ) AS "recentLoanApplications";
    `;

    const result = await pool.query(query);

    console.log("Dashboard data fetched successfully");

    res.status(200).json({
      success: true,
      message: "Dashboard data fetched successfully",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Dashboard API Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard data",
      error:
        error instanceof Error
          ? error.message
          : "Unknown database error"
    });
  }
};
