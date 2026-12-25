# Member 3 – Dhivija

## Module Name
**Browse Items, Search, Filtering & Wishlist**

## Note
This folder is a **read-only reference copy** organized for college project presentation. Do not run the app from this folder. The live runnable application stays untouched inside `frontend/` and `backend/`.

## Module Responsibilities
- Displaying available campus items (automatically excluding unavailable items and items whose lending deadline has passed).
- Searching items by name using case-insensitive MongoDB regex queries.
- Filtering items by category (`Electronics`, `Books`, `Stationery`, `Lab Gear`, `Sports`, `Hostel & Daily`, `Other`) with URL query parameters (`?search=...&category=...`).
- Student dashboard discovery view showing quick search, category pills, recently added items, and available items.
- Saving and removing items in a personal wishlist with visual heart icon toggles across Dashboard, Browse, Item Details, and Wishlist pages.
- Safely cleaning up deleted item references from user wishlists.

## Copied Frontend Files
- `frontend/src/pages/BrowseItemsPage.jsx` – Browse catalog with search bar, category filter pills, URL sync, and wishlist toggle
- `frontend/src/pages/DashboardPage.jsx` – Home dashboard with search bar, quick shortcuts, categories, recently added items, and available items
- `frontend/src/pages/WishlistPage.jsx` – Saved wishlist items page with remove actions

## Copied Backend Files
- `backend/routes/wishlistRoutes.js` – `GET /api/wishlist`, `POST /api/wishlist`, and `DELETE /api/wishlist/:itemId` routes

## Shared Dependencies (also used by other modules)
- `frontend/src/components/ItemCard.jsx` – Reusable card with wishlist heart button *(shared with Akshith)*
- `frontend/src/components/Icons.jsx` – Shared SVG icon components
- `frontend/src/utils/dateUtils.js` – Date formatting & effective item availability helpers *(shared with Akshith & Indhu)*
- `frontend/src/App.jsx` – Application router
- `frontend/src/api.js` – Shared API helper
- `frontend/src/context/AuthContext.jsx` – Current user session
- `frontend/src/styles/global.css` – Shared light/dark theme CSS
- `backend/server.js` – Express entry point
- `backend/controllers/userController.js` – Contains `getWishlist`, `addToWishlist`, and `removeFromWishlist` handlers *(shared with Roopa & Indhu)*
- `backend/controllers/itemController.js` – Contains `getItems` search, category filter, and deadline-aware availability query logic *(shared with Akshith)*
- `backend/routes/itemRoutes.js` – Public `GET /api/items` route
- `backend/models/Item.js` – Item schema with `{ status, lendingDeadline }` index
- `backend/models/User.js` – User schema containing the `wishlist` array of Item references
- `backend/middleware/authMiddleware.js` – JWT protection middleware
- `backend/utils/dateUtils.js` – Deadline availability filtering helpers *(shared with Akshith & Indhu)*

## Main Technologies & Concepts Used
- **React Router `useSearchParams`** for shareable search and filter URLs
- **MongoDB / Mongoose querying** (`$regex`, `$or`, `.populate()`, `.sort()`)
- **ObjectId reference arrays** (`User.wishlist` referencing `Item`)
- **Automatic availability filtering** based on stored `lendingDeadline` vs current date
- **Reusable React components** (`ItemCard`)

## Excluded Files
- `.env` / `.env.example` (contains secrets/credentials)
- `node_modules/`, `dist/`, `uploads/`, `package.json`, `package-lock.json`
