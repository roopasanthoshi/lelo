import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import ThemeToggle from "../components/ThemeToggle";
import { useAuth } from "../context/AuthContext";

function isValidEmail(value) {
  const cleaned = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
}

function ForgotPasswordPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [showRegisterLink, setShowRegisterLink] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleEmailChange = (value) => {
    setEmail(value);
    if (error) setError("");
    if (showRegisterLink) setShowRegisterLink(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setShowRegisterLink(false);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError("Please enter your registered college email address.");
      return;
    }

    if (!isValidEmail(trimmedEmail)) {
      setError(
        "Please enter a valid email address (for example, student@college.edu)."
      );
      return;
    }

    try {
      setSubmitting(true);
      const data = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: trimmedEmail }),
      });

      navigate("/verify-otp", {
        state: {
          email: trimmedEmail,
          message:
            data.message ||
            "A 6-digit OTP has been sent to your registered email address.",
          initialCooldown: 60,
        },
      });
    } catch (err) {
      if (err.status === 404) {
        setShowRegisterLink(true);
      }
      setError(
        err.message || "Unable to send OTP right now. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-shell">
      <header className="top-nav">
        <Link to="/" className="brand-mark">
          <span className="brand-dot" />
          <span>LeLo</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <span className="pill-badge">Password Reset</span>
            <h1>Forgot your password?</h1>
            <p className="muted-text">
              Enter your registered college email address and we&apos;ll send a
              6-digit OTP to verify your account.
            </p>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              <span>{error}</span>
              {showRegisterLink && (
                <>
                  {" "}
                  <Link to="/register" className="alert-inline-link">
                    Create an account
                  </Link>
                </>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label htmlFor="forgot-email">Registered College Email</label>
              <input
                id="forgot-email"
                type="email"
                placeholder="student@college.edu"
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                className={error ? "input-invalid" : ""}
                autoComplete="email"
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={submitting}
            >
              {submitting ? "Sending OTP..." : "Send 6-Digit OTP"}
            </button>
          </form>

          <p className="auth-footer-text">
            Remembered your password?{" "}
            <Link to="/login" className="text-link">
              Back to Login
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default ForgotPasswordPage;
