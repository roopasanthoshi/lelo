const mongoose = require("mongoose");

// Blueprint (Schema) for notifications stored in MongoDB
const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  message: {
    type: String,
    required: true,
    trim: true,
  },
  type: {
    type: String,
    enum: [
      "request_received",
      "request_accepted",
      "request_rejected",
      "item_returned",
      "date_suggested",
      "counteroffer_received",
      "negotiation_accepted",
      "negotiation_declined",
      "return_requested",
      "return_confirmed",
      "return_disputed",
    ],
    required: true,
  },
  relatedRequestId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "BorrowRequest",
    default: null,
  },
  relatedItemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Item",
    default: null,
  },
  isRead: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

notificationSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
