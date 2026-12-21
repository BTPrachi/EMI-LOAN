
import { Request, Response } from "express";
import { pool } from "../config/db";
import { calculateEMI } from "../services/emi.service";
import { randomUUID } from "crypto";

// ==========================================
// 1. GENERATE REPAYMENT SCHEDULE
// ==========================================

export const generateRepaymentSchedule = async (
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
    let transactionStarted = false;

    try {
        await client.query("BEGIN");
        transactionStarted = true;

        const loanResult = await client.query(
            `SELECT *
             FROM admin_schema.loans
             WHERE id = $1
             FOR UPDATE`,
            [loanId]
        );

        if (loanResult.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                message: "Loan not found"
            });
        }

        const loan = loanResult.rows[0];

        if (loan.status !== "disbursed") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: "Loan must be disbursed first"
            });
        }

        const existing = await client.query(
            `SELECT id
             FROM admin_schema.installments
             WHERE loan_id = $1`,
            [loanId]
        );

        if (existing.rows.length > 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: "Repayment schedule already exists"
            });
        }

        if (
            Number(loan.principal_amount) <= 0 ||
            Number(loan.flat_interest_rate) < 0 ||
            !Number.isInteger(Number(loan.tenure_months)) ||
            Number(loan.tenure_months) <= 0 ||
            !loan.disbursed_at
        ) {
            throw new Error("Invalid loan details");
        }

        const emiData = calculateEMI(
            Number(loan.principal_amount),
            Number(loan.flat_interest_rate),
            Number(loan.tenure_months)
        );

        const disbursementDate = new Date(
            `${String(loan.disbursed_at).slice(0, 10)}T00:00:00Z`
        );

        if (Number.isNaN(disbursementDate.getTime())) {
            throw new Error("Invalid disbursement date");
        }

        for (
            let i = 0;
            i < emiData.installments.length;
            i++
        ) {
            const dueDate = new Date(Date.UTC(
                disbursementDate.getUTCFullYear(),
                disbursementDate.getUTCMonth() + i + 1,
                1
            ));

            const lastDay = new Date(Date.UTC(
                dueDate.getUTCFullYear(),
                dueDate.getUTCMonth() + 1,
                0
            )).getUTCDate();

            dueDate.setUTCDate(
                Math.min(disbursementDate.getUTCDate(), lastDay)
            );

            const formattedDate = dueDate.toISOString().slice(0, 10);

            const emiAmount = (
                emiData.installments[i] / 100
            ).toFixed(2);

            await client.query(
                `INSERT INTO admin_schema.installments
                (
                    loan_id,
                    installment_number,
                    due_date,
                    amount,
                    emi_amount,
                    status
                )
                VALUES ($1, $2, $3, $4, $4, 'pending')`,
                [
                    loanId,
                    i + 1,
                    formattedDate,
                    emiAmount
                ]
            );
        }

        await client.query("COMMIT");
        transactionStarted = false;

        return res.status(201).json({
            message: "Repayment schedule generated successfully",
            totalAmount: (
                emiData.total / 100
            ).toFixed(2),
            totalInterest: (
                emiData.interest / 100
            ).toFixed(2),
            installments: emiData.installments.map(
                amount => (amount / 100).toFixed(2)
            )
        });

    } catch (error) {
        if (transactionStarted) {
            await client.query("ROLLBACK");
        }

        console.error("Generate schedule error:", error);

        return res.status(500).json({
            message: "Failed to generate repayment schedule"
        });

    } finally {
        client.release();
    }
};


// ==========================================
// 2. GET REPAYMENT SCHEDULE
// ==========================================

// export const getRepaymentSchedule = async (
//     req: Request,
//     res: Response
// ) => {
//     try {
//         const loanId = Number(req.params.loanId);

//         if (!Number.isInteger(loanId) || loanId <= 0) {
//             return res.status(400).json({
//                 message: "Invalid loan ID"
//             });
//         }

//         const result = await pool.query(
//             `SELECT *
//              FROM admin_schema.installments
//              WHERE loan_id = $1
//              ORDER BY installment_number`,
//             [loanId]
//         );

//         return res.status(200).json({
//             message: "Repayment schedule fetched successfully",
//             installments: result.rows
//         });

//     } catch (error) {
//         console.error("Get schedule error:", error);

//         return res.status(500).json({
//             message: "Failed to fetch repayment schedule"
//         });
//     }
// };
export const getRepaymentSchedule = async (
    req: Request,
    res: Response
) => {
    try {
        const loanId = Number(req.params.loanId);

        if (!Number.isInteger(loanId) || loanId <= 0) {
            return res.status(400).json({
                message: "Invalid loan ID"
            });
        }

        const result = await pool.query(
            `SELECT
                i.id,
                i.loan_id,
                c.full_name AS customer_name,
                i.installment_number,
                i.due_date,
                i.amount,
                i.status,
                i.paid_at,
                i.created_at
             FROM admin_schema.installments i
             JOIN admin_schema.loans l
                ON l.id = i.loan_id
             JOIN admin_schema.customers c
                ON c.id = l.customer_id
             WHERE i.loan_id = $1
             ORDER BY i.installment_number ASC`,
            [loanId]
        );

        return res.status(200).json({
            message: "Repayment schedule fetched successfully",
            total: result.rows.length,
            installments: result.rows
        });

    } catch (error) {
        console.error("Get schedule error:", error);

        return res.status(500).json({
            message: "Failed to fetch repayment schedule"
        });
    }
};

// ==========================================
// GET ALL EMI INSTALLMENTS
// ==========================================

// export const getAllRepaymentSchedules = async (
//     req: Request,
//     res: Response
// ) => {
//     try {
//         const result = await pool.query(
//             `SELECT
//                 i.id,
//                 i.loan_id,
//                 c.full_name AS customer_name,
//                 i.installment_number,
//                 i.due_date,
//                 i.amount,
//                 i.status,
//                 i.paid_at,
//                 i.created_at
//              FROM admin_schema.installments i
//              JOIN admin_schema.loans l
//                 ON l.id = i.loan_id
//              JOIN admin_schema.customers c
//                 ON c.id = l.customer_id
//              ORDER BY i.loan_id ASC, i.installment_number ASC`
//         );

//         return res.status(200).json({
//             message: "All repayment schedules fetched successfully",
//             total: result.rows.length,
//             installments: result.rows
//         });

//     } catch (error) {
//         console.error("Get all repayment schedules error:", error);

//         return res.status(500).json({
//             message: "Failed to fetch repayment schedules"
//         });
//     }
// };




export const getAllRepaymentSchedules = async (
  req: Request,
  res: Response
) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const offset = (page - 1) * limit;

    const search = String(req.query.search || "").trim();

    const status = String(
      req.query.status || "ALL"
    ).trim().toUpperCase();

    const allowedStatuses = [
      "ALL",
      "FULLY_PAID",
      "ACTIVE"
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid status",
        allowedStatuses,
        status: false
      });
    }

    const result = await pool.query(
      `WITH loan_schedules AS (
        SELECT
          l.id AS loan_id,
          l.status AS loan_status,
          l.principal_amount,
          l.monthly_emi,
          l.total_repayment,

          c.id AS customer_id,
          c.full_name AS customer_name,
          c.email,
          c.phone,

          COUNT(i.id)::INTEGER AS total_installments,

          COALESCE(
            JSON_AGG(
              JSON_BUILD_OBJECT(
                'installment_id', i.id,
                'installment_number', i.installment_number,
                'due_date', i.due_date,
                'amount', i.amount,
                'status', i.status,
                'paid_at', i.paid_at,
                'created_at', i.created_at
              )
              ORDER BY i.installment_number
            ) FILTER (WHERE i.id IS NOT NULL),
            '[]'::json
          ) AS installments,

          COUNT(i.id) FILTER (
            WHERE UPPER(i.status) IN ('PAID', 'FULLY_PAID')
          )::INTEGER AS paid_installments

        FROM admin_schema.loans l

        JOIN admin_schema.customers c
          ON c.id = l.customer_id

        LEFT JOIN admin_schema.installments i
          ON i.loan_id = l.id

        GROUP BY
          l.id,
          l.status,
          l.principal_amount,
          l.monthly_emi,
          l.total_repayment,
          c.id,
          c.full_name,
          c.email,
          c.phone
      )

      SELECT *
      FROM loan_schedules

      WHERE
        (
          $1 = 'ALL'

          OR (
            $1 = 'FULLY_PAID'
            AND total_installments > 0
            AND paid_installments = total_installments
          )

         OR (
  $1 = 'ACTIVE'
  AND UPPER(TRIM(loan_status)) = 'DISBURSED'
)
        )

        AND (
          $2 = ''
          OR customer_name ILIKE '%' || $2 || '%'
          OR email ILIKE '%' || $2 || '%'
          OR phone ILIKE '%' || $2 || '%'
          OR loan_id::TEXT ILIKE '%' || $2 || '%'
        )

      ORDER BY loan_id DESC

      LIMIT $3 OFFSET $4`,

      [status, search, limit, offset]
    );

    // Total loan count
    const countResult = await pool.query(
      `SELECT COUNT(*) AS total

       FROM admin_schema.loans l

       JOIN admin_schema.customers c
         ON c.id = l.customer_id

       WHERE
         (
           $1 = 'ALL'

           OR (
             $1 = 'FULLY_PAID'
             AND EXISTS (
               SELECT 1
               FROM admin_schema.installments i
               WHERE i.loan_id = l.id
             )
             AND NOT EXISTS (
               SELECT 1
               FROM admin_schema.installments i
               WHERE i.loan_id = l.id
               AND UPPER(i.status) NOT IN ('PAID', 'FULLY_PAID')
             )
           )

     OR (
  $1 = 'ACTIVE'
  AND UPPER(TRIM(l.status)) = 'DISBURSED'
) 
         )

         AND (
           $2 = ''
           OR c.full_name ILIKE '%' || $2 || '%'
           OR c.email ILIKE '%' || $2 || '%'
           OR c.phone ILIKE '%' || $2 || '%'
           OR l.id::TEXT ILIKE '%' || $2 || '%'
         )`,

      [status, search]
    );

    const total = Number(countResult.rows[0].total);

    return res.status(200).json({
      message: "Repayment schedules fetched successfully",

      filters: {
        status,
        search
      },

      pagination: {
        totalRecords: total,
        currentPage: page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1
      },

      totalLoans: total,

      loans: result.rows,

      status: true
    });

  } catch (error) {
    console.error(
      "Get all repayment schedules error:",
      error
    );

    return res.status(500).json({
      message: "Failed to fetch repayment schedules",
      status: false
    });
  }
};


// ==========================================
// 3. RECORD EMI PAYMENT
// ==========================================


export const recordPayment = async (
    req: Request,
    res: Response
) => {
    const installmentId = Number(req.params.installmentId);
    const { paymentDate } = req.body;

    // Validate installment ID
    if (!Number.isInteger(installmentId) || installmentId <= 0) {
        return res.status(400).json({
            message: "Invalid installment ID"
        });
    }

    // Validate payment date
    if (
        typeof paymentDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)
    ) {
        return res.status(400).json({
            message: "Valid payment date is required"
        });
    }

    const parsedDate = new Date(
        `${paymentDate}T00:00:00.000Z`
    );

    if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== paymentDate
    ) {
        return res.status(400).json({
            message: "Invalid payment date"
        });
    }

    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query("BEGIN");
        transactionStarted = true;

        // 1. Fetch installment and lock it
        const result = await client.query(
            `SELECT
                i.id,
                i.loan_id,
                i.amount,
                i.status,
                i.due_date,
                i.paid_at,
                l.status AS loan_status
             FROM admin_schema.installments i
             JOIN admin_schema.loans l
                ON l.id = i.loan_id
             WHERE i.id = $1
             FOR UPDATE OF i, l`,
            [installmentId]
        );

        if (result.rows.length === 0) {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(404).json({
                message: "Installment not found"
            });
        }

        const installment = result.rows[0];

        console.log("INSTALLMENT:", installment);

        // 2. Check loan status
        if (installment.loan_status !== "disbursed") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: "Loan is not active"
            });
        }

        // 3. Check installment status
        const currentStatus = String(
            installment.status
        ).toLowerCase();

        if (currentStatus === "paid") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: "Installment already paid"
            });
        }

        if (currentStatus !== "pending") {
            await client.query("ROLLBACK");
            transactionStarted = false;

            return res.status(400).json({
                message: "Invalid installment status"
            });
        }

        // // 4. Validate due date
        // const dueDate = new Date(
        //     installment.due_date
        // ).toISOString().slice(0, 10);

        // if (paymentDate !== dueDate) {
        //     await client.query("ROLLBACK");
        //     transactionStarted = false;

        //     return res.status(400).json({
        //         message: "Payment must be recorded on the due date",
        //         dueDate
        //     });
        // }

        // 5. Insert payment
        const paymentResult = await client.query(
            `INSERT INTO admin_schema.payments
            (
                installment_id,
                amount,
                payment_date,
                reference
            )
            VALUES ($1, $2, $3, $4)
            RETURNING *`,
            [
                installmentId,
                installment.amount,
                paymentDate,
                randomUUID()
            ]
        );

        // 6. Update installment status and paid_at
        const updateResult = await client.query(
            `UPDATE admin_schema.installments
             SET
                status = 'paid',
                paid_at = $1
             WHERE id = $2
               AND status = 'pending'
             RETURNING id, amount, status, paid_at`,
            [
                paymentDate,
                installmentId
            ]
        );

        if (updateResult.rowCount !== 1) {
            throw new Error(
                "Failed to update installment"
            );
        }

        console.log(
            "PAYMENT:",
            paymentResult.rows[0]
        );

        console.log(
            "UPDATED INSTALLMENT:",
            updateResult.rows[0]
        );

        // 7. Commit
        await client.query("COMMIT");
        transactionStarted = false;

        return res.status(201).json({
            message: "Payment recorded successfully",
            payment: paymentResult.rows[0],
            installment: updateResult.rows[0]
        });

    } catch (error) {

        if (transactionStarted) {
            await client.query("ROLLBACK");
        }

        console.error(
            "Record payment error:",
            error
        );

        return res.status(500).json({
            message: "Failed to record payment",
            error: error instanceof Error
                ? error.message
                : "Unknown error"
        });

    } finally {
        client.release();
    }
};



// ==========================================
// 4. PAYMENT HISTORY
// ==========================================


export const getPaymentHistory = async (
  req: Request,
  res: Response
) => {
  try {
    const loanId = Number(req.params.loanId);

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const offset = (page - 1) * limit;

    const status = String(req.query.status || "ALL").toUpperCase();

    const allowedStatuses = ["ALL", "PAID", "PENDING", "PARTIAL"];

    if (!Number.isInteger(loanId) || loanId <= 0) {
      return res.status(400).json({
        message: "Invalid loan ID",
        status: false
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid status. Use ALL, PAID, PENDING or PARTIAL",
        status: false
      });
    }

    const result = await pool.query(
      `WITH installment_summary AS (
        SELECT
          i.id AS installment_id,
          i.installment_number,
          i.amount AS installment_amount,
          i.due_date,
          COALESCE(SUM(p.amount), 0) AS paid_amount,

          CASE
            WHEN COALESCE(SUM(p.amount), 0) = 0
              THEN 'PENDING'
            WHEN COALESCE(SUM(p.amount), 0) >= i.amount
              THEN 'PAID'
            ELSE 'PARTIAL'
          END AS payment_status,

          COALESCE(
            JSON_AGG(
              JSON_BUILD_OBJECT(
                'id', p.id,
                'amount', p.amount,
                'payment_date', p.payment_date,
                'reference', p.reference
              )
            ) FILTER (WHERE p.id IS NOT NULL),
            '[]'::json
          ) AS payments

        FROM admin_schema.installments i

        LEFT JOIN admin_schema.payments p
          ON p.installment_id = i.id

        WHERE i.loan_id = $1

        GROUP BY
          i.id,
          i.installment_number,
          i.amount,
          i.due_date
      )

      SELECT *
      FROM installment_summary
      WHERE $2 = 'ALL'
         OR payment_status = $2

      ORDER BY installment_number ASC
      LIMIT $3 OFFSET $4`,

      [loanId, status, limit, offset]
    );

    // Count filtered records
    const countResult = await pool.query(
      `WITH installment_summary AS (
        SELECT
          i.id,
          CASE
            WHEN COALESCE(SUM(p.amount), 0) = 0
              THEN 'PENDING'
            WHEN COALESCE(SUM(p.amount), 0) >= i.amount
              THEN 'PAID'
            ELSE 'PARTIAL'
          END AS payment_status

        FROM admin_schema.installments i

        LEFT JOIN admin_schema.payments p
          ON p.installment_id = i.id

        WHERE i.loan_id = $1

        GROUP BY i.id, i.amount
      )

      SELECT COUNT(*) AS total
      FROM installment_summary
      WHERE $2 = 'ALL'
         OR payment_status = $2`,

      [loanId, status]
    );

    const total = Number(countResult.rows[0].total);

    return res.status(200).json({
      message: "Payment history fetched successfully",

      filters: {
        loanId,
        status
      },

      pagination: {
        totalRecords: total,
        currentPage: page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1
      },

      payments: result.rows,
      status: true
    });

  } catch (error) {
    console.error("Payment history error:", error);

    return res.status(500).json({
      message: "Failed to fetch payment history",
      status: false
    });
  }
};




export const getAllPaymentHistory = async (
  req: Request,
  res: Response
) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const offset = (page - 1) * limit;

    const status = String(
      req.query.status || "ALL"
    ).toUpperCase();

    const search = String(
      req.query.search || ""
    ).trim();

    const allowedStatuses = [
      "ALL",
      "PAID",
      "PENDING",
      "PARTIAL"
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid status",
        status: false
      });
    }

    // Main payment history query
    const result = await pool.query(
      `WITH installment_summary AS (
        SELECT
          i.id AS installment_id,
          i.loan_id,
          i.installment_number,
          i.amount AS installment_amount,
          i.due_date,

          c.id AS customer_id,
          c.full_name AS customer_name,
          c.email AS customer_email,
          c.phone AS customer_phone,

          COALESCE(SUM(p.amount), 0) AS paid_amount,

          CASE
            WHEN COALESCE(SUM(p.amount), 0) = 0
              THEN 'PENDING'

            WHEN COALESCE(SUM(p.amount), 0) >= i.amount
              THEN 'PAID'

            ELSE 'PARTIAL'
          END AS payment_status,

          COALESCE(
            JSON_AGG(
              JSON_BUILD_OBJECT(
                'id', p.id,
                'amount', p.amount,
                'payment_date', p.payment_date,
                'reference', p.reference
              )
            ) FILTER (WHERE p.id IS NOT NULL),
            '[]'::json
          ) AS payments

        FROM admin_schema.installments i

        JOIN admin_schema.loans l
          ON l.id = i.loan_id

        JOIN admin_schema.customers c
          ON c.id = l.customer_id

        LEFT JOIN admin_schema.payments p
          ON p.installment_id = i.id

        GROUP BY
          i.id,
          i.loan_id,
          i.installment_number,
          i.amount,
          i.due_date,
          c.id,
          c.full_name,
          c.email,
          c.phone
      )

      SELECT *
      FROM installment_summary

      WHERE
        ($1 = 'ALL' OR payment_status = $1)

        AND (
          $2 = ''
          OR customer_name ILIKE '%' || $2 || '%'
          OR customer_email ILIKE '%' || $2 || '%'
          OR customer_phone ILIKE '%' || $2 || '%'
          OR loan_id::TEXT ILIKE '%' || $2 || '%'
          OR installment_id::TEXT ILIKE '%' || $2 || '%'
          OR installment_number::TEXT ILIKE '%' || $2 || '%'

          OR EXISTS (
            SELECT 1
            FROM jsonb_array_elements(
              payments::jsonb
            ) AS payment

            WHERE
              payment->>'reference' ILIKE '%' || $2 || '%'
              OR payment->>'id' ILIKE '%' || $2 || '%'
          )
        )

      ORDER BY due_date DESC, loan_id DESC

      LIMIT $3 OFFSET $4`,

      [status, search, limit, offset]
    );

    // Count query for pagination
    const countResult = await pool.query(
      `WITH installment_summary AS (
        SELECT
          i.id AS installment_id,
          i.loan_id,
          i.installment_number,
          i.amount,

          c.full_name AS customer_name,
          c.email AS customer_email,
          c.phone AS customer_phone,

          COALESCE(SUM(p.amount), 0) AS paid_amount,

          CASE
            WHEN COALESCE(SUM(p.amount), 0) = 0
              THEN 'PENDING'

            WHEN COALESCE(SUM(p.amount), 0) >= i.amount
              THEN 'PAID'

            ELSE 'PARTIAL'
          END AS payment_status,

          COALESCE(
            JSON_AGG(
              JSON_BUILD_OBJECT(
                'id', p.id,
                'reference', p.reference
              )
            ) FILTER (WHERE p.id IS NOT NULL),
            '[]'::json
          ) AS payments

        FROM admin_schema.installments i

        JOIN admin_schema.loans l
          ON l.id = i.loan_id

        JOIN admin_schema.customers c
          ON c.id = l.customer_id

        LEFT JOIN admin_schema.payments p
          ON p.installment_id = i.id

        GROUP BY
          i.id,
          i.loan_id,
          i.installment_number,
          i.amount,
          c.full_name,
          c.email,
          c.phone
      )

      SELECT COUNT(*) AS total
      FROM installment_summary

      WHERE
        ($1 = 'ALL' OR payment_status = $1)

        AND (
          $2 = ''
          OR customer_name ILIKE '%' || $2 || '%'
          OR customer_email ILIKE '%' || $2 || '%'
          OR customer_phone ILIKE '%' || $2 || '%'
          OR loan_id::TEXT ILIKE '%' || $2 || '%'
          OR installment_id::TEXT ILIKE '%' || $2 || '%'
          OR installment_number::TEXT ILIKE '%' || $2 || '%'

          OR EXISTS (
            SELECT 1
            FROM jsonb_array_elements(
              payments::jsonb
            ) AS payment

            WHERE
              payment->>'reference' ILIKE '%' || $2 || '%'
              OR payment->>'id' ILIKE '%' || $2 || '%'
          )
        )`,

      [status, search]
    );

    const total = Number(countResult.rows[0].total);

    return res.status(200).json({
      message: "All payment history fetched successfully",

      filters: {
        status,
        search
      },

      pagination: {
        totalRecords: total,
        currentPage: page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1
      },

      payments: result.rows,

      status: true
    });

  } catch (error) {
    console.error("All payment history error:", error);

    return res.status(500).json({
      message: "Failed to fetch payment history",
      status: false
    });
  }
};


// ==========================================
// 5. OUTSTANDING BALANCE
// ==========================================

export const getOutstandingBalance = async (
    req: Request,
    res: Response
) => {
    try {
        const loanId = Number(req.params.loanId);

        if (!Number.isInteger(loanId) || loanId <= 0) {
            return res.status(400).json({
                message: "Invalid loan ID"
            });
        }

        const result = await pool.query(
            `SELECT
                COALESCE(SUM(i.amount), 0) AS total_amount,

                COALESCE(
                    SUM(
                        CASE
                            WHEN i.status = 'paid'
                            THEN i.amount
                            ELSE 0
                        END
                    ), 0
                ) AS paid_amount,

                COALESCE(
                    SUM(
                        CASE
                            WHEN i.status = 'pending'
                            THEN i.amount
                            ELSE 0
                        END
                    ), 0
                ) AS outstanding_amount

             FROM admin_schema.installments i
             WHERE i.loan_id = $1`,
            [loanId]
        );

        return res.status(200).json({
            message: "Outstanding balance fetched successfully",
            balance: result.rows[0]
        });

    } catch (error) {
        console.error("Outstanding balance error:", error);

        return res.status(500).json({
            message: "Failed to calculate outstanding balance"
        });
    }
};
