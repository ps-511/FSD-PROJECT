// backend/controllers/donationController.js
import Donation from "../models/Donation.js";
import User from "../models/User.js";

// Add a donation (for EJS form)
export const addDonation = async (req, res) => {
  try {
    const { userId, amount } = req.body;

    if (!userId || !amount) {
      return res.render("dona", { message: "Please fill in all fields before donating." });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.render("dona", { message: "User not found." });
    }

    const newDonation = new Donation({
      user: user._id,
      amount,
    });

    await newDonation.save();

    res.render("dona", {
      user,
      message: "🎉 Thank you for your generous donation!",
    });
  } catch (error) {
    console.error("Donation error:", error);
    res.render("dona", { message: "Error while donating. Please try again." });
  }
};

// Get all donations (for API/Postman)
export const getAllDonations = async (req, res) => {
  try {
    const donations = await Donation.find().populate("user", "name email");
    res.status(200).json(donations);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching donations." });
  }
};

// Get donation summary for a user
export const getSummary = async (req, res) => {
  try {
    const userId = req.query.userId;
    if (!userId) return res.status(400).send("userId is required");

    const donations = await Donation.find({ user: userId });
    const totalDonations = donations.reduce((sum, d) => sum + d.amount, 0);

    res.render("donationSummary", {
      donations,
      totalDonations,
      amount: donations[donations.length - 1]?.amount || 0,
    });
  } catch (error) {
    console.error(error);
    res.status(500).send("Server error");
  }
};
