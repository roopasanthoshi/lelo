const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { sendOtpEmail } = require("../config/email");

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const MAX_OTP_ATTEMPTS = 5;

// Generate a cryptographically secure random 6-digit OTP
const generateOtp = () =>
  crypto.randomInt(0, 1000000).toString().padStart(6, "0");

// Hash the OTP together with the student's email before storing in MongoDB
const hashOtp = (email, otp) =>
  crypto.createHash("sha256").update(`${email}:${otp}`).digest("hex");

// Constant-time hash comparison to prevent timing leaks
const hashesMatch = (hashA, hashB) => {
  if (!hashA || !hashB || hashA.length !== hashB.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(hashA, "hex"),
    Buffer.from(hashB, "hex")
  );
};

// Helper to clear all OTP fields on a user document
const clearResetOtp = (user) => {
  user.resetOtpHash = null;
  user.resetOtpExpiresAt = null;
  user.resetOtpAttempts = 0;
  user.resetOtpVerified = false;
};

// POST /api/auth/register
// Creates a new student account with strict validation and a hashed password
const registerUser = async (req, res) => {
  try {
    const { name, email, mobileNumber, password } = req.body;

    // 1. Check that required fields were sent (mobileNumber is optional at signup; collected during onboarding if omitted)
    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Please provide name, email, and password.",
      });
    }

    // 2. Validate Full Name (letters and spaces only)
    const cleanName = User.cleanAndValidateName(name);
    if (!cleanName) {
      return res.status(400).json({
        message: "Full name must contain only letters and spaces.",
      });
    }

    // 3. Validate Email format (trimmed & lowercased)
    const cleanEmail = User.cleanAndValidateEmail(email);
    if (!cleanEmail) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    // 4. Validate 10-digit Indian Mobile Number (+91) when provided
    let normalizedMobile;
    if (mobileNumber !== undefined && String(mobileNumber).trim() !== "") {
      normalizedMobile = User.normalizeIndianMobile(mobileNumber);
      if (!normalizedMobile) {
        return res.status(400).json({
          message: "Mobile number must be a valid 10-digit Indian number.",
        });
      }
    }

    // 5. Validate Password complexity
    if (!User.isStrongPassword(password)) {
      return res.status(400).json({
        message:
          "Password must be at least 8 characters and contain an uppercase letter, lowercase letter, number and special character.",
      });
    }

    // 6. Check if a student with this email already exists
    const existingEmailUser = await User.findOne({ email: cleanEmail });
    if (existingEmailUser) {
      return res.status(400).json({
        message: "This email is already registered.",
      });
    }

    // 7. Check if a student with this mobile number already exists
    if (normalizedMobile) {
      const existingMobileUser = await User.findOne({
        mobileNumber: normalizedMobile,
      });
      if (existingMobileUser) {
        return res.status(400).json({
          message: "This mobile number is already registered.",
        });
      }
    }

    // 8. Hash the password before saving (never store plain-text passwords)
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // 9. Save the new user in MongoDB
    const newUserData = {
      name: cleanName,
      email: cleanEmail,
      passwordHash,
    };
    if (normalizedMobile) {
      newUserData.mobileNumber = normalizedMobile;
    }
    const newUser = await User.create(newUserData);

    // 10. Send back a clean response (never send back passwordHash)
    return res.status(201).json({
      message: "Student registered successfully!",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        mobileNumber: newUser.mobileNumber || "",
        createdAt: newUser.createdAt,
      },
    });
  } catch (error) {
    // Handle MongoDB duplicate-key errors gracefully
    if (error.code === 11000) {
      if (error.keyPattern?.mobileNumber) {
        return res.status(400).json({
          message: "This mobile number is already registered.",
        });
      }
      return res.status(400).json({
        message: "This email is already registered.",
      });
    }

    // Handle Mongoose schema validation errors
    if (error.name === "ValidationError") {
      const firstError = Object.values(error.errors)[0]?.message;
      return res.status(400).json({
        message: firstError || "Please check your registration details.",
      });
    }

    console.error("Register error:", error.message);
    return res.status(500).json({
      message: "Server error during registration.",
    });
  }
};

// POST /api/auth/login
// Verifies student email + password and returns a JWT token
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Check that email and password were sent
    if (!email || !password) {
      return res.status(400).json({
        message: "Please provide both email and password.",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 2. Look up the user in MongoDB by email
    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // 3. Compare the entered password with the stored bcrypt hash
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    // 4. Create a signed JWT token containing the user's MongoDB ID
    const token = jwt.sign(
      { userId: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // 5. Return the token and basic user details
    return res.status(200).json({
      message: "Login successful!",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber || "",
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      message: "Server error during login.",
    });
  }
};

// GET /api/auth/me (Protected)
// Returns the currently logged-in student's basic info
const getCurrentUser = async (req, res) => {
  return res.status(200).json({
    message: "Protected route accessed successfully!",
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      mobileNumber: req.user.mobileNumber || "",
      createdAt: req.user.createdAt,
    },
  });
};

// POST /api/auth/forgot-password
// Generates a random 6-digit OTP, stores its hash with a 5-minute expiry, and emails it via Brevo HTTPS API
const forgotPassword = async (req, res) => {
  try {
    const cleanEmail = User.cleanAndValidateEmail(req.body?.email);
    if (!cleanEmail) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({
        message:
          "This email is not registered with LeLo. Please check your email address or create an account.",
      });
    }

    const otp = generateOtp();
    user.resetOtpHash = hashOtp(cleanEmail, otp);
    user.resetOtpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
    user.resetOtpAttempts = 0;
    user.resetOtpVerified = false;
    await user.save();

    try {
      console.log(
        `[Auth] Forgot password OTP requested for registered email: ${user.email}`
      );
      await sendOtpEmail({
        toEmail: user.email,
        userName: user.name,
        otp,
      });
      console.log(
        `[Auth] Forgot password OTP email accepted by Brevo API for: ${user.email}`
      );
    } catch (emailError) {
      clearResetOtp(user);
      await user.save();

      console.error(
        `[Auth] Forgot password OTP email error (to=${user.email}, code=${emailError.code || "UNKNOWN"}):`,
        emailError.message
      );
      return res.status(500).json({
        message: "Unable to send OTP email right now. Please try again later.",
      });
    }

    return res.status(200).json({
      message: "A 6-digit OTP has been sent to your registered email address.",
    });
  } catch (error) {
    console.error("Forgot password error:", error.message);
    return res.status(500).json({
      message: "Server error while processing OTP request.",
    });
  }
};

// POST /api/auth/verify-otp
// Verifies the 6-digit OTP, tracks failed attempts, and unlocks password reset
const verifyOtp = async (req, res) => {
  try {
    const cleanEmail = User.cleanAndValidateEmail(req.body?.email);
    const otp = String(req.body?.otp || "").trim();

    if (!cleanEmail || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: "Please enter a valid email and 6-digit OTP.",
      });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
      return res.status(400).json({
        message: "Invalid or expired OTP.",
      });
    }

    if (user.resetOtpExpiresAt <= new Date()) {
      clearResetOtp(user);
      await user.save();
      return res.status(400).json({
        message: "OTP has expired. Please request a new one.",
      });
    }

    if (user.resetOtpAttempts >= MAX_OTP_ATTEMPTS) {
      clearResetOtp(user);
      await user.save();
      return res.status(429).json({
        message: "Too many incorrect OTP attempts. Please request a new OTP.",
      });
    }

    const incomingHash = hashOtp(cleanEmail, otp);
    if (!hashesMatch(incomingHash, user.resetOtpHash)) {
      user.resetOtpAttempts += 1;

      if (user.resetOtpAttempts >= MAX_OTP_ATTEMPTS) {
        clearResetOtp(user);
        await user.save();
        return res.status(429).json({
          message: "Too many incorrect OTP attempts. Please request a new OTP.",
        });
      }

      await user.save();
      const remaining = MAX_OTP_ATTEMPTS - user.resetOtpAttempts;
      return res.status(400).json({
        message: `Incorrect OTP. ${remaining} attempt${
          remaining === 1 ? "" : "s"
        } remaining.`,
      });
    }

    user.resetOtpVerified = true;
    user.resetOtpAttempts = 0;
    await user.save();

    return res.status(200).json({
      message: "OTP verified! You can now set a new password.",
    });
  } catch (error) {
    console.error("Verify OTP error:", error.message);
    return res.status(500).json({
      message: "Server error while verifying OTP.",
    });
  }
};

// POST /api/auth/reset-password
// Updates the password after OTP verification and immediately invalidates the OTP
const resetPassword = async (req, res) => {
  try {
    const cleanEmail = User.cleanAndValidateEmail(req.body?.email);
    const otp = String(req.body?.otp || "").trim();
    const { password, confirmPassword } = req.body;

    if (!cleanEmail || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: "Valid email and verified 6-digit OTP are required.",
      });
    }

    if (!password) {
      return res.status(400).json({
        message: "Please enter a new password.",
      });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match.",
      });
    }

    if (!User.isStrongPassword(password)) {
      return res.status(400).json({
        message:
          "Password must be at least 8 characters and contain an uppercase letter, lowercase letter, number and special character.",
      });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (
      !user ||
      !user.resetOtpVerified ||
      !user.resetOtpHash ||
      !user.resetOtpExpiresAt
    ) {
      return res.status(400).json({
        message: "Please verify your OTP before resetting your password.",
      });
    }

    if (user.resetOtpExpiresAt <= new Date()) {
      clearResetOtp(user);
      await user.save();
      return res.status(400).json({
        message: "OTP has expired. Please request a new one.",
      });
    }

    if (!hashesMatch(hashOtp(cleanEmail, otp), user.resetOtpHash)) {
      return res.status(400).json({
        message: "Invalid or expired OTP.",
      });
    }

    const isSameAsOldPassword = await bcrypt.compare(password, user.passwordHash);
    if (isSameAsOldPassword) {
      return res.status(400).json({
        message: "New password must be different from your current password.",
      });
    }

    const saltRounds = 10;
    user.passwordHash = await bcrypt.hash(password, saltRounds);
    clearResetOtp(user);
    await user.save();

    return res.status(200).json({
      message:
        "Password reset successful! You can now log in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error.message);
    return res.status(500).json({
      message: "Server error while resetting password.",
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
  forgotPassword,
  verifyOtp,
  resetPassword,
};
