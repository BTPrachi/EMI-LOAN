
import { Request, Response } from "express";
import { pool } from "../config/db";

// ADD CUSTOMER
export const addCustomer = async (
  req: Request,
  res: Response
) => {
  try {
    const {
      full_name,
      email,
      phone,
      address,
      monthly_income,
      employment_type,
    } = req.body;

    if (
      typeof full_name !== "string" ||
      typeof email !== "string" ||
      typeof phone !== "string" ||
      typeof address !== "string" ||
      typeof employment_type !== "string" ||
      monthly_income === undefined ||
      !full_name.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !address.trim() ||
      !employment_type.trim()
    ) {
      return res.status(400).json({
        message: "All customer fields are required",
      });
    }

    const income = Number(monthly_income);

    if (!Number.isFinite(income) || income < 0) {
      return res.status(400).json({
        message: "Monthly income must be a valid non-negative number",
      });
    }

    const result = await pool.query(
      `INSERT INTO admin_schema.customers
       (full_name, email, phone, address, monthly_income, employment_type)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        full_name.trim(),
        email.trim().toLowerCase(),
        phone.trim(),
        address.trim(),
        income,
        employment_type.trim(),
      ]
    );

    return res.status(201).json({
      message: "Customer added successfully",
      customer: result.rows[0],
    });

  } catch (error: any) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "Customer email already exists",
      });
    }

    console.error("Add customer error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};


// GET ALL CUSTOMERS
// export const getCustomers = async (
//   req: Request,
//   res: Response
// ) => {
//   try {
//     const result = await pool.query(
//       `SELECT * FROM admin_schema.customers
//        ORDER BY created_at DESC`
//     );

//     return res.status(200).json({
//       message: "Customers fetched successfully",
//       total: result.rows.length,
//       customers: result.rows,
//     });

//   } catch (error) {
//     console.error("Get customers error:", error);

//     return res.status(500).json({
//       message: "Internal server error",
//     });
//   }
// };


export const getCustomers = async (
  req: Request,
  res: Response
) => {
  try {
    // Pagination
    const page = Math.max(1, Number(req.query.page) || 1);

    const limit = Math.min(
      100,
      Math.max(1, Number(req.query.limit) || 10)
    );

    const offset = (page - 1) * limit;

    // Search
    const search = String(
      req.query.search || ""
    ).trim();

    // Fetch customers
    const result = await pool.query(
      `SELECT *
       FROM admin_schema.customers

       WHERE
         (
           $1 = ''
           OR full_name ILIKE '%' || $1 || '%'
           OR email ILIKE '%' || $1 || '%'
           OR phone ILIKE '%' || $1 || '%'
           OR address ILIKE '%' || $1 || '%'
           OR employment_type ILIKE '%' || $1 || '%'
           OR id::TEXT ILIKE '%' || $1 || '%'
         )

       ORDER BY created_at DESC

       LIMIT $2 OFFSET $3`,
      [search, limit, offset]
    );

    // Total records count
    const countResult = await pool.query(
      `SELECT COUNT(*) AS total
       FROM admin_schema.customers

       WHERE
         (
           $1 = ''
           OR full_name ILIKE '%' || $1 || '%'
           OR email ILIKE '%' || $1 || '%'
           OR phone ILIKE '%' || $1 || '%'
           OR address ILIKE '%' || $1 || '%'
           OR employment_type ILIKE '%' || $1 || '%'
           OR id::TEXT ILIKE '%' || $1 || '%'
         )`,
      [search]
    );

    const total = Number(countResult.rows[0].total);

    return res.status(200).json({
      message: "Customers fetched successfully",

      filters: {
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

      customers: result.rows,
      status: true
    });

  } catch (error) {
    console.error("Get customers error:", error);

    return res.status(500).json({
      message: "Internal server error",
      status: false
    });
  }
};



export const getCustomerById = async (
  req: Request,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid customer ID",
      });
    }

    // Get customer
    const result = await pool.query(
      `SELECT *
       FROM admin_schema.customers
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    // Get individual loans
    const loans = await pool.query(
      `SELECT
          l.id,
          l.principal_amount,
          l.flat_interest_rate,
          l.tenure_months,
          l.interest_amount,
          l.total_repayment,
          l.monthly_emi,
          l.status,
          l.disbursed_at,
          l.created_at,

          COALESCE(
            SUM(CASE WHEN i.status = 'paid'
                THEN i.amount ELSE 0 END), 0
          ) AS total_paid,

          COALESCE(
            SUM(CASE WHEN i.status != 'paid'
                THEN i.amount ELSE 0 END), 0
          ) AS outstanding_amount

       FROM admin_schema.loans l
       LEFT JOIN admin_schema.installments i
         ON i.loan_id = l.id

       WHERE l.customer_id = $1

       GROUP BY l.id
       ORDER BY l.created_at DESC`,
      [id]
    );

    // Loan summary
    const summary = await pool.query(
      `SELECT
          COUNT(*)::integer AS total_loans,
          COALESCE(SUM(principal_amount), 0) AS total_principal,
          COALESCE(SUM(interest_amount), 0) AS total_interest,
          COALESCE(SUM(total_repayment), 0) AS total_repayment
       FROM admin_schema.loans
       WHERE customer_id = $1`,
      [id]
    );

    return res.status(200).json({
      customer: result.rows[0],

      loans: loans.rows,

      loan_summary: summary.rows[0],
    });

  } catch (error) {
    console.error("Get customer error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};




// UPDATE CUSTOMER
export const updateCustomer = async (
  req: Request,
  res: Response
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: "Invalid customer ID",
      });
    }

    const {
      full_name,
      email,
      phone,
      address,
      monthly_income,
      employment_type,
    } = req.body;

    if (
      typeof full_name !== "string" ||
      typeof email !== "string" ||
      typeof phone !== "string" ||
      typeof address !== "string" ||
      typeof employment_type !== "string" ||
      monthly_income === undefined ||
      !full_name.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !address.trim() ||
      !employment_type.trim()
    ) {
      return res.status(400).json({
        message: "All customer fields are required",
      });
    }

    const income = Number(monthly_income);

    if (!Number.isFinite(income) || income < 0) {
      return res.status(400).json({
        message: "Invalid monthly income",
      });
    }

    const result = await pool.query(
      `UPDATE admin_schema.customers
       SET full_name = $1,
           email = $2,
           phone = $3,
           address = $4,
           monthly_income = $5,
           employment_type = $6,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING *`,
      [
        full_name.trim(),
        email.trim().toLowerCase(),
        phone.trim(),
        address.trim(),
        income,
        employment_type.trim(),
        id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    return res.status(200).json({
      message: "Customer updated successfully",
      customer: result.rows[0],
    });

  } catch (error: any) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "Email already belongs to another customer",
      });
    }

    console.error("Update customer error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
