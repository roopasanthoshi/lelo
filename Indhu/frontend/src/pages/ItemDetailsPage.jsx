import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest, getImageUrl } from "../api";
import { ArrowLeftIcon, HeartIcon, WhatsAppIcon } from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import {
  ACTIVE_BORROWING_STATUSES,
  ACTIVE_REQUEST_STATUSES,
  formatDate,
  getEffectiveItemStatus,
  getStatusClass,
  getTodayInputValue,
  isDeadlineExpired,
  toDateInputValue,
} from "../utils/dateUtils";

function ItemDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [item, setItem] = useState(null);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [activeSentRequest, setActiveSentRequest] = useState(null);
  const [acceptedOwnerRequest, setAcceptedOwnerRequest] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [wishlistSubmitting, setWishlistSubmitting] = useState(false);
  const [whatsappLoading, setWhatsappLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  // Borrow request modal state
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [requestedReturnDate, setRequestedReturnDate] = useState("");
  const [borrowError, setBorrowError] = useState("");
  const [requestSubmitting, setRequestSubmitting] = useState(false);

  useEffect(() => {
    const loadItemDetails = async () => {
      try {
        setLoading(true);
        setError("");

        const [itemData, wishlistData, sentData, receivedData] =
          await Promise.all([
            apiRequest(`/api/items/${id}`),
            apiRequest("/api/wishlist").catch(() => ({ wishlist: [] })),
            apiRequest("/api/requests/sent").catch(() => ({ requests: [] })),
            apiRequest("/api/requests/received").catch(() => ({
              requests: [],
            })),
          ]);

        setItem(itemData.item);

        const saved = (wishlistData.wishlist || []).some(
          (w) => w._id === itemData.item._id
        );
        setIsWishlisted(saved);

        // Check if logged-in student already has an active sent request for this item
        const activeSent = (sentData.requests || []).find(
          (req) =>
            req.itemId?._id === itemData.item._id &&
            ACTIVE_REQUEST_STATUSES.includes(req.status)
        );
        setActiveSentRequest(activeSent || null);

        // Check if logged-in student (if owner) has an active borrowing for this item
        const acceptedOwner = (receivedData.requests || []).find(
          (req) =>
            req.itemId?._id === itemData.item._id &&
            ACTIVE_BORROWING_STATUSES.includes(req.status)
        );
        setAcceptedOwnerRequest(acceptedOwner || null);
      } catch (err) {
        setError(err.message || "Could not load item details.");
      } finally {
        setLoading(false);
      }
    };

    loadItemDetails();
  }, [id]);

  const openBorrowModal = () => {
    setBorrowError("");
    setActionError("");
    setActionMessage("");
    const today = getTodayInputValue();
    const maxDate = toDateInputValue(item?.lendingDeadline);
    if (!requestedReturnDate) {
      setRequestedReturnDate(maxDate && maxDate >= today ? maxDate : today);
    }
    setShowBorrowModal(true);
  };

  const handleBorrowSubmit = async (e) => {
    e.preventDefault();
    setBorrowError("");

    const today = getTodayInputValue();
    const maxDate = toDateInputValue(item?.lendingDeadline);

    if (!requestedReturnDate) {
      setBorrowError('Please select a return date ("I promise to return this item by").');
      return;
    }

    if (requestedReturnDate < today) {
      setBorrowError("Requested return date cannot be in the past.");
      return;
    }

    if (maxDate && requestedReturnDate > maxDate) {
      setBorrowError(
        `Requested return date cannot exceed the owner's lending deadline (${formatDate(
          item.lendingDeadline
        )}).`
      );
      return;
    }

    try {
      setRequestSubmitting(true);
      const data = await apiRequest("/api/requests", {
        method: "POST",
        body: JSON.stringify({
          itemId: item._id,
          requestedReturnDate,
        }),
      });

      setShowBorrowModal(false);
      setActiveSentRequest(data.request || { status: "Pending" });
      setActionMessage(
        "Borrow request sent successfully! The owner has been notified."
      );
    } catch (err) {
      setBorrowError(err.message || "Failed to send borrow request.");
    } finally {
      setRequestSubmitting(false);
    }
  };

  const handleToggleWishlist = async () => {
    setActionMessage("");
    setActionError("");

    try {
      setWishlistSubmitting(true);
      if (isWishlisted) {
        await apiRequest(`/api/wishlist/${item._id}`, { method: "DELETE" });
        setIsWishlisted(false);
        setActionMessage("Removed from your wishlist.");
      } else {
        await apiRequest("/api/wishlist", {
          method: "POST",
          body: JSON.stringify({ itemId: item._id }),
        });
        setIsWishlisted(true);
        setActionMessage("Added to your wishlist!");
      }
    } catch (err) {
      setActionError(err.message || "Could not update wishlist.");
    } finally {
      setWishlistSubmitting(false);
    }
  };

  const handleOpenWhatsApp = async (requestId) => {
    setActionMessage("");
    setActionError("");

    try {
      setWhatsappLoading(true);
      const data = await apiRequest(`/api/requests/${requestId}/whatsapp`);
      if (!data.available || !data.whatsappUrl) {
        setActionError(data.message || "Contact number not available");
        return;
      }
      window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setActionError(err.message || "Unable to open WhatsApp chat.");
    } finally {
      setWhatsappLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-box">
        <div className="spinner" aria-label="Loading item details" />
        <p className="muted-text">Loading item details...</p>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="empty-state-card">
        <h2>Item not found</h2>
        <p className="muted-text">
          {error || "This item may have been removed."}
        </p>
        <Link to="/browse" className="btn btn-primary">
          Back to Browse Items
        </Link>
      </div>
    );
  }

  const isOwner = item.ownerId?._id === user?.id;
  const effectiveStatus = getEffectiveItemStatus(item);
  const expired = isDeadlineExpired(item);
  const isAvailable = effectiveStatus === "Available";
  const activeBorrowingRequest = isOwner
    ? acceptedOwnerRequest
    : activeSentRequest &&
      ACTIVE_BORROWING_STATUSES.includes(activeSentRequest.status)
    ? activeSentRequest
    : null;
  const todayInput = getTodayInputValue();
  const maxDateInput = toDateInputValue(item.lendingDeadline);

  return (
    <div className="page-stack">
      <div>
        <Link to="/browse" className="btn btn-outline btn-sm">
          <ArrowLeftIcon />
          <span>Back to Browse</span>
        </Link>
      </div>

      <article className="details-card">
        {/* Large Item Image */}
        <div className="details-image-wrap">
          <img
            src={getImageUrl(item.image)}
            alt={item.name}
            className="details-image"
            onError={(e) => {
              e.currentTarget.src = getImageUrl("/uploads/placeholder.svg");
            }}
          />
        </div>

        {/* Item Info */}
        <div className="details-body">
          <div className="details-badges">
            <span className="pill-badge" style={{ marginBottom: 0 }}>
              {item.category}
            </span>
            <span
              className={`status-badge-inline ${
                isAvailable ? "status-available" : "status-unavailable"
              }`}
            >
              {expired && item.status === "Available"
                ? "Unavailable (Deadline Passed)"
                : effectiveStatus}
            </span>
          </div>

          <h1 className="details-title">{item.name}</h1>

          <div className="details-section">
            <h3>Description</h3>
            <p className="details-description">{item.description}</p>
          </div>

          {/* Lending Deadline Box */}
          <div
            className={`deadline-info-box ${
              expired ? "deadline-info-expired" : ""
            }`}
          >
            <span className="deadline-info-label">
              Owner&apos;s Lending Deadline
            </span>
            <strong className="deadline-info-value">
              {item.lendingDeadline
                ? formatDate(item.lendingDeadline)
                : "No deadline specified (legacy listing)"}
            </strong>
            {expired ? (
              <p className="deadline-info-note">
                This deadline has passed. The item is currently unavailable for
                new requests until the owner updates it.
              </p>
            ) : item.lendingDeadline ? (
              <p className="deadline-info-note">
                Borrowers must return this item on or before this date.
              </p>
            ) : null}
          </div>

          {/* Owner Info (Phone number is STRICTLY private until request acceptance) */}
          <div className="owner-box">
            <div className="user-avatar">
              {item.ownerId?.name?.charAt(0).toUpperCase() || "S"}
            </div>
            <div>
              <span className="owner-label">Listed by</span>
              <strong className="owner-name">
                {item.ownerId?.name || "Student"}
              </strong>
              <p className="owner-privacy-note">
                Phone number &amp; WhatsApp contact are shared only after a
                borrowing request is accepted.
              </p>
            </div>
          </div>

          {/* Action Messages */}
          {actionMessage && (
            <div className="alert alert-success" role="status">
              {actionMessage}
            </div>
          )}
          {actionError && (
            <div className="alert alert-error" role="alert">
              {actionError}
            </div>
          )}

          {/* Action Buttons */}
          <div className="details-actions">
            {isOwner ? (
              <div className="owner-notice">
                <span>This is your own listed item.</span>
                <Link to="/my-items" className="text-link">
                  Manage in My Items &rarr;
                </Link>
              </div>
            ) : activeSentRequest ? (
              <div className="request-sent-notice">
                <span>
                  Request Status:{" "}
                  <span
                    className={`req-status-badge ${getStatusClass(
                      activeSentRequest.status
                    )}`}
                  >
                    {activeSentRequest.status}
                  </span>
                </span>
                {activeSentRequest._id && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => navigate(`/requests/${activeSentRequest._id}`)}
                  >
                    View Borrowing Details
                  </button>
                )}
              </div>
            ) : !isAvailable ? (
              <div className="unavailable-notice">
                {expired
                  ? "This item's lending deadline has passed and it cannot be borrowed right now."
                  : "This item is currently unavailable for borrowing."}
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={openBorrowModal}
              >
                Borrow Request
              </button>
            )}

            {/* WhatsApp button ONLY visible during an accepted active borrowing */}
            {activeBorrowingRequest && (
              <>
                <Link
                  to={`/requests/${activeBorrowingRequest._id}`}
                  className="btn btn-outline btn-lg"
                >
                  Borrowing Details
                </Link>
                {activeBorrowingRequest.contactAvailable && (
                  <button
                    type="button"
                    className="btn btn-whatsapp btn-lg"
                    onClick={() => handleOpenWhatsApp(activeBorrowingRequest._id)}
                    disabled={whatsappLoading}
                  >
                    <WhatsAppIcon />
                    <span>
                      {whatsappLoading ? "Opening..." : "Chat on WhatsApp"}
                    </span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              className={`btn btn-outline btn-lg ${
                isWishlisted ? "wishlist-active-btn" : ""
              }`}
              onClick={handleToggleWishlist}
              disabled={wishlistSubmitting}
            >
              <HeartIcon filled={isWishlisted} />
              <span>
                {isWishlisted ? "Saved in Wishlist" : "Add to Wishlist"}
              </span>
            </button>
          </div>
        </div>
      </article>

      {/* Borrow Request Modal */}
      {showBorrowModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="borrow-modal-title"
        >
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2 id="borrow-modal-title">Send Borrow Request</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowBorrowModal(false)}
                aria-label="Close borrow request form"
              >
                &times;
              </button>
            </div>

            <div className="borrow-modal-summary">
              <p>
                <strong>Item:</strong> {item.name}
              </p>
              <p>
                <strong>Owner&apos;s Lending Deadline:</strong>{" "}
                {item.lendingDeadline
                  ? formatDate(item.lendingDeadline)
                  : "No deadline set"}
              </p>
            </div>

            {borrowError && (
              <div className="alert alert-error" role="alert">
                {borrowError}
              </div>
            )}

            <form onSubmit={handleBorrowSubmit} className="item-form" noValidate>
              <div className="form-group">
                <label htmlFor="borrow-return-date">
                  I promise to return this item by *
                </label>
                <input
                  id="borrow-return-date"
                  type="date"
                  min={todayInput}
                  max={maxDateInput || undefined}
                  value={requestedReturnDate}
                  onChange={(e) => {
                    setBorrowError("");
                    setRequestedReturnDate(e.target.value);
                  }}
                  required
                />
                <p className="field-hint">
                  Choose today or a later date
                  {item.lendingDeadline
                    ? `, on or before ${formatDate(item.lendingDeadline)}.`
                    : "."}
                </p>
              </div>

              <p className="muted-text" style={{ fontSize: "0.82rem" }}>
                Your phone number stays hidden while pending or under
                negotiation. It is shared only after the owner accepts.
              </p>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowBorrowModal(false)}
                  disabled={requestSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={requestSubmitting}
                >
                  {requestSubmitting ? "Sending..." : "Submit Borrow Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ItemDetailsPage;
