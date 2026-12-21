
import { Router } from "express";
import {
    generateRepaymentSchedule,
    getRepaymentSchedule,
    recordPayment,
    getPaymentHistory,
    getOutstandingBalance,
    getAllRepaymentSchedules,
     getAllPaymentHistory
} from "../controllers/repayment.controller";

const router = Router();

router.post("/pay/:installmentId", recordPayment);

router.get("/schedule/:loanId", getRepaymentSchedule);

router.post("/schedule/:loanId", generateRepaymentSchedule);

router.get("/history/:loanId", getPaymentHistory);

router.get("/balance/:loanId", getOutstandingBalance);

router.get("/all-schedules", getAllRepaymentSchedules);
router.get(
  "/history",
  getAllPaymentHistory
);

export default router;