
import { Router } from "express";

import {
  createLoan,
  getLoans,
  getLoanById,
  approveLoan,
  rejectLoan,
  disburseLoan,
} from "../controllers/loanController";

import { authMiddleware } from "../middleware/authMiddleware";

import { closeLoan } from "../controllers/loanController";

const router = Router();

// Protect all loan APIs
router.use(authMiddleware);

// Create loan
router.post("/", createLoan);

// Get all loans
router.get("/", getLoans);

// Get loan by ID
router.get("/:id", getLoanById);

// Approve loan
router.patch("/approve", approveLoan);

// Reject loan
router.patch("/reject", rejectLoan);

// Disburse loan and generate EMI schedule
router.patch("/disburse", disburseLoan);

router.put("/close/:loanId", closeLoan);

export default router;
