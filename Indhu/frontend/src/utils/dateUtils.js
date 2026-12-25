// Shared date formatting & status helpers for LeLo frontend

export function formatDate(dateString) {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatDateTime(dateString) {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// Convert Date/ISO string into YYYY-MM-DD for <input type="date">
export function toDateInputValue(dateString) {
  if (!dateString) return "";
  if (typeof dateString === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return dateString;
  }
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Today's local calendar date as YYYY-MM-DD for <input type="date" min={...}>
export function getTodayInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isDeadlineExpired(item) {
  if (!item?.lendingDeadline) return false;
  if (typeof item.deadlineExpired === "boolean") return item.deadlineExpired;
  return toDateInputValue(item.lendingDeadline) < getTodayInputValue();
}

export function getEffectiveItemStatus(item) {
  if (!item) return "Unavailable";
  if (item.effectiveStatus) return item.effectiveStatus;
  if (item.status !== "Available") return "Unavailable";
  return isDeadlineExpired(item) ? "Unavailable" : "Available";
}

export const ACTIVE_BORROWING_STATUSES = [
  "Accepted",
  "Return Pending Confirmation",
  "Return Disputed",
];

export const ACTIVE_REQUEST_STATUSES = [
  "Pending",
  "Negotiation Pending",
  ...ACTIVE_BORROWING_STATUSES,
];

export const REJECTION_REASONS = [
  "I need this item earlier.",
  "Item is temporarily unavailable.",
  "I cannot lend this item at the moment.",
  "Other",
];

export function getStatusClass(status) {
  switch (status) {
    case "Accepted":
      return "req-status-accepted";
    case "Negotiation Pending":
      return "req-status-negotiation";
    case "Return Pending Confirmation":
      return "req-status-return-pending";
    case "Return Disputed":
      return "req-status-disputed";
    case "Rejected":
      return "req-status-rejected";
    case "Returned":
      return "req-status-returned";
    default:
      return "req-status-pending";
  }
}
