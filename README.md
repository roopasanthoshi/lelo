# LeLo – Campus Borrowing & Lending Platform

**Tagline:** *Need It? LeLo. Have It? DeDo!*

This repository contains the live LeLo full-stack application inside `frontend/` and `backend/`, plus four **read-only member-wise reference folders** created for our college project presentation.

## Project Structure

```text
LeLo/
├── Roopa/        # Member 1 – Registration, Authentication & User Management (reference copy)
├── Akshith/      # Member 2 – Item Management & Image Uploads (reference copy)
├── Dhivija/      # Member 3 – Browse Items, Search, Filtering & Wishlist (reference copy)
├── Indhu/        # Member 4 – Borrowing, Due Dates, Negotiation & Notifications (reference copy)
├── frontend/     # Live React + Vite frontend application (untouched)
├── backend/      # Live Node.js + Express + MongoDB Atlas backend (untouched)
└── README.md
```

> **Note:** The member folders contain **copied source files only** (no `.env`, secrets, `node_modules`, or `dist`). Always run and edit the actual application inside `frontend/` and `backend/`.

## Tech Stack
- **Frontend:** React, Vite, React Router, Custom CSS (Light & Dark Themes)
- **Backend:** Node.js, Express.js
- **Database:** MongoDB Atlas with Mongoose
- **Authentication:** JWT & bcrypt
- **Image Storage:** Cloudinary + Multer
- **Email (OTP Recovery):** Gmail SMTP with Nodemailer

## Running the Original Application

### Backend
```bash
cd backend
npm install
npm start
```
Runs at `http://localhost:5000` (health check: `http://localhost:5000/health`).

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Runs at `http://localhost:5173`.

## Team Modules
| Member | Folder | Module |
| --- | --- | --- |
| Roopa | [`Roopa/`](./Roopa/README.md) | Registration, Authentication & User Management |
| Akshith | [`Akshith/`](./Akshith/README.md) | Item Management & Image Uploads |
| Dhivija | [`Dhivija/`](./Dhivija/README.md) | Browse Items, Search, Filtering & Wishlist |
| Indhu | [`Indhu/`](./Indhu/README.md) | Borrowing, Due Dates, Negotiation & Notifications |

## Key Shared Files
- `frontend/src/App.jsx`, `frontend/src/index.jsx`, `frontend/src/api.js`, `frontend/src/styles/global.css`
- `frontend/src/context/AuthContext.jsx`, `frontend/src/context/ThemeContext.jsx`
- `frontend/src/components/AppLayout.jsx`, `frontend/src/components/Icons.jsx`, `frontend/src/components/ItemCard.jsx`
- `frontend/src/pages/ItemDetailsPage.jsx` (shared between Akshith & Indhu)
- `frontend/src/pages/WelcomePage.jsx` (public landing page)
- `frontend/src/utils/dateUtils.js` & `backend/utils/dateUtils.js`
- `backend/server.js`, `backend/config/db.js`, `backend/middleware/authMiddleware.js`
- `backend/controllers/userController.js` (Profile, Wishlist & Notifications handlers)
- `backend/controllers/itemController.js` (Item CRUD & Browse search/filter queries)
