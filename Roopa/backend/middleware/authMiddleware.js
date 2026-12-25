const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Middleware to protect private routes using a JWT token
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // 1. Check that the Authorization header exists and starts with "Bearer "
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Access denied. No token provided.",
      });
    }

    // 2. Extract the token string after "Bearer "
    const token = authHeader.split(" ")[1];
    if (!token) {
      return res.status(401).json({
        message: "Access denied. Token is missing.",
      });
    }

    // 3. Verify the token using JWT_SECRET from .env
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 4. Find the user in MongoDB and exclude password & OTP secrets for safety
    const user = await User.findById(decoded.userId).select(
      "-passwordHash -resetOtpHash -resetOtpExpiresAt -resetOtpAttempts -resetOtpVerified"
    );
    if (!user) {
      return res.status(401).json({
        message: "User not found. Token is invalid.",
      });
    }

    // 5. Attach the logged-in user to req so controllers can access req.user
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token.",
    });
  }
};

module.exports = protect;
