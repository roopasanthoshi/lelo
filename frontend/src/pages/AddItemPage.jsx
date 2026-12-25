import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { getTodayInputValue } from "../utils/dateUtils";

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

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function checkImageUrlLoads(url) {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(false), 8000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
}

function AddItemPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Electronics");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Available");
  const [lendingDeadline, setLendingDeadline] = useState("");
  const [imageMethod, setImageMethod] = useState("upload"); // "upload" | "url"
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [urlPreviewStatus, setUrlPreviewStatus] = useState("idle"); // "idle" | "invalid" | "loading" | "loaded" | "error"

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Clean up object URL when preview changes or component unmounts
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const clearUploadState = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setImageFile(null);
    setPreviewUrl("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const clearUrlState = () => {
    setImageUrl("");
    setUrlPreviewStatus("idle");
  };

  const handleMethodSwitch = (nextMethod) => {
    if (nextMethod === imageMethod) return;
    setError("");
    if (nextMethod === "url") {
      clearUploadState();
    } else {
      clearUrlState();
    }
    setImageMethod(nextMethod);
  };

  const handleImageChange = (e) => {
    setError("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type && !ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError("Please select a valid image file (JPG, PNG, WEBP, or GIF).");
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Image file size must be 2 MB or smaller.");
      e.target.value = "";
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    clearUrlState();
    setImageMethod("upload");
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    clearUploadState();
  };

  const handleImageUrlChange = (e) => {
    const nextUrl = e.target.value;
    setError("");
    clearUploadState();
    setImageMethod("url");
    setImageUrl(nextUrl);

    const trimmed = nextUrl.trim();
    if (!trimmed) {
      setUrlPreviewStatus("idle");
    } else if (!isValidHttpUrl(trimmed)) {
      setUrlPreviewStatus("invalid");
    } else {
      setUrlPreviewStatus("loading");
    }
  };

  const handleRemoveImageUrl = () => {
    clearUrlState();
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please enter an item name.");
      return;
    }

    if (!category) {
      setError("Please select a category.");
      return;
    }

    if (!description.trim() || description.trim().length < 5) {
      setError("Please enter a short description (at least 5 characters).");
      return;
    }

    const todayStr = getTodayInputValue();
    if (!lendingDeadline) {
      setError('Please select a return deadline ("I need this item back by").');
      return;
    }

    if (lendingDeadline < todayStr) {
      setError("Lending deadline cannot be in the past.");
      return;
    }

    const trimmedImageUrl = imageUrl.trim();
    if (imageMethod === "url" && trimmedImageUrl) {
      if (!isValidHttpUrl(trimmedImageUrl)) {
        setUrlPreviewStatus("invalid");
        setError("Please enter a valid http:// or https:// image URL.");
        return;
      }

      if (urlPreviewStatus === "error") {
        setError(
          "Could not load an image from this URL. Please check the link or use file upload."
        );
        return;
      }

      if (urlPreviewStatus !== "loaded") {
        setSubmitting(true);
        const loadsCleanly = await checkImageUrlLoads(trimmedImageUrl);
        if (!loadsCleanly) {
          setSubmitting(false);
          setUrlPreviewStatus("error");
          setError(
            "Could not load an image from this URL. Please check the link or use file upload."
          );
          return;
        }
        setUrlPreviewStatus("loaded");
      }
    }

    try {
      setSubmitting(true);

      // Build FormData so Multer on the backend receives item fields and optional file or URL
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("category", category);
      formData.append("description", description.trim());
      formData.append("status", status);
      formData.append("lendingDeadline", lendingDeadline);

      if (imageMethod === "upload" && imageFile) {
        formData.append("image", imageFile);
      } else if (imageMethod === "url" && trimmedImageUrl) {
        formData.append("imageUrl", trimmedImageUrl);
      }

      const data = await apiRequest("/api/items", {
        method: "POST",
        body: formData,
      });

      navigate("/my-items", {
        state: {
          message: `"${data.item?.name || name.trim()}" listed successfully!`,
        },
      });
    } catch (err) {
      setError(err.message || "Failed to list item. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <span className="pill-badge">Share on Campus</span>
          <h1>Add an Item</h1>
          <p className="muted-text">
            List something useful you&apos;re willing to lend to fellow students
            for free.
          </p>
        </div>
      </header>

      <section className="form-card">
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="item-form" noValidate>
          <div className="form-grid-two">
            <div className="form-group">
              <label htmlFor="item-name">Item Name *</label>
              <input
                id="item-name"
                type="text"
                placeholder="e.g. Casio fx-991EX Scientific Calculator"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="item-category">Category *</label>
              <select
                id="item-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="item-description">Description *</label>
            <textarea
              id="item-description"
              rows="4"
              placeholder="Describe the item's condition, accessories included, or helpful details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="form-grid-two">
            <div className="form-group">
              <label htmlFor="item-deadline">I need this item back by *</label>
              <input
                id="item-deadline"
                type="date"
                min={getTodayInputValue()}
                value={lendingDeadline}
                onChange={(e) => setLendingDeadline(e.target.value)}
                required
              />
              <p className="field-hint">
                Borrowers must pick a return date on or before this deadline.
                Your item automatically becomes unavailable after this date.
              </p>
            </div>

            <div className="form-group">
              <label htmlFor="item-status">Availability Status</label>
              <select
                id="item-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="Available">Available</option>
                <option value="Unavailable">Unavailable</option>
              </select>
            </div>
          </div>

          {/* Item Image: Upload from Device OR Paste Image URL */}
          <div className="form-group">
            <label>Item Image (Optional)</label>

            <div
              className="tabs-bar"
              role="tablist"
              aria-label="Choose image input method"
              style={{ marginBottom: "0.75rem" }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={imageMethod === "upload"}
                className={`tab-btn${imageMethod === "upload" ? " active" : ""}`}
                onClick={() => handleMethodSwitch("upload")}
              >
                Upload Image
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={imageMethod === "url"}
                className={`tab-btn${imageMethod === "url" ? " active" : ""}`}
                onClick={() => handleMethodSwitch("url")}
              >
                Image URL
              </button>
            </div>

            {imageMethod === "upload" ? (
              <>
                <input
                  ref={fileInputRef}
                  id="item-image"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="file-input-hidden"
                />

                {previewUrl ? (
                  <div className="image-preview-box">
                    <img
                      src={previewUrl}
                      alt="Selected item preview"
                      className="image-preview"
                    />
                    <div className="image-preview-actions">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Change Image
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={handleRemoveImage}
                      >
                        Remove Image
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="upload-dropzone">
                    <p className="muted-text">
                      JPG, PNG, WEBP, or GIF up to 2 MB. If skipped, a clean LeLo
                      placeholder image will be used.
                    </p>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Choose Image
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div>
                <div
                  style={{
                    display: "flex",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <input
                    id="item-image-url"
                    type="url"
                    placeholder="https://example.com/item-photo.jpg"
                    value={imageUrl}
                    onChange={handleImageUrlChange}
                    aria-label="Item image URL"
                    style={{ flex: "1 1 240px" }}
                    className={
                      urlPreviewStatus === "invalid" ||
                      urlPreviewStatus === "error"
                        ? "input-invalid"
                        : ""
                    }
                  />
                  {imageUrl && (
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={handleRemoveImageUrl}
                    >
                      Remove URL
                    </button>
                  )}
                </div>

                {urlPreviewStatus === "idle" && (
                  <p className="field-hint">
                    Paste a direct http:// or https:// link to an image, or
                    leave blank to use the default placeholder.
                  </p>
                )}

                {urlPreviewStatus === "loading" && (
                  <p className="field-hint">Loading image preview...</p>
                )}

                {urlPreviewStatus === "invalid" && (
                  <p className="field-error">
                    Please enter a valid image URL starting with http:// or
                    https://.
                  </p>
                )}

                {urlPreviewStatus === "error" && (
                  <p className="field-error">
                    Could not load an image from this URL. Check the link or try
                    a different image.
                  </p>
                )}

                {imageUrl.trim() &&
                  isValidHttpUrl(imageUrl.trim()) &&
                  urlPreviewStatus !== "invalid" &&
                  urlPreviewStatus !== "error" && (
                    <div
                      className="image-preview-box"
                      style={{ marginTop: "0.75rem" }}
                    >
                      <img
                        src={imageUrl.trim()}
                        alt="URL item preview"
                        className="image-preview"
                        onLoad={() => setUrlPreviewStatus("loaded")}
                        onError={() => setUrlPreviewStatus("error")}
                      />
                    </div>
                  )}
              </div>
            )}
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate("/my-items")}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Listing Item..." : "List Item"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default AddItemPage;
