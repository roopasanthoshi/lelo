const mongoose = require("mongoose");
const Item = require("../models/Item");
const User = require("../models/User");
const BorrowRequest = require("../models/BorrowRequest");
const {
  uploadBufferToCloudinary,
  deleteImageFromCloudinary,
} = require("../config/cloudinary");
const {
  parseDateOnly,
  getTodayDateOnly,
  isPastDate,
  isDeadlinePassed,
  isDateOnOrBefore,
  isItemEffectivelyAvailable,
} = require("../utils/dateUtils");

// Attach computed availability fields so frontend always reflects lending deadlines accurately
const formatItemResponse = (itemDoc) => {
  const obj = typeof itemDoc.toObject === "function" ? itemDoc.toObject() : { ...itemDoc };
  const deadlineExpired = isDeadlinePassed(obj.lendingDeadline);
  const effectivelyAvailable = isItemEffectivelyAvailable(obj);

  return {
    ...obj,
    deadlineExpired,
    effectiveStatus: effectivelyAvailable ? "Available" : "Unavailable",
  };
};

// GET /api/items
// Returns available items with optional search (?search=...), category (?category=...), and status
const getItems = async (req, res) => {
  try {
    const { search, category, status } = req.query;
    const filter = {};
    const today = getTodayDateOnly();

    // By default, show only Available items whose lending deadline has not passed
    if (status === "all") {
      // No status filter
    } else if (status === "Unavailable") {
      filter.$or = [
        { status: "Unavailable" },
        { lendingDeadline: { $ne: null, $lt: today } },
      ];
    } else {
      filter.status = "Available";
      filter.$or = [
        { lendingDeadline: null },
        { lendingDeadline: { $exists: false } },
        { lendingDeadline: { $gte: today } },
      ];
    }

    // Filter by category when provided (ignore "All")
    if (category && category.trim() !== "" && category !== "All") {
      filter.category = category.trim();
    }

    // Search by item name (case-insensitive)
    if (search && search.trim() !== "") {
      filter.name = { $regex: search.trim(), $options: "i" };
    }

    // Public API: NEVER expose phone numbers
    const rawItems = await Item.find(filter)
      .populate("ownerId", "name email")
      .sort({ createdAt: -1 });

    const items = rawItems.map(formatItemResponse);
    return res.status(200).json({ items });
  } catch (error) {
    console.error("Get items error:", error.message);
    return res.status(500).json({ message: "Failed to fetch items." });
  }
};

// GET /api/items/my (Protected)
// Returns all items listed by the currently logged-in student
const getMyItems = async (req, res) => {
  try {
    const rawItems = await Item.find({ ownerId: req.user._id })
      .populate("ownerId", "name email")
      .sort({ createdAt: -1 });

    const items = rawItems.map(formatItemResponse);
    return res.status(200).json({ items });
  } catch (error) {
    console.error("Get my items error:", error.message);
    return res.status(500).json({ message: "Failed to fetch your items." });
  }
};

// GET /api/items/:id (Protected)
// Returns details for one item WITHOUT exposing the owner's phone number
// Phone numbers are strictly released only via accepted borrowing endpoints
const getItemById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid item ID." });
    }

    const item = await Item.findById(id).populate("ownerId", "name email");
    if (!item) {
      return res.status(404).json({ message: "Item not found." });
    }

    return res.status(200).json({ item: formatItemResponse(item) });
  } catch (error) {
    console.error("Get item by ID error:", error.message);
    return res.status(500).json({ message: "Failed to fetch item details." });
  }
};

// Helper to validate an external image URL (http:// or https:// only)
const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

// POST /api/items (Protected)
// Creates a new item listing with required lendingDeadline (no phone number stored on item)
const createItem = async (req, res) => {
  try {
    const { name, category, description, status, imageUrl, lendingDeadline } =
      req.body;

    if (!name || !category || !description) {
      return res.status(400).json({
        message: "Please provide item name, category, and description.",
      });
    }

    if (!lendingDeadline) {
      return res.status(400).json({
        message: 'Please select a lending deadline ("I need this item back by").',
      });
    }

    const parsedDeadline = parseDateOnly(lendingDeadline);
    if (!parsedDeadline) {
      return res.status(400).json({
        message: "Please enter a valid lending deadline date.",
      });
    }

    if (isPastDate(parsedDeadline)) {
      return res.status(400).json({
        message: "Lending deadline cannot be in the past.",
      });
    }

    const itemStatus = status === "Unavailable" ? "Unavailable" : "Available";
    let imagePath = "/uploads/placeholder.svg";

    if (req.file) {
      const uploadResult = await uploadBufferToCloudinary(req.file.buffer);
      imagePath = uploadResult.secure_url;
    } else if (typeof imageUrl === "string" && imageUrl.trim() !== "") {
      const trimmedUrl = imageUrl.trim();
      if (!isValidHttpUrl(trimmedUrl)) {
        return res.status(400).json({
          message: "Please provide a valid http:// or https:// image URL.",
        });
      }
      imagePath = trimmedUrl;
    }

    const newItem = await Item.create({
      name: name.trim(),
      category: category.trim(),
      description: description.trim(),
      image: imagePath,
      ownerId: req.user._id,
      status: itemStatus,
      lendingDeadline: parsedDeadline,
    });

    const populatedItem = await newItem.populate("ownerId", "name email");

    return res.status(201).json({
      message: "Item listed successfully!",
      item: formatItemResponse(populatedItem),
    });
  } catch (error) {
    console.error("Create item error:", error.message);
    return res.status(500).json({ message: "Failed to create item." });
  }
};

// PUT /api/items/:id (Protected, owner only)
// Updates an existing item's details, availability, or lending deadline
const updateItem = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid item ID." });
    }

    const item = await Item.findById(id);
    if (!item) {
      return res.status(404).json({ message: "Item not found." });
    }

    if (item.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "You can only update your own items.",
      });
    }

    const activeBorrowing = await BorrowRequest.findOne({
      itemId: item._id,
      status: { $in: BorrowRequest.ACTIVE_BORROWING_STATUSES },
    });

    const { name, category, description, status, lendingDeadline } = req.body;

    if (name !== undefined && name.trim() !== "") {
      item.name = name.trim();
    }
    if (category !== undefined && category.trim() !== "") {
      item.category = category.trim();
    }
    if (description !== undefined && description.trim() !== "") {
      item.description = description.trim();
    }

    if (lendingDeadline !== undefined && String(lendingDeadline).trim() !== "") {
      const parsedDeadline = parseDateOnly(lendingDeadline);
      if (!parsedDeadline) {
        return res.status(400).json({
          message: "Please enter a valid lending deadline date.",
        });
      }

      if (isPastDate(parsedDeadline)) {
        return res.status(400).json({
          message: "Lending deadline cannot be in the past.",
        });
      }

      // Do not shorten deadline earlier than an active agreed return date
      if (
        activeBorrowing?.agreedReturnDate &&
        !isDateOnOrBefore(activeBorrowing.agreedReturnDate, parsedDeadline)
      ) {
        return res.status(400).json({
          message:
            "Lending deadline cannot be earlier than the currently agreed return date.",
        });
      }

      item.lendingDeadline = parsedDeadline;
    }

    if (status === "Available" || status === "Unavailable") {
      if (status === "Available") {
        if (activeBorrowing) {
          return res.status(400).json({
            message:
              "Cannot set status to Available while this item is actively borrowed.",
          });
        }
        if (isDeadlinePassed(item.lendingDeadline)) {
          return res.status(400).json({
            message:
              "This item's lending deadline has passed. Extend the deadline first to make it Available.",
          });
        }
      }
      item.status = status;
    }

    const previousImage = item.image;
    let uploadedNewImage = false;

    if (req.file) {
      const uploadResult = await uploadBufferToCloudinary(req.file.buffer);
      item.image = uploadResult.secure_url;
      uploadedNewImage = true;
    }

    await item.save();

    if (uploadedNewImage && previousImage && previousImage !== item.image) {
      await deleteImageFromCloudinary(previousImage);
    }

    const updatedItem = await item.populate("ownerId", "name email");

    return res.status(200).json({
      message: "Item updated successfully!",
      item: formatItemResponse(updatedItem),
    });
  } catch (error) {
    console.error("Update item error:", error.message);
    return res.status(500).json({ message: "Failed to update item." });
  }
};

// DELETE /api/items/:id (Protected, owner only)
// Deletes an item listed by the logged-in student
const deleteItem = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid item ID." });
    }

    const item = await Item.findById(id);
    if (!item) {
      return res.status(404).json({ message: "Item not found." });
    }

    if (item.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "You can only delete your own items.",
      });
    }

    // Prevent deleting an item with an active borrowing or pending return confirmation/dispute
    const activeBorrowing = await BorrowRequest.findOne({
      itemId: item._id,
      status: { $in: BorrowRequest.ACTIVE_BORROWING_STATUSES },
    });
    if (activeBorrowing) {
      return res.status(400).json({
        message:
          "Cannot delete an item with an active borrowing. Confirm its return first.",
      });
    }

    const imageToClean = item.image;
    await item.deleteOne();

    await deleteImageFromCloudinary(imageToClean);

    // Clean up wishlist references and open pending/negotiating requests for this deleted item
    await User.updateMany({}, { $pull: { wishlist: item._id } });
    await BorrowRequest.deleteMany({
      itemId: item._id,
      status: { $in: ["Pending", "Negotiation Pending"] },
    });

    return res.status(200).json({ message: "Item deleted successfully!" });
  } catch (error) {
    console.error("Delete item error:", error.message);
    return res.status(500).json({ message: "Failed to delete item." });
  }
};

module.exports = {
  getItems,
  getMyItems,
  getItemById,
  createItem,
  updateItem,
  deleteItem,
  formatItemResponse,
};
