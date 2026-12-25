const express = require("express");
const {
  registerUser,
  loginUser,
  getCurrentUser,
  forgotPassword,
  verifyOtp,
  resetPassword,
} = require("../controllers/authController");
const protect = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

// Limit login attempts per IP to slow down credential guessing
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: "Too many login attempts. Please try again in 15 minutes.",
});

// Limit OTP requests to 10 attempts per 15 minutes per IP
const forgotPasswordLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: "Too many OTP requests. Please try again in 15 minutes.",
});

// Limit OTP verification requests per IP to slow down brute-force attempts
const verifyOtpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
  message: "Too many verification attempts. Please try again in 15 minutes.",
});

// Limit password reset submissions per IP
const resetPasswordLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  message: "Too many password reset attempts. Please try again in 15 minutes.",
});

// Register a new student: POST /api/auth/register
router.post("/register", registerUser);

// Log in an existing student: POST /api/auth/login
router.post("/login", loginLimiter, loginUser);

// Request a 6-digit password reset OTP: POST /api/auth/forgot-password
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);

// Verify the 6-digit OTP: POST /api/auth/verify-otp
router.post("/verify-otp", verifyOtpLimiter, verifyOtp);

// Save a new password after OTP verification: POST /api/auth/reset-password
router.post("/reset-password", resetPasswordLimiter, resetPassword);

// Get logged-in student (Protected): GET /api/auth/me
router.get("/me", protect, getCurrentUser);

module.exports = router;
