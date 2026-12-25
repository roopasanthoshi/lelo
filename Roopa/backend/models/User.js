const mongoose = require("mongoose");

// Helper regexes for beginner-friendly, consistent validation
const FULL_NAME_REGEX = /^[A-Za-z]+(?: [A-Za-z]+)*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const REPEATED_DIGITS_REGEX = /^(\d)\1{9}$/;

// Blueprint (Schema) for a student user in MongoDB
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Name is required"],
    trim: true,
    validate: {
      validator: function (value) {
        if (!this.isNew && !this.isModified("name")) return true;
        return FULL_NAME_REGEX.test(String(value || "").trim().replace(/\s+/g, " "));
      },
      message: "Full name must contain only letters and spaces.",
    },
  },
  email: {
    type: String,
    required: [true, "Email is required"],
    unique: true,
    lowercase: true,
    trim: true,
    validate: {
      validator: function (value) {
        if (!this.isNew && !this.isModified("email")) return true;
        return EMAIL_REGEX.test(String(value || "").trim().toLowerCase());
      },
      message: "Please enter a valid email address.",
    },
  },
  mobileNumber: {
    type: String,
    required: false,
    unique: true,
    sparse: true,
    trim: true,
    validate: {
      validator: function (value) {
        if (!value) return true;
        return Boolean(userSchema.statics.normalizeIndianMobile(value));
      },
      message: "Mobile number must be a valid 10-digit Indian number.",
    },
  },
  passwordHash: {
    type: String,
    required: [true, "Password hash is required"],
  },
  resetOtpHash: {
    type: String,
    default: null,
  },
  resetOtpExpiresAt: {
    type: Date,
    default: null,
  },
  resetOtpAttempts: {
    type: Number,
    default: 0,
  },
  resetOtpVerified: {
    type: Boolean,
    default: false,
  },
  wishlist: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Item",
    },
  ],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Cleans extra spaces and checks that name contains only letters and spaces
userSchema.statics.cleanAndValidateName = function (rawName) {
  if (!rawName || typeof rawName !== "string") return null;
  const cleaned = rawName.trim().replace(/\s+/g, " ");
  if (!cleaned || !FULL_NAME_REGEX.test(cleaned)) return null;
  return cleaned;
};

// Trims, lowercases, and checks proper email format
userSchema.statics.cleanAndValidateEmail = function (rawEmail) {
  if (!rawEmail || typeof rawEmail !== "string") return null;
  const cleaned = rawEmail.trim().toLowerCase();
  if (!EMAIL_REGEX.test(cleaned)) return null;
  return cleaned;
};

// Validates a 10-digit Indian mobile number (starts with 6-9, not all same digit)
userSchema.statics.normalizeIndianMobile = function (rawValue) {
  if (!rawValue) return null;

  const cleaned = String(rawValue).trim().replace(/[\s-]/g, "");
  const digits = cleaned.startsWith("+91") ? cleaned.slice(3) : cleaned;

  if (!INDIAN_MOBILE_REGEX.test(digits) || REPEATED_DIGITS_REGEX.test(digits)) {
    return null;
  }

  return `+91${digits}`;
};

// Checks strong password rules: min 8 chars, upper, lower, digit, special char
userSchema.statics.isStrongPassword = function (password) {
  if (!password || typeof password !== "string") return false;
  if (password.length < 8) return false;
  if (!/[A-Z]/.test(password)) return false;
  if (!/[a-z]/.test(password)) return false;
  if (!/[0-9]/.test(password)) return false;
  if (!/[^A-Za-z0-9\s]/.test(password)) return false;
  return true;
};

module.exports = mongoose.model("User", userSchema);
