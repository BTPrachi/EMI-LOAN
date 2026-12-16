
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
export const getCustomers = async (
  req: Request,
  res: Response
) => {
  try {
    const result = await pool.query(
      `SELECT * FROM admin_schema.customers
       ORDER BY created_at DESC`
    );

    return res.status(200).json({
      message: "Customers fetched successfully",
      total: result.rows.length,
      customers: result.rows,
    });

  } catch (error) {
    console.error("Get customers error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};


// GET CUSTOMER BY ID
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

    const result = await pool.query(
      `SELECT * FROM admin_schema.customers
       WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Customer not found",
      });
    }

    return res.status(200).json({
      customer: result.rows[0],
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
