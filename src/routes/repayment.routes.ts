// import express from "express";

// import {
//     generateRepaymentSchedule,
//     getRepaymentSchedule,
//     recordPayment,
//     getPaymentHistory,
//     getOutstandingBalance
// } from "../controllers/repayment.controller";

// const router = express.Router();

// router.post(
//     "/loans/:loanId/generate-schedule",
//     generateRepaymentSchedule
// );

// router.get(
//     "/loans/:loanId/installments",
//     getRepaymentSchedule
// );

// router.post("/pay/:installmentId", recordPayment);

// router.get(
//     "/loans/:loanId/payments",
//     getPaymentHistory
// );

// router.get(
//     "/loans/:loanId/outstanding",
//     getOutstandingBalance
// );

// export default router;

import { Router } from "express";
import {
    generateRepaymentSchedule,
    getRepaymentSchedule,
    recordPayment,
    getPaymentHistory,
    getOutstandingBalance,
    getAllRepaymentSchedules
} from "../controllers/repayment.controller";

const router = Router();

router.post("/pay/:installmentId", recordPayment);

router.get("/schedule/:loanId", getRepaymentSchedule);

router.post("/schedule/:loanId", generateRepaymentSchedule);

router.get("/history/:loanId", getPaymentHistory);

router.get("/balance/:loanId", getOutstandingBalance);

router.get("/all-schedules", getAllRepaymentSchedules);

export default router;