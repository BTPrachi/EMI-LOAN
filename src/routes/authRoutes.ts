

// export default router;
import { Router } from "express";

import {
  adminLogin,
  changePassword,
  addMember,
  deleteMember,
  getAllMembers
} from "../controllers/authController";

import {
  adminAuth,
  superAdminOnly,
} from "../middleware/adminAuth";

const router = Router();

router.post("/login", adminLogin);

router.put(
  "/change-password",
  adminAuth,
  changePassword
);

router.post(
  "/add-member",
  adminAuth,
  superAdminOnly,
  addMember
);

// GET ALL MEMBERS - SUPERADMIN ONLY
router.get(
  "/members",
  adminAuth,
  superAdminOnly,
  getAllMembers
);

router.delete(
  "/delete-member/:id",
  adminAuth,
  superAdminOnly,
  deleteMember
);

export default router;