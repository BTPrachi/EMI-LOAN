
import express from "express";
import cors from "cors";

import authRoutes from "./routes/authRoutes";
import customerRoutes from "./routes/customerRoutes";
import loanRoutes from "./routes/loanRoutes";
import repaymentRoutes from "./routes/repayment.routes";
import dashboardRoutess from "./routes/dashboardRoutes";
const app = express();

app.use(cors({
    origin: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
}));

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        message: "Admin API is running",
    });
});
app.use("/api/auth", authRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/loans", loanRoutes);
app.use("/api/repayments", repaymentRoutes);
app.use("/api/dashboard",dashboardRoutess);
export default app;
