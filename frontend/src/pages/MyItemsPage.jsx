import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiRequest, getImageUrl } from "../api";
import { BoxIcon, PlusCircleIcon } from "../components/Icons";
import {
  ACTIVE_BORROWING_STATUSES,
  formatDate,
  getEffectiveItemStatus,
  getTodayInputValue,
  isDeadlineExpired,
  toDateInputValue,
} from "../utils/dateUtils";

const CATEGORIES = [
  "Electronics",
  "Books",
  "Stationery",
  "Lab Gear",
  "Sports",
  "Hostel & Daily",
  "Other",
];

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

function MyItemsPage() {
  const location = useLocation();
  const editFileInputRef = useRef(null);

  const [items, setItems] = useState([]);
  const [borrowedItemIds, setBorrowedItemIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(location.state?.message || "");

  // Edit modal state
  const [editingItem, setEditingItem] = useState(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("Electronics");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState("Available");
  const [editDeadline, setEditDeadline] = useState("");
  const [editImageFile, setEditImageFile] = useState(null);
  const [editPreviewUrl, setEditPreviewUrl] = useState("");
  const [editError, setEditError] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Delete confirmation modal state
  const [deletingItem, setDeletingItem] = useState(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const fetchMyItems = async () => {
    try {
      setLoading(true);
      setError("");
      const [itemsData, receivedData] = await Promise.all([
        apiRequest("/api/items/my"),
        apiRequest("/api/requests/received").catch(() => ({ requests: [] })),
      ]);

      setItems(itemsData.items || []);

      // Track items that currently have an active borrowing
      const activeIds = new Set(
        (receivedData.requests || [])
          .filter(
            (req) =>
              ACTIVE_BORROWING_STATUSES.includes(req.status) && req.itemId?._id
          )
          .map((req) => req.itemId._id)
      );
      setBorrowedItemIds(activeIds);
    } catch (err) {
      setError(err.message || "Failed to load your listed items.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyItems();
  }, []);

  useEffect(() => {
    return () => {
      if (editPreviewUrl) {
        URL.revokeObjectURL(editPreviewUrl);
      }
    };
  }, [editPreviewUrl]);

  const openEditModal = (item) => {
    setEditingItem(item);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditDescription(item.description);
    setEditStatus(item.status);
    setEditDeadline(toDateInputValue(item.lendingDeadline));
    setEditImageFile(null);
    if (editPreviewUrl) {
      URL.revokeObjectURL(editPreviewUrl);
    }
    setEditPreviewUrl("");
    setEditError("");
  };

  const closeEditModal = () => {
    setEditingItem(null);
    setEditImageFile(null);
    if (editPreviewUrl) {
      URL.revokeObjectURL(editPreviewUrl);
    }
    setEditPreviewUrl("");
    setEditError("");
  };

  const handleEditImageChange = (e) => {
    setEditError("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setEditError("Please choose a JPG, PNG, WEBP, or GIF image.");
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setEditError("Image file size must be 2 MB or smaller.");
      e.target.value = "";
      return;
    }

    if (editPreviewUrl) {
      URL.revokeObjectURL(editPreviewUrl);
    }
    setEditImageFile(file);
    setEditPreviewUrl(URL.createObjectURL(file));
  };

  const clearNewEditImage = () => {
    if (editPreviewUrl) {
      URL.revokeObjectURL(editPreviewUrl);
    }
    setEditImageFile(null);
    setEditPreviewUrl("");
    if (editFileInputRef.current) {
      editFileInputRef.current.value = "";
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError("");
    setFeedback("");

    if (!editName.trim()) {
      setEditError("Item name cannot be empty.");
      return;
    }

    if (!editDescription.trim() || editDescription.trim().length < 5) {
      setEditError("Description must be at least 5 characters.");
      return;
    }

    if (editDeadline && editDeadline < getTodayInputValue()) {
      setEditError("Lending deadline cannot be in the past.");
      return;
    }

    try {
      setEditSubmitting(true);

      const formData = new FormData();
      formData.append("name", editName.trim());
      formData.append("category", editCategory);
      formData.append("description", editDescription.trim());
      formData.append("status", editStatus);
      if (editDeadline) {
        formData.append("lendingDeadline", editDeadline);
      }
      if (editImageFile) {
        formData.append("image", editImageFile);
      }

      const data = await apiRequest(`/api/items/${editingItem._id}`, {
        method: "PUT",
        body: formData,
      });

      setItems((prev) =>
        prev.map((it) => (it._id === editingItem._id ? data.item : it))
      );
      setFeedback(`"${data.item.name}" updated successfully!`);
      closeEditModal();
    } catch (err) {
      setEditError(err.message || "Failed to update item.");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setFeedback("");
    setError("");

    try {
      setDeleteSubmitting(true);
      await apiRequest(`/api/items/${deletingItem._id}`, {
        method: "DELETE",
      });
      const deletedName = deletingItem.name;
      setDeletingItem(null);
      setFeedback(`"${deletedName}" deleted successfully.`);
      await fetchMyItems();
    } catch (err) {
      setError(err.message || "Failed to delete item.");
      setDeletingItem(null);
    } finally {
      setDeleteSubmitting(false);
    }
  };

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="pill-badge">Manage Listings</span>
          <h1>My Items</h1>
          <p className="muted-text">
            View, edit, update availability, or remove items you&apos;ve listed.
          </p>
        </div>

        <Link to="/add-item" className="btn btn-primary">
          <PlusCircleIcon />
          <span>Add New Item</span>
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
          <div className="spinner" aria-label="Loading your items" />
          <p className="muted-text">Loading your items...</p>
        </div>
      ) : items.length === 0 ? (
        <section className="empty-state-card">
          <div className="empty-icon">
            <BoxIcon />
          </div>
          <h3>You haven&apos;t listed any items yet</h3>
          <p className="muted-text">
            Share calculators, books, chargers, or lab gear so classmates can
            borrow them for free.
          </p>
          <Link to="/add-item" className="btn btn-primary">
            <PlusCircleIcon />
            <span>Add Your First Item</span>
          </Link>
        </section>
      ) : (
        <div className="items-grid">
          {items.map((item) => {
            const effectiveStatus = getEffectiveItemStatus(item);
            const isAvailable = effectiveStatus === "Available";
            const expired = isDeadlineExpired(item);
            const hasActiveBorrowing = borrowedItemIds.has(item._id);

            return (
              <article key={item._id} className="item-card">
                <div className="item-image-wrap">
                  <img
                    src={getImageUrl(item.image)}
                    alt={item.name}
                    className="item-image"
                    onError={(e) => {
                      e.currentTarget.src = getImageUrl(
                        "/uploads/placeholder.svg"
                      );
                    }}
                  />
                  <span
                    className={`status-pill ${
                      isAvailable ? "status-available" : "status-unavailable"
                    }`}
                  >
                    {expired && !hasActiveBorrowing
                      ? "Deadline Passed"
                      : effectiveStatus}
                  </span>
                </div>

                <div className="item-card-body">
                  <span className="item-category">{item.category}</span>
                  <h3 className="item-title">{item.name}</h3>
                  <p className="item-desc">{item.description}</p>

                  {item.lendingDeadline && (
                    <p
                      className={`item-deadline-line ${
                        expired ? "deadline-expired" : ""
                      }`}
                    >
                      Need back by:{" "}
                      <strong>{formatDate(item.lendingDeadline)}</strong>
                      {expired ? " (Expired — edit to relist)" : ""}
                    </p>
                  )}

                  {hasActiveBorrowing && (
                    <p className="active-borrow-note">
                      Currently borrowed (mark returned in Requests first)
                    </p>
                  )}

                  <div className="my-item-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => openEditModal(item)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => setDeletingItem(item)}
                      disabled={hasActiveBorrowing}
                      title={
                        hasActiveBorrowing
                          ? "Cannot delete while item is actively borrowed"
                          : "Delete this item"
                      }
                    >
                      Delete
                    </button>
                    <Link
                      to={`/items/${item._id}`}
                      className="btn btn-ghost btn-sm"
                    >
                      View
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Item Modal */}
      {editingItem && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="modal-card">
            <div className="modal-header">
              <h2 id="edit-modal-title">Edit Item</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeEditModal}
                aria-label="Close edit dialog"
              >
                &times;
              </button>
            </div>

            {editError && (
              <div className="alert alert-error" role="alert">
                {editError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="item-form" noValidate>
              <div className="form-group">
                <label htmlFor="edit-name">Item Name</label>
                <input
                  id="edit-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>

              <div className="form-grid-two">
                <div className="form-group">
                  <label htmlFor="edit-category">Category</label>
                  <select
                    id="edit-category"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="edit-status">Availability</label>
                  <select
                    id="edit-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    disabled={borrowedItemIds.has(editingItem._id)}
                  >
                    <option value="Available">Available</option>
                    <option value="Unavailable">Unavailable</option>
                  </select>
                </div>
              </div>

              {borrowedItemIds.has(editingItem._id) && (
                <p className="muted-text" style={{ fontSize: "0.82rem" }}>
                  Availability is locked while this item has an active accepted
                  borrowing.
                </p>
              )}

              <div className="form-group">
                <label htmlFor="edit-deadline">
                  I need this item back by
                </label>
                <input
                  id="edit-deadline"
                  type="date"
                  min={getTodayInputValue()}
                  value={editDeadline}
                  onChange={(e) => setEditDeadline(e.target.value)}
                />
                <p className="field-hint">
                  Extend this date if your deadline passed and you want to lend
                  this item again.
                </p>
              </div>

              <div className="form-group">
                <label htmlFor="edit-description">Description</label>
                <textarea
                  id="edit-description"
                  rows="3"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="edit-image">Item Image</label>
                <input
                  ref={editFileInputRef}
                  id="edit-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleEditImageChange}
                  className="file-input-hidden"
                />

                <div className="image-preview-box">
                  <img
                    src={editPreviewUrl || getImageUrl(editingItem.image)}
                    alt={editName || editingItem.name}
                    className="image-preview"
                    onError={(e) => {
                      e.currentTarget.src = getImageUrl(
                        "/uploads/placeholder.svg"
                      );
                    }}
                  />
                  <div className="image-preview-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => editFileInputRef.current?.click()}
                    >
                      {editPreviewUrl
                        ? "Choose Different Image"
                        : "Replace Image"}
                    </button>
                    {editPreviewUrl && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={clearNewEditImage}
                      >
                        Keep Current Image
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeEditModal}
                  disabled={editSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={editSubmitting}
                >
                  {editSubmitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2 id="delete-modal-title">Delete Item?</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDeletingItem(null)}
                aria-label="Close delete confirmation"
              >
                &times;
              </button>
            </div>

            <p className="muted-text" style={{ marginBottom: "20px" }}>
              Are you sure you want to delete{" "}
              <strong>&ldquo;{deletingItem.name}&rdquo;</strong>? This action
              cannot be undone.
            </p>

            <div className="form-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setDeletingItem(null)}
                disabled={deleteSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleteSubmitting}
              >
                {deleteSubmitting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MyItemsPage;
