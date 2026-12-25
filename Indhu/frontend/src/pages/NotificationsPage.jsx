import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { apiRequest } from "../api";
import { BellIcon } from "../components/Icons";
import { formatDateTime } from "../utils/dateUtils";

function getTypeLabel(type) {
  switch (type) {
    case "request_received":
      return { label: "New Request", className: "notif-type-received" };
    case "request_accepted":
      return { label: "Accepted", className: "notif-type-accepted" };
    case "request_rejected":
      return { label: "Rejected", className: "notif-type-rejected" };
    case "date_suggested":
      return { label: "Date Suggested", className: "notif-type-negotiation" };
    case "counteroffer_received":
      return { label: "Counteroffer", className: "notif-type-negotiation" };
    case "negotiation_accepted":
      return { label: "Date Agreed", className: "notif-type-accepted" };
    case "negotiation_declined":
      return { label: "Declined", className: "notif-type-rejected" };
    case "return_requested":
      return { label: "Return Pending", className: "notif-type-return-pending" };
    case "return_confirmed":
    case "item_returned":
      return { label: "Returned", className: "notif-type-returned" };
    case "return_disputed":
      return { label: "Not Received", className: "notif-type-rejected" };
    default:
      return { label: "Update", className: "notif-type-returned" };
  }
}

function NotificationsPage() {
  const { refreshUnreadCount } = useOutletContext() || {};

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await apiRequest("/api/notifications");
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      if (refreshUnreadCount) {
        refreshUnreadCount();
      }
    } catch (err) {
      setError(err.message || "Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkAsRead = async (id) => {
    setError("");
    setFeedback("");

    try {
      setUpdatingId(id);
      await apiRequest(`/api/notifications/${id}/read`, { method: "PATCH" });
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      if (refreshUnreadCount) {
        await refreshUnreadCount();
      }
    } catch (err) {
      setError(err.message || "Could not mark notification as read.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setError("");
    setFeedback("");

    try {
      setMarkingAll(true);
      await apiRequest("/api/notifications/read-all", { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      setFeedback("All notifications marked as read.");
      if (refreshUnreadCount) {
        await refreshUnreadCount();
      }
    } catch (err) {
      setError(err.message || "Could not mark all notifications as read.");
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="pill-badge">
            {unreadCount > 0 ? `${unreadCount} Unread` : "All Caught Up"}
          </span>
          <h1>Notifications</h1>
          <p className="muted-text">
            Stay updated on requests, date negotiations, approvals, rejections,
            and returns.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleMarkAllRead}
            disabled={markingAll}
          >
            {markingAll ? "Marking..." : "Mark All as Read"}
          </button>
        )}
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
          <div className="spinner" aria-label="Loading notifications" />
          <p className="muted-text">Loading your notifications...</p>
        </div>
      ) : notifications.length === 0 ? (
        <section className="empty-state-card">
          <div className="empty-icon">
            <BellIcon />
          </div>
          <h3>No notifications yet</h3>
          <p className="muted-text">
            When you receive a borrow request, counteroffer, or return update,
            it will appear here.
          </p>
          <Link to="/browse" className="btn btn-primary">
            Browse Available Items
          </Link>
        </section>
      ) : (
        <div className="notifications-list">
          {notifications.map((notif) => {
            const typeMeta = getTypeLabel(notif.type);
            const relatedRequestId =
              notif.relatedRequestId?._id || notif.relatedRequestId;
            const relatedItem =
              notif.relatedRequestId?.itemId || notif.relatedItemId;
            const relatedStatus = notif.relatedRequestId?.status;

            const detailsLink = relatedRequestId
              ? `/requests/${relatedRequestId}`
              : relatedItem?._id
              ? `/items/${relatedItem._id}`
              : "/requests";

            return (
              <article
                key={notif._id}
                className={`notification-card ${
                  notif.isRead ? "read" : "unread"
                }`}
              >
                <div className="notification-main">
                  <div className="notification-top">
                    <span className={`notif-type-badge ${typeMeta.className}`}>
                      {typeMeta.label}
                    </span>

                    {!notif.isRead ? (
                      <span className="unread-pill">Unread</span>
                    ) : (
                      <span className="read-label">Read</span>
                    )}

                    <span className="notif-time">
                      {formatDateTime(notif.createdAt)}
                    </span>
                  </div>

                  <p className="notification-message">{notif.message}</p>

                  {relatedItem && (
                    <div className="notification-related">
                      <span>
                        Item:{" "}
                        <Link
                          to={`/items/${relatedItem._id}`}
                          className="text-link"
                        >
                          {relatedItem.name}
                        </Link>
                      </span>
                      {relatedStatus && (
                        <span>
                          &middot; Status: <strong>{relatedStatus}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="notification-actions">
                  <Link to={detailsLink} className="btn btn-outline btn-sm">
                    {relatedRequestId ? "View Details" : "View Item"}
                  </Link>
                  {!notif.isRead && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleMarkAsRead(notif._id)}
                      disabled={updatingId === notif._id}
                    >
                      {updatingId === notif._id
                        ? "Saving..."
                        : "Mark as Read"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default NotificationsPage;
