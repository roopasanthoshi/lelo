import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest, getImageUrl } from "../api";
import { ArrowLeftIcon, WhatsAppIcon } from "../components/Icons";
import {
  formatDate,
  formatDateTime,
  getStatusClass,
  getTodayInputValue,
  REJECTION_REASONS,
  toDateInputValue,
} from "../utils/dateUtils";

function BorrowingDetailsPage() {
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Modals: null | "accept" | "accept-proposal" | "reject" | "propose" | "decline" | "mark-returned" | "confirm-return" | "dispute"
  const [modalMode, setModalMode] = useState(null);
  const [proposedDate, setProposedDate] = useState("");
  const [proposedNote, setProposedNote] = useState("");
  const [rejectReason, setRejectReason] = useState(REJECTION_REASONS[0]);
  const [customRejectReason, setCustomRejectReason] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [modalError, setModalError] = useState("");

  const loadDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await apiRequest(`/api/requests/${id}`);
      setData(res);
    } catch (err) {
      setError(err.message || "Could not load borrowing details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const closeModal = () => {
    setModalMode(null);
    setModalError("");
    setProposedNote("");
    setCustomRejectReason("");
    setDisputeReason("");
  };

  const openProposeModal = () => {
    setModalError("");
    const req = data?.request;
    const baseDate =
      toDateInputValue(req?.proposedReturnDate) ||
      toDateInputValue(req?.requestedReturnDate) ||
      getTodayInputValue();
    setProposedDate(baseDate);
    setProposedNote("");
    setModalMode("propose");
  };

  const performAction = async (endpoint, body = undefined) => {
    setModalError("");
    setFeedback("");
    setError("");
    try {
      setActionLoading(true);
      const res = await apiRequest(`/api/requests/${id}${endpoint}`, {
        method: "PATCH",
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      closeModal();
      setFeedback(res.message || "Updated successfully!");
      await loadDetails();
    } catch (err) {
      setModalError(err.message || "Action failed. Please try again.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleProposeSubmit = async (e) => {
    e.preventDefault();
    const today = getTodayInputValue();
    const maxDate = toDateInputValue(data?.request?.itemId?.lendingDeadline);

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
          data.request.itemId.lendingDeadline
        )}).`
      );
      return;
    }

    await performAction("/propose-date", {
      proposedDate,
      note: proposedNote.trim(),
    });
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (rejectReason === "Other" && !customRejectReason.trim()) {
      setModalError('Please add a brief explanation for selecting "Other".');
      return;
    }
    await performAction("/reject", {
      reason: rejectReason,
      customReason: customRejectReason.trim(),
    });
  };

  const handleDisputeSubmit = async (e) => {
    e.preventDefault();
    await performAction("/report-not-received", {
      reason: disputeReason.trim(),
    });
  };

  if (loading) {
    return (
      <div className="loading-box">
        <div className="spinner" aria-label="Loading borrowing details" />
        <p className="muted-text">Loading borrowing details...</p>
      </div>
    );
  }

  if (error || !data?.request) {
    return (
      <div className="empty-state-card">
        <h2>Borrowing request not found</h2>
        <p className="muted-text">
          {error || "This request may have been removed or you do not have access."}
        </p>
        <Link to="/requests" className="btn btn-primary">
          Back to Borrow Requests
        </Link>
      </div>
    );
  }

  const { request: req, viewerRole, contactVisible, contactInfo } = data;
  const item = req.itemId;
  const isOwner = viewerRole === "owner";
  const otherUser = isOwner ? req.requesterId : req.ownerId;
  const maxDateInput = toDateInputValue(item?.lendingDeadline);
  const todayInput = getTodayInputValue();

  const canOwnerAcceptPending = isOwner && req.status === "Pending";
  const canOwnerRespondCounter =
    isOwner &&
    req.status === "Negotiation Pending" &&
    req.proposedBy === "borrower";
  const canBorrowerRespondProposal =
    !isOwner &&
    req.status === "Negotiation Pending" &&
    req.proposedBy === "owner";
  const waitingOnOther =
    req.status === "Negotiation Pending" &&
    ((isOwner && req.proposedBy === "owner") ||
      (!isOwner && req.proposedBy === "borrower"));
  const canBorrowerMarkReturned =
    !isOwner &&
    (req.status === "Accepted" || req.status === "Return Disputed");
  const canOwnerConfirmReturn =
    isOwner &&
    (req.status === "Return Pending Confirmation" ||
      req.status === "Return Disputed" ||
      req.status === "Accepted");
  const canOwnerReportNotReceived =
    isOwner && req.status === "Return Pending Confirmation";

  return (
    <div className="page-stack">
      <div className="details-top-nav">
        <Link to="/requests" className="btn btn-outline btn-sm">
          <ArrowLeftIcon />
          <span>Back to Borrow Requests</span>
        </Link>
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

      <article className="details-card borrowing-details-card">
        <div className="details-image-wrap">
          <img
            src={getImageUrl(item?.image)}
            alt={item?.name || "Item"}
            className="details-image"
            onError={(e) => {
              e.currentTarget.src = getImageUrl("/uploads/placeholder.svg");
            }}
          />
        </div>

        <div className="details-body">
          <div className="details-badges">
            <span className="pill-badge" style={{ marginBottom: 0 }}>
              {isOwner ? "You are the Owner" : "You are the Borrower"}
            </span>
            <span className={`req-status-badge ${getStatusClass(req.status)}`}>
              {req.status}
            </span>
          </div>

          <h1 className="details-title">
            {item ? (
              <Link to={`/items/${item._id}`} className="text-link">
                {item.name}
              </Link>
            ) : (
              "Deleted Item"
            )}
          </h1>

          {/* Dates Overview Grid */}
          <div className="dates-summary-grid">
            <div className="date-summary-item">
              <span className="date-summary-label">Owner&apos;s Lending Deadline</span>
              <strong>{formatDate(item?.lendingDeadline)}</strong>
            </div>
            <div className="date-summary-item">
              <span className="date-summary-label">Requested Return Date</span>
              <strong>{formatDate(req.requestedReturnDate)}</strong>
            </div>
            {req.status === "Negotiation Pending" && req.proposedReturnDate && (
              <div className="date-summary-item date-summary-highlight">
                <span className="date-summary-label">
                  Proposed Return Date ({req.proposedBy === "owner" ? "by Owner" : "by Borrower"})
                </span>
                <strong>{formatDate(req.proposedReturnDate)}</strong>
              </div>
            )}
            {req.agreedReturnDate && (
              <div className="date-summary-item date-summary-agreed">
                <span className="date-summary-label">Agreed Return Date</span>
                <strong>{formatDate(req.agreedReturnDate)}</strong>
              </div>
            )}
            {req.returnRequestedAt && (
              <div className="date-summary-item">
                <span className="date-summary-label">Marked Returned On</span>
                <strong>{formatDateTime(req.returnRequestedAt)}</strong>
              </div>
            )}
            {req.returnConfirmedAt && (
              <div className="date-summary-item">
                <span className="date-summary-label">Return Confirmed On</span>
                <strong>{formatDateTime(req.returnConfirmedAt)}</strong>
              </div>
            )}
          </div>

          {/* Rejection / Dispute Info Banners */}
          {req.status === "Rejected" && req.rejectionReason && (
            <div className="alert alert-error">
              <strong>Reason:</strong> {req.rejectionReason}
            </div>
          )}

          {req.status === "Return Disputed" && (
            <div className="alert alert-error">
              <strong>Return Not Received Yet:</strong>{" "}
              {req.returnDisputeReason ||
                "Owner reported that the item has not been received."}
            </div>
          )}

          {req.status === "Return Pending Confirmation" && !isOwner && (
            <div className="alert alert-info">
              Waiting for the owner to confirm they received the item.
            </div>
          )}

          {waitingOnOther && (
            <div className="alert alert-info">
              Waiting for the {isOwner ? "borrower" : "owner"} to respond to
              your proposed return date ({formatDate(req.proposedReturnDate)}).
            </div>
          )}

          {/* Contact & WhatsApp Card — STRICTLY visible only during accepted borrowing */}
          {contactVisible && contactInfo ? (
            <div className="contact-revealed-card">
              <div className="contact-revealed-info">
                <span className="owner-label">
                  {isOwner ? "Borrower Contact" : "Owner Contact"} (Shared for handover)
                </span>
                <strong className="owner-name">{contactInfo.name}</strong>
                <p className="owner-mobile">{contactInfo.mobileNumber}</p>
              </div>
              <a
                href={contactInfo.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp"
              >
                <WhatsAppIcon />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          ) : contactVisible ? (
            <div className="owner-box">
              <div className="user-avatar">
                {otherUser?.name?.charAt(0).toUpperCase() || "S"}
              </div>
              <div>
                <span className="owner-label">
                  {isOwner ? "Borrower" : "Owner"}
                </span>
                <strong className="owner-name">
                  {otherUser?.name || "Student"}
                </strong>
                <p className="owner-privacy-note">
                  This student has not added a mobile number to their profile
                  yet.
                </p>
              </div>
            </div>
          ) : (
            <div className="owner-box">
              <div className="user-avatar">
                {otherUser?.name?.charAt(0).toUpperCase() || "S"}
              </div>
              <div>
                <span className="owner-label">
                  {isOwner ? "Borrower" : "Owner"}
                </span>
                <strong className="owner-name">
                  {otherUser?.name || "Student"}
                </strong>
                <p className="owner-privacy-note">
                  {req.status === "Returned"
                    ? "Return completed — phone numbers and WhatsApp contact are now hidden again."
                    : "Phone numbers and WhatsApp contact remain hidden until a request is accepted."}
                </p>
              </div>
            </div>
          )}

          {/* Role-based Action Controls */}
          <div className="details-actions">
            {canOwnerAcceptPending && (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setModalMode("accept")}
                >
                  Accept Request
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={openProposeModal}
                >
                  Suggest Another Date
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  onClick={() => {
                    setModalError("");
                    setModalMode("reject");
                  }}
                >
                  Reject Request
                </button>
              </>
            )}

            {(canOwnerRespondCounter || canBorrowerRespondProposal) && (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setModalError("");
                    setModalMode("accept-proposal");
                  }}
                >
                  Accept Suggested Date
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={openProposeModal}
                >
                  Suggest Another Date
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  onClick={() => {
                    setModalError("");
                    setModalMode("decline");
                  }}
                >
                  Decline Negotiation
                </button>
              </>
            )}

            {canBorrowerMarkReturned && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setModalError("");
                  setModalMode("mark-returned");
                }}
              >
                Mark as Returned
              </button>
            )}

            {canOwnerConfirmReturn && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setModalError("");
                  setModalMode("confirm-return");
                }}
              >
                Confirm Return
              </button>
            )}

            {canOwnerReportNotReceived && (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => {
                  setModalError("");
                  setModalMode("dispute");
                }}
              >
                Report Not Received
              </button>
            )}
          </div>
        </div>
      </article>

      {/* Negotiation History Timeline */}
      {Array.isArray(req.negotiationHistory) &&
        req.negotiationHistory.length > 0 && (
          <section className="form-card">
            <h2 style={{ marginBottom: "14px" }}>Return Date Timeline</h2>
            <ul className="negotiation-timeline">
              {req.negotiationHistory.map((entry, idx) => (
                <li key={idx} className="timeline-item">
                  <span className="timeline-dot" />
                  <div className="timeline-body">
                    <div className="timeline-header">
                      <strong>
                        {entry.proposedBy === "owner" ? "Owner" : "Borrower"}{" "}
                        proposed {formatDate(entry.proposedDate)}
                      </strong>
                      <span className="muted-text" style={{ fontSize: "0.8rem" }}>
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="muted-text" style={{ marginTop: "4px" }}>
                        &ldquo;{entry.note}&rdquo;
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

      {/* Confirmation & Action Modals */}
      {modalMode === "accept" && (
        <ConfirmDialog
          title="Accept Borrow Request?"
          body={`Accept this request with return date ${formatDate(
            req.requestedReturnDate
          )}? The item will become Unavailable and other pending requests will be declined. Contact numbers will be visible to both students.`}
          confirmLabel="Confirm Accept"
          confirmClass="btn-primary"
          loading={actionLoading}
          error={modalError}
          onCancel={closeModal}
          onConfirm={() => performAction("/accept")}
        />
      )}

      {modalMode === "accept-proposal" && (
        <ConfirmDialog
          title="Accept Suggested Date?"
          body={`Agree to return "${item?.name}" by ${formatDate(
            req.proposedReturnDate
          )}? The item will be marked Unavailable and contact details will be enabled for both students.`}
          confirmLabel="Accept Suggested Date"
          confirmClass="btn-primary"
          loading={actionLoading}
          error={modalError}
          onCancel={closeModal}
          onConfirm={() => performAction("/accept-proposal")}
        />
      )}

      {modalMode === "decline" && (
        <ConfirmDialog
          title="Decline Negotiation?"
          body="Declining closes this borrowing request and notifies the other student. Phone numbers will remain hidden."
          confirmLabel="Decline Negotiation"
          confirmClass="btn-danger"
          loading={actionLoading}
          error={modalError}
          onCancel={closeModal}
          onConfirm={() => performAction("/decline-negotiation")}
        />
      )}

      {modalMode === "mark-returned" && (
        <ConfirmDialog
          title="Mark Item as Returned?"
          body={`Notify the owner that you have returned "${item?.name}"? The item stays Unavailable until the owner confirms receipt.`}
          confirmLabel="Submit Return"
          confirmClass="btn-primary"
          loading={actionLoading}
          error={modalError}
          onCancel={closeModal}
          onConfirm={() => performAction("/mark-returned")}
        />
      )}

      {modalMode === "confirm-return" && (
        <ConfirmDialog
          title="Confirm Item Received?"
          body={`Confirm that you received "${item?.name}" back? Contact numbers will be hidden again. The item will become Available only if its lending deadline (${formatDate(
            item?.lendingDeadline
          )}) has not passed.`}
          confirmLabel="Confirm Return"
          confirmClass="btn-primary"
          loading={actionLoading}
          error={modalError}
          onCancel={closeModal}
          onConfirm={() => performAction("/confirm-return")}
        />
      )}

      {modalMode === "propose" && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2>Suggest Another Return Date</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeModal}
                aria-label="Close dialog"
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
                <label htmlFor="detail-propose-date">Proposed Return Date *</label>
                <input
                  id="detail-propose-date"
                  type="date"
                  min={todayInput}
                  max={maxDateInput || undefined}
                  value={proposedDate}
                  onChange={(e) => setProposedDate(e.target.value)}
                  required
                />
                {item?.lendingDeadline && (
                  <p className="field-hint">
                    Must be on or before {formatDate(item.lendingDeadline)}.
                  </p>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="detail-propose-note">Optional Note</label>
                <textarea
                  id="detail-propose-note"
                  rows="2"
                  placeholder="e.g. I have an exam on the 26th..."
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

      {modalMode === "reject" && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2>Reject Borrow Request</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeModal}
                aria-label="Close dialog"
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
                <label htmlFor="detail-reject-reason">Reason for Rejection *</label>
                <select
                  id="detail-reject-reason"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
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
                  <label htmlFor="detail-reject-custom">Custom Explanation *</label>
                  <textarea
                    id="detail-reject-custom"
                    rows="3"
                    placeholder="Briefly explain why you cannot lend this item..."
                    value={customRejectReason}
                    onChange={(e) => setCustomRejectReason(e.target.value)}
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

      {modalMode === "dispute" && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2>Report Item Not Received</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeModal}
                aria-label="Close dialog"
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
                <label htmlFor="detail-dispute-reason">Explanation (Optional)</label>
                <textarea
                  id="detail-dispute-reason"
                  rows="3"
                  placeholder="Add helpful details about the missing handover..."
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

function ConfirmDialog({
  title,
  body,
  confirmLabel,
  confirmClass,
  loading,
  error,
  onCancel,
  onConfirm,
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card modal-card-sm">
        <div className="modal-header">
          <h2>{title}</h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
          >
            &times;
          </button>
        </div>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}
        <p className="muted-text" style={{ marginBottom: "20px" }}>
          {body}
        </p>
        <div className="form-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${confirmClass}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Updating..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default BorrowingDetailsPage;
