# Hotel TV Interface - Ladda Bay Village

A lightweight, static Smart TV information and promotion web interface designed for 32-inch Smart TVs (`1366×768`) and optimized for fast streaming and hosting on Vercel.

## Performance & Streaming Architecture

- **Adaptive Bitrate HLS (`master.m3u8` + `hls.light.min.js`)**: Video streams in 3-second `.ts` chunks across two tiers (`480p` fast startup + `720p` HD), automatically adapting to Wi-Fi speed with MP4 fallback.
- **Service Worker Offline/Local Cache (`sw.js`)**: Caches the app shell, local fonts, poster WebP images, and HLS video segments on the TV so repeat openings and loops play instantly with zero re-buffering.
- **Self-Hosted Montserrat Fonts**: Served directly from `assets/fonts/` as `.woff2` with zero external DNS lookups.
- **WebP Posters & Smart Preloading**: All posters are WebP-compressed with idle background prefetching of first category slides plus adjacent-slide preloading.
- **Vercel Edge Caching (`vercel.json`)**: Immutable long-lived cache headers for `.ts` segments, fonts, and vendor scripts, and `must-revalidate` for `sw.js`.

## Project Structure

```text
LaddaBayVillage/
├── index.html          # Main entry point & category navigation
├── sw.js               # Service Worker (app shell, poster, & HLS segment caching)
├── vercel.json         # Vercel caching, MIME types & security headers
├── .vercelignore       # Excludes unused/dev files from Vercel deploys
├── css/
│   └── style.css       # Local @font-face, TV UI styles & responsive breakpoints
├── js/
│   ├── vendor/
│   │   └── hls.light.min.js
│   ├── config.js       # Category & poster configuration (edit here to update slides)
│   └── app.js          # HLS controller, Service Worker registration, preloader & remote navigation
└── assets/
    ├── background/
    │   ├── hls/        # Adaptive HLS playlists (master.m3u8, 0/, 1/)
    │   ├── poster.webp # Instant first-frame preview
    │   └── video.mp4   # Legacy MP4 fallback
    ├── fonts/          # Self-hosted Montserrat woff2 (400, 500, 600, 700)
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
3. If you want existing TVs with cached Service Worker data to pick up replaced filenames immediately, bump `CACHE_NAME` in [`sw.js`](sw.js).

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
