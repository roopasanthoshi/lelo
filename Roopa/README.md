# Member 1 – Roopa

## Module Name
**Registration, Authentication & User Management**

## Note
This folder is a **read-only reference copy** organized for college project presentation. Do not run the app from this folder. The live runnable application stays untouched inside `frontend/` and `backend/`.

## Module Responsibilities
- Student registration with full name, email, password complexity, and optional Indian mobile number (`+91`) validation.
- One-time mobile number onboarding modal for students who do not have a phone number yet.
- Secure login with bcrypt password comparison and JWT token generation (7-day expiry).
- Protected route access on both frontend (`ProtectedRoute`) and backend (`authMiddleware`).
- OTP-based password recovery using a 6-digit cryptographically random OTP, SHA-256 hashing before MongoDB storage, 5-minute expiration, maximum 5 verification attempts, and rate limiting.
- OTP email delivery using **Gmail SMTP with Nodemailer** (`backend/config/email.js`) with safe diagnostic logging (never logs OTPs or passwords).
- Student profile viewing and updating (name, email, private mobile number) and light/dark theme preference toggle.

## Copied Frontend Files
- `frontend/src/pages/RegisterPage.jsx` – Student signup form with field validation
- `frontend/src/pages/LoginPage.jsx` – Student login form
- `frontend/src/pages/ForgotPasswordPage.jsx` – Forgot password email request form
- `frontend/src/pages/VerifyOtpPage.jsx` – 6-digit OTP verification, resend countdown timer, and reset password form
- `frontend/src/pages/ProfilePage.jsx` – Student profile view, edit form, summary stats, and theme toggle
- `frontend/src/components/CompleteProfileModal.jsx` – One-time mobile number onboarding prompt after login
- `frontend/src/components/ProtectedRoute.jsx` – Redirects unauthenticated users to login

## Copied Backend Files
- `backend/controllers/authController.js` – Register, login, `/me`, forgot password, verify OTP, and reset password logic
- `backend/routes/authRoutes.js` – Auth routes with rate limiters
- `backend/routes/userRoutes.js` – `GET` and `PUT /api/users/profile` routes
- `backend/models/User.js` – User schema with validation helpers (`name`, `email`, Indian mobile, strong password, OTP fields, wishlist array)
- `backend/middleware/rateLimitMiddleware.js` – In-memory IP rate limiter for login and OTP routes
- `backend/config/email.js` – Reusable Gmail SMTP email service using Nodemailer (`smtp.gmail.com:587`)

## Shared Dependencies (also used by other modules)
- `frontend/src/App.jsx` – Application router
- `frontend/src/index.jsx` – React entry point (project uses `index.jsx`)
- `frontend/src/api.js` – Shared API fetch helper and token header injection
- `frontend/src/context/AuthContext.jsx` – Global login session state
- `frontend/src/context/ThemeContext.jsx` – Light/dark theme state
- `frontend/src/components/ThemeToggle.jsx` – Theme switcher button
- `frontend/src/styles/global.css` – Shared CSS for both themes
- `backend/server.js` – Express entry point & startup SMTP verification
- `backend/config/db.js` – MongoDB Atlas connection helper
- `backend/middleware/authMiddleware.js` – JWT verification middleware (shared by all protected routes)
- `backend/controllers/userController.js` – Shared controller containing Profile (Roopa), Wishlist (Dhivija), and Notifications (Indhu)

## Main Technologies & Concepts Used
- **JWT (JSON Web Tokens)** for stateless authentication
- **bcrypt** for password hashing and comparison
- **Node.js `crypto`** (`randomInt`, SHA-256, `timingSafeEqual`) for secure OTP generation, hashing, and verification
- **Nodemailer (Gmail SMTP)** for OTP email delivery
- **React Context API** (`AuthContext`, `ThemeContext`)
- **Mongoose** schema validation and unique/sparse indexes
- **Rate Limiting** to prevent brute-force login and OTP abuse

## Excluded Files
- `.env` / `.env.example` (contains secrets/credentials)
- `node_modules/`, `dist/`, `package.json`, `package-lock.json`
