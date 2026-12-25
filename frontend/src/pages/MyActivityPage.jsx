import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, getImageUrl } from "../api";
import { ActivityIcon, WhatsAppIcon } from "../components/Icons";
import {
  ACTIVE_BORROWING_STATUSES,
  formatDate,
  getStatusClass,
} from "../utils/dateUtils";

function MyActivityPage() {
  const [sentRequests, setSentRequests] = useState([]);
  const [receivedRequests, setReceivedRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [actionId, setActionId] = useState(null);
  const [whatsappLoadingId, setWhatsappLoadingId] = useState(null);

  const handleOpenWhatsApp = async (requestId) => {
    setFeedback("");
    setError("");
    try {
      setWhatsappLoadingId(requestId);
      const data = await apiRequest(`/api/requests/${requestId}/whatsapp`);
      if (!data.available || !data.whatsappUrl) {
        setError(data.message || "Contact number not available");
        return;
      }
      window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err.message || "Unable to open WhatsApp chat.");
    } finally {
      setWhatsappLoadingId(null);
    }
  };

  const loadActivity = async () => {
    try {
      setLoading(true);
      setError("");

      const [sentData, receivedData] = await Promise.all([
        apiRequest("/api/requests/sent"),
        apiRequest("/api/requests/received"),
      ]);

      setSentRequests(sentData.requests || []);
      setReceivedRequests(receivedData.requests || []);
    } catch (err) {
      setError(err.message || "Failed to load your borrowing activity.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivity();
  }, []);

  const handleReturnAction = async (requestId, endpoint) => {
    setFeedback("");
    setError("");

    try {
      setActionId(requestId);
      const data = await apiRequest(`/api/requests/${requestId}${endpoint}`, {
        method: "PATCH",
      });
      setFeedback(data.message || "Updated successfully!");
      await loadActivity();
    } catch (err) {
      setError(err.message || "Could not update borrowing status.");
    } finally {
      setActionId(null);
    }
  };

  const combined = [
    ...sentRequests.map((r) => ({ ...r, role: "borrower" })),
    ...receivedRequests.map((r) => ({ ...r, role: "owner" })),
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const currentlyBorrowed = sentRequests
    .filter((r) => ACTIVE_BORROWING_STATUSES.includes(r.status))
    .map((r) => ({ ...r, role: "borrower" }));

  const negotiatingList = combined.filter(
    (r) => r.status === "Negotiation Pending"
  );
  const pendingList = combined.filter((r) => r.status === "Pending");
  const activeBorrowingsList = combined.filter((r) =>
    ACTIVE_BORROWING_STATUSES.includes(r.status)
  );
  const rejectedList = combined.filter((r) => r.status === "Rejected");
  const returnedList = combined.filter((r) => r.status === "Returned");

  const renderSection = (title, subtitle, list, emptyText) => (
    <section className="activity-section">
      <div className="section-header">
        <div>
          <h2>
            {title} ({list.length})
          </h2>
          <p className="muted-text">{subtitle}</p>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="activity-empty-line">{emptyText}</div>
      ) : (
        <div className="requests-list">
          {list.map((req) => {
            const item = req.itemId;
            const isOwnerRole = req.role === "owner";
            const otherUser = isOwnerRole ? req.requesterId : req.ownerId;
            const isContactActive = ACTIVE_BORROWING_STATUSES.includes(
              req.status
            );

            return (
              <article key={`${req.role}-${req._id}`} className="request-card">
                <div className="request-thumb-wrap">
                  <img
                    src={getImageUrl(item?.image)}
                    alt={item?.name || "Item"}
                    className="request-thumb"
                    onError={(e) => {
                      e.currentTarget.src = getImageUrl(
                        "/uploads/placeholder.svg"
                      );
                    }}
                  />
                </div>

                <div className="request-info">
                  <div className="request-top-row">
                    <div>
                      <span className="item-category">
                        {item?.category || "Item"} &middot;{" "}
                        {isOwnerRole ? "Your Listed Item" : "Requested by You"}
                      </span>
                      <h3 className="request-item-title">
                        {item ? (
                          <Link to={`/items/${item._id}`} className="text-link">
                            {item.name}
                          </Link>
                        ) : (
                          "Deleted Item"
                        )}
                      </h3>
                    </div>

                    <span
                      className={`req-status-badge ${getStatusClass(
                        req.status
                      )}`}
                    >
                      {req.status}
                    </span>
                  </div>

                  <div className="request-meta-grid">
                    <p>
                      <strong>{isOwnerRole ? "Borrower:" : "Owner:"}</strong>{" "}
                      {otherUser?.name || "Student"}
                    </p>
                    <p>
                      <strong>Requested Return:</strong>{" "}
                      {formatDate(req.requestedReturnDate)}
                    </p>
                    {req.agreedReturnDate && (
                      <p className="meta-agreed">
                        <strong>Agreed Return:</strong>{" "}
                        {formatDate(req.agreedReturnDate)}
                      </p>
                    )}
                    {req.status === "Negotiation Pending" &&
                      req.proposedReturnDate && (
                        <p className="meta-highlight">
                          <strong>Proposed Return:</strong>{" "}
                          {formatDate(req.proposedReturnDate)}
                        </p>
                      )}
                  </div>

                  <div className="request-actions">
                    {!isOwnerRole &&
                      (req.status === "Accepted" ||
                        req.status === "Return Disputed") && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            handleReturnAction(req._id, "/mark-returned")
                          }
                          disabled={actionId === req._id}
                        >
                          {actionId === req._id
                            ? "Updating..."
                            : "Mark as Returned"}
                        </button>
                      )}

                    {isOwnerRole &&
                      (req.status === "Return Pending Confirmation" ||
                        req.status === "Return Disputed") && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            handleReturnAction(req._id, "/confirm-return")
                          }
                          disabled={actionId === req._id}
                        >
                          {actionId === req._id
                            ? "Confirming..."
                            : "Confirm Return"}
                        </button>
                      )}

                    {isContactActive && req.contactAvailable && (
                      <button
                        type="button"
                        className="btn btn-whatsapp btn-sm"
                        onClick={() => handleOpenWhatsApp(req._id)}
                        disabled={whatsappLoadingId === req._id}
                      >
                        <WhatsAppIcon />
                        <span>
                          {whatsappLoadingId === req._id
                            ? "Opening..."
                            : "Chat on WhatsApp"}
                        </span>
                      </button>
                    )}

                    <Link
                      to={`/requests/${req._id}`}
                      className="btn btn-ghost btn-sm"
                    >
                      View Details
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="pill-badge">Activity Log</span>
          <h1>My Activity</h1>
          <p className="muted-text">
            Overview of items you&apos;ve borrowed, lent out, negotiated, and
            returned.
          </p>
        </div>

        <Link to="/requests" className="btn btn-outline">
          Go to Borrow Requests
        </Link>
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
          <div className="spinner" aria-label="Loading activity" />
          <p className="muted-text">Loading your borrowing activity...</p>
        </div>
      ) : combined.length === 0 ? (
        <section className="empty-state-card">
          <div className="empty-icon">
            <ActivityIcon />
          </div>
          <h3>No borrowing activity yet</h3>
          <p className="muted-text">
            Once you request an item or receive a borrowing request from another
            student, all activity will be tracked here.
          </p>
          <Link to="/browse" className="btn btn-primary">
            Browse Available Items
          </Link>
        </section>
      ) : (
        <div className="activity-sections">
          {renderSection(
            "Items Currently Borrowed",
            "Items you borrowed from other students that are not yet confirmed returned",
            currentlyBorrowed,
            "You are not currently borrowing any items."
          )}

          {renderSection(
            "Date Negotiations",
            "Requests with alternative return dates waiting for a response",
            negotiatingList,
            "No active return date negotiations."
          )}

          {renderSection(
            "Pending Requests",
            "Requests waiting for owner approval",
            pendingList,
            "No pending requests."
          )}

          {renderSection(
            "Active Borrowings & Returns",
            "Accepted borrowings, returns pending confirmation, and disputed returns",
            activeBorrowingsList,
            "No active borrowings right now."
          )}

          {renderSection(
            "Rejected Requests",
            "Declined borrowing requests and negotiations",
            rejectedList,
            "No rejected requests."
          )}

          {renderSection(
            "Returned Items",
            "Completed borrowings confirmed returned by the owner",
            returnedList,
            "No returned items yet."
          )}
        </div>
      )}
    </div>
  );
}

export default MyActivityPage;
