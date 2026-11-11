# WebShop3D — Page & Feature Overview

> Last updated: November 12, 2026
> Frontend: React 18 + Vite · Backend: PHP 8.2 + MySQL · Repo: `BlackJackQwQ/WebShop3D`

---

## Summary

| Item | Count |
|---|---|
| Page components | 9 |
| Routes (including alias) | 10 |
| Roles | 3 (`user`, `admin`, `owner`) |
| API routes | 13 |
| Database tables used | 2 (`accounts`, `products`) |

---

## Route map

| Route | Page component | Access | Purpose |
|---|---|---|---|
| `/` | `HomePage` | Public | Storefront landing page |
| `/catalog` | `CatalogPage` | Public | Browse products by category |
| `/login` | `LoginPage` | Public | Sign in |
| `/signup` | `SignUpPage` | Public | Create an account |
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
- Trust strip: free shipping, 30-day returns, secure checkout, support
- Shop by category: 6 category cards with live product counts and links to the catalog
- Featured picks: up to 6 curated products in a grid
- Deals of the week: products with a compare-at price, shown as a manual-scroll rail with discount badges
- New arrivals: latest products by creation date in a manual-scroll rail
- Promo banner: workspace collection with two catalog CTAs
- Best sellers: top 6 products by sales count, with rank badges
- Recently viewed: personal rail driven by `localStorage`, hidden until the shopper views a product
- Newsletter signup with client-side email validation
- Loading skeletons and empty states for each product section
- Section headers with “see all” links into filtered catalog views
- Quick view modal on every product card: image, description, rating, price, discount and catalog link

**Data source:** `useCatalog` loads `GET /api/products`; when the database is empty or the API is unreachable it falls back to the shared demo catalog in `frontend/src/data/catalog.js`. Demo products include prices, compare-at prices, categories, ratings and sales counts.

---

### 2. Catalog — `/catalog`

**Layout:** Page header + category sidebar + results area.

**What it has**
- Category sidebar: All, Audio, Keyboards, Monitors, Accessories, Storage, Cameras, with live counts
- Availability summary: in stock, on sale, new arrivals
- URL-driven filters: `?category=`, `?q=`, `?sort=`
- Sort control: featured, newest, best selling, biggest discount, price low/high
- Active-filter bar with “Clear filters”
- Product grid using the shared `ProductCard` component
- Search results from the primary nav land here
- Responsive single-column layout on mobile
- Loading skeleton and empty state with a reset action

**Data source:** Same `useCatalog` hook and shared demo catalog; ready to switch to the API automatically once products exist.

---

### 3. Login — `/login`

**Layout:** `AuthShell` — brand/benefits rail + form card.

**What it has**
- Username or email field
- Password field
- “Remember me” checkbox (on by default)
- “Forgot password?” button (shows a notice that mail is not connected)
- Inline validation and API error messages
- Submit loading state
- Link to Sign Up

**Data source:** Real API — `POST /api/auth/login`, then redirects to `/`.

---

### 4. Sign Up — `/signup`

**Layout:** `AuthShell` — brand/benefits rail + registration form.

**What it has**
- First name, last name
- Username
- Email
- Password + confirm password
- Password strength meter
- Inline field validation
- Submit loading state
- Link to Log In

**Data source:** Real API — `POST /api/auth/register`, then redirects to `/`.

---

### 5. Google Setup — `/google-setup`

**Layout:** `AuthShell` with three states: loading, setup required, and setup form.

**What it has**
- Session check with loading animation
- “Setup required” state when not signed in
- Username, password, and confirm-password form
- Calls `POST /api/auth/update-username` and `POST /api/auth/update-password`
- Redirects home after completion

**Note:** The Google button component exists (`GoogleAuthButton`), but it is not connected to Login/Sign Up yet.

---

### 6. Profile — `/profile`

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
- Security form — change password
- Preferences toggles (email, receipts, promotions, stock alerts)
- Danger zone — log out

**Data source:** Identity and password change are real; orders, wishlist, addresses, preferences, connected accounts are static demo data.

---

### 7. History — `/history`

**Layout:** `PageShell` + summary strip + filter toolbar + activity table.

**What it has**
- Four summary cards: Events, Orders, Order value, Wishlist saves
- Filters: All activity, Orders, Browsing
- Rows with date, action, item, and amount
- Responsive row layout on mobile
- “Browse catalog” action

**Data source:** Static demo rows.

---

### 8. Admin / Owner Workspace — `/admin` and `/owner`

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

### 9. 404 — `*`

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
| `AuthShell` | Two-column authentication layout |
| `PrimaryNav` | Logo, search, catalog dropdown, cart badge, language toggle, theme toggle, user menu |
| `SecondaryNav` | Catalog / New Arrivals / Best Sellers (now link to catalog sort views) |
| `SiteFooter` | Footer links and copyright |
| `ProductCard` | Shared product card: image, category, name, price, compare-at price, badge, rating, quick view |
| `ProductGrid` | Responsive product grid used by Home and Catalog |
| `ProductRail` | Manual-scroll product rail with arrow controls |
| `QuickViewProvider` / `QuickViewModal` | App-wide product quick view dialog with keyboard and backdrop close |
| `SectionHeader` | Home section eyebrow, title, subtitle and “see all” link |
| `SectionState` | Loading skeleton and empty state for product sections |
| `CategoryGrid` | Shop-by-category cards with live counts |
| `ValuePropsStrip` | Shipping / returns / checkout / support strip |
| `PromoBanner` | Mid-page campaign banner |
| `RecentlyViewed` | Personal rail backed by `localStorage` |
| `NewsletterCta` | Email capture with client-side validation |
| `AuthField` | Labelled form input with error state |
| `AuthNotice` | Success / error / info message |
| `AuthDivider` | Divider used in auth forms |
| `PasswordStrength` | Password strength indicator |
| `GoogleAuthButton` | Google sign-in button (not wired yet) |

**Theme:** Persistent light/dark toggle via `ThemeContext`.

**Language:** English and Vietnamese are supported in both themes. `LanguageProvider` (`frontend/src/i18n/LanguageContext.jsx`) exposes `t()`, `categoryLabel()`, `roleLabel()`, persists the choice to `localStorage`, defaults from the browser locale, and updates `<html lang>`. The toggle sits in `PrimaryNav` beside the theme toggle. Dictionaries live in `frontend/src/i18n/translations.js`. Catalogue product names and descriptions stay in their source language; categories, roles, validation messages and all UI copy are translated.

**Responsive:** Mobile, tablet, and desktop breakpoints across navigation, grids, tables, profile, workspace, auth, and 404 layouts.

---

## Access control

| Route | Guest | User | Admin | Owner |
|---|---|---|---|---|
| `/` | ✅ | ✅ | ✅ | ✅ |
| `/catalog` | ✅ | ✅ | ✅ | ✅ |
| `/login` | ✅ | ✅ | ✅ | ✅ |
| `/signup` | ✅ | ✅ | ✅ | ✅ |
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
| GET | `/api/auth/me` | Any | Current session user |
| POST | `/api/auth/update-password` | Any | Change password |
| POST | `/api/auth/update-username` | Any | Change username |
| POST | `/api/auth/google` | Public | Google account sign-in/creation |
| GET | `/api/products` | Public | List/search products |
| POST | `/api/products/update` | Admin/Owner | Edit product |
| POST | `/api/products/delete` | Admin/Owner | Delete product |
| GET | `/api/accounts` | Owner | List accounts |
| POST | `/api/accounts/update` | Owner | Change role / active status |

---

## Real vs. demo data

| Feature | Status |
|---|---|
| Register, login, logout, session restore | ✅ Real |
| Password change | ✅ Real |
| Product edit in workspace | ✅ Real (database) |
| Product list in workspace | ✅ Real (database) |
| Owner account/role management | ✅ Real (database) |
| Home products | 🟢 API-backed with demo fallback (demo shown while DB is empty) |
| Catalog products | 🟢 API-backed with demo fallback |
| Product sections (featured, deals, new, best) | ✅ Derived from shared catalog selectors |
| Recently viewed | ✅ Real (localStorage) |
| Product quick view | ✅ Real (shared catalog data, keyboard + backdrop close) |
| History rows and totals | 🟡 Static demo |
| Profile orders, wishlist, addresses | 🟡 Static demo |
| Profile preferences and connected accounts | 🟡 Static demo |
| Cart badge and count | 🟡 Static placeholder |
| Nav search and catalog dropdown | ✅ Functional (search + category links) |
| Newsletter signup | 🟡 Client-side validation only |
| Google sign-in button | 🔴 Not connected |
| Password reset email | 🔴 Not connected |

---

## Known gaps / next steps

1. Seed or create products in MySQL so the API path replaces the demo catalogue.
2. Add a cart, checkout, and persisted orders.
3. Connect History and Profile data to the backend.
4. Wire up real Google OAuth.
5. Add product detail pages (`/product/:id`) instead of routing cards to catalog search.
6. Add backend fields for deals, featured flags, ratings and stock so the Home selectors use real values.
7. Deploy the frontend to a host (for example Cloudflare Pages) and move the PHP API to a PHP-capable host.
