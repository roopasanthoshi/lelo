# Member 4 – Indhu

## Module Name
**Borrowing, Due Dates, Negotiation & Notifications**

## Note
This folder is a **read-only reference copy** organized for college project presentation. Do not run the app from this folder. The live runnable application stays untouched inside `frontend/` and `backend/`.

## Module Responsibilities
- Submitting borrow requests with a required return date (**"I promise to return this item by"**) validated against today and the owner's lending deadline.
- Blocking self-borrowing, duplicate active requests, and simultaneous double-borrowing using atomic MongoDB updates (`findOneAndUpdate`) plus a partial unique database index (`unique_active_borrowing_per_item`).
- Owner request management:
  - **Accept** request (saves agreed return date, marks item `Unavailable`, auto-declines competing requests, enables contact visibility).
  - **Suggest Another Date** (supports multi-round negotiation within the lending deadline with full `negotiationHistory` timeline; recipient can Accept, Counter, or Decline).
  - **Reject** request with predefined reasons or custom explanation when `"Other"` is chosen.
- Strict backend-enforced phone number privacy and **WhatsApp click-to-chat (`https://wa.me/91...`)**:
  - Hidden in `Pending`, `Negotiation Pending`, `Rejected`, and `Returned`.
  - Visible only to the owner and borrower during active accepted borrowing (`Accepted`, `Return Pending Confirmation`, `Return Disputed`).
- Two-step return workflow:
  - Borrower clicks **Mark as Returned** (`Return Pending Confirmation`; item stays `Unavailable`).
  - Owner clicks **Confirm Return** (`Returned`; phone numbers hidden again; item becomes `Available` **only** if lending deadline has not passed) or **Report Not Received** (`Return Disputed`; item stays `Unavailable`).
- Extended notification system covering all 10 borrowing, negotiation, rejection, and return events with direct links to `/requests/:id` or `/items/:id`.

## Copied Frontend Files
- `frontend/src/pages/BorrowRequestsPage.jsx` – Received & Sent requests dashboard with all action buttons, date displays, status badges, and modals
- `frontend/src/pages/BorrowingDetailsPage.jsx` – Dedicated `/requests/:id` page with dates summary, negotiation timeline, privacy-gated contact/WhatsApp card, and role-based actions
- `frontend/src/pages/MyActivityPage.jsx` – Categorized activity log across all 7 borrowing statuses
- `frontend/src/pages/NotificationsPage.jsx` – Notifications list with typed badges, read/unread state, Mark All Read, and direct links

## Copied Backend Files
- `backend/controllers/requestController.js` – Complete borrowing, negotiation, rejection, atomic accept, return/dispute workflow, privacy filtering, WhatsApp link builder, and notification creation
- `backend/routes/requestRoutes.js` – All borrowing request endpoints (`/`, `/sent`, `/received`, `/:id`, `/:id/accept`, `/:id/propose-date`, `/:id/accept-proposal`, `/:id/decline-negotiation`, `/:id/reject`, `/:id/mark-returned`, `/:id/confirm-return`, `/:id/report-not-received`, `/:id/whatsapp`)
- `backend/models/BorrowRequest.js` – BorrowRequest schema with 7 statuses, dates, `negotiationHistory`, rejection/dispute fields, indexes, and partial unique index
- `backend/routes/notificationRoutes.js` – Notification list and mark-as-read routes
- `backend/models/Notification.js` – Notification schema supporting all workflow event types and `relatedItemId`

## Shared Dependencies (also used by other modules)
- `frontend/src/pages/ItemDetailsPage.jsx` – Houses the Borrow Request date-picker modal *(shared with Akshith)*
- `frontend/src/components/AppLayout.jsx` – Sidebar navigation with live unread notification badge
- `frontend/src/components/Icons.jsx` – Shared SVG icons including `WhatsAppIcon`
- `frontend/src/utils/dateUtils.js` – Frontend date helpers, status badge mapper, rejection reasons *(shared with Akshith & Dhivija)*
- `frontend/src/App.jsx` – Application router (includes `/requests/:id`)
- `frontend/src/api.js` – Shared API helper
- `frontend/src/context/AuthContext.jsx` – Current user session
- `frontend/src/styles/global.css` – Shared light/dark theme CSS including timeline and badge styles
- `backend/server.js` – Express entry point
- `backend/controllers/userController.js` – Contains `getNotifications`, `markNotificationRead`, and `markAllNotificationsRead` handlers *(shared with Roopa & Dhivija)*
- `backend/models/Item.js` – Item schema (status & lendingDeadline)
- `backend/models/User.js` – User schema (name, email, private mobileNumber)
- `backend/middleware/authMiddleware.js` – JWT protection middleware
- `backend/utils/dateUtils.js` – Server-side safe date-only helpers *(shared with Akshith & Dhivija)*

## Main Technologies & Concepts Used
- **Finite state workflow** across 7 borrowing statuses
- **Concurrency safety** using atomic `Item.findOneAndUpdate` + rollback + MongoDB partial unique index
- **Date-only comparison** avoiding timezone bugs
- **Backend authorization & privacy enforcement** (strict stripping of `mobileNumber` outside accepted borrowings)
- **WhatsApp click-to-chat** (`https://wa.me/91<10digits>`)
- **In-app notifications** linked to borrowing details and items

## Excluded Files
- `.env` / `.env.example` (contains secrets/credentials)
- `node_modules/`, `dist/`, `uploads/`, `package.json`, `package-lock.json`
