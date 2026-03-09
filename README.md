# 🅿️ ParkSmart Nairobi — Production Stack

Real-time parking finder for Nairobi. Built for high traffic with WebSocket live updates, M-Pesa integration, and Docker deployment.

---

## 🚀 Quick Start (Local Dev — 2 minutes)

### Prerequisites
- [Node.js 18+](https://nodejs.org) — download and install
- [Git](https://git-scm.com) (optional)

### Run Backend
```bash
cd backend
cp .env.example .env          # copy environment config
npm install                   # install dependencies
npm start                     # starts on http://localhost:4000
```

### Run Frontend
Open a **new terminal tab**:
```bash
cd frontend
npm install
npm start                     # opens http://localhost:3000
```

That's it. The app will be live at **http://localhost:3000** with real-time updates.

---

## 🐳 Production Deployment (Docker — recommended)

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop) — install and start

### One command deploy:
```bash
docker compose up --build
```

Open **http://localhost** — your app is live! 🎉

### Run in background:
```bash
docker compose up -d --build
```

### View logs:
```bash
docker compose logs -f          # all services
docker compose logs -f backend  # backend only
```

### Stop:
```bash
docker compose down
```

---

## ☁️ Deploy to the Internet (Public Access)

### Option 1 — Railway.app (easiest, free tier)
1. Go to [railway.app](https://railway.app) and sign up
2. Click **New Project → Deploy from GitHub**
3. Push this folder to GitHub first, then connect it
4. Railway auto-detects Docker and deploys both services
5. Add environment variables in the Railway dashboard
6. Get a public URL like `https://parksmart-nairobi.up.railway.app`

### Option 2 — Render.com (free tier)
1. Go to [render.com](https://render.com) and sign up
2. **Backend:** New → Web Service → connect repo → set root to `backend/`
3. **Frontend:** New → Static Site → connect repo → build command `npm run build` → publish `build/`
4. Set `REACT_APP_API_URL` in frontend environment to your backend URL

### Option 3 — VPS (DigitalOcean / Linode / Hetzner)
```bash
# On your server (Ubuntu 22.04)
sudo apt update && sudo apt install -y docker.io docker-compose-plugin
git clone https://github.com/yourname/parksmart-nairobi.git
cd parksmart-nairobi
docker compose up -d --build

# Point your domain DNS A record → server IP
# Then add SSL with Certbot:
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

---

## 📡 Real-time Architecture

```
Browser/App
    │
    ├── HTTP REST  ──▶  /api/spots, /api/bookings, /api/payments
    │
    └── WebSocket  ──▶  Socket.IO
                            │
                            ├── spot:updated   (live availability changes)
                            ├── spots:snapshot (initial data load)
                            └── payment:confirmed (M-Pesa callback)
```

Every 8 seconds, the backend simulates cars arriving/leaving and broadcasts availability changes to all connected clients in real time.

---

## 💳 M-Pesa Integration (Go Live)

1. Register at [Safaricom Daraja portal](https://developer.safaricom.co.ke)
2. Create an app to get `Consumer Key` and `Consumer Secret`
3. Add to `backend/.env`:
```
MPESA_CONSUMER_KEY=your_key
MPESA_CONSUMER_SECRET=your_secret
MPESA_SHORTCODE=174379
MPESA_PASSKEY=your_passkey
MPESA_CALLBACK_URL=https://yourdomain.com/api/payments/mpesa/callback
```
4. Replace the mock STK push in `server.js` → `/api/payments/mpesa/stkpush` with the real Daraja API call

---

## 📂 Project Structure

```
parksmart-prod/
├── backend/
│   ├── server.js          ← Express + Socket.IO API
│   ├── Dockerfile
│   ├── package.json
│   └── .env.example       ← Copy to .env and fill in
├── frontend/
│   ├── src/
│   │   ├── App.js         ← Main React app (all screens)
│   │   ├── services.js    ← API + Socket.IO client
│   │   └── App.css
│   ├── public/
│   │   ├── index.html
│   │   └── manifest.json  ← PWA manifest
│   ├── Dockerfile
│   └── package.json
├── nginx/
│   └── default.conf       ← Reverse proxy + WebSocket + gzip
├── docker-compose.yml     ← Full stack orchestration
└── README.md              ← This file
```

---

## ⚡ High-Traffic Features

| Feature | How |
|---|---|
| Real-time updates | Socket.IO WebSocket, pushes to all clients instantly |
| Rate limiting | 1000 req/15 min per IP (global), 20/15 min (auth) |
| Gzip compression | Nginx compresses all responses |
| Static asset caching | 1-year cache headers for JS/CSS/images |
| WebSocket keepalive | 86400s timeout, auto-reconnect on client |
| Horizontal scaling | Add more backend containers behind Nginx `upstream` |
| Connection pooling | Nginx `keepalive 64` upstream |
| Security headers | Helmet.js + Nginx headers |
| Health checks | Docker health check on `/health` endpoint |

### Scale to 10,000+ concurrent users:
1. Uncomment Redis in `docker-compose.yml` — Socket.IO uses Redis adapter for multi-instance pub/sub
2. Add more backend replicas in `docker-compose.yml`
3. Uncomment PostgreSQL for persistent storage
4. Use a CDN (Cloudflare) in front of Nginx

---

## 🗺️ Add Google Maps (optional)

1. Get a key at [console.cloud.google.com](https://console.cloud.google.com)
2. Add to `frontend/.env`: `REACT_APP_GOOGLE_MAPS_KEY=your_key`
3. Replace the SVG map in `App.js → MapView` with `@react-google-maps/api`
