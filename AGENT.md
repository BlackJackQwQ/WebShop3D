# Agent Rules

## Architecture
- Module-first: every page/section must be separated into its own component file.
- No static HTML/CSS sites; build with React JSX only.

## Theme
- All components must support theme compatibility (light/dark via ThemeContext).
- Components must read theme and apply conditional styles; never hardcode single-theme colors globally.

## Responsive Design
- The website must work on all screen sizes and devices (responsive design).
- Every page and component must adapt to mobile, tablet, and desktop.
- Use flexible layouts (wrap, auto-fit/minmax grids, max-width, relative units) and media queries.
- Test that nothing overflows or breaks on small screens.

## Commands
- Never run npm server commands (npm run dev, npm start, etc.)
- Only write commands into the AGENT.md file
- Start frontend + PHP API (default): `node run-dev.js`
- Start frontend + Node API (server-side JavaScript): `node run-dev.js --node`
- `--node` uses the same MySQL database and serves `/uploads` locally, so no Nginx is needed.

## Backend (PHP + MySQL, XAMPP)
- API source: `backend/` (PHP 8.2 from XAMPP, no composer, no extra install).
- Node API alternative: `backend/node/` (Node 20 + Express, same `/api` contract).
- Database: MySQL/MariaDB from XAMPP, database `webshop3d`.
- Start MySQL: XAMPP Control Panel → Start MySQL.
- Start the API from the project root:
  `C:\xampp\php\php.exe -S 127.0.0.1:8080 -t backend/public`
- Start the frontend: `cd frontend` then `npm run dev` (user runs this).
- Vite proxies `/api` to `http://127.0.0.1:8080` (see `frontend/vite.config.js`).
- DB credentials: `backend/config.php` (or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`).
- Demo account for testing login: username `demo`, email `demo@webshop3d.local`, password `Demo1234`.
- Re-seed/reset the demo account: `C:\xampp\php\php.exe backend\tools\seed-demo.php`
- `GET /api/health` reports `database.connected` plus account/product counts.
- Full run guide and endpoint list: `backend/README.md`.
