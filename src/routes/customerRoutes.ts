
import { Router } from "express";

import {
  addCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
} from "../controllers/customerController";

import { authMiddleware } from "../middleware/authMiddleware";

const router = Router();

// All customer routes require admin authentication
router.use(authMiddleware);

// Add customer
router.post("/", addCustomer);

// Get all customers
router.get("/", getCustomers);

// Get customer by ID
router.get("/:id", getCustomerById);

// Update customer
router.put("/:id", updateCustomer);

export default router;
