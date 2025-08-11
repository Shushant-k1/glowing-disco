# OrientMe — Rotate to Switch

A one-page, mobile-first web app that detects how you hold your phone and seamlessly switches tools:
- Portrait Upright → Alarm Clock
- Portrait Upside Down → Timer
- Landscape Right-Side Up → Weather of the Day
- Landscape Left-Side Up → Stopwatch

Key points:
- 100% client-side, runs in-browser (no native apps).
- Touch-friendly, responsive UI. Works on Android and iOS Safari/Chrome.
- Uses Screen Orientation API with iOS fallbacks, and Open‑Meteo (no API key) for weather.

## Quick Start

1. Clone or download this repo.
2. Open `index.html` on a mobile device (or emulate in devtools).
3. Rotate your phone to switch tools. Use the 🔓 button to lock/unlock current tool.

Tip: Allow location access for local weather. On iOS, play sound once (tap any control) to enable audio.

## Deploy to GitHub Pages

- Create a new repository and push these files to the default branch (e.g., `main`).
- In GitHub: Settings → Pages → Build and deployment → Deploy from a branch → Select `main` and `/ (root)`.
- Wait for Pages to build. Your app will be at: `https://<your-username>.github.io/<repo>/`

## Tech & APIs

- Orientation detection: `screen.orientation` + `orientationchange` + resize fallbacks.
- Weather: [Open‑Meteo Forecast API](https://open-meteo.com/) and [Open‑Meteo Geocoding API] (no API key).
- Audio: Web Audio API (unlocks on first user gesture).
- Vibration: `navigator.vibrate` where available.
- Storage: `localStorage` for city and onboarding.

## Notes and Limitations

- Some devices/browsers may flip which landscape is “primary” vs “secondary.” This app maps:
  - landscape-primary → Weather
  - landscape-secondary → Stopwatch
- iOS may suspend timers in background; alarm/timer ring best while the page is foregrounded.
- If location is denied, set a city manually (uses Open‑Meteo geocoding).

## License

MIT