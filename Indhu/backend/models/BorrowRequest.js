const mongoose = require("mongoose");

const REQUEST_STATUSES = [
  "Pending",
  "Negotiation Pending",
  "Accepted",
  "Rejected",
  "Return Pending Confirmation",
  "Returned",
  "Return Disputed",
];

// Statuses where the item is actively lent out (blocks other borrowings)
const ACTIVE_BORROWING_STATUSES = [
  "Accepted",
  "Return Pending Confirmation",
  "Return Disputed",
];

// Statuses considered active for duplicate-request checks
const ACTIVE_REQUEST_STATUSES = [
  "Pending",
  "Negotiation Pending",
  ...ACTIVE_BORROWING_STATUSES,
];

// Statuses where owner and borrower may view each other's phone number / WhatsApp
const CONTACT_VISIBLE_STATUSES = [...ACTIVE_BORROWING_STATUSES];

const negotiationEntrySchema = new mongoose.Schema(
  {
    proposedBy: {
      type: String,
      enum: ["owner", "borrower"],
      required: true,
    },
    proposedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    proposedDate: {
      type: Date,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: "",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// Blueprint (Schema) for a student's borrowing request in MongoDB
const borrowRequestSchema = new mongoose.Schema({
  itemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Item",
    required: true,
  },
  requesterId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  requestedReturnDate: {
    type: Date,
    default: null,
  },
  proposedReturnDate: {
    type: Date,
    default: null,
  },
  proposedBy: {
    type: String,
    enum: ["owner", "borrower", null],
    default: null,
  },
  agreedReturnDate: {
    type: Date,
    default: null,
  },
  negotiationHistory: {
    type: [negotiationEntrySchema],
    default: [],
  },
  rejectionReason: {
    type: String,
    trim: true,
    default: null,
  },
  status: {
    type: String,
    enum: REQUEST_STATUSES,
    default: "Pending",
  },
  returnRequestedAt: {
    type: Date,
    default: null,
  },
  returnConfirmedAt: {
    type: Date,
    default: null,
  },
  returnDisputeReason: {
    type: String,
    trim: true,
    default: null,
  },
  returnDisputedAt: {
    type: Date,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

borrowRequestSchema.index({ itemId: 1, status: 1 });
borrowRequestSchema.index({ requesterId: 1, status: 1 });
borrowRequestSchema.index({ ownerId: 1, status: 1 });

// Enforce at the database level that an item can never have two simultaneously active borrowings
borrowRequestSchema.index(
  { itemId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_BORROWING_STATUSES },
    },
    name: "unique_active_borrowing_per_item",
  }
);

const BorrowRequest = mongoose.model("BorrowRequest", borrowRequestSchema);

BorrowRequest.REQUEST_STATUSES = REQUEST_STATUSES;
BorrowRequest.ACTIVE_BORROWING_STATUSES = ACTIVE_BORROWING_STATUSES;
BorrowRequest.ACTIVE_REQUEST_STATUSES = ACTIVE_REQUEST_STATUSES;
BorrowRequest.CONTACT_VISIBLE_STATUSES = CONTACT_VISIBLE_STATUSES;

module.exports = BorrowRequest;
