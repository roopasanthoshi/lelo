import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api";
import { BoxIcon, PlusCircleIcon, SearchIcon } from "../components/Icons";
import ItemCard from "../components/ItemCard";

const CATEGORIES = [
  "All",
  "Electronics",
  "Books",
  "Stationery",
  "Lab Gear",
  "Sports",
  "Hostel & Daily",
  "Other",
];

function BrowseItemsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialSearch = searchParams.get("search") || "";
  const initialCategory = searchParams.get("category") || "All";

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [activeSearch, setActiveSearch] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);

  const [items, setItems] = useState([]);
  const [wishlistIds, setWishlistIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Keep local state in sync if URL query params change (e.g. from Dashboard)
  useEffect(() => {
    const urlSearch = searchParams.get("search") || "";
    const urlCategory = searchParams.get("category") || "All";
    setSearchInput(urlSearch);
    setActiveSearch(urlSearch);
    setSelectedCategory(urlCategory);
  }, [searchParams]);

  // Load saved wishlist item IDs so hearts highlight properly
  useEffect(() => {
    const fetchWishlist = async () => {
      try {
        const data = await apiRequest("/api/wishlist");
        const ids = new Set((data.wishlist || []).map((item) => item._id));
        setWishlistIds(ids);
      } catch {
        // Ignore quietly if wishlist fails to load
      }
    };
    fetchWishlist();
  }, []);

  // Fetch available items from backend whenever search or category changes
  useEffect(() => {
    const fetchItems = async () => {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams();
        if (activeSearch.trim()) {
          params.set("search", activeSearch.trim());
        }
        if (selectedCategory && selectedCategory !== "All") {
          params.set("category", selectedCategory);
        }

        const queryString = params.toString();
        const endpoint = queryString ? `/api/items?${queryString}` : "/api/items";

        const data = await apiRequest(endpoint);
        setItems(data.items || []);
      } catch (err) {
        setError(err.message || "Failed to load items.");
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, [activeSearch, selectedCategory]);

  // Apply URL params cleanly when search or category changes
  const updateFilters = (newSearch, newCategory) => {
    const params = new URLSearchParams();
    if (newSearch.trim()) params.set("search", newSearch.trim());
    if (newCategory && newCategory !== "All") params.set("category", newCategory);
    setSearchParams(params);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateFilters(searchInput, selectedCategory);
  };

  const handleCategoryClick = (category) => {
    updateFilters(searchInput, category);
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setActiveSearch("");
    setSelectedCategory("All");
    setSearchParams({});
  };

  const handleToggleWishlist = async (itemId) => {
    setFeedback("");
    const isSaved = wishlistIds.has(itemId);

    try {
      if (isSaved) {
        await apiRequest(`/api/wishlist/${itemId}`, { method: "DELETE" });
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(itemId);
          return next;
        });
        setFeedback("Removed from your wishlist.");
      } else {
        await apiRequest("/api/wishlist", {
          method: "POST",
          body: JSON.stringify({ itemId }),
        });
        setWishlistIds((prev) => new Set(prev).add(itemId));
        setFeedback("Saved to your wishlist!");
      }
    } catch (err) {
      setError(err.message || "Could not update wishlist.");
    }
  };

  const hasActiveFilters =
    activeSearch.trim() !== "" || selectedCategory !== "All";

  return (
    <div className="page-stack">
      {/* Page Heading */}
      <header className="page-header">
        <div>
          <span className="pill-badge">Campus Catalog</span>
          <h1>Browse Available Items</h1>
          <p className="muted-text">
            Search and filter items currently available to borrow for free.
          </p>
        </div>

        <Link to="/add-item" className="btn btn-primary">
          <PlusCircleIcon />
          <span>Add an Item</span>
        </Link>
      </header>

      {/* Search & Filter Panel */}
      <section className="filter-panel">
        <form onSubmit={handleSearchSubmit} className="dashboard-search-form">
          <div className="search-input-wrap">
            <span className="search-icon-left" aria-hidden="true">
              <SearchIcon />
            </span>
            <input
              type="text"
              placeholder="Search items by name (e.g. calculator, tripod)..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search items by name"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleClearFilters}
            >
              Clear Filters
            </button>
          )}
        </form>

        <div className="category-pills" role="group" aria-label="Filter by category">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              className={`category-pill ${
                selectedCategory === category ? "active" : ""
              }`}
              onClick={() => handleCategoryClick(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      {/* Feedback & Errors */}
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

      {/* Results */}
      {loading ? (
        <div className="loading-box">
          <div className="spinner" aria-label="Loading items" />
          <p className="muted-text">Fetching items from MongoDB...</p>
        </div>
      ) : items.length === 0 ? (
        <section className="empty-state-card">
          <div className="empty-icon">
            <BoxIcon />
          </div>
          <h3>
            {hasActiveFilters
              ? "No matching items found"
              : "No available items right now"}
          </h3>
          <p className="muted-text">
            {hasActiveFilters
              ? "Try a different keyword or clear your category filter."
              : "Be the first student to list an item for borrowing!"}
          </p>
          <div className="empty-actions">
            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleClearFilters}
              >
                Clear Filters
              </button>
            )}
            <Link to="/add-item" className="btn btn-primary">
              <PlusCircleIcon />
              <span>Add an Item</span>
            </Link>
          </div>
        </section>
      ) : (
        <>
          <p className="results-count muted-text">
            Showing <strong>{items.length}</strong> available{" "}
            {items.length === 1 ? "item" : "items"}
            {selectedCategory !== "All" ? ` in ${selectedCategory}` : ""}
            {activeSearch.trim() ? ` matching "${activeSearch.trim()}"` : ""}
          </p>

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
        </>
      )}
    </div>
  );
}

export default BrowseItemsPage;
