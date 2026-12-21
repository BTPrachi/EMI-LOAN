
import {
  Request,
  Response,
  NextFunction
} from "express";

import jwt from "jsonwebtoken";
import { pool } from "../config/db";

interface AuthRequest extends Request {
  adminId?: number;
}

// ADMIN AUTHENTICATION
export const adminAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        message: "Token required",
        status: false,
      });
      return;
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      res.status(401).json({
        message: "Invalid token",
        status: false,
      });
      return;
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET missing");
    }

    const decoded = jwt.verify(token, secret) as {
      adminId: number;
      role: string;
    };

    if (!decoded.adminId || decoded.role !== "admin") {
      res.status(401).json({
        message: "Invalid token",
        status: false,
      });
      return;
    }

    const result = await pool.query(
      `SELECT id, is_superadmin
       FROM admin_schema.admins
       WHERE id = $1`,
      [decoded.adminId]
    );

    if (result.rows.length === 0) {
      res.status(401).json({
        message: "Admin not found",
        status: false,
      });
      return;
    }

    req.adminId = decoded.adminId;

    next();

  } catch (error) {
    console.error("Admin auth error:", error);

    res.status(401).json({
      message: "Invalid or expired token",
      status: false,
    });
  }
};


// SUPERADMIN AUTHORIZATION
export const superAdminOnly = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.adminId) {
      res.status(401).json({
        message: "Unauthorized",
        status: false,
      });
      return;
    }

    const result = await pool.query(
      `SELECT is_superadmin
       FROM admin_schema.admins
       WHERE id = $1`,
      [req.adminId]
    );

    if (result.rows.length === 0) {
      res.status(401).json({
        message: "Admin not found",
        status: false,
      });
      return;
    }

    if (result.rows[0].is_superadmin !== true) {
      res.status(403).json({
        message: "Only Superadmin can add members",
        status: false,
      });
      return;
    }

    next();

  } catch (error) {
    console.error("Superadmin middleware error:", error);

    res.status(500).json({
      message: "Internal server error",
      status: false,
    });
  }
};
