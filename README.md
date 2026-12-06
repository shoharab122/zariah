# Zariah Studio

Handbag shop (Chattogram) with cash on delivery, plus an admin panel at `/admin`.

## Run locally
1. `npm install`
2. Create `.env`:
   ```
   DATABASE_URL=postgres://user:pass@localhost:5432/zariah
   ADMIN_PASSWORD=choose-a-strong-password
   ADMIN_SECRET=any-long-random-text
   ```
3. `npm start` → http://localhost:3000 (admin: http://localhost:3000/admin)

The database tables update themselves on start. Existing bags and orders are kept.

## Deploy (Render)
`render.yaml` is ready. Set `ADMIN_PASSWORD` in the Render dashboard. Health check: `/healthz`.

## Files
- `server.js` – web server (gzip, caching, security headers)
- `api.js` – shop + admin API, PostgreSQL
- `public/index.html` – shop
- `public/admin.html`, `public/admin.js` – admin panel
- `public/logo.jpg`, `logo-96.webp`, `logo-192.webp`, `favicon.png`, `apple-touch-icon.png`
