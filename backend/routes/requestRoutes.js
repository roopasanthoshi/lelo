const express = require("express");
const {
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
} = require("../controllers/requestController");
const protect = require("../middleware/authMiddleware");

const router = express.Router();

// All borrow request routes require login
router.use(protect);

router.post("/", sendRequest);
router.get("/sent", getSentRequests);
router.get("/received", getReceivedRequests);
router.get("/:id/whatsapp", getWhatsAppContact);
router.get("/:id", getRequestById);
router.patch("/:id/accept", acceptRequest);
router.patch("/:id/propose-date", proposeDate);
router.patch("/:id/accept-proposal", acceptProposal);
router.patch("/:id/decline-negotiation", declineNegotiation);
router.patch("/:id/reject", rejectRequest);
router.patch("/:id/mark-returned", markItemReturned);
router.patch("/:id/confirm-return", confirmReturn);
router.patch("/:id/report-not-received", reportNotReceived);
// Keep legacy alias pointing to owner confirm-return for backwards compatibility
router.patch("/:id/return", confirmReturn);

module.exports = router;
