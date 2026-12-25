import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import ThemeToggle from "../components/ThemeToggle";
import { useAuth } from "../context/AuthContext";

// Validation helpers matching the backend rules
function validateName(value) {
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (!cleaned) return "Full name is required.";
  if (!/^[A-Za-z]+(?: [A-Za-z]+)*$/.test(cleaned)) {
    return "Full name must contain only letters and spaces.";
  }
  return "";
}

function validateEmail(value) {
  const cleaned = value.trim().toLowerCase();
  if (!cleaned) return "Email address is required.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
    return "Please enter a valid email address.";
  }
  return "";
}

function validateMobile(value) {
  const cleaned = value.trim();
  // Optional at signup; students without a number are prompted once after login
  if (!cleaned) return "";
  if (!/^[6-9]\d{9}$/.test(cleaned) || /^(\d)\1{9}$/.test(cleaned)) {
    return "Mobile number must be a valid 10-digit Indian number.";
  }
  return "";
}

function validatePassword(value) {
  if (!value) return "Password is required.";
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
  if (!value) return "Please confirm your password.";
  if (value !== passwordValue) {
    return "Passwords do not match.";
  }
  return "";
}

function RegisterPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileDigits, setMobileDigits] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const runFieldValidation = (field, values) => {
    switch (field) {
      case "name":
        return validateName(values.name);
      case "email":
        return validateEmail(values.email);
      case "mobile":
        return validateMobile(values.mobileDigits);
      case "password":
        return validatePassword(values.password);
      case "confirmPassword":
        return validateConfirmPassword(values.confirmPassword, values.password);
      default:
        return "";
    }
  };

  const handleFieldChange = (field, nextValue) => {
    setServerError("");

    const nextValues = {
      name,
      email,
      mobileDigits,
      password,
      confirmPassword,
      [field === "mobile" ? "mobileDigits" : field]: nextValue,
    };

    if (field === "name") setName(nextValue);
    if (field === "email") setEmail(nextValue);
    if (field === "mobile") setMobileDigits(nextValue);
    if (field === "password") setPassword(nextValue);
    if (field === "confirmPassword") setConfirmPassword(nextValue);

    // Update live error if this field has already been touched (or as confirmPassword is typed)
    if (touched[field] || field === "confirmPassword") {
      setFieldErrors((prev) => ({
        ...prev,
        [field]: runFieldValidation(field, nextValues),
      }));
    }

    // Re-check confirmPassword if password changes after confirmPassword was entered
    if (field === "password" && (touched.confirmPassword || confirmPassword)) {
      setFieldErrors((prev) => ({
        ...prev,
        confirmPassword: validateConfirmPassword(confirmPassword, nextValue),
      }));
    }
  };

  const handleFieldBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const currentValues = { name, email, mobileDigits, password, confirmPassword };
    setFieldErrors((prev) => ({
      ...prev,
      [field]: runFieldValidation(field, currentValues),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    const currentValues = { name, email, mobileDigits, password, confirmPassword };
    const nextErrors = {
      name: validateName(name),
      email: validateEmail(email),
      mobile: validateMobile(mobileDigits),
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(confirmPassword, password),
    };

    setTouched({
      name: true,
      email: true,
      mobile: true,
      password: true,
      confirmPassword: true,
    });
    setFieldErrors(nextErrors);

    const hasAnyError = Object.values(nextErrors).some(Boolean);
    if (hasAnyError) {
      return;
    }

    const cleanName = currentValues.name.trim().replace(/\s+/g, " ");
    const cleanEmail = currentValues.email.trim().toLowerCase();
    const cleanMobile = currentValues.mobileDigits.trim();

    try {
      setSubmitting(true);
      const registerPayload = {
        name: cleanName,
        email: cleanEmail,
        password,
      };
      if (cleanMobile) {
        registerPayload.mobileNumber = `+91${cleanMobile}`;
      }
      await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(registerPayload),
      });

      navigate("/login", {
        replace: true,
        state: {
          message: "Account created successfully! Please log in.",
          email: cleanEmail,
        },
      });
    } catch (err) {
      const msg = err.message || "Registration failed. Please try again.";
      // Show duplicate email/mobile errors right next to the relevant field too
      if (msg.toLowerCase().includes("email")) {
        setFieldErrors((prev) => ({ ...prev, email: msg }));
      } else if (msg.toLowerCase().includes("mobile")) {
        setFieldErrors((prev) => ({ ...prev, mobile: msg }));
      }
      setServerError(msg);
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
            <span className="pill-badge">Join LeLo</span>
            <h1>Create your student account</h1>
            <p className="muted-text">
              Start borrowing and lending items with students for free.
            </p>
          </div>

          {serverError && (
            <div className="alert alert-error" role="alert">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label htmlFor="reg-name">Full Name</label>
              <input
                id="reg-name"
                type="text"
                placeholder="e.g. Aarav Sharma"
                value={name}
                onChange={(e) => handleFieldChange("name", e.target.value)}
                onBlur={() => handleFieldBlur("name")}
                className={fieldErrors.name ? "input-invalid" : ""}
                autoComplete="name"
                required
              />
              {fieldErrors.name && (
                <p className="field-error" role="alert">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="reg-email">Email Address</label>
              <input
                id="reg-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => handleFieldChange("email", e.target.value)}
                onBlur={() => handleFieldBlur("email")}
                className={fieldErrors.email ? "input-invalid" : ""}
                autoComplete="email"
                required
              />
              {fieldErrors.email && (
                <p className="field-error" role="alert">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="reg-mobile">Mobile Number (Optional)</label>
              <div
                className={`phone-input-group ${
                  fieldErrors.mobile ? "input-invalid" : ""
                }`}
              >
                <span className="phone-prefix" aria-label="Country code +91">
                  +91
                </span>
                <input
                  id="reg-mobile"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="9876543210"
                  value={mobileDigits}
                  onChange={(e) => handleFieldChange("mobile", e.target.value)}
                  onBlur={() => handleFieldBlur("mobile")}
                  autoComplete="tel-national"
                />
              </div>
              <p className="field-hint">
                Stays private until a borrow request is accepted. You can also
                add it once after login.
              </p>
              {fieldErrors.mobile && (
                <p className="field-error" role="alert">
                  {fieldErrors.mobile}
                </p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="reg-password">Password</label>
              <div className="password-input-wrap">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) =>
                    handleFieldChange("password", e.target.value)
                  }
                  onBlur={() => handleFieldBlur("password")}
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
              <label htmlFor="reg-confirm-password">Confirm Password</label>
              <input
                id="reg-confirm-password"
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) =>
                  handleFieldChange("confirmPassword", e.target.value)
                }
                onBlur={() => handleFieldBlur("confirmPassword")}
                className={fieldErrors.confirmPassword ? "input-invalid" : ""}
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
              disabled={submitting}
            >
              {submitting ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <p className="auth-footer-text">
            Already have an account?{" "}
            <Link to="/login" className="text-link">
              Log in here
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default RegisterPage;
