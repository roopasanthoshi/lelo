import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { HeartIcon } from "../components/Icons";
import ItemCard from "../components/ItemCard";

function WishlistPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadWishlist = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await apiRequest("/api/wishlist");
      setItems(data.wishlist || []);
    } catch (err) {
      setError(err.message || "Failed to load your wishlist.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWishlist();
  }, []);

  const handleRemoveFromWishlist = async (itemId) => {
    setFeedback("");
    setError("");

    try {
      await apiRequest(`/api/wishlist/${itemId}`, { method: "DELETE" });
      setItems((prev) => prev.filter((item) => item._id !== itemId));
      setFeedback("Removed from your wishlist.");
    } catch (err) {
      setError(err.message || "Could not remove item from wishlist.");
    }
  };

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="pill-badge">Saved Items</span>
          <h1>My Wishlist</h1>
          <p className="muted-text">
            Items you saved to check out or borrow later.
          </p>
        </div>

        <Link to="/browse" className="btn btn-outline">
          Browse More Items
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
          <div className="spinner" aria-label="Loading wishlist" />
          <p className="muted-text">Loading saved items...</p>
        </div>
      ) : items.length === 0 ? (
        <section className="empty-state-card">
          <div className="empty-icon">
            <HeartIcon />
          </div>
          <h3>Your wishlist is empty</h3>
          <p className="muted-text">
            Tap the heart icon on any item while browsing to save it here for
            quick access later.
          </p>
          <Link to="/browse" className="btn btn-primary">
            Browse Items
          </Link>
        </section>
      ) : (
        <>
          <p className="results-count muted-text">
            You have <strong>{items.length}</strong> saved{" "}
            {items.length === 1 ? "item" : "items"}
          </p>

          <div className="items-grid">
            {items.map((item) => (
              <div key={item._id} className="wishlist-card-wrap">
                <ItemCard
                  item={item}
                  isWishlisted={true}
                  onToggleWishlist={handleRemoveFromWishlist}
                />
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm btn-full wishlist-remove-bar"
                  onClick={() => handleRemoveFromWishlist(item._id)}
                >
                  Remove from Wishlist
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default WishlistPage;
