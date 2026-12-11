# 🎵 LastFM MyCharts 📊

> 🌐 **Live Website:** **[https://gentner-adesso.github.io/lastfm-mycharts/](https://gentner-adesso.github.io/lastfm-mycharts/)**

A modern web application delivering in-depth music statistics and high-resolution album cover collages for the Last.fm profile of **[Sebastiangentner](https://www.last.fm/user/Sebastiangentner)**.  
Built with a sleek **dark Neumorphic UI** featuring pitch black, deep gray, crisp white, and Last.fm-crimson red! 🖤⚪🔴

---

## 🚀 Quick Start — Start the App Locally

Open your terminal in this repository and run:

```bash
npm run dev
```

If you haven't installed dependencies yet, run once:

```bash
npm install
```

Once the development server is running, open the app in your browser:

👉 **[http://localhost:5173/](http://localhost:5173/)** 🌐

---

## 📜 Available Commands

| Command | Description |
|---|---|
| `npm run dev` ⚡ | Starts the local development server with instant Hot Module Replacement (HMR) |
| `npm run build` 📦 | Compiles TypeScript and creates an optimized production build in `dist/` |
| `npm run preview` 👀 | Locally previews the production build |

---

## 🔑 Configuration & API Token

The Last.fm API Token is kept safe via environment variables (locally in `.env.local` and in production via GitHub Actions Secrets). It is **never** committed in plain text to the repository:

1. Copy the example file:
   ```bash
   cp .env.example .env.local
   ```
2. Set your credentials in `.env.local`:
   ```env
   VITE_LASTFM_API_KEY=your_api_key_here
   VITE_LASTFM_SHARED_SECRET=your_shared_secret_here
   VITE_LASTFM_USER=Sebastiangentner
   ```

> **Note (Last.fm Pro API Policy):** Last.fm now requires an active **Last.fm Pro** subscription on the API key owner's account for read/chart API methods (otherwise the API returns `403 Pro Required`). If you do not have Last.fm Pro, you can use the **Manual / Import Mode** inside the Collage Generator without any API key or subscription.

---

## ✨ Features

- 🌐 **Bilingual Support (English Default & German)**:
  - Instant one-click language switcher (`EN` / `DE`) in the navigation bar.
- 🖼️ **Albums & Songs Collage Generator**:
  - **Albums & Songs Mode**: Switch seamlessly between Top Albums and Top Songs / Tracks 💿🎵
  - **Manual / Import Mode (No Pro / API Required)**: Paste JSON from the built-in 1-click Last.fm browser console snippet, upload `.json`/`.txt`/`.csv` files, or enter plain lines (`Artist - Title | Plays`) with optional automatic cover art lookup via the iTunes Search API 📥
  - **Smart Merge Duplicates**: Automatically combines duplicate entries caused by tags (`[Explicit]`, `[Deluxe]`, `(Remastered)`) or umlaut variations (`ä/ö/ü/ß` ↔ `ae/oe/ue/ss`) and sums their scrobble counts 🔀
  - **Custom Time Periods**: 7 Days, 1 Month, 3 Months, 6 Months, 12 Months, Overall (All-Time) ⏳
  - **Grid Formats**: 3×3 (9 tiles), 4×4 (16 tiles), 5×5 (25 tiles), 2×2, 3×4, 4×5 📐
  - **Tile Spacing**: Seamless (0px), Compact (8px), Wide (16px) 🎛️
  - **Custom Overlays**: Toggle titles & artists, scrobble play counts, and rank badges (`#1`, `#2`...) 🏷️
  - **High-Res PNG Export**: One-click instant high-resolution download rendered on an HTML5 canvas 💾
- 📊 **In-Depth Listening Habits & Charts**:
  - **Veteran Profile**: Scrobbling since December 2003 (over 22 years of music history!) 🏆
  - **Milestone Tracker**: Visual progress gauge towards the next 10,000 scrobble milestone 🎯
  - **Velocity Stats**: Average scrobbles per day, total non-stop listening time in hours and days (~467+ days) ⏱️
  - **Rankings**: Interactive leaderboards for Top Artists and Top Tracks with glowing crimson proportion bars 📈
  - **Dominance Metric**: Percentage of all-time listening concentrated in your Top 10 artists 🎸
- 🔴 **Now Playing & Live Stream**:
  - Real-time indicator with animated equalizer bars when listening, or relative timestamp since last track 🎧
  - Chronological recent scrobbles feed with album covers and direct Last.fm links 📻
- 🌌 **Visual Aesthetics**:
  - Multi-layer GPU-accelerated **parallax background** with drifting vinyl grooves and crimson nebula glows 🪐
  - Tactile Neumorphism with high-contrast shadows, sunken insets, and embossed crimson buttons 🖲️

---

Enjoy exploring your charts! 🎸🔥
