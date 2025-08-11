# “Prompt This Into Existence!” Hackathon — Submission Journey

URL
- Live Prototype: https://YOUR-PAGES-URL-HERE
- Repository: https://github.com/YOUR-USERNAME/YOUR-REPO

Approach
1. Requirements mapping
   - Orientation → Feature mapping:
     - Portrait Upright → Alarm Clock
     - Portrait Upside Down → Timer
     - Landscape Right-Side Up → Weather of the Day
     - Landscape Left-Side Up → Stopwatch
   - Mobile-first, touch-friendly UI with large targets and monospace time readouts.

2. Orientation detection
   - Primary: `screen.orientation.type` and `screen.orientation.angle`.
   - Fallbacks: `window.orientation` (iOS Safari), `orientationchange`, and `resize`.
   - Mapping both Landscape sides to different features for full coverage.

3. UX for seamless transitions
   - Views are pre-mounted; transitions are instant with lightweight fade-in.
   - A “Lock View” toggle to prevent accidental switches while using a tool.
   - Background tasks (stopwatch/timer/alarm) keep running when view changes.

4. Features
   - Alarm Clock: time input, next-day rollover, audible + vibration alerts.
   - Stopwatch: RAF-based high-resolution timer, laps, persistent until reset.
   - Timer: presets (1m, 3m, 5m, 30s), pause/resume/reset, audible + vibration alerts.
   - Weather of the Day: Open‑Meteo forecast for today (min/max/precip), geolocation or city.

5. Compatibility
   - 100% client-side. Works on iOS and Android modern browsers.
   - Audio requires user interaction on iOS; app prompts to tap any control.
   - Geolocation is optional; city input is provided as fallback.

AI Tools Used
- GitHub Copilot Chat: brainstorming architecture, orientation edge cases, and code refinements.
- GitHub Copilot inline completions: scaffolding UI, event handlers, and utility functions quickly.
- (Optional) Another LLM assistant: validating weather API endpoints and UX copy.

Prompting Techniques
- Role prompting for “mobile web performance expert” to optimize event listeners and fallbacks.
- Constraint prompting to keep all logic client-side and avoid paid APIs.
- Iterative refinement with short feedback loops (e.g., “reduce DOM reflow”, “avoid layout thrashing”).
- Failure prompts (examples included in PROMPTS.md), which helped discover iOS fallbacks.

Screenshots
- Include annotated screenshots of each orientation view, permission prompts, and orientation lock.

Demo Video (≤ 2 minutes)
- Flow:
  1. Load page and show orientation lock and help.
  2. Rotate to Portrait Upright → set Alarm.
  3. Rotate to Portrait Upside Down → set Timer and let it ring.
  4. Rotate to Landscape Right → allow location, show weather.
  5. Rotate to Landscape Left → start Stopwatch, add laps, lock/unlock view.
- Tips:
  - Use iOS/Android screen recording; ensure audio is captured for beeps.
  - Keep narration concise; focus on transitions and responsiveness.

Evaluation Notes
- Functionality: Each view activates based on orientation; tasks continue running across transitions.
- UX: Minimal, accessible, and responsive. Big touch targets, clear labels, subtle animations.