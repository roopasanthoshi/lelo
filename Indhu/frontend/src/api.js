// Base URL of our Express backend server (set VITE_API_URL in production on Vercel)
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

// Converts a stored image path (like "/uploads/placeholder.svg") to a full URL
export function getImageUrl(imagePath) {
  if (!imagePath) return `${API_BASE_URL}/uploads/placeholder.svg`;
  if (imagePath.startsWith("http")) return imagePath;
  return `${API_BASE_URL}${imagePath}`;
}

// Formats "+919876543210" as "+91 9876543210" or returns fallback text
export function formatMobileDisplay(mobileNumber) {
  if (!mobileNumber) return "Contact number not available";
  if (mobileNumber.startsWith("+91") && mobileNumber.length === 13) {
    return `+91 ${mobileNumber.slice(3)}`;
  }
  return mobileNumber;
}

// Reusable helper for calling backend REST APIs
export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem("lelo_token");
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  // Safely parse JSON response
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || "Something went wrong.");
    error.status = response.status;
    throw error;
  }

  return data;
}
