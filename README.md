# Hotel TV Interface - Ladda Bay Village

A lightweight, static Smart TV information and promotion web interface designed for 32-inch Smart TVs (`1366×768`) and optimized for fast hosting on Vercel.

## Features

- Gold luxury hotel UI optimized for `1366×768` (responsive for `1280×720` and `1920×1080`)
- Full TV remote control navigation (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Enter`/`OK`, `Escape`/`Backspace`)
- Seven categories: **ROOM**, **MENU**, **DESTINATION**, **HOTLINE**, **ACTIVITY**, **BEACH CLUB**, **REGULATIONS**
- Optimized WebP posters with adjacent-slide preloading for instant carousel transitions
- Fast-start compressed background video (`720p`, `+faststart`) with instant WebP poster fallback
- Zero build step required — ready for static hosting on Vercel with `vercel.json` caching headers

## Project Structure

```text
LaddaBayVillage/
├── index.html          # Main entry point & category navigation
├── vercel.json         # Vercel caching & security headers
├── .vercelignore       # Excludes unused/dev files from Vercel deploys
├── css/
│   └── style.css       # Consolidated TV UI styles & responsive breakpoints
├── js/
│   ├── config.js       # Category & poster configuration (edit here to update slides)
│   └── app.js          # Remote navigation, poster preloader, and video controller
└── assets/
    ├── background/     # video.mp4 (faststart) & poster.webp
    ├── icons/          # favicon.png
    ├── room/
    ├── menu/
    ├── destination/
    ├── hotline/
    ├── activity/
    ├── beach-club/
    └── regulations/
```

## Updating Posters

1. Add or replace `.webp` poster images inside the corresponding `assets/<category>/` folder (recommended resolution: `1920×1080` or `1366×768`, WebP quality ~80–85).
2. Update the `categories` list in [`js/config.js`](js/config.js).

## TV Remote Control Navigation

### Home Screen
| Key | Action |
|---|---|
| `ArrowLeft` / `ArrowUp` | Move focus left |
| `ArrowRight` / `ArrowDown` | Move focus right |
| `Enter` / `OK` | Open selected category |

### Category Screen
| Key | Action |
|---|---|
| `ArrowLeft` | Previous poster |
| `ArrowRight` | Next poster |
| `ArrowUp` / `Escape` / `Backspace` | Return to Home |

## Deployment (Vercel)

Deploy directly via Git integration or Vercel CLI:

```bash
vercel --prod
```

`vercel.json` automatically configures edge/browser `Cache-Control` headers for `/assets/*`, `/css/*`, and `/js/*`, along with security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
