import { Router } from "express";
import { adminLogin } from "../controllers/authController";
import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

router.post("/login", adminLogin);

router.get("/dashboard", authMiddleware, (req, res) => {
  res.status(200).json({
    message: "Welcome Admin!",
  });
});

export default router;