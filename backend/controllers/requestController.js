const mongoose = require("mongoose");
const BorrowRequest = require("../models/BorrowRequest");
const Item = require("../models/Item");
const Notification = require("../models/Notification");
const {
  parseDateOnly,
  isPastDate,
  isDeadlinePassed,
  isDateOnOrBefore,
  isItemEffectivelyAvailable,
  formatDateShort,
} = require("../utils/dateUtils");

const REJECTION_REASONS = [
  "I need this item earlier.",
  "Item is temporarily unavailable.",
  "I cannot lend this item at the moment.",
  "Other",
];

const canViewContact = (status) =>
  BorrowRequest.CONTACT_VISIBLE_STATUSES.includes(status);

// Build a valid WhatsApp click-to-chat URL formatted with country code 91
const buildWhatsAppData = (student) => {
  const rawMobile = String(student?.mobileNumber || "").trim();
  const digits = rawMobile.replace(/\D/g, "");
  if (!digits) {
    return null;
  }

  let formattedDigits = digits;
  if (digits.length === 10) {
    formattedDigits = `91${digits}`;
  } else if (digits.length === 12 && digits.startsWith("91")) {
    formattedDigits = digits;
  }

  const displayNumber =
    formattedDigits.length === 12 && formattedDigits.startsWith("91")
      ? `+91 ${formattedDigits.slice(2)}`
      : `+${formattedDigits}`;

  return {
    name: student.name || "Student",
    mobileNumber: displayNumber,
    whatsappUrl: `https://wa.me/${formattedDigits}`,
  };
};

// Annotate request item sub-object with computed deadlineExpired/effectiveStatus
const attachItemAvailability = (obj) => {
  if (obj.itemId && typeof obj.itemId === "object") {
    obj.itemId.deadlineExpired = isDeadlinePassed(obj.itemId.lendingDeadline);
    obj.itemId.effectiveStatus = isItemEffectivelyAvailable(obj.itemId)
      ? "Available"
      : "Unavailable";
  }
};

// Strictly strip phone numbers from a request list item according to privacy rules
const sanitizeRequestForList = (doc, viewerRole) => {
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  attachItemAvailability(obj);

  const otherField = viewerRole === "owner" ? "requesterId" : "ownerId";
  const otherUser = obj[otherField];

  if (otherUser && typeof otherUser === "object") {
    if (canViewContact(obj.status)) {
      obj.contactAvailable = Boolean(otherUser.mobileNumber);
    } else {
      obj.contactAvailable = false;
    }
    // Never expose raw phone number in list endpoints
    delete otherUser.mobileNumber;
  } else {
    obj.contactAvailable = false;
  }

  return obj;
};

// Reject any other competing Pending/Negotiation Pending requests after one request is accepted
const declineCompetingRequests = async (itemId, acceptedRequestId, itemName) => {
  const competingRequests = await BorrowRequest.find({
    itemId,
    _id: { $ne: acceptedRequestId },
    status: { $in: ["Pending", "Negotiation Pending"] },
  });

  const reason = "Another borrowing request was accepted for this item.";
  for (const other of competingRequests) {
    other.status = "Rejected";
    other.rejectionReason = reason;
    other.proposedReturnDate = null;
    other.proposedBy = null;
    other.updatedAt = new Date();
    await other.save();

    await Notification.create({
      userId: other.requesterId,
      message: `Your request for "${itemName}" was declined because another request was accepted.`,
      type: "request_rejected",
      relatedRequestId: other._id,
      relatedItemId: itemId,
    });
  }
};

// Atomically claim the item (Available -> Unavailable) and accept the request
const atomicallyAcceptRequest = async ({
  borrowRequest,
  expectedStatuses,
  expectedProposedBy,
  agreedReturnDate,
  notificationType,
  notifyUserId,
  notificationMessage,
}) => {
  const item = await Item.findById(borrowRequest.itemId);
  if (!item) {
    return { errorStatus: 404, errorMessage: "Related item not found." };
  }

  if (isDeadlinePassed(item.lendingDeadline)) {
    return {
      errorStatus: 400,
      errorMessage:
        "This item's lending deadline has passed. Update the deadline before accepting.",
    };
  }

  if (
    agreedReturnDate &&
    item.lendingDeadline &&
    !isDateOnOrBefore(agreedReturnDate, item.lendingDeadline)
  ) {
    return {
      errorStatus: 400,
      errorMessage: "Agreed return date cannot exceed the item's lending deadline.",
    };
  }

  // Atomically check no active borrowing exists & claim the item
  const existingActive = await BorrowRequest.findOne({
    itemId: item._id,
    status: { $in: BorrowRequest.ACTIVE_BORROWING_STATUSES },
  });
  if (existingActive) {
    return {
      errorStatus: 409,
      errorMessage: "This item is already actively borrowed by another student.",
    };
  }

  const claimedItem = await Item.findOneAndUpdate(
    { _id: item._id, status: "Available" },
    { $set: { status: "Unavailable" } },
    { new: true }
  );

  if (!claimedItem) {
    return {
      errorStatus: 409,
      errorMessage: "This item is already borrowed or unavailable.",
    };
  }

  const requestFilter = {
    _id: borrowRequest._id,
    status: { $in: expectedStatuses },
  };
  if (expectedProposedBy !== undefined) {
    requestFilter.proposedBy = expectedProposedBy;
  }

  try {
    const updatedRequest = await BorrowRequest.findOneAndUpdate(
      requestFilter,
      {
        $set: {
          status: "Accepted",
          agreedReturnDate: agreedReturnDate || null,
          proposedReturnDate: null,
          proposedBy: null,
          rejectionReason: null,
          updatedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!updatedRequest) {
      // Roll back item status if request changed concurrently
      await Item.updateOne({ _id: item._id }, { $set: { status: "Available" } });
      return {
        errorStatus: 409,
        errorMessage: "This request was already updated. Please refresh and try again.",
      };
    }

    await Notification.create({
      userId: notifyUserId,
      message: notificationMessage.replace("{itemName}", claimedItem.name),
      type: notificationType,
      relatedRequestId: updatedRequest._id,
      relatedItemId: claimedItem._id,
    });

    await declineCompetingRequests(
      claimedItem._id,
      updatedRequest._id,
      claimedItem.name
    );

    return { updatedRequest, claimedItem };
  } catch (err) {
    // Always roll back item availability if the DB unique index caught a race condition
    await Item.updateOne({ _id: item._id }, { $set: { status: "Available" } });
    if (err.code === 11000) {
      return {
        errorStatus: 409,
        errorMessage: "Another borrowing request for this item was just accepted.",
      };
    }
    throw err;
  }
};

// POST /api/requests (Protected)
// Creates a borrowing request with a required requestedReturnDate
const sendRequest = async (req, res) => {
  try {
    const { itemId, requestedReturnDate } = req.body;

    if (!itemId || !mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({ message: "Valid itemId is required." });
    }

    if (!requestedReturnDate) {
      return res.status(400).json({
        message: 'Please select a return date ("I promise to return this item by").',
      });
    }

    const parsedReturnDate = parseDateOnly(requestedReturnDate);
    if (!parsedReturnDate) {
      return res.status(400).json({
        message: "Please enter a valid requested return date.",
      });
    }

    if (isPastDate(parsedReturnDate)) {
      return res.status(400).json({
        message: "Requested return date cannot be in the past.",
      });
    }

    const item = await Item.findById(itemId);
    if (!item) {
      return res.status(404).json({ message: "Item not found." });
    }

    if (item.ownerId.toString() === req.user._id.toString()) {
      return res.status(400).json({
        message: "You cannot send a borrowing request for your own item.",
      });
    }

    if (isDeadlinePassed(item.lendingDeadline)) {
      return res.status(400).json({
        message:
          "This item's lending deadline has passed and it is no longer available.",
      });
    }

    if (item.status !== "Available") {
      return res.status(400).json({
        message: "This item is currently unavailable.",
      });
    }

    if (
      item.lendingDeadline &&
      !isDateOnOrBefore(parsedReturnDate, item.lendingDeadline)
    ) {
      return res.status(400).json({
        message: `Requested return date cannot exceed the owner's lending deadline (${formatDateShort(
          item.lendingDeadline
        )}).`,
      });
    }

    const activeBorrowing = await BorrowRequest.findOne({
      itemId: item._id,
      status: { $in: BorrowRequest.ACTIVE_BORROWING_STATUSES },
    });
    if (activeBorrowing) {
      return res.status(400).json({
        message: "This item is currently borrowed by another student.",
      });
    }

    // Prevent duplicate active requests from the same student for the same item
    const existingActiveRequest = await BorrowRequest.findOne({
      itemId: item._id,
      requesterId: req.user._id,
      status: { $in: BorrowRequest.ACTIVE_REQUEST_STATUSES },
    });
    if (existingActiveRequest) {
      return res.status(400).json({
        message: "You already have an active request for this item.",
      });
    }

    const newRequest = await BorrowRequest.create({
      itemId: item._id,
      requesterId: req.user._id,
      ownerId: item.ownerId,
      requestedReturnDate: parsedReturnDate,
      status: "Pending",
      negotiationHistory: [
        {
          proposedBy: "borrower",
          proposedByUserId: req.user._id,
          proposedDate: parsedReturnDate,
          note: "Initial return date request",
          createdAt: new Date(),
        },
      ],
    });

    await Notification.create({
      userId: item.ownerId,
      message: `${req.user.name} requested to borrow "${item.name}" (return by ${formatDateShort(
        parsedReturnDate
      )}).`,
      type: "request_received",
      relatedRequestId: newRequest._id,
      relatedItemId: item._id,
    });

    const populatedRequest = await BorrowRequest.findById(newRequest._id)
      .populate("itemId", "name category image status lendingDeadline")
      .populate("ownerId", "name email")
      .populate("requesterId", "name email");

    return res.status(201).json({
      message: "Borrow request sent successfully!",
      request: sanitizeRequestForList(populatedRequest, "borrower"),
    });
  } catch (error) {
    console.error("Send request error:", error.message);
    return res.status(500).json({ message: "Failed to send borrow request." });
  }
};

// GET /api/requests/sent (Protected)
const getSentRequests = async (req, res) => {
  try {
    const rawRequests = await BorrowRequest.find({ requesterId: req.user._id })
      .populate("itemId", "name category image status lendingDeadline")
      .populate("ownerId", "name email mobileNumber")
      .sort({ createdAt: -1 });

    const requests = rawRequests.map((doc) =>
      sanitizeRequestForList(doc, "borrower")
    );

    return res.status(200).json({ requests });
  } catch (error) {
    console.error("Get sent requests error:", error.message);
    return res.status(500).json({ message: "Failed to fetch sent requests." });
  }
};

// GET /api/requests/received (Protected)
const getReceivedRequests = async (req, res) => {
  try {
    const rawRequests = await BorrowRequest.find({ ownerId: req.user._id })
      .populate("itemId", "name category image status lendingDeadline")
      .populate("requesterId", "name email mobileNumber")
      .sort({ createdAt: -1 });

    const requests = rawRequests.map((doc) =>
      sanitizeRequestForList(doc, "owner")
    );

    return res.status(200).json({ requests });
  } catch (error) {
    console.error("Get received requests error:", error.message);
    return res
      .status(500)
      .json({ message: "Failed to fetch received requests." });
  }
};

// GET /api/requests/:id (Protected, owner or borrower only)
// Full Borrowing Details endpoint with strict backend phone number privacy
const getRequestById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const borrowRequest = await BorrowRequest.findById(id)
      .populate("itemId", "name category description image status lendingDeadline ownerId")
      .populate("ownerId", "name email mobileNumber")
      .populate("requesterId", "name email mobileNumber");

    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    const userId = req.user._id.toString();
    const isOwner = borrowRequest.ownerId?._id.toString() === userId;
    const isBorrower = borrowRequest.requesterId?._id.toString() === userId;

    if (!isOwner && !isBorrower) {
      return res.status(403).json({
        message: "You are not authorized to view this borrowing request.",
      });
    }

    const obj = borrowRequest.toObject();
    attachItemAvailability(obj);

    const otherUser = isOwner ? obj.requesterId : obj.ownerId;
    const showContact = canViewContact(obj.status);

    let contactInfo = null;
    if (showContact && otherUser) {
      contactInfo = buildWhatsAppData(otherUser);
      obj.contactAvailable = Boolean(contactInfo);
    } else {
      obj.contactAvailable = false;
    }

    // ALWAYS remove raw mobileNumber fields from populated user objects
    if (obj.ownerId) delete obj.ownerId.mobileNumber;
    if (obj.requesterId) delete obj.requesterId.mobileNumber;

    return res.status(200).json({
      request: obj,
      viewerRole: isOwner ? "owner" : "borrower",
      contactVisible: showContact,
      contactInfo,
    });
  } catch (error) {
    console.error("Get request by ID error:", error.message);
    return res
      .status(500)
      .json({ message: "Failed to fetch borrowing request details." });
  }
};

// PATCH /api/requests/:id/accept (Protected, owner only)
// Accepts a Pending request (or a borrower's counteroffer) atomically
const acceptRequest = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const borrowRequest = await BorrowRequest.findById(id);
    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    if (borrowRequest.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Only the item owner can accept this request.",
      });
    }

    const isPending = borrowRequest.status === "Pending";
    const isBorrowerCounter =
      borrowRequest.status === "Negotiation Pending" &&
      borrowRequest.proposedBy === "borrower";

    if (!isPending && !isBorrowerCounter) {
      return res.status(400).json({
        message: "This request cannot be accepted in its current state.",
      });
    }

    const agreedDate = isBorrowerCounter
      ? borrowRequest.proposedReturnDate
      : borrowRequest.requestedReturnDate;

    const dateSuffix = agreedDate
      ? ` Return due by ${formatDateShort(agreedDate)}.`
      : "";

    const result = await atomicallyAcceptRequest({
      borrowRequest,
      expectedStatuses: isBorrowerCounter ? ["Negotiation Pending"] : ["Pending"],
      expectedProposedBy: isBorrowerCounter ? "borrower" : undefined,
      agreedReturnDate: agreedDate,
      notificationType: isBorrowerCounter
        ? "negotiation_accepted"
        : "request_accepted",
      notifyUserId: borrowRequest.requesterId,
      notificationMessage: isBorrowerCounter
        ? `The owner accepted your proposed return date for "{itemName}".${dateSuffix}`
        : `Your request to borrow "{itemName}" was accepted!${dateSuffix}`,
    });

    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ message: result.errorMessage });
    }

    const populatedRequest = await BorrowRequest.findById(
      result.updatedRequest._id
    )
      .populate("itemId", "name category image status lendingDeadline")
      .populate("requesterId", "name email")
      .populate("ownerId", "name email");

    return res.status(200).json({
      message: "Borrow request accepted! Contact details are now available.",
      request: sanitizeRequestForList(populatedRequest, "owner"),
    });
  } catch (error) {
    console.error("Accept request error:", error.message);
    return res.status(500).json({ message: "Failed to accept request." });
  }
};

// PATCH /api/requests/:id/propose-date (Protected, owner or borrower)
// Suggests an alternative return date within the owner's lending deadline
const proposeDate = async (req, res) => {
  try {
    const { id } = req.params;
    const { proposedDate, note } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    if (!proposedDate) {
      return res.status(400).json({
        message: "Please select a proposed return date.",
      });
    }

    const parsedDate = parseDateOnly(proposedDate);
    if (!parsedDate) {
      return res.status(400).json({
        message: "Please enter a valid proposed return date.",
      });
    }

    if (isPastDate(parsedDate)) {
      return res.status(400).json({
        message: "Proposed return date cannot be in the past.",
      });
    }

    const borrowRequest = await BorrowRequest.findById(id);
    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    const userId = req.user._id.toString();
    const isOwner = borrowRequest.ownerId.toString() === userId;
    const isBorrower = borrowRequest.requesterId.toString() === userId;

    if (!isOwner && !isBorrower) {
      return res.status(403).json({
        message: "You are not authorized to negotiate this request.",
      });
    }

    const callerRole = isOwner ? "owner" : "borrower";

    // Owner can propose from Pending or when borrower sent last counteroffer
    // Borrower can propose when owner sent last proposal
    const ownerAllowed =
      isOwner &&
      (borrowRequest.status === "Pending" ||
        (borrowRequest.status === "Negotiation Pending" &&
          borrowRequest.proposedBy === "borrower"));
    const borrowerAllowed =
      isBorrower &&
      borrowRequest.status === "Negotiation Pending" &&
      borrowRequest.proposedBy === "owner";

    if (!ownerAllowed && !borrowerAllowed) {
      return res.status(400).json({
        message: "It is not your turn to propose a date for this request.",
      });
    }

    const item = await Item.findById(borrowRequest.itemId);
    if (!item) {
      return res.status(404).json({ message: "Related item not found." });
    }

    if (isDeadlinePassed(item.lendingDeadline)) {
      return res.status(400).json({
        message: "This item's lending deadline has passed.",
      });
    }

    if (
      item.lendingDeadline &&
      !isDateOnOrBefore(parsedDate, item.lendingDeadline)
    ) {
      return res.status(400).json({
        message: `Proposed return date cannot exceed the owner's lending deadline (${formatDateShort(
          item.lendingDeadline
        )}).`,
      });
    }

    const activeBorrowing = await BorrowRequest.findOne({
      itemId: item._id,
      status: { $in: BorrowRequest.ACTIVE_BORROWING_STATUSES },
    });
    if (activeBorrowing) {
      return res.status(409).json({
        message: "This item has already been accepted for another borrowing.",
      });
    }

    const cleanNote = typeof note === "string" ? note.trim().slice(0, 300) : "";

    borrowRequest.status = "Negotiation Pending";
    borrowRequest.proposedReturnDate = parsedDate;
    borrowRequest.proposedBy = callerRole;
    borrowRequest.updatedAt = new Date();
    borrowRequest.negotiationHistory.push({
      proposedBy: callerRole,
      proposedByUserId: req.user._id,
      proposedDate: parsedDate,
      note: cleanNote,
      createdAt: new Date(),
    });
    await borrowRequest.save();

    const recipientId = isOwner
      ? borrowRequest.requesterId
      : borrowRequest.ownerId;
    const notifType = isOwner ? "date_suggested" : "counteroffer_received";
    const notifMessage = isOwner
      ? `${req.user.name} suggested returning "${item.name}" by ${formatDateShort(
          parsedDate
        )}.`
      : `${req.user.name} proposed a new return date for "${item.name}": ${formatDateShort(
          parsedDate
        )}.`;

    await Notification.create({
      userId: recipientId,
      message: notifMessage,
      type: notifType,
      relatedRequestId: borrowRequest._id,
      relatedItemId: item._id,
    });

    const populatedRequest = await BorrowRequest.findById(borrowRequest._id)
      .populate("itemId", "name category image status lendingDeadline")
      .populate("ownerId", "name email")
      .populate("requesterId", "name email");

    return res.status(200).json({
      message: `Suggested return date (${formatDateShort(parsedDate)}) sent!`,
      request: sanitizeRequestForList(populatedRequest, callerRole),
    });
  } catch (error) {
    console.error("Propose date error:", error.message);
    return res
      .status(500)
      .json({ message: "Failed to propose alternative return date." });
  }
};

// PATCH /api/requests/:id/accept-proposal (Protected, recipient of active proposal only)
const acceptProposal = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const borrowRequest = await BorrowRequest.findById(id);
    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    const userId = req.user._id.toString();
    const isOwner = borrowRequest.ownerId.toString() === userId;
    const isBorrower = borrowRequest.requesterId.toString() === userId;

    if (!isOwner && !isBorrower) {
      return res.status(403).json({
        message: "You are not authorized to respond to this proposal.",
      });
    }

    const callerRole = isOwner ? "owner" : "borrower";
    if (borrowRequest.status !== "Negotiation Pending") {
      return res.status(400).json({
        message: "There is no active date proposal to accept.",
      });
    }

    if (borrowRequest.proposedBy === callerRole || !borrowRequest.proposedReturnDate) {
      return res.status(400).json({
        message: "You cannot accept your own proposed date. Wait for the other student.",
      });
    }

    const recipientToNotify = isOwner
      ? borrowRequest.requesterId
      : borrowRequest.ownerId;

    const result = await atomicallyAcceptRequest({
      borrowRequest,
      expectedStatuses: ["Negotiation Pending"],
      expectedProposedBy: isOwner ? "borrower" : "owner",
      agreedReturnDate: borrowRequest.proposedReturnDate,
      notificationType: "negotiation_accepted",
      notifyUserId: recipientToNotify,
      notificationMessage: `${req.user.name} accepted the return date (${formatDateShort(
        borrowRequest.proposedReturnDate
      )}) for "{itemName}". Contact details are now available.`,
    });

    if (result.errorStatus) {
      return res.status(result.errorStatus).json({ message: result.errorMessage });
    }

    const populatedRequest = await BorrowRequest.findById(
      result.updatedRequest._id
    )
      .populate("itemId", "name category image status lendingDeadline")
      .populate("ownerId", "name email")
      .populate("requesterId", "name email");

    return res.status(200).json({
      message: "Suggested return date accepted! Contact details are now available.",
      request: sanitizeRequestForList(populatedRequest, callerRole),
    });
  } catch (error) {
    console.error("Accept proposal error:", error.message);
    return res
      .status(500)
      .json({ message: "Failed to accept suggested return date." });
  }
};

// PATCH /api/requests/:id/decline-negotiation (Protected, owner or borrower)
const declineNegotiation = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const borrowRequest = await BorrowRequest.findById(id).populate(
      "itemId",
      "name"
    );
    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    const userId = req.user._id.toString();
    const isOwner = borrowRequest.ownerId.toString() === userId;
    const isBorrower = borrowRequest.requesterId.toString() === userId;

    if (!isOwner && !isBorrower) {
      return res.status(403).json({
        message: "You are not authorized to decline this negotiation.",
      });
    }

    if (borrowRequest.status !== "Negotiation Pending") {
      return res.status(400).json({
        message: "Only active negotiations can be declined.",
      });
    }

    const cleanReason =
      typeof reason === "string" && reason.trim()
        ? reason.trim().slice(0, 300)
        : "Negotiation declined by " + (isOwner ? "owner." : "borrower.");

    borrowRequest.status = "Rejected";
    borrowRequest.rejectionReason = cleanReason;
    borrowRequest.proposedReturnDate = null;
    borrowRequest.proposedBy = null;
    borrowRequest.updatedAt = new Date();
    await borrowRequest.save();

    const itemName = borrowRequest.itemId ? borrowRequest.itemId.name : "an item";
    const otherUserId = isOwner
      ? borrowRequest.requesterId
      : borrowRequest.ownerId;

    await Notification.create({
      userId: otherUserId,
      message: `${req.user.name} declined the return date negotiation for "${itemName}".`,
      type: "negotiation_declined",
      relatedRequestId: borrowRequest._id,
      relatedItemId: borrowRequest.itemId?._id || null,
    });

    return res.status(200).json({
      message: "Negotiation declined and request closed.",
      request: sanitizeRequestForList(
        borrowRequest,
        isOwner ? "owner" : "borrower"
      ),
    });
  } catch (error) {
    console.error("Decline negotiation error:", error.message);
    return res.status(500).json({ message: "Failed to decline negotiation." });
  }
};

// PATCH /api/requests/:id/reject (Protected, owner only)
// Rejects a Pending or Negotiation Pending request with a reason
const rejectRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, customReason } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const borrowRequest = await BorrowRequest.findById(id).populate(
      "itemId",
      "name"
    );
    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    if (borrowRequest.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Only the item owner can reject this request.",
      });
    }

    if (!["Pending", "Negotiation Pending"].includes(borrowRequest.status)) {
      return res.status(400).json({
        message: "Only pending or negotiating requests can be rejected.",
      });
    }

    let finalReason = "";
    const trimmedReason = typeof reason === "string" ? reason.trim() : "";
    const trimmedCustom =
      typeof customReason === "string" ? customReason.trim() : "";

    if (trimmedReason === "Other") {
      if (!trimmedCustom) {
        return res.status(400).json({
          message: 'Please provide a brief explanation when selecting "Other".',
        });
      }
      finalReason = trimmedCustom.slice(0, 300);
    } else if (trimmedReason) {
      finalReason = trimmedReason.slice(0, 300);
    } else {
      return res.status(400).json({
        message: "Please select a rejection reason.",
      });
    }

    borrowRequest.status = "Rejected";
    borrowRequest.rejectionReason = finalReason;
    borrowRequest.proposedReturnDate = null;
    borrowRequest.proposedBy = null;
    borrowRequest.updatedAt = new Date();
    await borrowRequest.save();

    const itemName = borrowRequest.itemId ? borrowRequest.itemId.name : "an item";

    await Notification.create({
      userId: borrowRequest.requesterId,
      message: `Your request to borrow "${itemName}" was rejected. Reason: ${finalReason}`,
      type: "request_rejected",
      relatedRequestId: borrowRequest._id,
      relatedItemId: borrowRequest.itemId?._id || null,
    });

    return res.status(200).json({
      message: "Borrow request rejected.",
      request: sanitizeRequestForList(borrowRequest, "owner"),
    });
  } catch (error) {
    console.error("Reject request error:", error.message);
    return res.status(500).json({ message: "Failed to reject request." });
  }
};

// PATCH /api/requests/:id/mark-returned (Protected, borrower only)
// Borrower claims they returned the item; owner must confirm
const markItemReturned = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const borrowRequest = await BorrowRequest.findById(id).populate(
      "itemId",
      "name"
    );
    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    if (borrowRequest.requesterId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Only the borrower can mark this item as returned.",
      });
    }

    if (!["Accepted", "Return Disputed"].includes(borrowRequest.status)) {
      return res.status(400).json({
        message: "Only an actively borrowed item can be marked as returned.",
      });
    }

    borrowRequest.status = "Return Pending Confirmation";
    borrowRequest.returnRequestedAt = new Date();
    borrowRequest.updatedAt = new Date();
    await borrowRequest.save();

    const itemName = borrowRequest.itemId ? borrowRequest.itemId.name : "the item";

    await Notification.create({
      userId: borrowRequest.ownerId,
      message: `${req.user.name} marked "${itemName}" as returned. Please confirm receipt.`,
      type: "return_requested",
      relatedRequestId: borrowRequest._id,
      relatedItemId: borrowRequest.itemId?._id || null,
    });

    return res.status(200).json({
      message: "Return submitted! Waiting for the owner to confirm receipt.",
      request: sanitizeRequestForList(borrowRequest, "borrower"),
    });
  } catch (error) {
    console.error("Mark item returned error:", error.message);
    return res
      .status(500)
      .json({ message: "Failed to mark item as returned." });
  }
};

// PATCH /api/requests/:id/confirm-return (and legacy alias PATCH /api/requests/:id/return)
// Owner confirms receipt of item; restores Availability ONLY if lending deadline has not passed
const confirmReturn = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const borrowRequest = await BorrowRequest.findById(id);
    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    if (borrowRequest.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Only the item owner can confirm the return.",
      });
    }

    if (!BorrowRequest.ACTIVE_BORROWING_STATUSES.includes(borrowRequest.status)) {
      return res.status(400).json({
        message: "Only an actively borrowed or pending-return item can be confirmed returned.",
      });
    }

    borrowRequest.status = "Returned";
    borrowRequest.returnConfirmedAt = new Date();
    borrowRequest.returnDisputeReason = null;
    borrowRequest.updatedAt = new Date();
    await borrowRequest.save();

    const item = await Item.findById(borrowRequest.itemId);
    let madeAvailable = false;
    if (item) {
      if (isDeadlinePassed(item.lendingDeadline)) {
        item.status = "Unavailable";
        madeAvailable = false;
      } else {
        item.status = "Available";
        madeAvailable = true;
      }
      await item.save();
    }

    const itemName = item ? item.name : "the item";
    const ownerMsg = madeAvailable
      ? `Return of "${itemName}" confirmed! Your item is now Available again.`
      : `Return of "${itemName}" confirmed. Your item remains Unavailable because its lending deadline has passed.`;

    // Notify BOTH students (borrower + owner)
    await Notification.insertMany([
      {
        userId: borrowRequest.requesterId,
        message: `The owner confirmed your return of "${itemName}". Thank you for using LeLo!`,
        type: "return_confirmed",
        relatedRequestId: borrowRequest._id,
        relatedItemId: item?._id || null,
      },
      {
        userId: borrowRequest.ownerId,
        message: ownerMsg,
        type: "return_confirmed",
        relatedRequestId: borrowRequest._id,
        relatedItemId: item?._id || null,
      },
    ]);

    return res.status(200).json({
      message: madeAvailable
        ? "Return confirmed! The item is now Available again and contact numbers are hidden."
        : "Return confirmed! The item remains Unavailable because its lending deadline has passed.",
      itemAvailable: madeAvailable,
      request: sanitizeRequestForList(borrowRequest, "owner"),
    });
  } catch (error) {
    console.error("Confirm return error:", error.message);
    return res.status(500).json({ message: "Failed to confirm return." });
  }
};

// PATCH /api/requests/:id/report-not-received (Protected, owner only)
// Owner reports they did not receive the item; item stays Unavailable
const reportNotReceived = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const borrowRequest = await BorrowRequest.findById(id).populate(
      "itemId",
      "name"
    );
    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    if (borrowRequest.ownerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        message: "Only the item owner can report an item as not received.",
      });
    }

    if (borrowRequest.status !== "Return Pending Confirmation") {
      return res.status(400).json({
        message:
          "You can only report not received after the borrower marks the item as returned.",
      });
    }

    const cleanReason =
      typeof reason === "string" && reason.trim()
        ? reason.trim().slice(0, 400)
        : "Owner reported that the item has not been received yet.";

    borrowRequest.status = "Return Disputed";
    borrowRequest.returnDisputeReason = cleanReason;
    borrowRequest.returnDisputedAt = new Date();
    borrowRequest.updatedAt = new Date();
    await borrowRequest.save();

    const itemName = borrowRequest.itemId ? borrowRequest.itemId.name : "the item";

    await Notification.create({
      userId: borrowRequest.requesterId,
      message: `${req.user.name} reported "${itemName}" as not received yet. Details: ${cleanReason}`,
      type: "return_disputed",
      relatedRequestId: borrowRequest._id,
      relatedItemId: borrowRequest.itemId?._id || null,
    });

    return res.status(200).json({
      message: "Issue reported. The item remains Unavailable and the borrower has been notified.",
      request: sanitizeRequestForList(borrowRequest, "owner"),
    });
  } catch (error) {
    console.error("Report not received error:", error.message);
    return res
      .status(500)
      .json({ message: "Failed to report item as not received." });
  }
};

// GET /api/requests/:id/whatsapp (Protected, accepted owner or borrower only)
const getWhatsAppContact = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request ID." });
    }

    const borrowRequest = await BorrowRequest.findById(id)
      .populate("ownerId", "name mobileNumber")
      .populate("requesterId", "name mobileNumber");

    if (!borrowRequest) {
      return res.status(404).json({ message: "Borrow request not found." });
    }

    const userId = req.user._id.toString();
    const isOwner = borrowRequest.ownerId?._id.toString() === userId;
    const isBorrower = borrowRequest.requesterId?._id.toString() === userId;

    if (!isOwner && !isBorrower) {
      return res.status(403).json({
        message: "You are not authorized to access contact info for this request.",
      });
    }

    if (!canViewContact(borrowRequest.status)) {
      return res.status(400).json({
        message:
          "Contact information is only available during an accepted active borrowing.",
      });
    }

    const otherStudent = isOwner
      ? borrowRequest.requesterId
      : borrowRequest.ownerId;

    const contactData = buildWhatsAppData(otherStudent);
    if (!contactData) {
      return res.status(200).json({
        available: false,
        contactName: otherStudent?.name || "Student",
        whatsappUrl: null,
        message: "Contact number not available",
      });
    }

    return res.status(200).json({
      available: true,
      contactName: contactData.name,
      mobileNumber: contactData.mobileNumber,
      whatsappUrl: contactData.whatsappUrl,
    });
  } catch (error) {
    console.error("Get WhatsApp contact error:", error.message);
    return res
      .status(500)
      .json({ message: "Failed to get WhatsApp contact link." });
  }
};

module.exports = {
  REJECTION_REASONS,
  sendRequest,
  getSentRequests,
  getReceivedRequests,
  getRequestById,
  acceptRequest,
  proposeDate,
  acceptProposal,
  declineNegotiation,
  rejectRequest,
  markItemReturned,
  confirmReturn,
  reportNotReceived,
  getWhatsAppContact,
};
