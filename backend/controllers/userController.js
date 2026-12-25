const mongoose = require("mongoose");
const User = require("../models/User");
const Item = require("../models/Item");
const BorrowRequest = require("../models/BorrowRequest");
const Notification = require("../models/Notification");

const { formatItemResponse } = require("./itemController");

// ==================== WISHLIST ====================

// GET /api/wishlist (Protected)
const getWishlist = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).populate({
      path: "wishlist",
      populate: { path: "ownerId", select: "name email" },
    });

    // Remove any null entries in case an item was deleted
    const wishlist = (user.wishlist || [])
      .filter((item) => item !== null)
      .map(formatItemResponse);

    return res.status(200).json({ wishlist });
  } catch (error) {
    console.error("Get wishlist error:", error.message);
    return res.status(500).json({ message: "Failed to fetch wishlist." });
  }
};

// POST /api/wishlist (Protected)
const addToWishlist = async (req, res) => {
  try {
    const itemId = req.body.itemId || req.params.itemId;

    if (!itemId || !mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ message: "Valid itemId is required." });
    }

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({ message: "Item not found." });
    }

    const user = await User.findById(req.user._id);
    const alreadySaved = user.wishlist.some(
      (id) => id.toString() === itemId.toString()
    );

    if (alreadySaved) {
      return res
        .status(400)
        .json({ message: "Item is already in your wishlist." });
    }

    user.wishlist.push(item._id);
    await user.save();

    return res.status(201).json({
      message: "Item added to wishlist!",
      wishlist: user.wishlist,
    });
  } catch (error) {
    console.error("Add to wishlist error:", error.message);
    return res.status(500).json({ message: "Failed to add item to wishlist." });
  }
};

// DELETE /api/wishlist/:itemId (Protected)
const removeFromWishlist = async (req, res) => {
  try {
    const { itemId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ message: "Invalid item ID." });
    }

    const user = await User.findById(req.user._id);
    user.wishlist = user.wishlist.filter(
      (id) => id.toString() !== itemId.toString()
    );
    await user.save();

    return res.status(200).json({
      message: "Item removed from wishlist.",
      wishlist: user.wishlist,
    });
  } catch (error) {
    console.error("Remove from wishlist error:", error.message);
    return res
      .status(500)
      .json({ message: "Failed to remove item from wishlist." });
  }
};

// ==================== NOTIFICATIONS ====================

// GET /api/notifications (Protected)
const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .populate({
        path: "relatedRequestId",
        select:
          "status itemId requestedReturnDate proposedReturnDate agreedReturnDate createdAt",
        populate: {
          path: "itemId",
          select: "name category status lendingDeadline",
        },
      })
      .populate("relatedItemId", "name category status lendingDeadline")
      .sort({ createdAt: -1 });

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return res.status(200).json({ notifications, unreadCount });
  } catch (error) {
    console.error("Get notifications error:", error.message);
    return res.status(500).json({ message: "Failed to fetch notifications." });
  }
};

// PATCH /api/notifications/:id/read (Protected)
const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid notification ID." });
    }

    const notification = await Notification.findById(id);
    if (!notification) {
      return res.status(404).json({ message: "Notification not found." });
    }

    if (notification.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "You can only update your own notifications.",
      });
    }

    notification.isRead = true;
    await notification.save();

    return res.status(200).json({
      message: "Notification marked as read.",
      notification,
    });
  } catch (error) {
    console.error("Mark notification read error:", error.message);
    return res.status(500).json({ message: "Failed to update notification." });
  }
};

// PATCH /api/notifications/read-all (Protected)
const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { isRead: true }
    );

    return res.status(200).json({
      message: "All notifications marked as read.",
    });
  } catch (error) {
    console.error("Mark all notifications read error:", error.message);
    return res
      .status(500)
      .json({ message: "Failed to update notifications." });
  }
};

// ==================== STUDENT PROFILE ====================

// GET /api/users/profile (Protected)
// Returns profile info, listed items, and borrowing activity
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "-passwordHash -resetOtpHash -resetOtpExpiresAt -resetOtpAttempts -resetOtpVerified"
    );

    const rawListedItems = await Item.find({ ownerId: req.user._id }).sort({
      createdAt: -1,
    });
    const listedItems = rawListedItems.map(formatItemResponse);

    const sentRequests = await BorrowRequest.find({
      requesterId: req.user._id,
    })
      .populate("itemId", "name category image status lendingDeadline")
      .populate("ownerId", "name email")
      .sort({ createdAt: -1 });

    const receivedRequests = await BorrowRequest.find({
      ownerId: req.user._id,
    })
      .populate("itemId", "name category image status lendingDeadline")
      .populate("requesterId", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber || "",
        createdAt: user.createdAt,
      },
      listedItems,
      borrowingActivity: {
        sentRequests,
        receivedRequests,
      },
    });
  } catch (error) {
    console.error("Get profile error:", error.message);
    return res.status(500).json({ message: "Failed to fetch profile." });
  }
};

// PUT /api/users/profile (Protected)
// Allows the logged-in student to update their own name, email, and mobile number
const updateProfile = async (req, res) => {
  try {
    const { name, email, mobileNumber } = req.body;
    const user = await User.findById(req.user._id);

    if (name !== undefined) {
      const cleanName = User.cleanAndValidateName(name);
      if (!cleanName) {
        return res.status(400).json({
          message: "Full name must contain only letters and spaces.",
        });
      }
      user.name = cleanName;
    }

    if (email !== undefined) {
      const cleanEmail = User.cleanAndValidateEmail(email);
      if (!cleanEmail) {
        return res
          .status(400)
          .json({ message: "Please enter a valid email address." });
      }

      const emailOwner = await User.findOne({ email: cleanEmail });
      if (emailOwner && emailOwner._id.toString() !== user._id.toString()) {
        return res.status(400).json({
          message: "This email is already registered.",
        });
      }
      user.email = cleanEmail;
    }

    if (mobileNumber !== undefined) {
      const cleanRaw = String(mobileNumber).trim();
      if (!cleanRaw) {
        return res
          .status(400)
          .json({ message: "Mobile number cannot be empty." });
      }

      const normalizedMobile = User.normalizeIndianMobile(cleanRaw);
      if (!normalizedMobile) {
        return res.status(400).json({
          message: "Mobile number must be a valid 10-digit Indian number.",
        });
      }

      const mobileOwner = await User.findOne({
        mobileNumber: normalizedMobile,
      });
      if (mobileOwner && mobileOwner._id.toString() !== user._id.toString()) {
        return res.status(400).json({
          message: "This mobile number is already registered.",
        });
      }
      user.mobileNumber = normalizedMobile;
    }

    await user.save();

    return res.status(200).json({
      message: "Profile updated successfully!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobileNumber: user.mobileNumber || "",
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error.message);
    return res.status(500).json({ message: "Failed to update profile." });
  }
};

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getProfile,
  updateProfile,
};
