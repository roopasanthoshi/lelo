# Member 2 – Akshith

## Module Name
**Item Management & Image Uploads**

## Note
This folder is a **read-only reference copy** organized for college project presentation. Do not run the app from this folder. The live runnable application stays untouched inside `frontend/` and `backend/`.

## Module Responsibilities
- Adding new campus items with name, category, description, availability status, required lending deadline (**"I need this item back by"**), and optional image upload or external image URL.
- Listing, editing (including extending lending deadlines and replacing images), and deleting the logged-in student's items in `MyItemsPage`.
- Displaying full item details (without exposing owner phone numbers) on `ItemDetailsPage`.
- Reusable `ItemCard` display component showing image, category, title, description, lending deadline, and effective availability status.
- Automatic deadline-based availability calculation (`Available`, `Unavailable`, `Deadline Passed`) without background schedulers.
- Safe item editing/deletion guards (blocks setting `Available` or deleting while an item is actively borrowed, pending return confirmation, or disputed).
- Cloud image upload and cleanup using **Multer** (in-memory upload validation) and **Cloudinary** (signed server-side uploads and deletion of replaced/deleted images).

## Copied Frontend Files
- `frontend/src/pages/AddItemPage.jsx` – Form to add an item with lending deadline and file upload or image URL
- `frontend/src/pages/MyItemsPage.jsx` – Owner's item list with edit modal (including deadline & image replacement) and delete confirmation modal
- `frontend/src/pages/ItemDetailsPage.jsx` – Full item details view *(shared with Indhu for the Borrow Request modal)*
- `frontend/src/components/ItemCard.jsx` – Reusable item preview card *(shared with Dhivija)*

## Copied Backend Files
- `backend/controllers/itemController.js` – Full CRUD, lending deadline validation, dynamic availability, Cloudinary upload/cleanup, and search/filter query logic *(search/filter shared with Dhivija)*
- `backend/routes/itemRoutes.js` – Public and protected item REST routes (`GET /`, `GET /my`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id`)
- `backend/models/Item.js` – Mongoose Item schema with `lendingDeadline` and indexes
- `backend/config/cloudinary.js` – Cloudinary configuration, signed buffer upload, public ID extractor, and cleanup helper
- `backend/middleware/uploadMiddleware.js` – Multer memory-storage image upload validation middleware

## Shared Dependencies (also used by other modules)
- `frontend/src/App.jsx` – Application router
- `frontend/src/api.js` – API helper and `getImageUrl` helper
- `frontend/src/context/AuthContext.jsx` – Current user session
- `frontend/src/utils/dateUtils.js` – Date formatting and lending deadline helpers *(shared with Dhivija & Indhu)*
- `frontend/src/styles/global.css` – Shared light/dark theme CSS
- `backend/server.js` – Express entry point
- `backend/middleware/authMiddleware.js` – JWT protection middleware
- `backend/utils/dateUtils.js` – Server-side safe date-only helpers *(shared with Dhivija & Indhu)*

## Main Technologies & Concepts Used
- **RESTful CRUD APIs** with Express.js and ownership authorization checks
- **Multer** (`memoryStorage`) for validated multipart image uploads
- **Cloudinary** for cloud image hosting and automatic cleanup
- **FormData** for uploading files alongside text fields from React
- **Mongoose** schema design, indexing, and computed availability helpers
- **Privacy by design** (owner mobile numbers are never returned from item endpoints)

## Excluded Files
- `.env` / `.env.example` (contains Cloudinary keys and secrets)
- `node_modules/`, `dist/`, `uploads/`, `package.json`, `package-lock.json`
