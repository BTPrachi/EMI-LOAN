import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export const authMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication token required",
        status:false,
      });
    }

    const token = authHeader.split(" ")[1];

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET is missing");
    }

    const decoded = jwt.verify(token, secret);

    if (
      typeof decoded === "string" ||
      decoded.role !== "admin" ||
      typeof decoded.adminId !== "number"
    ) {
      return res.status(403).json({
        message: "Admin access only",
        status:false,
      });
    }

    next();

  } catch {
    return res.status(401).json({
      message: "Invalid or expired token",
      status:false,
    });
  }
};