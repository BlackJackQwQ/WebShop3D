# WebShop3D — Page & Feature Overview

> Last updated: November 10, 2026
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

**Layout:** Hero banner → content picker → Hot/Discount rows → trending product grid.

**What it has**
- Banner carousel with 5 banners (`/Banner_1.png` … `/Banner_5.png`)
- Content picker section
- “Hot” row with 6 products
- “Discount” row with 6 products
- “Trending now” product grid
- Category filter chips
- “Load more” pagination

**Data source:** Static demo data (`HOT_PRODUCTS`, `DISCOUNT_PRODUCTS`, 48 products in `ProductDisplay`).

---

### 2. Catalog — `/catalog`

**Layout:** Page header + category sidebar + results area.

**What it has**
- Category sidebar: All, Audio, Keyboards, Monitors, Accessories, Storage, Cameras
- Results toolbar with product count and “Sorted by featured” label
- Product grid with working category filtering
- “Load more” button
- Responsive single-column layout on mobile

**Data source:** Static demo products from `ProductDisplay` — not yet loaded from `/api/products`.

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
| `PrimaryNav` | Logo, search, catalog dropdown, cart badge, theme toggle, user menu |
| `SecondaryNav` | Catalog / New Arrivals / Best Sellers |
| `SiteFooter` | Footer links and copyright |
| `AuthField` | Labelled form input with error state |
| `AuthNotice` | Success / error / info message |
| `AuthDivider` | Divider used in auth forms |
| `PasswordStrength` | Password strength indicator |
| `GoogleAuthButton` | Google sign-in button (not wired yet) |

**Theme:** Persistent light/dark toggle via `ThemeContext`.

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
| Home products | 🟡 Static demo |
| Catalog products | 🟡 Static demo |
| History rows and totals | 🟡 Static demo |
| Profile orders, wishlist, addresses | 🟡 Static demo |
| Profile preferences and connected accounts | 🟡 Static demo |
| Cart badge and count | 🟡 Static placeholder |
| Nav search and catalog dropdown | 🟡 Cosmetic |
| Google sign-in button | 🔴 Not connected |
| Password reset email | 🔴 Not connected |

---

## Known gaps / next steps

1. Connect Home and Catalog to `GET /api/products` so admin edits appear in the storefront.
2. Add a cart, checkout, and persisted orders.
3. Connect History and Profile data to the backend.
4. Wire up real Google OAuth.
5. Make nav search and the catalog dropdown functional.
6. Add product detail pages.
7. Deploy the frontend to a host (for example Cloudflare Pages) and move the PHP API to a PHP-capable host.
