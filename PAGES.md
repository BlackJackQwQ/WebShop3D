# WebShop3D — Page & Feature Overview

> Last updated: December 11, 2026
> Frontend: React 18 + Vite · Backend: Node.js 20 + Express (primary) · PHP 8.2 local / 8.3 production rollback · MySQL · Repo: `BlackJackQwQ/WebShop3D`

---

## Summary

| Item | Count |
|---|---|
| Page components | 14 |
| Routes (including alias) | 15 |
| Roles | 3 (`user`, `admin`, `owner`) |
| API routes | 27 handlers |
| Database tables used | 9 (`accounts`, `products`, `categories`, `newsletter_subscribers`, `node_sessions`, `orders`, `order_items`, `cart_items`, `reviews`) |

---

## Route map

| Route | Page component | Access | Purpose |
|---|---|---|---|
| `/` | `HomePage` | Public | Storefront landing page |
| `/catalog` | `CatalogPage` | Public | Browse products by category |
| `/product/:id` | `ProductPage` | Public | Product detail with add to cart |
| `/cart` | `CartPage` | Public | Full cart review and quantity editing |
| `/checkout` | `CheckoutPage` | Any account | Shipping details and COD order placement |
| `/order/:id` | `OrderPage` | Owner of the order, Admin, Owner | Order confirmation and detail |
| `/login` | `LoginPage` | Public | Sign in |
| `/signup` | `SignUpPage` | Public | Create an account |
| `/forgot-password` | `ForgotPasswordPage` | Public | Password-recovery guidance |
| `/google-setup` | `GoogleSetupPage` | Signed-in Google user | Finish username/password setup |
| `/profile` | `ProfilePage` | Any account | Account dashboard |
| `/history` | `HistoryPage` | Any account | Activity history (demo rows; API ready) |
| `/admin` | `AdminPage` | Admin, Owner | Role-aware workspace |
| `/owner` | `AdminPage` | Admin, Owner | Alias of `/admin` |
| `*` | `NotFoundPage` | Public | 404 fallback |

---

## Page details

### 1. Home — `/`

**Layout:** Hero campaign → trust strip → categories → featured picks → deals rail → new arrivals rail → promo banner → best sellers → recently viewed → newsletter.

**What it has**
- Hero campaign carousel with 5 slides, each with eyebrow, headline, description and a labelled CTA
- Hero accessibility and controls: one `<h1>`, ARIA carousel roles, previous/next arrows, dot navigation, pause/play, keyboard arrows, swipe on touch, focus-visible ring
- Hero autoplay pauses on hover, when the tab is hidden, and when the user prefers reduced motion; slide images are loaded lazily
- Trust strip: free shipping, 30-day returns, secure checkout, support
- Shop by category: 6 category cards with icons and live product counts linking to the catalog
- Featured picks: up to 6 curated products in a grid
- Deals of the week: products with a compare-at price, shown as a scroll rail with discount badges
- New arrivals: latest products by creation date in a scroll rail
- Promo banner: workspace collection with two catalog CTAs
- Best sellers: top 6 products by sales count, with rank badges
- Recently viewed: personal rail driven by `localStorage`, hidden until the shopper views a product, with a Clear action
- Newsletter signup backed by `POST /api/newsletter` with loading, success, already-subscribed and failure states
- Loading skeletons and empty states for each product section
- Error notice with a Retry action whenever live products cannot be loaded
- Section headers with “see all” links into filtered catalog views
- Quick view modal on every product card: image, description, rating, price, discount, add to cart and product link

**Data source:** `useCatalog` loads `GET /api/products` and exposes `error` and `reload()`. The storefront never substitutes sample products: an empty database renders empty sections, and an unreachable API shows the retry notice. Categories come from `GET /api/categories` through `CategoryProvider`.

---

### 2. Catalog — `/catalog`

**Layout:** Page header + category sidebar + results area.

**What it has**
- Category sidebar: All plus every live category from the API, with live counts
- Availability summary: in stock, on sale, new arrivals
- URL-driven filters: `?category=` (slug), `?q=`, `?sort=`
- Sort control: featured, newest, best selling, biggest discount, price low/high
- Active-filter bar with “Clear filters”
- Product grid using the shared `ProductCard` component with product links and add to cart
- Search results from the primary nav land here
- Responsive single-column layout on mobile
- Loading skeleton and empty state with a reset action
- Error notice with Retry when the live catalogue is unavailable

**Data source:** Same `useCatalog` hook (`GET /api/products`) and live categories from `CategoryProvider`. Empty results show an empty state; no sample products are substituted.

---

### 3. Product detail — `/product/:id`

**Layout:** `PageShell` wide → two-column media + info, followed by a related-products rail.

**What it has**
- Loads `GET /api/products/{id}`; a missing or unreachable product shows the not-found state
- Image (uploaded file or URL, with logo fallback), translated category label, name, rating, review count, price, compare-at price and discount badge
- Stock badge, description and three service highlights (shipping, returns, checkout)
- Quantity stepper, add to cart with “Added” confirmation, and link to the full cart
- Loading skeleton and a “Product not found” state with a back-to-catalog action
- Related rail from the same category, or other products when the category is sparse
- Records the visit for the Recently viewed section
- Locale-aware USD prices and a per-product document title

---

### 4. Cart — `/cart`

**Layout:** `PageShell` wide → item list + sticky order summary.

**What it has**
- Item rows with image, name, unit price, quantity stepper, line total and remove action
- Clear cart action
- Order summary: item count, subtotal, shipping hint, total
- Empty state with a browse-the-catalog action
- Checkout button navigates to `/checkout` (disabled when the cart is empty)
- Cart is persisted to `localStorage` and shared with the slide-over drawer

**Data source:** `CartProvider` (`frontend/src/cart/CartContext.jsx`) for the local cart; checkout persists the order through `POST /api/orders`.

---

### 5. Checkout — `/checkout`

**Layout:** `PageShell` wide → form + sticky order summary.

**What it has**
- Requires a signed-in account; guests get links to Log In and Sign Up
- Pre-fills name and email from the session
- Shipping fields: full name, email, phone, address lines, city, region, postal code, country, notes
- Inline validation for required fields, email format and phone format
- Order summary with subtotal, shipping fee (free from $50) and total
- COD as the only payment method
- Submits `POST /api/orders` with product IDs and quantities only; the server re-reads prices from the database
- Clears the cart and navigates to `/order/:id` on success
- Loading state, API error notice and empty-cart state

**Data source:** Real API + MySQL (`orders`, `order_items`) inside a transaction.

---

### 6. Order detail — `/order/:id`

**Layout:** `PageShell` → confirmation banner + order summary + line items + shipping/payment panels.

**What it has**
- Loads `GET /api/orders/{id}`; the API allows the order owner, Admin and Owner only
- “Order placed” confirmation banner after checkout
- Order code (`ORD-00001`), status badge, payment method/status, created date
- Line items with product name, unit price, quantity and line total
- Subtotal, shipping, total and shipping address
- Loading, not-found, forbidden and error states with a retry action

**Data source:** Real API + MySQL.

---

### 7. Login — `/login`

**Layout:** Focused `AuthShell` — compact top bar with brand, language and theme controls, then a benefits rail + form card. `PrimaryNav` and `SecondaryNav` are hidden on this route.

**What it has**
- Username or email field with autocomplete and enter-key hint
- Password field with show/hide toggle and Caps Lock warning
- “Remember me” checkbox (on by default)
- “Forgot password?” link to `/forgot-password`
- Inline validation shown under the field and a summary error notice
- Backend errors mapped onto translated messages (bad credentials, deactivated account, network failure)
- Focus moves to the first invalid field after a failed submit
- Submit loading state with `aria-busy`
- Link to Sign Up
- Redirects to `/` when already signed in

**Data source:** Real API — `POST /api/auth/login`, then redirects to `/`.

---

### 8. Forgot Password — `/forgot-password`

**Layout:** Focused `AuthShell` — benefits rail + informational card.

**What it has**
- Honest notice that automatic reset emails are not available because no mail backend is connected
- Numbered steps for recovering access through the working flows
- Signed-in users get a direct link to Profile → Security
- Guests get a link back to Log In and a link back to the store
- No email input and no submit button, because there is no reset-token backend

**Data source:** None — static guidance only. Real password changes happen in Profile → Security (`/profile#security`) or Google Setup.

---

### 9. Sign Up — `/signup`

**Layout:** Focused `AuthShell` — registration form split into “Your details” and “Security” groups.

**What it has**
- First name, last name in a responsive two-column row
- Username with format hint
- Email
- Password with show/hide toggle, strength meter and live requirements checklist
- Confirm password with Caps Lock warning
- Inline validation plus a summary error notice
- Backend errors mapped onto translated messages (duplicate account, validation failures, network failure)
- Focus moves to the first invalid field after a failed submit
- Submit loading state with `aria-busy`
- Link to Log In
- Redirects to `/` when already signed in

**Data source:** Real API — `POST /api/auth/register`, then redirects to `/`.

---

### 10. Google Setup — `/google-setup`

**Layout:** Focused `AuthShell` with four states: loading, setup required, already set up, and setup form.

**What it has**
- Session check with a loading animation
- “Setup required” state when not signed in
- “Account already set up” state when `has_password` is true, with links to the storefront and Profile → Security
- Username, password, and confirm-password form with strength meter and requirements checklist
- Username pre-filled from the signed-in account
- Calls `POST /api/auth/update-username` and `POST /api/auth/update-password`
- Mapped backend errors, first-invalid-field focus, and translated notices
- Redirects home after completion

**Note:** The Google button component exists (`GoogleAuthButton`), but it is not connected to Login/Sign Up yet and no Google client ID is configured.

---

### 11. Profile — `/profile`

**Layout:** `PageShell` wide → left rail + main dashboard column.

**Left rail**
- Identity card with avatar, display name, username, role badge
- Account stats
- Section navigation
- Account details (email, role, username, joined date)
- Connected accounts list

**Main column**
- Orders list (name, date, order ID, status, price)
- Wishlist
- Addresses (Home, Office)
- Security panel — real change-password form with current password (hidden for Google-only accounts), strength meter, requirements checklist, inline validation and translated success/error notices
- Preferences toggles (email, receipts, promotions, stock alerts)
- Danger zone — log out

**Data source:** Identity and password change are real; orders, wishlist, addresses, preferences, connected accounts are static demo data.

---

### 12. History — `/history`

**Layout:** `PageShell` + summary strip + filter toolbar + activity table.

**What it has**
- Four summary cards: Events, Orders, Order value, Wishlist saves
- Filters: All activity, Orders, Browsing
- Rows with date, action, item, and amount
- Responsive row layout on mobile
- “Browse catalog” action

**Data source:** Static demo rows.

---

### 13. Admin / Owner Workspace — `/admin` and `/owner`

**Layout:** `PageShell` wide with refresh + role chip → sidebar section nav + account card and storefront links → active panel.

Built from `buildWorkspacePlan(role)`.

#### Admin plan
- Overview
- Products
- Categories
- Orders

#### Owner plan
- Overview
- Products
- Categories
- Orders
- Accounts & Roles

#### Overview panel
- Workspace plan summary with exact product/category counts and last refresh time
- Quick actions: Manage products, Manage categories, Manage orders, Manage accounts (owner), View catalog
- KPI cards: Products, On sale, Featured, Average price, Catalogue value, Units sold, Average rating, Orders (with pending count), Revenue, Accounts (owner, with active count)
- Products by category bars — click a category to open the product panel pre-filtered
- Top sellers ranked by lifetime units sold — click a product to find it in the product panel
- Recently added products with creation date — click to find it in the product panel
- Capability checklist, including Manage categories for both staff roles
- Live-API snapshot note

#### Products panel
- Summary strip: total, on sale, featured, categories
- Quick filter chips with counts: All products, On sale, Featured, Uncategorised
- Toolbar: search by name or ID, category filter, sort (newest, name, price, sales, rating), clear filters
- Result range note (“Showing X–Y of N products”)
- Product table: thumbnail, name (links to storefront page), ID, category, price, sales, featured/discount badges
- Row actions: View (storefront product page), Edit and Delete
- “Add product” and “Manage categories” actions in the panel header
- Create form: name, price, compare-at price, category (live API list), description, image and featured flag
- Inline editor: product ID header with storefront link, name, price, compare-at price, category select, description, image and featured flag
- Image support: paste a URL or upload a JPEG/PNG/WebP/GIF (max 5 MB), live preview, remove action and logo fallback
- Delete confirmation with an inline notice; products referenced by an order are blocked
- Save validation: required name, price must be 0 or greater, optional compare-at price must be 0 or greater (inline error messages)
- Pagination: page-size selector (12 / 24 / 48), numbered pages, previous/next, page status
- Page resets to 1 when search, filters, sort or page size change
- Save / cancel, loading skeleton, empty and no-match states
- “View catalog” link

#### Categories panel
- Summary strip: total, in use, unused
- Search field and result range note
- Category rows: English name, Vietnamese name (or “Not set”), slug, description and product count
- Create/edit form: English name (required), Vietnamese name, description; the slug is generated from the English name and stays stable after creation
- Rename sync: changing the English name updates matching product rows in the same transaction
- Delete confirmation; categories still used by products are blocked with a count and a link to the filtered product list
- Permission: Admin and Owner can manage categories

#### Orders panel
- Loads `GET /api/admin/orders` (limit 100) and shows every order with code, customer, date, total and status
- Summary counts: total orders and orders after the active filter
- Search by order code, customer name or email
- Status filter: All, Pending, Processing, Shipped, Delivered, Cancelled
- Inline status selector per order (`pending`, `processing`, `shipped`, `delivered`, `cancelled`)
- Inline payment-status selector (`unpaid`, `paid`, `refunded`)
- Updates through `PATCH /api/admin/orders/{id}` with optimistic row state and an error notice on failure
- Refresh action reloads orders together with products and categories
- Loading, empty and no-match states

**Data source:** Real API + MySQL (`orders`, `order_items`).

#### Accounts & Roles panel (owner only)
- Summary strip: total, active, staff, inactive
- Role filter chips (All / User / Admin / Owner) with counts
- Account search
- Avatar initials, display name, username, last login, email and join date
- Role selector: `user`, `admin`, `owner`
- Active/Inactive status badge
- Activate / Deactivate action
- Self-protection: cannot change your own role or deactivate yourself
- Backend prevents removing the last active owner

**Data source:** Real API + MySQL (`/api/products`, `/api/categories`, `/api/admin/orders`, `/api/accounts`). The header Refresh action reloads products, categories, orders and (for owners) accounts, so the storefront navigation and panels pick up edits immediately.

---

### 14. 404 — `*`

**Layout:** `PageShell` + centered card.

**What it has**
- Large “404” heading
- Explanatory message
- “Back to home” and “Browse catalog” buttons
- Quick links: Catalog, History, Profile

---

## Shared layout and components

| Component | Role |
|---|---|
| `PageShell` | Standard page header (`eyebrow`, `title`, `subtitle`, `actions`) + content wrapper |
| `AuthShell` | Focused two-column authentication layout with brand, language and theme controls, benefits rail and footer slot |
| `PrimaryNav` | Logo, search, catalog dropdown, live cart badge, language toggle, theme toggle, user menu (hidden on focused auth routes) |
| `SecondaryNav` | Catalog / New Arrivals / Best Sellers (now link to catalog sort views) |
| `SiteFooter` | Footer links and copyright |
| `CartProvider` / `useCart` | Cart state persisted to `localStorage`, live count and subtotal |
| `CartDrawer` | Slide-over cart with quantity controls, subtotal, full-cart link and empty state |
| `ProductCard` | Shared product card: image, category, name, price, compare-at price, badge, rating, quick view, product link, add to cart |
| `ProductGrid` | Responsive product grid used by Home and Catalog |
| `ProductRail` | Manual-scroll product rail with conditional arrows, scroll state, ResizeObserver and keyboard scrolling |
| `QuickViewProvider` / `QuickViewModal` | App-wide product quick view dialog with keyboard and backdrop close, add to cart and product link |
| `SectionHeader` | Home section eyebrow, title, subtitle and link or button action |
| `SectionState` | Loading skeleton, empty state and error/retry state for product sections |
| `DataNotice` | Error banner with Retry used on Home and Catalog |
| `CategoryProvider` / `useCategories` | Loads `GET /api/categories` once, exposes labels (`label`, `nameFor`, `slugFor`) and a `reload()` promise; falls back to built-in categories for navigation only |
| `ProductsPanel` | Workspace product table, filters, create/edit forms, image upload and delete confirmation |
| `CategoriesPanel` | Workspace category list, create/edit form, rename sync and blocked deletes |
| `OrdersPanel` | Workspace order list, search/status filter, inline fulfillment and payment status updates |
| `CategoryGrid` | Shop-by-category cards with icons and live counts |
| `ValuePropsStrip` | Shipping / returns / checkout / support strip |
| `PromoBanner` | Mid-page campaign banner |
| `RecentlyViewed` | Personal rail backed by `localStorage`, with a Clear action |
| `NewsletterCta` | Email capture backed by the newsletter API |
| `AuthField` | Labelled form input with hint, error state, password reveal toggle, Caps Lock warning, ref and autocomplete passthrough |
| `AuthNotice` | Success / error / info message |
| `AuthDivider` | Divider used in auth forms |
| `PasswordStrength` | Password strength indicator with a live requirements checklist |
| `GoogleAuthButton` | Google sign-in button (not wired yet) |

**Theme:** Persistent light/dark toggle via `ThemeContext`.

**Language:** English and Vietnamese are supported in both themes. `LanguageProvider` (`frontend/src/i18n/LanguageContext.jsx`) exposes `t()`, `categoryLabel()`, `roleLabel()`, persists the choice to `localStorage`, defaults from the browser locale, and updates `<html lang>`. The toggle sits in `PrimaryNav` beside the theme toggle, and in the `AuthShell` top bar on focused auth routes. Dictionaries live in `frontend/src/i18n/translations.js`. Prices use `Intl.NumberFormat` with the active locale (`en-US` / `vi-VN`) but remain USD. Catalogue product names and descriptions stay in their source language; categories (English and Vietnamese names), roles, validation messages and all UI copy are translated.

**Responsive:** Mobile, tablet, and desktop breakpoints across navigation, grids, tables, profile, workspace, auth, and 404 layouts.

---

## Access control

| Route | Guest | User | Admin | Owner |
|---|---|---|---|---|
| `/` | ✅ | ✅ | ✅ | ✅ |
| `/catalog` | ✅ | ✅ | ✅ | ✅ |
| `/product/:id` | ✅ | ✅ | ✅ | ✅ |
| `/cart` | ✅ | ✅ | ✅ | ✅ |
| `/checkout` | ❌ | ✅ | ✅ | ✅ |
| `/order/:id` | ❌ | ✅ (own order) | ✅ | ✅ |
| `/login` | ✅ | ✅ | ✅ | ✅ |
| `/signup` | ✅ | ✅ | ✅ | ✅ |
| `/forgot-password` | ✅ | ✅ | ✅ | ✅ |
| `/google-setup` | ❌ | ✅ | ✅ | ✅ |
| `/profile` | ❌ | ✅ | ✅ | ✅ |
| `/history` | ❌ | ✅ | ✅ | ✅ |
| `/admin` | ❌ | ❌ | ✅ | ✅ |
| `/owner` | ❌ | ❌ | ✅ | ✅ |

---

## Backend API

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Health check + DB counts |
| POST | `/api/auth/register` | Public | Create account |
| POST | `/api/auth/login` | Public | Sign in |
| POST | `/api/auth/logout` | Any | Sign out |
| GET | `/api/auth/me` | Any | Current session user, including a `has_password` flag (no hash is exposed) |
| GET | `/api/auth/csrf` | Any | Issue a CSRF token and readable CSRF cookie |
| POST | `/api/auth/update-password` | Any | Change password |
| POST | `/api/auth/update-username` | Any | Change username |
| POST | `/api/auth/google` | Public | Google account sign-in/creation |
| GET | `/api/products` | Public | List/search products (`q`, `category` slug, `limit`, `offset`) |
| GET | `/api/products/{id}` | Public | Single product detail |
| POST | `/api/products/create` | Admin/Owner | Create product |
| POST | `/api/products/update` | Admin/Owner | Edit product |
| POST | `/api/products/delete` | Admin/Owner | Delete product (blocked while referenced by an order) |
| POST | `/api/products/upload-image` | Admin/Owner | Multipart image upload (`file`), returns the stored `/uploads/...` URL |
| GET | `/api/categories` | Public | List categories with product counts |
| POST | `/api/categories/create` | Admin/Owner | Create category |
| POST | `/api/categories/update` | Admin/Owner | Update category; renames sync product rows |
| POST | `/api/categories/delete` | Admin/Owner | Delete category (blocked while products use it) |
| GET | `/api/accounts` | Owner | List accounts |
| POST | `/api/accounts/update` | Owner | Change role / active status |
| POST | `/api/orders` | Any account | Create a COD order from product IDs and quantities |
| GET | `/api/orders` | Any account | List the current account's orders |
| GET | `/api/orders/{id}` | Order owner, Admin/Owner | Order detail |
| GET | `/api/admin/orders` | Admin/Owner | List/filter all orders |
| PATCH | `/api/admin/orders/{id}` | Admin/Owner | Update fulfillment or payment status |
| POST | `/api/newsletter` | Public | Subscribe an email to the newsletter |

---

## Real vs. demo data

| Feature | Status |
|---|---|
| Register, login, logout, session restore | ✅ Real |
| Password change | ✅ Real |
| Product edit in workspace | ✅ Real (database) |
| Product list in workspace | ✅ Real (database) |
| Product create/delete in workspace | ✅ Real (delete blocked while ordered) |
| Product image upload | ✅ Real (`/uploads`, JPEG/PNG/WebP/GIF, max 5 MB) |
| Category create/edit/delete in workspace | ✅ Real (rename syncs products, delete blocked while in use) |
| Owner account/role management | ✅ Real (database) |
| Home products | ✅ Real API; empty database → empty sections, failure → retry notice |
| Catalog products | ✅ Real API with URL filters, search and sort |
| Product detail | ✅ Real API; missing product → not-found state |
| Product sections (featured, deals, new, best) | ✅ Derived from live product fields |
| Recently viewed | ✅ Real (localStorage), with Clear |
| Product quick view | ✅ Real (shared catalog data, keyboard + backdrop close) |
| Cart drawer, cart page and nav badge | ✅ Real (localStorage, per-device) |
| Prices | ✅ Locale-formatted USD (`en-US` / `vi-VN`) |
| History rows and totals | 🟡 Static demo |
| Profile orders, wishlist, addresses | 🟡 Static demo |
| Profile preferences and connected accounts | 🟡 Static demo |
| Nav search and catalog dropdown | ✅ Functional (search + category links) |
| Newsletter signup | ✅ Real (`newsletter_subscribers` table, created on first use) |
| Google sign-in button | 🔴 Not connected (backend `/api/auth/google` and Google Setup page exist) |
| Password reset email | 🔴 Not connected |
| Checkout and COD orders | ✅ Real (`orders` + `order_items` in one transaction, prices re-read server-side) |
| Order detail | ✅ Real (`/order/:id`, owner/Admin/Owner only) |
| Customer order history list | 🟡 API ready (`GET /api/orders`); Profile/History rows are still static demo |

---

## Known gaps / next steps

1. Wire the customer order list (`GET /api/orders`) into Profile and History instead of static rows.
2. Connect the remaining Profile panels (wishlist, addresses, preferences) to the backend.
3. Wire up the Google sign-in button on Login/Sign Up (backend + setup page already exist).
4. Add stock and deal flags so availability and deal badges come from stored data.
5. Finish the GitHub Actions deploy path (secrets + staging) and keep the PHP rollback available.
