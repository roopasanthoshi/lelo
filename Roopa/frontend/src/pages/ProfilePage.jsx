import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, getImageUrl } from "../api";
import {
  ActivityIcon,
  BellIcon,
  BoxIcon,
  HeartIcon,
  LogOutIcon,
} from "../components/Icons";
import ThemeToggle from "../components/ThemeToggle";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import {
  ACTIVE_BORROWING_STATUSES,
  getEffectiveItemStatus,
  getStatusClass,
} from "../utils/dateUtils";

function formatDate(dateString) {
  if (!dateString) return "—";
  return new Date(dateString).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatMobileDisplay(mobileNumber) {
  if (!mobileNumber) return "Mobile number not added yet";
  if (mobileNumber.startsWith("+91") && mobileNumber.length === 13) {
    return `+91 ${mobileNumber.slice(3)}`;
  }
  return mobileNumber;
}

function extractTenDigits(mobileNumber) {
  if (!mobileNumber) return "";
  return mobileNumber.replace(/^\+91/, "").trim();
}

function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const { themePreference } = useTheme();

  const [profileUser, setProfileUser] = useState(user);
  const [listedItems, setListedItems] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [receivedRequests, setReceivedRequests] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Edit profile state
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editMobileDigits, setEditMobileDigits] = useState("");
  const [saving, setSaving] = useState(false);

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await apiRequest("/api/users/profile");

      setProfileUser(data.user);
      setEditName(data.user?.name || "");
      setEditEmail(data.user?.email || "");
      setEditMobileDigits(extractTenDigits(data.user?.mobileNumber));
      setListedItems(data.listedItems || []);
      setSentRequests(data.borrowingActivity?.sentRequests || []);
      setReceivedRequests(data.borrowingActivity?.receivedRequests || []);
    } catch (err) {
      setError(err.message || "Failed to load your profile.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError("");
    setFeedback("");

    if (!editName.trim()) {
      setError("Name cannot be empty.");
      return;
    }

    if (!editEmail.trim() || !editEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    const cleanMobile = editMobileDigits.trim();
    const hadMobileBefore = Boolean(profileUser?.mobileNumber);

    if ((hadMobileBefore || cleanMobile !== "") && !/^\d{10}$/.test(cleanMobile)) {
      setError("Indian mobile number must contain exactly 10 digits.");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        name: editName.trim(),
        email: editEmail.trim(),
      };
      if (cleanMobile !== "") {
        payload.mobileNumber = `+91${cleanMobile}`;
      }

      const data = await apiRequest("/api/users/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });

      setProfileUser(data.user);
      setEditMobileDigits(extractTenDigits(data.user?.mobileNumber));
      // Immediately update AuthContext so Sidebar & Dashboard reflect the new name/email
      updateUser(data.user);
      setIsEditing(false);
      setFeedback(data.message || "Profile updated successfully!");
    } catch (err) {
      setError(err.message || "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setEditName(profileUser?.name || "");
    setEditEmail(profileUser?.email || "");
    setEditMobileDigits(extractTenDigits(profileUser?.mobileNumber));
    setIsEditing(false);
    setError("");
  };

  const currentlyBorrowedCount = sentRequests.filter((r) =>
    ACTIVE_BORROWING_STATUSES.includes(r.status)
  ).length;
  const pendingCount = [...sentRequests, ...receivedRequests].filter(
    (r) => r.status === "Pending" || r.status === "Negotiation Pending"
  ).length;
  const returnedCount = [...sentRequests, ...receivedRequests].filter(
    (r) => r.status === "Returned"
  ).length;

  const recentActivity = [
    ...sentRequests.map((r) => ({ ...r, role: "Borrowed / Requested" })),
    ...receivedRequests.map((r) => ({ ...r, role: "Your Listed Item" })),
  ]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 4);

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="pill-badge">Student Account</span>
          <h1>My Profile</h1>
          <p className="muted-text">
            Manage your details, theme preferences, listed items, and activity.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-danger-outline"
          onClick={logout}
        >
          <LogOutIcon />
          <span>Logout</span>
        </button>
      </header>

      {feedback && (
        <div className="alert alert-success" role="status">
          {feedback}
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading-box">
          <div className="spinner" aria-label="Loading profile" />
          <p className="muted-text">Loading profile from MongoDB...</p>
        </div>
      ) : (
        <>
          {/* Profile Identity + Edit Card */}
          <section className="profile-hero-card">
            <div className="profile-identity">
              <div className="profile-avatar-lg">
                {profileUser?.name?.charAt(0).toUpperCase() || "S"}
              </div>
              <div className="profile-identity-text">
                <h2>{profileUser?.name}</h2>
                <p className="muted-text">{profileUser?.email}</p>
                <p className="profile-mobile">
                  {formatMobileDisplay(profileUser?.mobileNumber)}
                </p>
                <p className="profile-joined">
                  Member since {formatDate(profileUser?.createdAt)}
                </p>
              </div>
            </div>

            {!isEditing ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setFeedback("");
                  setError("");
                  setIsEditing(true);
                }}
              >
                Edit Profile
              </button>
            ) : (
              <form
                onSubmit={handleSaveProfile}
                className="profile-edit-form"
                noValidate
              >
                <div className="form-grid-two">
                  <div className="form-group">
                    <label htmlFor="profile-name">Full Name</label>
                    <input
                      id="profile-name"
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="profile-email">Email Address</label>
                    <input
                      id="profile-email"
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="profile-mobile">
                    Mobile Number (Private)
                  </label>
                  <div className="phone-input-group">
                    <span
                      className="phone-prefix"
                      aria-label="Country code +91"
                    >
                      +91
                    </span>
                    <input
                      id="profile-mobile"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="9876543210"
                      value={editMobileDigits}
                      onChange={(e) => setEditMobileDigits(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handleCancelEdit}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Activity Summary Stats */}
          <section className="profile-stats-grid" aria-label="Activity summary">
            <div className="stat-card">
              <span className="stat-value">{listedItems.length}</span>
              <span className="stat-label">Items Listed</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{currentlyBorrowedCount}</span>
              <span className="stat-label">Currently Borrowed</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{pendingCount}</span>
              <span className="stat-label">Pending Requests</span>
            </div>
            <div className="stat-card">
              <span className="stat-value">{returnedCount}</span>
              <span className="stat-label">Completed Returns</span>
            </div>
          </section>

          {/* Theme Preference & Quick Actions */}
          <section className="profile-actions-card">
            <div className="profile-pref-row">
              <div>
                <h3>Appearance &amp; Theme</h3>
                <p className="muted-text">
                  Current selection:{" "}
                  <strong style={{ textTransform: "capitalize" }}>
                    {themePreference}
                  </strong>
                </p>
              </div>
              <ThemeToggle />
            </div>

            <div className="profile-quick-links">
              <Link to="/my-items" className="btn btn-outline btn-sm">
                <BoxIcon />
                <span>View My Items</span>
              </Link>
              <Link to="/activity" className="btn btn-outline btn-sm">
                <ActivityIcon />
                <span>View Borrowing Activity</span>
              </Link>
              <Link to="/wishlist" className="btn btn-outline btn-sm">
                <HeartIcon />
                <span>Open Wishlist</span>
              </Link>
              <Link to="/notifications" className="btn btn-outline btn-sm">
                <BellIcon />
                <span>Notifications</span>
              </Link>
            </div>
          </section>

          {/* Listed Items & Recent Activity Previews */}
          <div className="profile-two-col">
            <section className="profile-panel">
              <div className="section-header">
                <h3>My Listed Items ({listedItems.length})</h3>
                <Link to="/my-items" className="text-link">
                  Manage &rarr;
                </Link>
              </div>

              {listedItems.length === 0 ? (
                <p className="muted-text">
                  You haven&apos;t listed any items yet.{" "}
                  <Link to="/add-item" className="text-link">
                    Add one now
                  </Link>
                  .
                </p>
              ) : (
                <div className="mini-list">
                  {listedItems.slice(0, 4).map((item) => (
                    <Link
                      key={item._id}
                      to={`/items/${item._id}`}
                      className="mini-list-row"
                    >
                      <img
                        src={getImageUrl(item.image)}
                        alt={item.name}
                        className="mini-thumb"
                        onError={(e) => {
                          e.currentTarget.src = getImageUrl(
                            "/uploads/placeholder.svg"
                          );
                        }}
                      />
                      <div className="mini-list-text">
                        <strong>{item.name}</strong>
                        <span className="muted-text">{item.category}</span>
                      </div>
                      <span
                        className={`status-badge-inline ${
                          getEffectiveItemStatus(item) === "Available"
                            ? "status-available"
                            : "status-unavailable"
                        }`}
                      >
                        {getEffectiveItemStatus(item)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="profile-panel">
              <div className="section-header">
                <h3>Recent Borrowing Activity</h3>
                <Link to="/activity" className="text-link">
                  View all &rarr;
                </Link>
              </div>

              {recentActivity.length === 0 ? (
                <p className="muted-text">
                  No borrowing or lending requests yet.{" "}
                  <Link to="/browse" className="text-link">
                    Browse items
                  </Link>
                  .
                </p>
              ) : (
                <div className="mini-list">
                  {recentActivity.map((req) => (
                    <Link
                      key={`${req.role}-${req._id}`}
                      to={`/requests/${req._id}`}
                      className="mini-list-row"
                    >
                      <div className="mini-list-text">
                        <strong>{req.itemId?.name || "Item"}</strong>
                        <span className="muted-text">
                          {req.role} &middot; {formatDate(req.createdAt)}
                        </span>
                      </div>
                      <span
                        className={`req-status-badge ${getStatusClass(
                          req.status
                        )}`}
                      >
                        {req.status}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export default ProfilePage;
