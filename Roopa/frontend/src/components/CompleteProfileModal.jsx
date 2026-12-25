import { useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";

// Shown once after login for any student whose profile does not yet have a mobile number
function CompleteProfileModal() {
  const { user, updateUser } = useAuth();
  const [mobileDigits, setMobileDigits] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!user || user.mobileNumber) {
    return null;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleaned = mobileDigits.trim();
    if (!/^[6-9]\d{9}$/.test(cleaned) || /^(\d)\1{9}$/.test(cleaned)) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    try {
      setSaving(true);
      const data = await apiRequest("/api/users/profile", {
        method: "PUT",
        body: JSON.stringify({ mobileNumber: `+91${cleaned}` }),
      });
      updateUser(data.user);
    } catch (err) {
      setError(err.message || "Could not save your mobile number.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-profile-title"
    >
      <div className="modal-card modal-card-sm">
        <div className="modal-header">
          <h2 id="complete-profile-title">Complete Your Profile</h2>
        </div>

        <p className="muted-text" style={{ marginBottom: "14px" }}>
          Add your mobile number once to enable WhatsApp coordination on
          accepted borrowings. It stays <strong>completely private</strong>{" "}
          until a borrowing request is accepted, and is hidden again once the
          item is returned.
        </p>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="item-form" noValidate>
          <div className="form-group">
            <label htmlFor="onboarding-mobile">Indian Mobile Number *</label>
            <div className="phone-input-group">
              <span className="phone-prefix" aria-label="Country code +91">
                +91
              </span>
              <input
                id="onboarding-mobile"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="9876543210"
                value={mobileDigits}
                onChange={(e) => {
                  setError("");
                  setMobileDigits(e.target.value.replace(/\D/g, "").slice(0, 10));
                }}
                autoFocus
                required
              />
            </div>
            <p className="field-hint">
              We will only ask for this once. You can update it anytime in
              Profile settings.
            </p>
          </div>

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save & Continue"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CompleteProfileModal;
