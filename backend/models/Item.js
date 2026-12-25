const mongoose = require("mongoose");

// Blueprint (Schema) for an item listed for borrowing in MongoDB
const itemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Item name is required"],
    trim: true,
  },
  category: {
    type: String,
    required: [true, "Category is required"],
    trim: true,
  },
  description: {
    type: String,
    required: [true, "Description is required"],
    trim: true,
  },
  image: {
    type: String,
    default: "/uploads/placeholder.svg",
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  status: {
    type: String,
    enum: ["Available", "Unavailable"],
    default: "Available",
  },
  // Optional at schema level so legacy listings remain valid; required when creating new items
  lendingDeadline: {
    type: Date,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

itemSchema.index({ status: 1, lendingDeadline: 1 });
itemSchema.index({ ownerId: 1 });

module.exports = mongoose.model("Item", itemSchema);
