import express from "express";
import {
  getLoginPage,
  getRegisterPage,
  registerUser,
  loginUser
} from "../controllers/authController.js";

const router = express.Router();

router.get("/", getLoginPage);
router.get("/login", getLoginPage);
router.get("/register", getRegisterPage);
router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/dona", (req, res) => res.render("dona"));

export default router;
