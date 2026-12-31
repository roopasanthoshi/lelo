// Load variables from backend/.env into process.env
require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const { verifyEmailConnection } = require("./config/email");

const authRoutes = require("./routes/authRoutes");
const itemRoutes = require("./routes/itemRoutes");
const requestRoutes = require("./routes/requestRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const userRoutes = require("./routes/userRoutes");

// Initialize Express app
const app = express();

// Trust first reverse proxy (needed on Northflank so rate limiting sees real client IPs)
app.set("trust proxy", 1);

// Configure CORS from FRONTEND_URL (supports comma-separated URLs)
const allowedOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

if (process.env.NODE_ENV !== "production") {
  allowedOrigins.push("http://localhost:5173", "http://localhost:4173");
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow tools/health checks with no Origin header (Postman, curl, Northflank probes)
      if (!origin) return callback(null, true);

      const cleanOrigin = origin.replace(/\/+$/, "");
      if (allowedOrigins.length === 0 || allowedOrigins.includes(cleanOrigin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
  })
);

// Allow Express to read JSON data sent in request bodies
app.use(express.json());

// Serve uploaded item images as static files under /uploads
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Basic test route to confirm the backend server is working
app.get("/", (req, res) => {
  res.status(200).json({
    message: "LeLo Backend API is running!",
    tagline: "Need It? LeLo. Have It? DeDo!",
  });
});

// Health check endpoint for Northflank / hosting platforms
app.get("/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? "ok" : "degraded",
    database: dbReady ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

// Mount API routes
app.use("/api/auth", authRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/users", userRoutes);

// Use PORT from environment variables, or default to 5000
const PORT = process.env.PORT || 5000;

// Connect to MongoDB Atlas first, then listen on 0.0.0.0 for cloud deployment compatibility
const startServer = async () => {
  await connectDB();

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });

  // Validate Brevo HTTPS API configuration on startup (non-blocking; never logs secrets)
  verifyEmailConnection().catch(() => {
    console.warn(
      "[EmailService] Brevo API is not ready yet. Password reset OTP emails will fail until BREVO_API_KEY and EMAIL_FROM are valid."
    );
  });
};

startServer();
