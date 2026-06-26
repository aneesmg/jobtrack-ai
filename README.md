# JobTrack AI — Job Application Tracker with AI Assistant

A full-stack Kanban-style job application tracker with Firebase authentication, Firestore database, and Claude AI-powered career coaching.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vanilla HTML/CSS/JS (ES Modules) |
| Auth | Firebase Authentication (Email/Password + Google Sign-In) |
| Database | Cloud Firestore |
| Backend | Node.js + Express |
| AI | Anthropic Claude API |
| Deploy | Netlify (frontend) + Render (backend) |

## Project Structure

```
AI Assistant/
├── backend/
│   ├── server.js          # Express API server
│   ├── package.json
│   ├── .env.example       # Environment variable template
│   └── firestore.rules    # Security rules
├── frontend/
│   ├── index.html         # Main HTML (auth + app)
│   ├── css/styles.css     # Dark futuristic theme
│   └── js/app.js          # Firebase client + app logic
├── netlify.toml           # Netlify deploy config
└── render.yaml            # Render deploy config
```

## Setup Instructions

### 1. Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com) and create a new project
2. Enable **Authentication** → Sign-in methods: Email/Password + Google
3. Enable **Cloud Firestore** → Create database (start in test mode, then deploy rules)
4. Go to Project Settings → General → Add web app → Copy config values
5. Deploy security rules:
   ```bash
   firebase deploy --only firestore:rules
   ```
   (copy contents from `backend/firestore.rules` into `firestore.rules` in Firebase console)

### 2. Backend Setup

```bash
cd backend
npm install

# Create .env from example
cp .env.example .env
```

Edit `.env`:
```
PORT=3001
FIREBASE_SERVICE_ACCOUNT={"type":"service_account","project_id":"...",...}
FIREBASE_PROJECT_ID=your-project-id
ANTHROPIC_API_KEY=sk-ant-...
FRONTEND_URL=http://localhost:5500
```

To get `FIREBASE_SERVICE_ACCOUNT`:
- Firebase Console → Project Settings → Service Accounts → Generate new private key
- Open the JSON file → copy entire contents as the value (keep it as a single line)

Run locally:
```bash
npm start
# Server runs on http://localhost:3001
```

### 3. Frontend Setup

Edit `frontend/js/app.js` — replace the `FIREBASE_CONFIG` object with your Firebase config:

```js
const FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc..."
};
```

If testing locally, update `BACKEND_URL` to `http://localhost:3001`.

Serve the frontend:
```bash
# Option 1: VS Code Live Server
# Right-click frontend/index.html → Open with Live Server

# Option 2: Python
cd frontend
python -m http.server 5500
```

### 4. Deploy to Render (Backend)

1. Push code to GitHub
2. Go to [Render](https://render.com) → New Web Service
3. Connect your GitHub repo
4. Settings:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
5. Add environment variables:
   - `FIREBASE_SERVICE_ACCOUNT` — paste the JSON
   - `ANTHROPIC_API_KEY` — your key
   - `FRONTEND_URL` — your Netlify URL (add after frontend deploy)
6. Deploy

### 5. Deploy to Netlify (Frontend)

1. Go to [Netlify](https://netlify.com) → New site from Git
2. Connect your repo
3. Settings:
   - **Base directory:** (leave blank or set to project root)
   - **Build command:** `echo 'Static site'`
   - **Publish directory:** `frontend`
4. After deploy, copy the Netlify URL (e.g., `https://your-app.netlify.app`)
5. Go back to Render → add/update `FRONTEND_URL` env var with this URL

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/health` | No | Health check |
| GET | `/api/applications` | Yes | List user's applications |
| POST | `/api/applications` | Yes | Create new application |
| PUT | `/api/applications/:id` | Yes | Update application |
| PATCH | `/api/applications/:id/status` | Yes | Update status only |
| DELETE | `/api/applications/:id` | Yes | Delete application |
| POST | `/api/ai-feedback` | Yes | Get AI career advice |

All authenticated endpoints require `Authorization: Bearer <firebase-id-token>` header.

## Features

- **Kanban Board** — drag cards between Applied → Interview → Offer → Rejected
- **Firebase Auth** — email/password + Google sign-in
- **Firestore** — per-user data isolation with security rules
- **AI Coach** — click "Ask AI" on any card for career advice powered by Claude
- **Dark Futuristic Theme** — deep navy, green/violet accents, monospace data, smooth transitions
- **Fully Responsive** — 4-col → 2-col → 1-col layout
