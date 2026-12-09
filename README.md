# Food Delivery App

Monorepo containing a **Next.js** API backend and a **Flutter** frontend.

## Project Structure

- `backend/` — Next.js (App Router, TypeScript, headless API)
- `frontend/` — Flutter mobile/web/desktop app

## Prerequisites

- **Node.js** (v20+ recommended) & **npm**
- **Flutter SDK** & **Dart**

## Backend Setup (`backend/`)

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies (if not already installed):
   ```bash
   npm install
   ```
3. Configure environment variables in `backend/.env.local` (copied from `backend/.env.example`):
   ```env
   PORT=3000
   APP_ENV=development
   CORS_ORIGIN=*
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
   Health check endpoint: `http://localhost:3000/api/health`

## Frontend Setup (`frontend/`)

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install Flutter packages:
   ```bash
   flutter pub get
   ```
3. Configure environment variables in `frontend/.env` (copied from `frontend/.env.example`):
   - Android emulator: `API_BASE_URL=http://10.0.2.2:3000`
   - Web / Windows / macOS / iOS simulator: `API_BASE_URL=http://localhost:3000`
   - Physical device: `API_BASE_URL=http://<YOUR_LOCAL_IP>:3000`
4. Run the Flutter app:
   ```bash
   flutter run
   ```
   You can also override environment variables at build/run time:
   ```bash
   flutter run --dart-define=API_BASE_URL=http://localhost:3000
   ```
