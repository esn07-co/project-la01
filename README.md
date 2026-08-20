# Lagao - Tambola & Betting Engine

A high-performance online Tambola (Housie) gaming web application built with Svelte 5, TypeScript, Vite, and Firebase, paired with a Python mathematical simulation engine.

## 🚀 Features

- **Player Interface**: Interactive Tambola ticket selection, dynamic betting grid, real-time timer countdown, audio callouts, win claim system, and live leaderboards.
- **Admin Interface**: Control panel for starting games, managing bets, controlling timers, drawing numbers, and overriding game states.
- **Math Engine**: Python simulation scripts for calculating RTP (Return to Player), hit frequency, ticket probability distributions, and outcome matrices.
- **Automated Deployment**: GitHub Actions CI/CD pipeline configured for seamless GitHub Pages / Vercel deployment.

---

## 🛠 Project Structure

```
Lagao/
├── frontend/             # Svelte 5 + TypeScript + Vite frontend
│   ├── src/              # Components, styles, assets, state management
│   ├── index.html        # Player web app entry point
│   ├── admin.html        # Admin control panel entry point
│   ├── package.json      # Dependencies and scripts
│   └── vite.config.ts    # Vite bundler configuration
├── math_engine/          # Python probability & RTP engine
│   ├── simulate.py       # Game simulation runner
│   ├── game.py           # Core Tambola game logic
│   └── generate_outcomes.py # Outcome matrix builder
├── .github/workflows/    # CI/CD deployment pipelines
│   └── deploy.yml        # GitHub Pages auto-deploy workflow
├── vercel.json           # Vercel deployment configuration
└── .gitignore            # Git exclusion rules
```

---

## 💻 Local Development

### 1. Prerequisites
- Node.js (v18 or higher)
- npm / pnpm / yarn
- Python 3.10+ (for running the math engine)

### 2. Frontend Development Server
```bash
cd frontend
npm install
npm run dev
```
Open [http://localhost:5173/index.html](http://localhost:5173/index.html) for Player App or [http://localhost:5173/admin.html](http://localhost:5173/admin.html) for Admin App.

### 3. Math Engine Simulation
```bash
cd math_engine
python simulate.py
```

---

## 📦 Building for Production

To create an optimized production build of the frontend:

```bash
cd frontend
npm run build
```

The output will be placed in `frontend/dist/`.

---

## 🌐 Deploying to GitHub

### Step 1: Initialize Git & Commit
```bash
git init
git add .
git commit -m "Initial commit: Production ready Lagao Tambola App"
```

### Step 2: Connect Remote Repository & Push
```bash
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main
```

### Step 3: Enable GitHub Pages (Optional)
1. Go to your repository on GitHub.
2. Navigate to **Settings** > **Pages**.
3. Under **Source**, select **GitHub Actions**.
4. Every push to `main` will automatically trigger `.github/workflows/deploy.yml` and deploy the live site.

---

## 📄 License

MIT License.
