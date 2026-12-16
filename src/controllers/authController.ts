import { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt, { SignOptions } from "jsonwebtoken";
import { pool } from "../config/db";

export const adminLogin = async (
  req: Request,
  res: Response
) => {
  try {
    const { email, password } = req.body;
    console.log(email,password);
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required",
        status:false,
      });
    }

    const result = await pool.query(
      `SELECT id, email, password
       FROM admin_schema.admins
       WHERE email = $1`,
      [email.trim().toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: "Invalid email or password",
        status: false,
      });
    }

    const admin = result.rows[0];

    const isValidPassword = await bcrypt.compare(
      password,
      admin.password
    );

    if (!isValidPassword) {
      return res.status(401).json({
        message: "Invalid email or password",
        status:false,
      });
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET is missing");
    }

    const token = jwt.sign(
      {
        adminId: admin.id,
        role: "admin",
      },
      secret,
      {
        expiresIn: (process.env.JWT_EXPIRES_IN || "1d") as SignOptions["expiresIn"],
      }
    );

    return res.status(200).json({
      message: "Admin login successful",
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        role: "admin",
      },
      status:true,
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Internal server error",
      status:false,
    });
  }
};