# Prompts and AI Outputs

This document captures representative prompts used during development and their outputs. Include both successful and failed prompts to illustrate the prompting journey.

Note: Replace YOUR-NOTES with your actual runs or keep these as examples.

## 1) Orientation Mapping

Prompt
“Design a robust orientation detection strategy for a mobile-only web app that must distinguish portrait-primary, portrait-secondary, landscape-primary, landscape-secondary on iOS Safari and Android Chrome without native code. Provide fallbacks for devices lacking Screen Orientation API.”

AI Output (excerpt)
- Use `screen.orientation.type` when available; fallback to `screen.orientation.angle` and `window.orientation`. Add listeners for `screen.orientation.change`, `orientationchange`, and `resize`. Map angles 0→portrait-primary, ±180→portrait-secondary, +90→landscape-primary, −90→landscape-secondary. As a last resort, use `matchMedia('(orientation: portrait)')`.

Result
Implemented as `OrientationManager` in `app.js`, with normalization helpers.

## 2) Timer/Stopwatch Precision

Prompt
“Implement a stopwatch with high precision using requestAnimationFrame and accumulate elapsed time through pauses. Provide a formatting helper for mm:ss.SS.”

AI Output (excerpt)
- Keep `startAt` using `performance.now()`. On pause, accumulate into `elapsed`. On each RAF tick, compute `(now - startAt) + elapsed`. For formatting, compute hundredths with `Math.floor((ms % 1000) / 10)`.

Result
Adopted verbatim in `app.js` stopwatch logic.

## 3) Alarm Scheduling

Prompt
“Build a simple daily alarm: given ‘HH:MM’, schedule the next trigger today or tomorrow if time has passed. Keep a periodic tick to update the current time and check ring condition.”

AI Output (excerpt)
- Parse hours/minutes; produce a Date set to today; if <= now, add 1 day. Use a 250ms interval to update display and check `Date.now() >= nextAt`. For the ring, trigger Web Audio and optional vibration in a short sequence.

Result
Implemented with `scheduleNextAlarm`, `startAlarmTicker`, and `triggerAlarm`.

## 4) Weather API with No Key

Prompt
“Use a free no-key weather API to show today’s min/max temperature, precipitation, and a readable description. Prefer geolocation, but allow a city text fallback.”

AI Output (excerpt)
- Use Open‑Meteo: `v1/forecast` with `daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`. For city fallback, use Open‑Meteo Geocoding API. Map WMO codes to emoji and text.

Result
Implemented `fetchWeather`, `getCoordsFromCity`, and WMO code mapping.

## 5) Failed/Adjusted Prompts

Prompt (failed)
“Detect device orientation using DeviceOrientationEvent beta/gamma only.”

AI Output (excerpt)
- Proposed thresholds on `beta/gamma`.

Issue
- Not reliable across devices; requires motion permission on iOS; poor signal when device is stationary in some configurations.

Adjustment
- Limited to Screen Orientation API + window.orientation with `matchMedia` fallback.

Prompt (adjusted)
“Add alarm and timer that ring in the background after locking the phone.”

AI Output (excerpt)
- Suggested Service Worker/alarm manager.

Issue
- Not feasible on iOS/Android mobile browsers without installed PWA and special allowances; background execution is suspended.

Adjustment
- Document limitation. Ensure strong foreground alerts (sound/vibration) and encourage keeping page visible for critical timing.

## 6) UI Refinements

Prompt
“Create a compact, touch-friendly UI theme with dark/light support, card containers, and rounded controls.”

AI Output (excerpt)
- Provided token-based CSS variables, subtle borders, rounded corners, and accessible color contrasts.

Result
Reflected in `styles.css`.