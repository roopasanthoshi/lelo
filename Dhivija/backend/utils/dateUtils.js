// Shared date-only helpers to avoid timezone off-by-one bugs with YYYY-MM-DD dates

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

// Convert a YYYY-MM-DD string, ISO string, or Date object into UTC midnight Date
const parseDateOnly = (rawValue) => {
  if (!rawValue) return null;

  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();
    const match = DATE_ONLY_REGEX.exec(trimmed);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      const utcDate = new Date(Date.UTC(year, month - 1, day));
      // Verify the calendar date actually exists (rejects e.g. 2026-02-31)
      if (
        utcDate.getUTCFullYear() !== year ||
        utcDate.getUTCMonth() !== month - 1 ||
        utcDate.getUTCDate() !== day
      ) {
        return null;
      }
      return utcDate;
    }
  }

  const parsed = rawValue instanceof Date ? rawValue : new Date(rawValue);
  if (Number.isNaN(parsed.getTime())) return null;

  return new Date(
    Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
  );
};

// Return today's calendar date (using server local date) normalized to UTC midnight
const getTodayDateOnly = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
};

// Check if a date-only value is strictly before today
const isPastDate = (rawDate) => {
  const date = parseDateOnly(rawDate);
  if (!date) return false;
  return date.getTime() < getTodayDateOnly().getTime();
};

// Legacy items without a lendingDeadline are treated as not expired
const isDeadlinePassed = (lendingDeadline) => {
  if (!lendingDeadline) return false;
  return isPastDate(lendingDeadline);
};

// Return true if dateA <= dateB at date-only precision
const isDateOnOrBefore = (dateA, dateB) => {
  const a = parseDateOnly(dateA);
  const b = parseDateOnly(dateB);
  if (!a || !b) return false;
  return a.getTime() <= b.getTime();
};

// Compute whether an item can currently accept borrowing requests
const isItemEffectivelyAvailable = (item) => {
  if (!item) return false;
  return item.status === "Available" && !isDeadlinePassed(item.lendingDeadline);
};

// Format a Date into a clean human-readable label like "27 Dec 2026"
const formatDateShort = (rawDate) => {
  const date = parseDateOnly(rawDate);
  if (!date) return "N/A";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

module.exports = {
  parseDateOnly,
  getTodayDateOnly,
  isPastDate,
  isDeadlinePassed,
  isDateOnOrBefore,
  isItemEffectivelyAvailable,
  formatDateShort,
};
