# WebShop3D — Page & Feature Overview

> Last updated: November 13, 2026
> Frontend: React 18 + Vite · Backend: PHP 8.2 + MySQL · Repo: `BlackJackQwQ/WebShop3D`

---

## Summary

| Item | Count |
|---|---|
| Page components | 12 |
| Routes (including alias) | 13 |
| Roles | 3 (`user`, `admin`, `owner`) |
| API routes | 15 |
| Database tables used | 3 (`accounts`, `products`, `newsletter_subscribers`) |

---

## Route map

| Route | Page component | Access | Purpose |
|---|---|---|---|
| `/` | `HomePage` | Public | Storefront landing page |
| `/catalog` | `CatalogPage` | Public | Browse products by category |
| `/product/:id` | `ProductPage` | Public | Product detail with add to cart |
| `/cart` | `CartPage` | Public | Full cart review and quantity editing |
| `/login` | `LoginPage` | Public | Sign in |
| `/signup` | `SignUpPage` | Public | Create an account |
| `/forgot-password` | `ForgotPasswordPage` | Public | Password-recovery guidance |
| `/google-setup` | `GoogleSetupPage` | Signed-in Google user | Finish username/password setup |
| `/profile` | `ProfilePage` | Any account | Account dashboard |
| `/history` | `HistoryPage` | Any account | Order and activity history |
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
- Demo/error notice with a Retry action whenever live products cannot be loaded
- Section headers with “see all” links into filtered catalog views
- Quick view modal on every product card: image, description, rating, price, discount, add to cart and product link

**Data source:** `useCatalog` loads `GET /api/products` and exposes `source`, `error` and `reload()`. When the database is empty it falls back to the shared demo catalog in `frontend/src/data/catalog.js`; when the API is unreachable it also shows a retry notice. Demo products include prices, compare-at prices, categories, ratings and sales counts.

---

### 2. Catalog — `/catalog`

**Layout:** Page header + category sidebar + results area.

**What it has**
- Category sidebar: All, Audio, Keyboards, Monitors, Accessories, Storage, Cameras, with live counts
- Availability summary: in stock, on sale, new arrivals
- URL-driven filters: `?category=`, `?q=`, `?sort=`
- Sort control: featured, newest, best selling, biggest discount, price low/high
- Active-filter bar with “Clear filters”
- Product grid using the shared `ProductCard` component with product links and add to cart
- Search results from the primary nav land here
- Responsive single-column layout on mobile
- Loading skeleton and empty state with a reset action
- Demo/error notice with Retry when the live catalogue is unavailable

**Data source:** Same `useCatalog` hook and shared demo catalog, with a visible notice instead of a silent fallback.

---

### 3. Product detail — `/product/:id`

**Layout:** `PageShell` wide → two-column media + info, followed by a related-products rail.

**What it has**
- Loads `GET /api/products/{id}` and falls back to the matching demo product
- Image, category, name, rating, review count, price, compare-at price and discount badge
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
- Checkout button is disabled until a checkout flow exists
- Cart is persisted to `localStorage` and shared with the slide-over drawer

**Data source:** `CartProvider` (`frontend/src/cart/CartContext.jsx`); no backend cart or orders yet.

---

### 5. Login — `/login`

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

### 6. Forgot Password — `/forgot-password`

**Layout:** Focused `AuthShell` — benefits rail + informational card.

**What it has**
- Honest notice that automatic reset emails are not available because no mail backend is connected
- Numbered steps for recovering access through the working flows
- Signed-in users get a direct link to Profile → Security
- Guests get a link back to Log In and a link back to the store
- No email input and no submit button, because there is no reset-token backend

**Data source:** None — static guidance only. Real password changes happen in Profile → Security (`/profile#security`) or Google Setup.

---

### 7. Sign Up — `/signup`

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

### 8. Google Setup — `/google-setup`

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

### 9. Profile — `/profile`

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

### 10. History — `/history`

**Layout:** `PageShell` + summary strip + filter toolbar + activity table.

**What it has**
- Four summary cards: Events, Orders, Order value, Wishlist saves
- Filters: All activity, Orders, Browsing
- Rows with date, action, item, and amount
- Responsive row layout on mobile
- “Browse catalog” action

**Data source:** Static demo rows.

---

### 11. Admin / Owner Workspace — `/admin` and `/owner`

**Layout:** `PageShell` wide with role chip → sidebar section nav + active panel.

Built from `buildWorkspacePlan(role)`.

#### Admin plan
- Overview
- Products

#### Owner plan
- Overview
- Products
- Accounts & Roles

#### Overview panel
- Workspace plan summary
- Quick actions: Manage products, Manage accounts (owner), View catalog
- Stats: Products, Categories, Average price, Catalogue value, Accounts (owner)
- Capability checklist
- Latest products list

#### Products panel
- Product table: thumbnail, name, ID, category, price
- Inline editor: name, price, category, image URL
- Save / cancel
- Loading skeleton and empty state
- “View catalog” link

#### Accounts & Roles panel (owner only)
- Account search
- Avatar initials, display name, username, email
- Role selector: `user`, `admin`, `owner`
- Active/Inactive status badge
- Activate / Deactivate action
- Self-protection: cannot change your own role or deactivate yourself
- Backend prevents removing the last active owner

**Data source:** Real API + MySQL (`/api/products`, `/api/accounts`).

---

### 12. 404 — `*`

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
| `DataNotice` | Demo/error banner with Retry used on Home and Catalog |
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

**Language:** English and Vietnamese are supported in both themes. `LanguageProvider` (`frontend/src/i18n/LanguageContext.jsx`) exposes `t()`, `categoryLabel()`, `roleLabel()`, persists the choice to `localStorage`, defaults from the browser locale, and updates `<html lang>`. The toggle sits in `PrimaryNav` beside the theme toggle, and in the `AuthShell` top bar on focused auth routes. Dictionaries live in `frontend/src/i18n/translations.js`. Prices use `Intl.NumberFormat` with the active locale (`en-US` / `vi-VN`) but remain USD. Catalogue product names and descriptions stay in their source language; categories, roles, validation messages and all UI copy are translated.

**Responsive:** Mobile, tablet, and desktop breakpoints across navigation, grids, tables, profile, workspace, auth, and 404 layouts.

---

## Access control

| Route | Guest | User | Admin | Owner |
|---|---|---|---|---|
| `/` | ✅ | ✅ | ✅ | ✅ |
| `/catalog` | ✅ | ✅ | ✅ | ✅ |
| `/product/:id` | ✅ | ✅ | ✅ | ✅ |
| `/cart` | ✅ | ✅ | ✅ | ✅ |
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
| POST | `/api/auth/update-password` | Any | Change password |
| POST | `/api/auth/update-username` | Any | Change username |
| POST | `/api/auth/google` | Public | Google account sign-in/creation |
| GET | `/api/products` | Public | List/search products |
| GET | `/api/products/{id}` | Public | Single product detail |
| POST | `/api/products/update` | Admin/Owner | Edit product |
| POST | `/api/products/delete` | Admin/Owner | Delete product |
| GET | `/api/accounts` | Owner | List accounts |
| POST | `/api/accounts/update` | Owner | Change role / active status |
| POST | `/api/newsletter` | Public | Subscribe an email to the newsletter |

---

## Real vs. demo data

| Feature | Status |
|---|---|
| Register, login, logout, session restore | ✅ Real |
| Password change | ✅ Real |
| Product edit in workspace | ✅ Real (database) |
| Product list in workspace | ✅ Real (database) |
| Owner account/role management | ✅ Real (database) |
| Home products | 🟢 API-backed with demo fallback and a visible retry notice |
| Catalog products | 🟢 API-backed with demo fallback and a visible retry notice |
| Product detail | 🟢 Real API with demo fallback for demo-only products |
| Product sections (featured, deals, new, best) | ✅ Derived from shared catalog selectors |
| Recently viewed | ✅ Real (localStorage), with Clear |
| Product quick view | ✅ Real (shared catalog data, keyboard + backdrop close) |
| Cart drawer, cart page and nav badge | ✅ Real (localStorage, per-device) |
| Prices | ✅ Locale-formatted USD (`en-US` / `vi-VN`) |
| History rows and totals | 🟡 Static demo |
| Profile orders, wishlist, addresses | 🟡 Static demo |
| Profile preferences and connected accounts | 🟡 Static demo |
| Nav search and catalog dropdown | ✅ Functional (search + category links) |
| Newsletter signup | ✅ Real (`newsletter_subscribers` table, created on first use) |
| Google sign-in button | 🔴 Not connected |
| Password reset email | 🔴 Not connected |
| Checkout and orders | 🔴 Not connected (button disabled) |

---

## Known gaps / next steps

1. Seed or create products in MySQL so the API path replaces the demo catalogue.
2. Add checkout and persisted orders behind the cart.
3. Connect History and Profile data to the backend.
4. Wire up real Google OAuth.
5. Add backend fields for deals, featured flags, ratings and stock so the Home selectors use real values.
6. Replace the single catalogue image placeholder with per-product media.
7. Deploy the frontend to a host (for example Cloudflare Pages) and move the PHP API to a PHP-capable host.
