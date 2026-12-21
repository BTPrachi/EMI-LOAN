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

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required",
        status: false,
      });
    }

    const result = await pool.query(
      `SELECT id, email, password, is_superadmin
       FROM admin_schema.admins
       WHERE LOWER(email) = $1`,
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
        status: false,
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
      message: "Login successful",
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        role: admin.is_superadmin ? "superadmin" : "admin",
        is_superadmin: admin.is_superadmin,
      },
      status: true,
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Internal server error",
      status: false,
    });
  }
};



export const changePassword = async (
  req: Request & { adminId?: number },
  res: Response
) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!req.adminId) {
      return res.status(401).json({
        message: "Unauthorized",
        status: false,
      });
    }

    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      typeof confirmPassword !== "string" ||
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      return res.status(400).json({
        message: "All password fields are required",
        status: false,
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: "New password and confirm password do not match",
        status: false,
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters",
        status: false,
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        message: "New password must be different",
        status: false,
      });
    }

    const result = await pool.query(
      `SELECT password FROM admin_schema.admins WHERE id = $1`,
      [req.adminId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Admin not found",
        status: false,
      });
    }

    const isValid = await bcrypt.compare(
      currentPassword,
      result.rows[0].password
    );

    if (!isValid) {
      return res.status(401).json({
        message: "Invalid current password",
        status: false,
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await pool.query(
      `UPDATE admin_schema.admins
       SET password = $1
       WHERE id = $2`,
      [hashedPassword, req.adminId]
    );

    return res.status(200).json({
      message: "Password changed successfully",
      status: true,
    });

  } catch (error) {
    console.error("Change password error:", error);

    return res.status(500).json({
      message: "Internal server error",
      status: false,
    });
  }
};

export const addMember = async (
  req: Request & { adminId?: number },
  res: Response
) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required",
        status: false,
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters",
        status: false,
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await pool.query(
      `SELECT id
   FROM admin_schema.admins
   WHERE LOWER(email) = $1`,
  [normalizedEmail]
    );
  
    
    if (existing.rows.length > 0) {
      return res.status(409).json({
        message: "Email already exists",
        status: false,
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO admin_schema.admins
       (email, password, is_superadmin)
       VALUES ($1, $2, FALSE)
       RETURNING id, email, is_superadmin`,
      [normalizedEmail, hashedPassword]
    ); 

    return res.status(201).json({
      message: "Member added successfully",
      admin: result.rows[0],
      status: true,
    });

  } catch (error: any) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "Email already exists",
        status: false,
      });
    }

    console.error("Add member error:", error);

    return res.status(500).json({
      message: "Internal server error",
      status: false,
    });
  }
};


export const getAllMembers = async (
  req: Request,
  res: Response
) => {
  try {
    const result = await pool.query(
      `SELECT id, email, is_superadmin
       FROM admin_schema.admins
       WHERE is_superadmin = FALSE
       ORDER BY id DESC`
    );

    return res.status(200).json({
      message: "Members fetched successfully",
      totalMembers: result.rows.length,
      members: result.rows,
      status: true,
    });

  } catch (error) {
    console.error("Get members error:", error);

    return res.status(500).json({
      message: "Internal server error",
      status: false,
    });
  }
};




export const deleteMember = async (
  req: Request & { adminId?: number },
  res: Response
) => {
  try {
    const memberId = Number(req.params.id);

    if (!Number.isInteger(memberId) || memberId <= 0) {
      return res.status(400).json({
        message: "Valid member ID is required",
        status: false,
      });
    }

    // Prevent Superadmin from deleting their own account
    if (memberId === req.adminId) {
      return res.status(400).json({
        message: "You cannot delete your own account",
        status: false,
      });
    }

    // Check whether member exists
    const result = await pool.query(
      `SELECT id, email, is_superadmin
       FROM admin_schema.admins
       WHERE id = $1`,
      [memberId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Member not found",
        status: false,
      });
    }

    // Never allow deletion of another Superadmin
    if (result.rows[0].is_superadmin === true) {
      return res.status(403).json({
        message: "Superadmin account cannot be deleted",
        status: false,
      });
    }

    await pool.query(
      `DELETE FROM admin_schema.admins
       WHERE id = $1`,
      [memberId]
    );

    return res.status(200).json({
      message: "Member deleted successfully",
      deletedMember: {
        id: result.rows[0].id,
        email: result.rows[0].email,
      },
      status: true,
    });

  } catch (error) {
    console.error("Delete member error:", error);

    return res.status(500).json({
      message: "Internal server error",
      status: false,
    });
  }
};
