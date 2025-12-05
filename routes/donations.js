// backend/routes/donations.js
import express from "express";
import { addDonation, getAllDonations, getSummary } from "../controllers/donationController.js";

const router = express.Router();

// Add a donation (EJS form)
router.post("/donate", addDonation);

// Get all donations (API)
router.get("/", getAllDonations);

// Get summary of donations for a user (EJS)
router.get("/summary", getSummary);

export default router;
