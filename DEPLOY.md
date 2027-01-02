# Deploying Whot Champions

## Why NOT Vercel for the Backend?
Vercel Serverless Functions are stateless and short-lived — they **do not** support persistent WebSocket connections (`Socket.IO`) or in-memory game rooms (`rooms = Map()`). Running `backend/` on Vercel would break real-time multiplayer immediately.

Use:
- **Frontend (`frontend/`)** → **Vercel** (zero downtime, global CDN, free tier works great)
- **Backend (`backend/`)** → **Railway**, **Fly.io**, or **Render (Starter)** (always-on persistent Node server for Socket.IO)
- **Database** → **MongoDB Atlas** (already configured in your `backend/.env`)

---

## 1. Deploy Backend (Railway — Recommended for no sleep)
1. Push this repo to GitHub (`ChidiebereMichael18/WhotChamps`).
2. Create a new Railway project → **Deploy from GitHub** → set **Root Directory** to `backend`.
   (`backend/railway.json` and `backend/Procfile` are already included!)
3. Add Environment Variables:
   - `NODE_ENV=production`
   - `PORT=4000` (Railway automatically overrides `PORT`)
   - `MONGO_URI=<your MongoDB Atlas URI>`
   - `AUTH_SECRET=<strong random 64-char hex string>`
   - `CLIENT_URL=https://your-frontend.vercel.app` *(comma-separate multiple origins if needed)*
4. Verify `https://<your-backend>.up.railway.app/api/health` returns `{"ok":true,"db":"connected"}`.
5. In **MongoDB Atlas → Network Access**, allow Railway's IP (or `0.0.0.0/0` for dynamic IPs).

## 2. Deploy Frontend (Vercel)
1. Import the same repo in Vercel → set **Root Directory** to `frontend`.
2. Add Environment Variables:
   - `NEXT_PUBLIC_API_URL=https://<your-backend>.up.railway.app`
   - `NEXT_PUBLIC_SITE_URL=https://your-frontend.vercel.app`
3. Deploy! Update `CLIENT_URL` on Railway to match your final Vercel domain.
