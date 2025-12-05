import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import session from "express-session"; 
import userRoutes from "./routes/users.js";
import donationRoutes from "./routes/donations.js";
import User from "./models/User.js";
import Donation from "./models/Donation.js";
import twilio from "twilio";

dotenv.config();
const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function generateOTP() {
 
    return Math.floor(100000 + Math.random() * 900000).toString();
}

const app = express();
app.get("/index", (req,res) => {
  res.render("index");
});

//  Middleware 
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: "supersecretkey", // can change this to any random string
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Change to true if using HTTPS later
}));

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));

// ===== MongoDB Connection =====
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  dbName: "helpinghands", // ✅ Ensures correct database is used
})
.then(() => console.log("✅ Connected to MongoDB Atlas → helpinghands DB"))
.catch((err) => console.error("❌ MongoDB connection error:", err));

// ------------------------------------------------------------------
// Correctly defined the Money Target API route at the top level
// ------------------------------------------------------------------
app.get("/api/donations/total-amount", async (req, res) => {
    try {
        // Use MongoDB aggregation to sum the 'amount' field across all donations
        const result = await Donation.aggregate([
            {
                $group: {
                    _id: null, // Group all documents together
                    totalAmount: { $sum: "$amount" } // Sum the 'amount' field
                }
            }
        ]);
        
        // If results exist, send the totalAmount; otherwise, send 0
        const totalAmount = result.length > 0 ? result[0].totalAmount : 0;

        // Ensure the amount is returned as a number
        res.status(200).json({ total: totalAmount });
    } catch (err) {
        console.error("❌ Error fetching total donation amount:", err);
        res.status(500).json({ message: "Failed to fetch total donation amount." });
    }
});
// ------------------------------------------------------------------


// ===== API Routes (Middleware) =====
app.use("/api/users", userRoutes);
app.use("/api/donations", donationRoutes);

// ===== EJS Routes =====
app.get("/", (req, res) => res.redirect("index"));

app.get("/login", (req, res) =>
  res.render("login", { error: null, success: null, email: "" }) 
);

// 🟢 UPDATED REGISTER RENDER 🟢
app.get("/register", (req, res) =>
  res.render("register", {
    error: null,
    success: null,
    name: "",
    email: "",
    mobile: "", // ✅ NEW: added mobile
  })
);

// ===== Register (UPDATED) =====
app.post("/register", async (req, res) => {
  try {
    const { name, email, password, mobile } = req.body; // ✅ NEW: Added mobile

    if (!name || !email || !password || !mobile) { // ✅ Updated check
      return res.render("register", {
        error: "All fields are required",
        success: null,
        name,
        email,
        mobile, // ✅ Pass mobile back
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.render("register", {
        error: "User already exists. Try logging in.",
        success: null,
        name,
        email,
        mobile, // ✅ Pass mobile back
      });
    }

    const bcrypt = (await import("bcrypt")).default;
    const hashed = await bcrypt.hash(password, 10);

   // 🟢 Save unverified user
    const newUser = new User({ 
        name, 
        email, 
        password: hashed,
        mobile, 
        verified: false
    });
    await newUser.save();

    // 🟢 Send OTP via Twilio Verify
    try {
        // Send OTP using Twilio
        await twilioClient.verify.v2.services(process.env.TWILIO_SERVICE_SID)
            .verifications.create({ to: `+91${mobile}`, channel: "sms" });

        // ✅ Redirect to the verification page
        return res.redirect(`/verify?email=${encodeURIComponent(email)}`);
        
    } catch (error) {
        console.error("❌ Registration error:", error);

        // Handle Twilio's max send attempts error
        if (error.code === 60203) {
            // Note: If the user saves but Twilio fails, the user is created but unverified.
            return res.render("register", {
                error: "⚠️ Too many OTP requests. Please wait 10–15 minutes before trying again.",
                success: null,
                name: name,
                email: email,
                mobile: mobile,
            });
        } else {
            return res.render("register", {
                error: "❌ Failed to send OTP. Please try again later.",
                success: null,
                name: name,
                email: email,
                mobile: mobile,
            });
        }
    }
    
  } catch (err) {
    console.error("❌ Registration error:", err);
    res.render("register", {
      error: "Something went wrong. Try again.",
      success: null,
      name: "",
      email: "",
      mobile: "", // ✅ Added mobile
    });
  }
});

// ===== Login (UPDATED) =====
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.render("login", {
        error: "Email and password required",
        success: null,
        email,
      });

    const user = await User.findOne({ email });
    if (!user)
      return res.render("login", {
        error: "User not found",
        success: null,
        email,
      });
    
    // 🟢 NEW: Check for verification status 🟢
    if (!user.verified) {
        return res.redirect(`/verify?email=${encodeURIComponent(email)}`);
    }

    const bcrypt = (await import("bcrypt")).default;
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.render("login", {
        error: "Invalid credentials",
        success: null,
        email,
      });

    // ✅ Login success
   // Store user info in session
req.session.user = {
  id: user._id,
  name: user.name,
  email: user.email
};

// Redirect to donation page
res.redirect("/dona");

  } catch (err) {
    console.error("❌ Login error:", err);
    res.render("login", { error: "Internal error", success: null, email: "" });
  }
});

// 🟢 FIXED: OTP Verification Page (GET) 🟢
app.get("/verify", async (req, res) => {
  const { email } = req.query;

  // 🧩 If email is missing in query, redirect to register
  if (!email) {
    return res.redirect("/register");
  }

  try {
    const user = await User.findOne({ email });

    // 🧩 No user found → redirect to register with message
    if (!user) {
      return res.render("login", {
        error: "User not found. Please register first.",
        success: null,
        email: "",
      });
    }

    // 🧩 If already verified → no need to verify again
    if (user.verified) {
      return res.render("login", {
        success: "Account already verified. Please log in.",
        error: null,
        email,
      });
    }

    // 🧩 Safe mobile slicing (if mobile is missing or short)
    const mobileEnd =
      user.mobile && user.mobile.length >= 4
        ? user.mobile.slice(-4)
        : "****";

    // 🧩 Render the verification page
    return res.render("verify", {
      email,
      mobileEnd,
      error: null,
    });
  } catch (err) {
    console.error("❌ Verify GET error:", err);
    return res.render("login", {
      error: "Something went wrong. Please try again.",
      success: null,
      email: "",
    });
  }
});


// 🟢 NEW: OTP Verification (POST) 🟢
app.post("/verify", async (req, res) => {
    const { email, otp } = req.body;

    if (!email || !otp) {
        return res.render("verify", { 
            email, 
            mobileEnd: "****", 
            error: "OTP and Email required." 
        });
    }

    try {
        const user = await User.findOne({ email });

        if (!user) {
            return res.render("login", { error: "User not found. Please register.", success: null, email: "" });
        }
        
        // Re-calculate mobileEnd for rendering errors
        const mobileEnd = user.mobile.slice(-4);

        if (user.verified) {
            return res.render("login", { success: "Account already verified. Please log in.", error: null, email });
        }

        // 1. Check if OTP matches AND 2. Check if OTP has expired
      const result = await twilioClient.verify.v2.services(process.env.TWILIO_SERVICE_SID)
  .verificationChecks.create({
    to: `+91${user.mobile}`,
    code: otp
  });

console.log("Verification result:", result.status);

if (result.status !== "approved") {
  return res.render("verify", { 
    email, 
    mobileEnd: user.mobile.slice(-4), 
    error: "Invalid or expired OTP. Please try again." 
  });
}

        
        // OTP is correct and not expired: Verify the user
        user.verified = true;
        // user.otp = undefined; // Not needed as Twilio handles expiration
        await user.save();

        // Verification success! Redirect to login.
        return res.render("login", {
            success: "Mobile successfully verified! You can now log in.",
            error: null,
            email: email, 
        });

    } catch (err) {
        console.error("❌ OTP verification error:", err);
        res.render("verify", { 
            email, 
            mobileEnd: "****", 
            error: "Internal error during verification." 
        });
    }
});


// ===== Donation Page (GET) =====
app.get("/dona", (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }

  const user = req.session.user;
  res.render("dona", { user, error: null, success: null });
});

// ===== Donation Submission (POST) - ✅ CORRECTED ROUTE (Sends 200 OK) =====
app.post("/dona", async (req, res) => {
    try {
        const { userId, amount, receiverName } = req.body;
        
        // Basic validation
        if (!userId || !amount || amount < 1) { 
            return res.status(400).json({ message: "Invalid donation data." });
        }

        // Save the donation in DB
        const donation = new Donation({ 
            user: userId, 
            amount, 
            receiverName: receiverName || "Anonymous Donor" 
        });
        await donation.save();

        // CRITICAL: Send 200 OK status to the frontend for redirection
        return res.status(200).json({ message: "Donation processed successfully." });
        
    } catch (err) {
        console.error("❌ Donation API error:", err);
        return res.status(500).json({ message: "Unable to process donation due to a server error." });
    }
});

// ===== Thank You Page =====
app.get("/thankyou", (req, res) => {
  res.render("thankyou"); // renders thankyou.ejs
});

// 🩵 TEMPORARY FIX for old users (run once)
app.get("/fix-old-users", async (req, res) => {
  try {
    const result = await User.updateMany(
      { verified: { $exists: false } },      // users without the "verified" field
      { $set: { verified: true } }           // mark them verified
    );
    res.send(`✅ Updated ${result.modifiedCount} users as verified.`);
  } catch (err) {
    console.error("Fix route error:", err);
    res.status(500).send("❌ Error fixing users.");
  }
});

app.get("/logout", (req, res) => {
  req.session.destroy(err => {
    if (err) console.error("Logout error:", err);
    res.redirect("/login");
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`🚀 Server running at http://localhost:${PORT}`)
);