import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, getImageUrl } from "../api";
import { InboxIcon, WhatsAppIcon } from "../components/Icons";
import {
  formatDate,
  getStatusClass,
  getTodayInputValue,
  REJECTION_REASONS,
  toDateInputValue,
} from "../utils/dateUtils";

function BorrowRequestsPage() {
  const [activeTab, setActiveTab] = useState("received");
  const [receivedRequests, setReceivedRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Modal state: { request, action: "accept"|"accept-proposal"|"reject"|"propose"|"decline"|"mark-returned"|"confirm-return"|"dispute" }
  const [modalState, setModalState] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [proposedDate, setProposedDate] = useState("");
  const [proposedNote, setProposedNote] = useState("");
  const [rejectReason, setRejectReason] = useState(REJECTION_REASONS[0]);
  const [customRejectReason, setCustomRejectReason] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [whatsappLoadingId, setWhatsappLoadingId] = useState(null);

  const loadRequests = async () => {
    try {
      setLoading(true);
      setError("");

      const [receivedData, sentData] = await Promise.all([
        apiRequest("/api/requests/received"),
        apiRequest("/api/requests/sent"),
      ]);

      setReceivedRequests(receivedData.requests || []);
      setSentRequests(sentData.requests || []);
    } catch (err) {
      setError(err.message || "Failed to load borrow requests.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const closeModal = () => {
    setModalState(null);
    setModalError("");
    setProposedNote("");
    setCustomRejectReason("");
    setDisputeReason("");
  };

  const openModal = (request, action) => {
    setModalError("");
    setFeedback("");
    setError("");
    if (action === "propose") {
      const base =
        toDateInputValue(request.proposedReturnDate) ||
        toDateInputValue(request.requestedReturnDate) ||
        getTodayInputValue();
      setProposedDate(base);
      setProposedNote("");
    }
    if (action === "reject") {
      setRejectReason(REJECTION_REASONS[0]);
      setCustomRejectReason("");
    }
    if (action === "dispute") {
      setDisputeReason("");
    }
    setModalState({ request, action });
  };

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

  const submitPatch = async (requestId, endpoint, body = undefined) => {
    setModalError("");
    setFeedback("");
    setError("");

    try {
      setActionLoading(true);
      const data = await apiRequest(`/api/requests/${requestId}${endpoint}`, {
        method: "PATCH",
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      closeModal();
      setFeedback(data.message || "Request updated successfully!");
      await loadRequests();
    } catch (err) {
      setModalError(err.message || "Could not update request.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleProposeSubmit = async (e) => {
    e.preventDefault();
    const { request } = modalState;
    const today = getTodayInputValue();
    const maxDate = toDateInputValue(request.itemId?.lendingDeadline);

    if (!proposedDate) {
      setModalError("Please select an alternative return date.");
      return;
    }
    if (proposedDate < today) {
      setModalError("Proposed return date cannot be in the past.");
      return;
    }
    if (maxDate && proposedDate > maxDate) {
      setModalError(
        `Proposed date cannot exceed the owner's lending deadline (${formatDate(
          request.itemId.lendingDeadline
        )}).`
      );
      return;
    }

    await submitPatch(request._id, "/propose-date", {
      proposedDate,
      note: proposedNote.trim(),
    });
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    const { request } = modalState;
    if (rejectReason === "Other" && !customRejectReason.trim()) {
      setModalError('Please add a brief explanation when selecting "Other".');
      return;
    }
    await submitPatch(request._id, "/reject", {
      reason: rejectReason,
      customReason: customRejectReason.trim(),
    });
  };

  const handleDisputeSubmit = async (e) => {
    e.preventDefault();
    await submitPatch(modalState.request._id, "/report-not-received", {
      reason: disputeReason.trim(),
    });
  };

  const getConfirmConfig = () => {
    if (!modalState) return null;
    const { request, action } = modalState;
    const itemName = request.itemId?.name || "this item";
    const requesterName = request.requesterId?.name || "this student";

    switch (action) {
      case "accept":
        return {
          title: "Accept Borrow Request?",
          body: `Accept ${requesterName}'s request for "${itemName}" (return by ${formatDate(
            request.requestedReturnDate
          )})? The item will become Unavailable, competing pending requests will be declined, and contact numbers will be shared between both students.`,
          btnLabel: "Confirm Accept",
          btnClass: "btn-primary",
          endpoint: "/accept",
        };
      case "accept-proposal":
        return {
          title: "Accept Suggested Date?",
          body: `Agree to return "${itemName}" by ${formatDate(
            request.proposedReturnDate
          )}? The item will become Unavailable and contact numbers will be shared between both students.`,
          btnLabel: "Accept Suggested Date",
          btnClass: "btn-primary",
          endpoint: "/accept-proposal",
        };
      case "decline":
        return {
          title: "Decline Negotiation?",
          body: `Close the negotiation for "${itemName}" and notify the other student? Phone numbers will remain hidden.`,
          btnLabel: "Decline Negotiation",
          btnClass: "btn-danger",
          endpoint: "/decline-negotiation",
        };
      case "mark-returned":
        return {
          title: "Mark Item as Returned?",
          body: `Notify the owner that you returned "${itemName}"? The item stays Unavailable until the owner confirms receipt.`,
          btnLabel: "Submit Return",
          btnClass: "btn-primary",
          endpoint: "/mark-returned",
        };
      case "confirm-return":
        return {
          title: "Confirm Return Received?",
          body: `Confirm that "${itemName}" has been returned? Contact details will be hidden again. The item becomes Available only if its lending deadline (${formatDate(
            request.itemId?.lendingDeadline
          )}) has not passed.`,
          btnLabel: "Confirm Return",
          btnClass: "btn-primary",
          endpoint: "/confirm-return",
        };
      default:
        return null;
    }
  };

  const confirmConfig = getConfirmConfig();
  const actionNeededReceivedCount = receivedRequests.filter(
    (r) =>
      r.status === "Pending" ||
      r.status === "Return Pending Confirmation" ||
      (r.status === "Negotiation Pending" && r.proposedBy === "borrower")
  ).length;
  const actionNeededSentCount = sentRequests.filter(
    (r) => r.status === "Negotiation Pending" && r.proposedBy === "owner"
  ).length;

  const renderRequestCard = (req, isOwnerView) => {
    const item = req.itemId;
    const otherUser = isOwnerView ? req.requesterId : req.ownerId;
    const isContactActive = ["Accepted", "Return Pending Confirmation", "Return Disputed"].includes(
      req.status
    );

    const ownerTurnToNegotiate =
      isOwnerView &&
      req.status === "Negotiation Pending" &&
      req.proposedBy === "borrower";
    const borrowerTurnToNegotiate =
      !isOwnerView &&
      req.status === "Negotiation Pending" &&
      req.proposedBy === "owner";

    return (
      <article key={req._id} className="request-card">
        <div className="request-thumb-wrap">
          <img
            src={getImageUrl(item?.image)}
            alt={item?.name || "Item"}
            className="request-thumb"
            onError={(e) => {
              e.currentTarget.src = getImageUrl("/uploads/placeholder.svg");
            }}
          />
        </div>

        <div className="request-info">
          <div className="request-top-row">
            <div>
              <span className="item-category">{item?.category || "Item"}</span>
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

            <span className={`req-status-badge ${getStatusClass(req.status)}`}>
              {req.status}
            </span>
          </div>

          <div className="request-meta-grid">
            <p>
              <strong>{isOwnerView ? "Borrower:" : "Owner:"}</strong>{" "}
              {otherUser?.name || "Student"}
            </p>
            <p>
              <strong>Lending Deadline:</strong>{" "}
              {formatDate(item?.lendingDeadline)}
            </p>
            <p>
              <strong>Requested Return:</strong>{" "}
              {formatDate(req.requestedReturnDate)}
            </p>
            {req.status === "Negotiation Pending" && req.proposedReturnDate && (
              <p className="meta-highlight">
                <strong>
                  Proposed ({req.proposedBy === "owner" ? "Owner" : "Borrower"}):
                </strong>{" "}
                {formatDate(req.proposedReturnDate)}
              </p>
            )}
            {req.agreedReturnDate && (
              <p className="meta-agreed">
                <strong>Agreed Return:</strong>{" "}
                {formatDate(req.agreedReturnDate)}
              </p>
            )}
          </div>

          {req.status === "Rejected" && req.rejectionReason && (
            <p className="request-reason-note">
              <strong>Reason:</strong> {req.rejectionReason}
            </p>
          )}

          {req.status === "Return Disputed" && req.returnDisputeReason && (
            <p className="request-reason-note">
              <strong>Dispute note:</strong> {req.returnDisputeReason}
            </p>
          )}

          <div className="request-actions">
            {/* OWNER ACTIONS */}
            {isOwnerView && req.status === "Pending" && (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openModal(req, "accept")}
                >
                  Accept
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => openModal(req, "propose")}
                >
                  Suggest Another Date
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => openModal(req, "reject")}
                >
                  Reject
                </button>
              </>
            )}

            {(ownerTurnToNegotiate || borrowerTurnToNegotiate) && (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openModal(req, "accept-proposal")}
                >
                  Accept Suggested Date
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => openModal(req, "propose")}
                >
                  Suggest Another Date
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={() => openModal(req, "decline")}
                >
                  Decline Negotiation
                </button>
              </>
            )}

            {req.status === "Negotiation Pending" &&
              !ownerTurnToNegotiate &&
              !borrowerTurnToNegotiate && (
                <span className="contact-unavailable-note">
                  Waiting for {isOwnerView ? "borrower" : "owner"} response
                </span>
              )}

            {/* BORROWER RETURN ACTION */}
            {!isOwnerView &&
              (req.status === "Accepted" || req.status === "Return Disputed") && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openModal(req, "mark-returned")}
                >
                  Mark as Returned
                </button>
              )}

            {!isOwnerView && req.status === "Return Pending Confirmation" && (
              <span className="contact-unavailable-note">
                Waiting for owner confirmation
              </span>
            )}

            {/* OWNER RETURN CONFIRMATION */}
            {isOwnerView &&
              (req.status === "Return Pending Confirmation" ||
                req.status === "Return Disputed") && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => openModal(req, "confirm-return")}
                >
                  Confirm Return
                </button>
              )}

            {isOwnerView && req.status === "Return Pending Confirmation" && (
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={() => openModal(req, "dispute")}
              >
                Report Not Received
              </button>
            )}

            {/* WHATSAPP CONTACT (Only after acceptance and before return confirmation) */}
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

            <Link to={`/requests/${req._id}`} className="btn btn-ghost btn-sm">
              View Details
            </Link>
          </div>
        </div>
      </article>
    );
  };

  const todayInput = getTodayInputValue();
  const proposeMaxDate = modalState?.request?.itemId?.lendingDeadline
    ? toDateInputValue(modalState.request.itemId.lendingDeadline)
    : undefined;

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="pill-badge">Borrowing Hub</span>
          <h1>Borrow Requests</h1>
          <p className="muted-text">
            Manage incoming requests, negotiate return dates, and track active
            borrowings.
          </p>
        </div>

        <Link to="/browse" className="btn btn-outline">
          Browse Items
        </Link>
      </header>

      {/* Tabs */}
      <div className="tabs-bar" role="tablist" aria-label="Request views">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "received"}
          className={`tab-btn ${activeTab === "received" ? "active" : ""}`}
          onClick={() => setActiveTab("received")}
        >
          <span>Received Requests ({receivedRequests.length})</span>
          {actionNeededReceivedCount > 0 && (
            <span className="tab-count-badge">{actionNeededReceivedCount}</span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "sent"}
          className={`tab-btn ${activeTab === "sent" ? "active" : ""}`}
          onClick={() => setActiveTab("sent")}
        >
          <span>Sent Requests ({sentRequests.length})</span>
          {actionNeededSentCount > 0 && (
            <span className="tab-count-badge">{actionNeededSentCount}</span>
          )}
        </button>
      </div>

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
          <div className="spinner" aria-label="Loading borrow requests" />
          <p className="muted-text">Loading requests from MongoDB...</p>
        </div>
      ) : activeTab === "received" ? (
        receivedRequests.length === 0 ? (
          <section className="empty-state-card">
            <div className="empty-icon">
              <InboxIcon />
            </div>
            <h3>No received requests yet</h3>
            <p className="muted-text">
              When another student requests to borrow one of your listed items,
              it will appear here.
            </p>
            <Link to="/my-items" className="btn btn-primary">
              View My Listed Items
            </Link>
          </section>
        ) : (
          <div className="requests-list">
            {receivedRequests.map((req) => renderRequestCard(req, true))}
          </div>
        )
      ) : sentRequests.length === 0 ? (
        <section className="empty-state-card">
          <div className="empty-icon">
            <InboxIcon />
          </div>
          <h3>No sent requests yet</h3>
          <p className="muted-text">
            Browse available campus items and send a borrowing request whenever
            you need something.
          </p>
          <Link to="/browse" className="btn btn-primary">
            Browse Available Items
          </Link>
        </section>
      ) : (
        <div className="requests-list">
          {sentRequests.map((req) => renderRequestCard(req, false))}
        </div>
      )}

      {/* Confirmation Modals */}
      {confirmConfig && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-confirm-title"
        >
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2 id="request-confirm-title">{confirmConfig.title}</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeModal}
                aria-label="Close confirmation dialog"
              >
                &times;
              </button>
            </div>

            {modalError && (
              <div className="alert alert-error" role="alert">
                {modalError}
              </div>
            )}

            <p className="muted-text" style={{ marginBottom: "20px" }}>
              {confirmConfig.body}
            </p>

            <div className="form-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={closeModal}
                disabled={actionLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${confirmConfig.btnClass}`}
                onClick={() =>
                  submitPatch(modalState.request._id, confirmConfig.endpoint)
                }
                disabled={actionLoading}
              >
                {actionLoading ? "Updating..." : confirmConfig.btnLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Suggest Another Date Modal */}
      {modalState?.action === "propose" && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2>Suggest Another Date</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeModal}
                aria-label="Close date suggestion dialog"
              >
                &times;
              </button>
            </div>

            {modalError && (
              <div className="alert alert-error" role="alert">
                {modalError}
              </div>
            )}

            <form onSubmit={handleProposeSubmit} className="item-form" noValidate>
              <div className="form-group">
                <label htmlFor="req-propose-date">Proposed Return Date *</label>
                <input
                  id="req-propose-date"
                  type="date"
                  min={todayInput}
                  max={proposeMaxDate}
                  value={proposedDate}
                  onChange={(e) => {
                    setModalError("");
                    setProposedDate(e.target.value);
                  }}
                  required
                />
                {modalState.request.itemId?.lendingDeadline && (
                  <p className="field-hint">
                    Must be on or before{" "}
                    {formatDate(modalState.request.itemId.lendingDeadline)}.
                  </p>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="req-propose-note">Optional Note</label>
                <textarea
                  id="req-propose-note"
                  rows="2"
                  placeholder="Share why this date works better..."
                  value={proposedNote}
                  onChange={(e) => setProposedNote(e.target.value)}
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeModal}
                  disabled={actionLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={actionLoading}
                >
                  {actionLoading ? "Sending..." : "Send Suggested Date"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Request Modal */}
      {modalState?.action === "reject" && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2>Reject Borrow Request</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeModal}
                aria-label="Close rejection dialog"
              >
                &times;
              </button>
            </div>

            {modalError && (
              <div className="alert alert-error" role="alert">
                {modalError}
              </div>
            )}

            <form onSubmit={handleRejectSubmit} className="item-form" noValidate>
              <div className="form-group">
                <label htmlFor="req-reject-reason">Reason *</label>
                <select
                  id="req-reject-reason"
                  value={rejectReason}
                  onChange={(e) => {
                    setModalError("");
                    setRejectReason(e.target.value);
                  }}
                >
                  {REJECTION_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {rejectReason === "Other" && (
                <div className="form-group">
                  <label htmlFor="req-reject-custom">Custom Explanation *</label>
                  <textarea
                    id="req-reject-custom"
                    rows="3"
                    placeholder="Briefly explain why you are rejecting this request..."
                    value={customRejectReason}
                    onChange={(e) => {
                      setModalError("");
                      setCustomRejectReason(e.target.value);
                    }}
                    required
                  />
                </div>
              )}

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeModal}
                  disabled={actionLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-danger"
                  disabled={actionLoading}
                >
                  {actionLoading ? "Rejecting..." : "Confirm Reject"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Not Received Modal */}
      {modalState?.action === "dispute" && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2>Report Item Not Received</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeModal}
                aria-label="Close report dialog"
              >
                &times;
              </button>
            </div>

            {modalError && (
              <div className="alert alert-error" role="alert">
                {modalError}
              </div>
            )}

            <form onSubmit={handleDisputeSubmit} className="item-form" noValidate>
              <p className="muted-text" style={{ marginBottom: "10px" }}>
                The item will stay Unavailable and the borrower will be notified.
              </p>
              <div className="form-group">
                <label htmlFor="req-dispute-reason">Explanation (Optional)</label>
                <textarea
                  id="req-dispute-reason"
                  rows="3"
                  placeholder="Add details about the missing handover..."
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                />
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeModal}
                  disabled={actionLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-danger"
                  disabled={actionLoading}
                >
                  {actionLoading ? "Reporting..." : "Report Not Received"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default BorrowRequestsPage;
