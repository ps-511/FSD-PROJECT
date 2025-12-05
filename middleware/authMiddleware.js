// backend/middleware/authMiddleware.js

import jwt from "jsonwebtoken";
import User from "../models/User.js"; 

/**
 * Middleware function to verify JWT token from the Authorization header 
 * and attach the user object (without password) to the request (req.user).
 */
const verifyToken = async (req, res, next) => {
  // 1. Get the Authorization header
  const authHeader = req.headers.authorization;

  // 2. Check for existence and 'Bearer ' format
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ msg: "Authentication failed. No token provided or invalid format." });
  }

  // 3. Extract the token
  const token = authHeader.split(" ")[1];

  try {
    // 4. Verify the token using the secret key
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // 5. Find the user based on the decoded ID
    // We use .select("-password") to ensure the password hash isn't passed along
    req.user = await User.findById(decoded.id).select("-password");
    
    // If no user is found for the ID, it's also unauthorized
    if (!req.user) {
        return res.status(401).json({ msg: "Authentication failed. User not found." });
    }

    // 6. Token is valid and user exists, move to the next handler
    next();
  } catch (err) {
    // If jwt.verify fails (expired, invalid signature, etc.)
    return res.status(401).json({ msg: "Token is invalid or expired." });
  }
};

// Use a Named Export for clear, non-default functionality
export { verifyToken };