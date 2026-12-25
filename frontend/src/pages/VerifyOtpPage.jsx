import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import ThemeToggle from "../components/ThemeToggle";
import { useAuth } from "../context/AuthContext";

function validatePassword(value) {
  if (!value) return "New password is required.";
  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasNumber = /[0-9]/.test(value);
  const hasSpecial = /[^A-Za-z0-9\s]/.test(value);

  if (value.length < 8 || !hasUpper || !hasLower || !hasNumber || !hasSpecial) {
    return "Password must contain at least 8 characters, an uppercase letter, lowercase letter, number and special character.";
  }
  return "";
}

function validateConfirmPassword(value, passwordValue) {
  if (!value) return "Please confirm your new password.";
  if (value !== passwordValue) {
    return "Passwords do not match.";
  }
  return "";
}

function VerifyOtpPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || "");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [cooldown, setCooldown] = useState(
    location.state?.initialCooldown || 0
  );
  const [otpVerified, setOtpVerified] = useState(false);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const [statusMessage, setStatusMessage] = useState(
    location.state?.message || ""
  );
  const [error, setError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resetting, setResetting] = useState(false);

  const inputRefs = useRef([]);

  // Count down 60 seconds before allowing Resend OTP
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const otpValue = otpDigits.join("");

  const handleDigitChange = (index, rawValue) => {
    setError("");
    const digit = rawValue.replace(/\D/g, "").slice(-1);
    const nextDigits = [...otpDigits];
    nextDigits[index] = digit;
    setOtpDigits(nextDigits);

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;

    e.preventDefault();
    const nextDigits = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) {
      nextDigits[i] = pasted[i];
    }
    setOtpDigits(nextDigits);
    const focusIndex = Math.min(pasted.length, 5);
    inputRefs.current[focusIndex]?.focus();
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setStatusMessage("");

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Please enter your registered college email address.");
      return;
    }

    if (!/^\d{6}$/.test(otpValue)) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }

    try {
      setVerifying(true);
      const data = await apiRequest("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail, otp: otpValue }),
      });

      setOtpVerified(true);
      setStatusMessage(
        data.message || "OTP verified! You can now set a new password."
      );
    } catch (err) {
      setError(err.message || "Invalid or expired OTP. Please try again.");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    setError("");
    setStatusMessage("");

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Please enter your registered college email address.");
      return;
    }

    try {
      setResending(true);
      const data = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail }),
      });

      setOtpDigits(["", "", "", "", "", ""]);
      setCooldown(60);
      setStatusMessage(
        data.message || "A new 6-digit OTP has been sent to your email."
      );
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err.message || "Could not resend OTP. Please try again.");
    } finally {
      setResending(false);
    }
  };

  const handlePasswordChange = (nextPassword) => {
    setError("");
    setPassword(nextPassword);
    setFieldErrors((prev) => ({
      ...prev,
      password: prev.password ? validatePassword(nextPassword) : "",
      confirmPassword: confirmPassword
        ? validateConfirmPassword(confirmPassword, nextPassword)
        : "",
    }));
  };

  const handleConfirmPasswordChange = (nextConfirm) => {
    setError("");
    setConfirmPassword(nextConfirm);
    setFieldErrors((prev) => ({
      ...prev,
      confirmPassword: validateConfirmPassword(nextConfirm, password),
    }));
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");

    const nextErrors = {
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(confirmPassword, password),
    };
    setFieldErrors(nextErrors);

    if (nextErrors.password || nextErrors.confirmPassword) {
      return;
    }

    const cleanEmail = email.trim().toLowerCase();

    try {
      setResetting(true);
      const data = await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: cleanEmail,
          otp: otpValue,
          password,
          confirmPassword,
        }),
      });

      navigate("/login", {
        replace: true,
        state: {
          email: cleanEmail,
          message:
            data.message ||
            "Password reset successful! You can now log in with your new password.",
        },
      });
    } catch (err) {
      setError(err.message || "Could not reset password. Please try again.");
    } finally {
      setResetting(false);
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
            <span className="pill-badge">
              {otpVerified ? "New Password" : "OTP Verification"}
            </span>
            <h1>
              {otpVerified ? "Set your new password" : "Enter 6-digit OTP"}
            </h1>
            <p className="muted-text">
              {otpVerified
                ? "Your OTP is verified. Choose a strong new password below."
                : "Enter the 6-digit code sent to your email. The code expires in 5 minutes."}
            </p>
          </div>

          {statusMessage && (
            <div className="alert alert-success" role="status">
              {statusMessage}
            </div>
          )}

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {!otpVerified ? (
            <form onSubmit={handleVerifyOtp} className="auth-form" noValidate>
              <div className="form-group">
                <label htmlFor="otp-email">College Email</label>
                <input
                  id="otp-email"
                  type="email"
                  placeholder="student@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="otp-digit-0">6-Digit OTP</label>
                <div className="otp-input-group" onPaste={handleOtpPaste}>
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      id={`otp-digit-${index}`}
                      ref={(el) => {
                        inputRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      aria-label={`OTP digit ${index + 1}`}
                      className="otp-digit-input"
                      value={digit}
                      onChange={(e) => handleDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(index, e)}
                      autoFocus={index === 0}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={verifying}
              >
                {verifying ? "Verifying OTP..." : "Verify OTP"}
              </button>

              <div className="otp-resend-row">
                <span className="muted-text">Didn&apos;t receive the code?</span>
                <button
                  type="button"
                  className="otp-resend-btn"
                  onClick={handleResendOtp}
                  disabled={cooldown > 0 || resending}
                >
                  {resending
                    ? "Sending..."
                    : cooldown > 0
                    ? `Resend OTP in ${cooldown}s`
                    : "Resend OTP"}
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={handleResetPassword}
              className="auth-form"
              noValidate
            >
              <div className="form-group">
                <label htmlFor="new-password">New Password</label>
                <div className="password-input-wrap">
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => handlePasswordChange(e.target.value)}
                    className={fieldErrors.password ? "input-invalid" : ""}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="field-hint">
                  Use 8+ chars with uppercase, lowercase, number, and symbol.
                </p>
                {fieldErrors.password && (
                  <p className="field-error" role="alert">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="confirm-new-password">Confirm Password</label>
                <input
                  id="confirm-new-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => handleConfirmPasswordChange(e.target.value)}
                  className={
                    fieldErrors.confirmPassword ? "input-invalid" : ""
                  }
                  autoComplete="new-password"
                  required
                />
                {fieldErrors.confirmPassword && (
                  <p className="field-error" role="alert">
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={resetting}
              >
                {resetting ? "Resetting password..." : "Reset Password"}
              </button>
            </form>
          )}

          <p className="auth-footer-text">
            <Link to="/forgot-password" className="text-link">
              Use a different email
            </Link>{" "}
            &middot;{" "}
            <Link to="/login" className="text-link">
              Back to Login
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default VerifyOtpPage;
