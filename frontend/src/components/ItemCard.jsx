import { Link } from "react-router-dom";
import { getImageUrl } from "../api";
import {
  formatDate,
  getEffectiveItemStatus,
  isDeadlineExpired,
} from "../utils/dateUtils";
import { HeartIcon } from "./Icons";

// Reusable card for displaying a listed item on Dashboard and Browse pages
function ItemCard({ item, isWishlisted = false, onToggleWishlist }) {
  const effectiveStatus = getEffectiveItemStatus(item);
  const isAvailable = effectiveStatus === "Available";
  const expired = isDeadlineExpired(item);
  const ownerName = item.ownerId?.name || "Student";

  return (
    <article className="item-card">
      <div className="item-image-wrap">
        <img
          src={getImageUrl(item.image)}
          alt={item.name}
          className="item-image"
          onError={(e) => {
            e.currentTarget.src = getImageUrl("/uploads/placeholder.svg");
          }}
        />

        {onToggleWishlist && (
          <button
            type="button"
            className={`card-wishlist-btn ${isWishlisted ? "saved" : ""}`}
            onClick={() => onToggleWishlist(item._id)}
            aria-label={
              isWishlisted ? "Remove from wishlist" : "Add to wishlist"
            }
            title={isWishlisted ? "Remove from wishlist" : "Save to wishlist"}
          >
            <HeartIcon filled={isWishlisted} />
          </button>
        )}

        <span
          className={`status-pill ${
            isAvailable ? "status-available" : "status-unavailable"
          }`}
        >
          {expired && item.status === "Available" ? "Expired" : effectiveStatus}
        </span>
      </div>

      <div className="item-card-body">
        <span className="item-category">{item.category}</span>
        <h3 className="item-title">{item.name}</h3>
        <p className="item-desc">{item.description}</p>

        {item.lendingDeadline && (
          <p className={`item-deadline-line ${expired ? "deadline-expired" : ""}`}>
            Return by: <strong>{formatDate(item.lendingDeadline)}</strong>
          </p>
        )}

        <div className="item-card-footer">
          <span className="item-owner">By {ownerName}</span>
          <Link to={`/items/${item._id}`} className="btn btn-primary btn-sm">
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
}

export default ItemCard;
