# LeLo – Campus Borrowing & Lending Platform

**Tagline:** *Need It? LeLo. Have It? DeDo!*

## Project Overview
LeLo is a full-stack student-to-student borrowing and lending web application built for college campuses. It helps students discover, lend, and borrow useful academic and everyday items—such as scientific calculators, textbooks, lab gear, chargers, and stationery—safely and for free.

This repository (`roopasanthoshi/Lelo`) is the **main integrated repository** containing the runnable `frontend/` and `backend/` applications, alongside four read-only member-wise reference folders created for our college project presentation.

---

## Problem Statement
College students frequently need short-term access to items like calculators, lab coats, reference books, or electronics, while other students have those same items sitting unused. Without a structured campus platform, lending happens informally through scattered group messages, leading to:
- Difficulty discovering who has an item available.
- No clear agreement on return dates or lending deadlines.
- Privacy concerns from posting personal phone numbers publicly.
- Confusion over whether an item is currently lent out or has been returned.

## Main Objectives
- Provide a centralized, searchable catalog of campus items available for free borrowing.
- Protect student privacy by hiding personal phone numbers until a borrowing request is accepted (and hiding them again after return confirmation).
- Prevent scheduling conflicts using owner-defined lending deadlines, borrower return promises, and multi-round date negotiation.
- Prevent double-borrowing through atomic database updates and unique active-borrowing constraints.
- Keep both owners and borrowers informed at every step via in-app notifications.

---

## Technology Stack
- **Frontend:** React, Vite, React Router, Custom CSS (Light & Dark Themes)
- **Backend:** Node.js, Express.js
- **Database:** MongoDB Atlas with Mongoose
- **Authentication & Security:** JWT (JSON Web Tokens), bcrypt, SHA-256 OTP hashing, IP rate limiting
- **Image Storage:** Cloudinary + Multer (`memoryStorage`)
- **Email (OTP Password Recovery):** Gmail SMTP with Nodemailer

---

## Main Features
1. **Authentication & User Profile**
   - Student registration (with optional mobile number collected once via post-login onboarding if omitted), login, protected routes, and profile management.
   - OTP-based password recovery via Gmail SMTP: cryptographically random 6-digit OTP, hashed in MongoDB, 5-minute expiration, 5-attempt lockout, and resend cooldown timer.
   - Responsive light and dark themes.
2. **Item Management & Cloud Images**
   - Create, view, edit, and delete item listings with required lending deadline (*"I need this item back by"*).
   - Automatic deadline-based availability calculation (`Available`, `Unavailable`, `Deadline Passed`).
   - Upload item photos to Cloudinary (or supply a validated image URL) with automatic cleanup when images are replaced or items are deleted.
   - Owner phone numbers are never returned from public or protected item endpoints.
3. **Browse, Search, Filtering & Wishlist**
   - Browse available items with automatic exclusion of unavailable or deadline-expired items.
   - Case-insensitive search by item name and category filter pills synced with URL query parameters.
   - Personal wishlist with save/remove toggles across Dashboard, Browse, Item Details, and Wishlist pages.
4. **Borrowing, Due Dates, Negotiation, Return Workflow & Notifications**
   - Borrow requests require a promised return date (*"I promise to return this item by"*) validated between today and the owner's lending deadline.
   - Owner actions: **Accept**, **Suggest Another Date** (multi-round negotiation with timeline), or **Reject** (predefined reasons or custom explanation for *"Other"*).
   - Atomic acceptance marks the item `Unavailable` and auto-declines competing pending requests; a partial unique index prevents double-borrowing.
   - **Privacy-gated WhatsApp contact (`https://wa.me/91...`):** visible only to the owner and borrower during active accepted borrowing (`Accepted`, `Return Pending Confirmation`, `Return Disputed`), and hidden again once confirmed `Returned`.
   - Two-step return confirmation: borrower marks returned → owner either confirms return (restoring `Available` only if the lending deadline has not passed) or reports not received (`Return Disputed`).
   - In-app notifications for new requests, acceptances, rejections (with reason), date suggestions, counteroffers, negotiation outcomes, return requests, confirmations, and disputes—linked directly to `/requests/:id` or `/items/:id`.

---

## Team Members & Responsibilities

| Member | GitHub | Folder | Individual Repository | Assigned Module |
| --- | --- | --- | --- | --- |
| **Roopa** | [`roopasanthoshi`](https://github.com/roopasanthoshi) | [`Roopa/`](./Roopa/README.md) | Main repo (`roopasanthoshi/Lelo`) | Registration, Authentication, OTP Password Recovery & Profile |
| **Akshith** | [`Akshith-45`](https://github.com/Akshith-45) | [`Akshith/`](./Akshith/README.md) | [`Akshith-45/lelo_akshith`](https://github.com/Akshith-45/lelo_akshith) | Item Management & Cloudinary Image Uploads |
| **Dhivija** | [`dhivija2038`](https://github.com/dhivija2038) | [`Dhivija/`](./Dhivija/README.md) | [`dhivija2038/lelo_dhivija`](https://github.com/dhivija2038/lelo_dhivija) | Browse Items, Search, Filtering & Wishlist |
| **Indhu** | [`inkolla23-dotcom`](https://github.com/inkolla23-dotcom) | [`Indhu/`](./Indhu/README.md) | [`inkolla23-dotcom/lelo_indhu`](https://github.com/inkolla23-dotcom/lelo_indhu) | Borrowing, Due Dates, Negotiation, Return Workflow & Notifications |

---

## Project Architecture & Structure

```text
Lelo/
├── frontend/     # Complete runnable React + Vite frontend application
├── backend/      # Complete runnable Node.js + Express + MongoDB Atlas backend
├── Roopa/        # Reference copy – Registration, Authentication, OTP & Profile
├── Akshith/      # Reference copy – Item Management & Cloudinary
├── Dhivija/      # Reference copy – Browse, Search, Filtering & Wishlist
├── Indhu/        # Reference copy – Borrowing, Due Dates, Negotiation & Notifications
├── README.md
└── .gitignore
```

- **Frontend (`frontend/src/`):** React Router pages, `AuthContext` & `ThemeContext`, reusable components (`AppLayout`, `ItemCard`, `CompleteProfileModal`, `ProtectedRoute`, `Icons`), `api.js` REST client, `utils/dateUtils.js`, and shared theme stylesheet `styles/global.css`.
- **Backend (`backend/`):** Express REST API (`server.js`), MongoDB config (`config/db.js`), Cloudinary config (`config/cloudinary.js`), Gmail SMTP email service (`config/email.js`), Mongoose models (`User`, `Item`, `BorrowRequest`, `Notification`), controllers (`auth`, `item`, `request`, `user`), routes (`auth`, `item`, `request`, `wishlist`, `notification`, `user`), middleware (`auth`, `rateLimit`, `upload`), and `utils/dateUtils.js`.

> **Note:** The four member folders contain **copied source files only** (no `.env`, secrets, `node_modules`, or `dist`). Always run and edit the actual application inside `frontend/` and `backend/`.

---

## Installation & Setup

### Prerequisites
- Node.js (v18+ recommended) and npm
- MongoDB Atlas cluster (or connection string)
- Cloudinary account (for item photo uploads)
- Gmail account with 2-Step Verification and a Google App Password (for OTP emails)

### 1. Clone the repository
```bash
git clone https://github.com/roopasanthoshi/Lelo.git
cd Lelo
```

### 2. Install dependencies
```bash
cd backend
npm install

cd ../frontend
npm install
```

### 3. Environment variable setup
Never commit real `.env` files. Copy the placeholder templates and fill in your own credentials locally:

#### `backend/.env` (from `backend/.env.example`)
```env
PORT=5000
NODE_ENV=development
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_long_random_jwt_secret
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
EMAIL_USER=your_gmail_address@gmail.com
EMAIL_PASS=your_gmail_app_password
EMAIL_FROM=LeLo <your_gmail_address@gmail.com>
FRONTEND_URL=http://localhost:5173
```

#### `frontend/.env` (optional, from `frontend/.env.example`)
```env
VITE_API_URL=http://localhost:5000
```

### 4. Running the Application
Start the backend (terminal 1):
```bash
cd backend
npm start
```
Backend runs at `http://localhost:5000` (health check: `http://localhost:5000/health`).

Start the frontend (terminal 2):
```bash
cd frontend
npm run dev
```
Frontend runs at `http://localhost:5173`.

---

## Contribution & Pull Request Workflow
- `roopasanthoshi/Lelo` (`main`) is the single integrated source of truth owned and maintained by **Roopa**.
- **Akshith** (`Akshith-45`), **Dhivija** (`dhivija2038`), and **Indhu** (`inkolla23-dotcom`) each maintain their module-specific reference repository separately.
- To contribute changes to the main repository:
  1. Fork or clone `roopasanthoshi/Lelo` using your own GitHub account.
  2. Create a feature branch (for example: `feat/item-management`, `feat/browse-wishlist`, or `feat/borrowing-notifications`).
  3. Commit only your module changes using your own GitHub account identity and push your branch.
  4. Open a Pull Request into `roopasanthoshi/Lelo` (`main`).
  5. Roopa reviews and merges approved Pull Requests (never force push directly to `main`).
