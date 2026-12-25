const express = require("express");
const {
  getItems,
  getMyItems,
  getItemById,
  createItem,
  updateItem,
  deleteItem,
} = require("../controllers/itemController");
const protect = require("../middleware/authMiddleware");
const handleImageUpload = require("../middleware/uploadMiddleware");

const router = express.Router();

// Public route for browsing available items
router.get("/", getItems);

// Protected route for logged-in student's listed items (must come before /:id)
router.get("/my", protect, getMyItems);

// Protected single item details (allows logged-in students to view owner's contact number)
router.get("/:id", protect, getItemById);

// Protected item management routes (with image upload support)
router.post("/", protect, handleImageUpload, createItem);
router.put("/:id", protect, handleImageUpload, updateItem);
router.delete("/:id", protect, deleteItem);

module.exports = router;
