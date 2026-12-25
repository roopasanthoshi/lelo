import { useEffect, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { apiRequest } from "../api";
import {
  BellIcon,
  BoxIcon,
  HeartIcon,
  InboxIcon,
  PlusCircleIcon,
  SearchIcon,
} from "../components/Icons";
import ItemCard from "../components/ItemCard";
import { useAuth } from "../context/AuthContext";

const POPULAR_CATEGORIES = [
  "Electronics",
  "Books",
  "Stationery",
  "Lab Gear",
  "Sports",
  "Hostel & Daily",
  "Other",
];

function DashboardPage() {
  const { user } = useAuth();
  const { unreadCount = 0 } = useOutletContext() || {};
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [wishlistIds, setWishlistIds] = useState(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchDashboardItems = async () => {
      try {
        setLoading(true);
        setError("");
        const [itemsData, wishlistData] = await Promise.all([
          apiRequest("/api/items"),
          apiRequest("/api/wishlist").catch(() => ({ wishlist: [] })),
        ]);
        setItems(itemsData.items || []);
        setWishlistIds(
          new Set((wishlistData.wishlist || []).map((item) => item._id))
        );
      } catch (err) {
        setError(err.message || "Could not load items from the server.");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardItems();
  }, []);

  const handleToggleWishlist = async (itemId) => {
    const isSaved = wishlistIds.has(itemId);
    try {
      if (isSaved) {
        await apiRequest(`/api/wishlist/${itemId}`, { method: "DELETE" });
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(itemId);
          return next;
        });
      } else {
        await apiRequest("/api/wishlist", {
          method: "POST",
          body: JSON.stringify({ itemId }),
        });
        setWishlistIds((prev) => new Set(prev).add(itemId));
      }
    } catch (err) {
      setError(err.message || "Could not update wishlist.");
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/browse?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/browse");
    }
  };

  // Backend returns items sorted newest-first, so the first 4 are recently added
  const recentlyAddedItems = items.slice(0, 4);

  return (
    <div className="dashboard-page">
      {/* Welcome & Search Banner */}
      <section className="dashboard-hero">
        <div className="dashboard-hero-text">
          <span className="pill-badge">Student Dashboard</span>
          <h1>Welcome back, {user?.name || "Student"}!</h1>
          <p className="muted-text">
            Need It? LeLo. Have It? DeDo! Find items shared by students around
            you or list something helpful today.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="dashboard-search-form">
          <div className="search-input-wrap">
            <span className="search-icon-left" aria-hidden="true">
              <SearchIcon />
            </span>
            <input
              type="text"
              placeholder="Search calculators, books, chargers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search available items"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </form>
      </section>

      {/* Quick Shortcuts */}
      <section className="shortcuts-grid" aria-label="Quick shortcuts">
        <Link to="/add-item" className="shortcut-card shortcut-accent">
          <div className="shortcut-icon">
            <PlusCircleIcon />
          </div>
          <div>
            <h3>Add an Item</h3>
            <p>Lend something you aren&apos;t using</p>
          </div>
        </Link>

        <Link to="/requests" className="shortcut-card">
          <div className="shortcut-icon">
            <InboxIcon />
          </div>
          <div>
            <h3>Borrow Requests</h3>
            <p>Track sent &amp; received requests</p>
          </div>
        </Link>

        <Link to="/wishlist" className="shortcut-card">
          <div className="shortcut-icon">
            <HeartIcon />
          </div>
          <div>
            <h3>My Wishlist</h3>
            <p>View items you saved for later</p>
          </div>
        </Link>

        <Link to="/notifications" className="shortcut-card">
          <div className="shortcut-icon">
            <BellIcon />
          </div>
          <div>
            <h3>
              Notifications{" "}
              {unreadCount > 0 && (
                <span className="inline-count-pill">{unreadCount} new</span>
              )}
            </h3>
            <p>Check request approvals &amp; returns</p>
          </div>
        </Link>
      </section>

      {/* Popular Categories */}
      <section className="dashboard-section">
        <div className="section-header">
          <div>
            <h2>Browse by Category</h2>
            <p className="muted-text">Jump directly into what you need</p>
          </div>
          <Link to="/browse" className="text-link">
            View all items &rarr;
          </Link>
        </div>

        <div className="category-pills">
          {POPULAR_CATEGORIES.map((category) => (
            <Link
              key={category}
              to={`/browse?category=${encodeURIComponent(category)}`}
              className="category-pill"
            >
              {category}
            </Link>
          ))}
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="loading-box">
          <div className="spinner" aria-label="Loading items" />
          <p className="muted-text">Loading items from MongoDB...</p>
        </div>
      ) : items.length === 0 ? (
        /* Empty State when MongoDB has no items yet */
        <section className="empty-state-card">
          <div className="empty-icon">
            <BoxIcon />
          </div>
          <h3>No items listed yet</h3>
          <p className="muted-text">
            Be the first student on LeLo to share an item—like a scientific
            calculator, textbook, or lab gear!
          </p>
          <Link to="/add-item" className="btn btn-primary">
            <PlusCircleIcon />
            <span>List the First Item</span>
          </Link>
        </section>
      ) : (
        <>
          {/* Recently Added Items */}
          <section className="dashboard-section">
            <div className="section-header">
              <div>
                <h2>Recently Added Items</h2>
                <p className="muted-text">Freshly shared by fellow students</p>
              </div>
              <Link to="/browse" className="text-link">
                See all &rarr;
              </Link>
            </div>

            <div className="items-grid">
              {recentlyAddedItems.map((item) => (
                <ItemCard
                  key={item._id}
                  item={item}
                  isWishlisted={wishlistIds.has(item._id)}
                  onToggleWishlist={handleToggleWishlist}
                />
              ))}
            </div>
          </section>

          {/* Available Items */}
          <section className="dashboard-section">
            <div className="section-header">
              <div>
                <h2>Available Items ({items.length})</h2>
                <p className="muted-text">Ready to borrow right now for free</p>
              </div>
            </div>

            <div className="items-grid">
              {items.map((item) => (
                <ItemCard
                  key={item._id}
                  item={item}
                  isWishlisted={wishlistIds.has(item._id)}
                  onToggleWishlist={handleToggleWishlist}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default DashboardPage;
