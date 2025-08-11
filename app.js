// OrientMe — Rotate to Switch
// Features per orientation:
// - portrait-primary (upright) -> Alarm
// - portrait-secondary (upside down) -> Timer
// - landscape-primary (right-side up) -> Weather
// - landscape-secondary (left-side up) -> Stopwatch

const qs = (s, el=document) => el.querySelector(s);
const qsa = (s, el=document) => [...el.querySelectorAll(s)];

const state = {
  locked: false,
  currentView: null,
  // Stopwatch
  sw: { running:false, startAt:0, elapsed:0, laps:[] },
  // Timer
  timer: { running:false, durationMs:30000, endAt:0, remaining:30000, tickId:null },
  // Alarm
  alarm: { active:false, timeStr:null, nextAt:0, tickId:null },
  // Weather
  weather: { city:null, coords:null, last:null }
};

// ---------------- Orientation Manager ----------------
class OrientationManager {
  constructor(onChange){
    this.onChange = onChange;
    this._boundHandler = this._handleChange.bind(this);
  }
  start(){
    if (screen.orientation && screen.orientation.addEventListener) {
      screen.orientation.addEventListener('change', this._boundHandler);
    }
    window.addEventListener('orientationchange', this._boundHandler);
    window.addEventListener('resize', this._boundHandler);
    // Initial call
    this._handleChange();
  }
  stop(){
    if (screen.orientation && screen.orientation.removeEventListener) {
      screen.orientation.removeEventListener('change', this._boundHandler);
    }
    window.removeEventListener('orientationchange', this._boundHandler);
    window.removeEventListener('resize', this._boundHandler);
  }
  _handleChange(){
    const o = this.getState();
    this.onChange?.(o);
  }
  getState(){
    // Prefer screen.orientation.type when available
    let type = screen.orientation?.type;
    if (type) {
      if (type.startsWith('portrait')) return type;        // 'portrait-primary' | 'portrait-secondary'
      if (type.startsWith('landscape')) return type;       // 'landscape-primary' | 'landscape-secondary'
    }
    // Fallback to angle
    let angle = screen.orientation?.angle;
    if (typeof angle !== 'number') {
      // window.orientation: 0, 90, -90, 180 (iOS Safari)
      if (typeof window.orientation === 'number') angle = window.orientation;
      else angle = 0;
    }
    angle = normalizeAngle(angle);
    if (angle === 0) return 'portrait-primary';
    if (Math.abs(angle) === 180) return 'portrait-secondary';
    // Distinguish left/right landscape
    if (angle === 90) return 'landscape-primary';
    if (angle === -90) return 'landscape-secondary';
    // fallback using matchMedia
    if (window.matchMedia && window.matchMedia('(orientation: portrait)').matches)
      return 'portrait-primary';
    return 'landscape-primary';
  }
}
function normalizeAngle(a){
  // Normalize to -180..180
  let n = ((a % 360) + 360) % 360;
  if (n > 180) n -= 360;
  return n;
}

// ---------------- UI Helpers ----------------
function showToast(msg, ms=1600){
  const t = qs('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(showToast._tid);
  showToast._tid = setTimeout(()=>t.classList.remove('show'), ms);
}
function setActiveView(id){
  state.currentView = id;
  qsa('.view').forEach(v=>v.classList.remove('active'));
  qs(`#${id}`)?.classList.add('active');
}
function updateOrientationLabel(label){
  qs('#orientationLabel').textContent = label;
}

// ---------------- Sound/Vibration ----------------
let audioCtx;
function ensureAudio(){
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {}
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}
function beep({duration=700, frequency=880, type='sine', volume=0.06}={}){
  ensureAudio();
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type; o.frequency.value = frequency;
  g.gain.value = volume;
  o.connect(g).connect(audioCtx.destination);
  o.start();
  setTimeout(()=>o.stop(), duration);
}
function vibrate(pattern=[200, 80, 200]){
  if (navigator.vibrate) navigator.vibrate(pattern);
}

// ---------------- Alarm Clock ----------------
function formatTime(date){
  const pad = n => String(n).padStart(2,'0');
  const h = date.getHours();
  return `${pad(h)}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
function scheduleNextAlarm(timeStr){
  if (!timeStr) return 0;
  const [hh, mm] = timeStr.split(':').map(x=>parseInt(x,10));
  const now = new Date();
  const next = new Date();
  next.setHours(hh, mm, 0, 0);
  if (next <= now) next.setDate(next.getDate()+1);
  return +next;
}
function startAlarmTicker(){
  stopAlarmTicker();
  state.alarm.tickId = setInterval(()=>{
    qs('#alarm-now').textContent = formatTime(new Date());
    if (state.alarm.active && Date.now() >= state.alarm.nextAt) {
      triggerAlarm();
    }
  }, 250);
}
function stopAlarmTicker(){
  if (state.alarm.tickId) clearInterval(state.alarm.tickId);
  state.alarm.tickId = null;
}
function triggerAlarm(){
  state.alarm.active = false;
  const info = qs('#alarmInfo');
  info.textContent = 'Alarm! Tap to stop sound.';
  let rings = 0;
  const ring = () => {
    beep({duration:550, frequency:880, type:'square', volume:0.08});
    vibrate([280,120,280]);
    rings++;
    if (rings < 5) setTimeout(ring, 800);
  };
  ring();
  showToast('⏰ Alarm ringing!');
}
function updateAlarmInfo(){
  const info = qs('#alarmInfo');
  if (state.alarm.active) {
    const dt = new Date(state.alarm.nextAt);
    info.textContent = `Alarm set for ${dt.toLocaleString()}`;
  } else {
    info.textContent = 'No alarm set';
  }
}

// ---------------- Stopwatch ----------------
function formatMs(ms, withHundredths=true){
  ms = Math.max(0, ms|0);
  const hundredths = Math.floor((ms % 1000) / 10);
  const secs = Math.floor(ms / 1000) % 60;
  const mins = Math.floor(ms / 60000);
  const pad = (n, w=2)=>String(n).padStart(w,'0');
  return withHundredths ? `${pad(mins)}:${pad(secs)}.${pad(hundredths)}` : `${pad(mins)}:${pad(secs)}`;
}
let swRaf;
function swTick(){
  if (!state.sw.running) return;
  const now = performance.now();
  const elapsed = (now - state.sw.startAt) + state.sw.elapsed;
  qs('#swDisplay').textContent = formatMs(elapsed);
  swRaf = requestAnimationFrame(swTick);
}
function swStart(){
  if (state.sw.running) return;
  state.sw.running = true;
  state.sw.startAt = performance.now();
  qs('#swStartPauseBtn').textContent = 'Pause';
  swTick();
}
function swPause(){
  if (!state.sw.running) return;
  state.sw.running = false;
  cancelAnimationFrame(swRaf);
  const now = performance.now();
  state.sw.elapsed += (now - state.sw.startAt);
  qs('#swStartPauseBtn').textContent = 'Start';
}
function swReset(){
  state.sw.running = false;
  cancelAnimationFrame(swRaf);
  state.sw.elapsed = 0;
  state.sw.laps = [];
  qs('#swDisplay').textContent = '00:00.00';
  renderLaps();
  qs('#swStartPauseBtn').textContent = 'Start';
}
function swLap(){
  const ms = state.sw.running ? (performance.now() - state.sw.startAt) + state.sw.elapsed : state.sw.elapsed;
  state.sw.laps.unshift(ms);
  renderLaps();
}
function renderLaps(){
  const ul = qs('#swLaps'); ul.innerHTML = '';
  state.sw.laps.forEach((ms, idx)=>{
    const li = document.createElement('li');
    const n = state.sw.laps.length - idx;
    li.innerHTML = `<span>#${String(n).padStart(2,'0')}</span><span>${formatMs(ms)}</span>`;
    ul.appendChild(li);
  });
}

// ---------------- Timer ----------------
function timerSetFromInputs(){
  const min = clampInt(qs('#timerMin').value, 0, 999);
  const sec = clampInt(qs('#timerSec').value, 0, 59);
  const ms = (min*60 + sec)*1000;
  state.timer.durationMs = ms;
  state.timer.remaining = ms;
  qs('#timerDisplay').textContent = formatMs(ms, false);
}
function clampInt(val, min, max){
  val = parseInt(val||'0',10);
  if (isNaN(val)) val = 0;
  return Math.max(min, Math.min(max, val));
}
function timerStart(){
  if (state.timer.running) return;
  if (state.timer.remaining <= 0) state.timer.remaining = state.timer.durationMs;
  state.timer.running = true;
  state.timer.endAt = Date.now() + state.timer.remaining;
  qs('#timerStartPauseBtn').textContent = 'Pause';
  timerTick();
}
function timerPause(){
  if (!state.timer.running) return;
  state.timer.running = false;
  clearInterval(state.timer.tickId);
  state.timer.remaining = Math.max(0, state.timer.endAt - Date.now());
  qs('#timerStartPauseBtn').textContent = 'Start';
}
function timerReset(){
  state.timer.running = false;
  clearInterval(state.timer.tickId);
  state.timer.remaining = state.timer.durationMs;
  qs('#timerDisplay').textContent = formatMs(state.timer.remaining, false);
  qs('#timerStartPauseBtn').textContent = 'Start';
  qs('#timerInfo').textContent = '';
}
function timerTick(){
  clearInterval(state.timer.tickId);
  state.timer.tickId = setInterval(()=>{
    const remaining = Math.max(0, state.timer.endAt - Date.now());
    qs('#timerDisplay').textContent = formatMs(remaining, false);
    if (remaining <= 0) {
      clearInterval(state.timer.tickId);
      state.timer.running = false;
      qs('#timerStartPauseBtn').textContent = 'Start';
      timerComplete();
    }
  }, 50);
}
function timerComplete(){
  qs('#timerInfo').textContent = 'Time is up! Tap to stop sound.';
  vibrate([250,100,250,100,400]);
  // multi-beep sequence
  let n=0;
  const seq = () => {
    beep({duration:260, frequency:700, type:'sawtooth', volume:0.08});
    n++;
    if (n<6) setTimeout(seq, 320);
  };
  seq();
  showToast('⏳ Timer finished!');
}

// ---------------- Weather ----------------
const WMO = {
  0: {d:'Clear sky', i:'☀️'},
  1: {d:'Mainly clear', i:'🌤️'},
  2: {d:'Partly cloudy', i:'⛅'},
  3: {d:'Overcast', i:'☁️'},
  45:{d:'Fog', i:'🌫️'}, 48:{d:'Depositing rime fog', i:'🌫️'},
  51:{d:'Light drizzle', i:'🌦️'}, 53:{d:'Moderate drizzle', i:'🌦️'}, 55:{d:'Dense drizzle', i:'🌦️'},
  56:{d:'Freezing drizzle', i:'🌧️'}, 57:{d:'Freezing drizzle', i:'🌧️'},
  61:{d:'Slight rain', i:'🌧️'}, 63:{d:'Moderate rain', i:'🌧️'}, 65:{d:'Heavy rain', i:'🌧️'},
  66:{d:'Freezing rain', i:'🌧️'}, 67:{d:'Freezing rain', i:'🌧️'},
  71:{d:'Slight snow', i:'🌨️'}, 73:{d:'Moderate snow', i:'🌨️'}, 75:{d:'Heavy snow', i:'🌨️'},
  77:{d:'Snow grains', i:'🌨️'},
  80:{d:'Rain showers', i:'🌦️'}, 81:{d:'Rain showers', i:'🌦️'}, 82:{d:'Violent rain showers', i:'🌧️'},
  85:{d:'Snow showers', i:'🌨️'}, 86:{d:'Snow showers', i:'🌨️'},
  95:{d:'Thunderstorm', i:'⛈️'}, 96:{d:'Thunderstorm w/ hail', i:'⛈️'}, 99:{d:'Thunderstorm w/ hail', i:'⛈️'}
};
async function getCoordsFromCity(name){
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Geocoding failed');
  const json = await res.json();
  const r = json.results?.[0];
  if (!r) throw new Error('City not found');
  return { lat: r.latitude, lon: r.longitude, label: `${r.name}${r.country ? ', '+r.country : ''}` };
}
async function getWeather({lat, lon}){
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Weather fetch failed');
  return res.json();
}
async function fetchWeather(){
  const locEl = qs('#weatherLocation');
  const descEl = qs('#weatherDesc');
  const tempEl = qs('#weatherTemps');
  const precipEl = qs('#weatherPrecip');
  const iconEl = qs('#weatherIcon');
  const geoHint = qs('#geoHint');

  try {
    geoHint.classList.add('hide');
    locEl.textContent = 'Loading…';
    descEl.textContent = '—'; tempEl.textContent = '—'; precipEl.textContent = '—';
    // Resolve coords: priority city > geolocation
    let coords = null, label = null;
    if (state.weather.city) {
      const r = await getCoordsFromCity(state.weather.city);
      coords = { latitude:r.lat, longitude:r.lon }; label = r.label;
    } else if (state.weather.coords) {
      coords = state.weather.coords; label = 'Your location';
    } else {
      // try geolocation
      const p = await getCurrentPosition({enableHighAccuracy:false, timeout:5000});
      coords = { latitude:p.coords.latitude, longitude:p.coords.longitude };
      state.weather.coords = coords;
      label = 'Your location';
    }
    const data = await getWeather({lat: coords.latitude, lon: coords.longitude});
    const i = 0; // today
    const code = data.daily.weathercode[i];
    const min = Math.round(data.daily.temperature_2m_min[i]);
    const max = Math.round(data.daily.temperature_2m_max[i]);
    const pr = data.daily.precipitation_sum[i];
    const m = WMO[code] || {d:'—', i:'⛅'};
    iconEl.textContent = m.i;
    locEl.textContent = label;
    descEl.textContent = m.d;
    tempEl.textContent = `Min ${min}° / Max ${max}°`;
    precipEl.textContent = `Precipitation: ${pr} mm`;
    state.weather.last = { when: Date.now(), data };
  } catch (e) {
    const message = (e && e.message) ? e.message : 'Weather unavailable';
    locEl.textContent = 'Weather unavailable';
    descEl.textContent = message;
    qs('#geoHint').classList.remove('hide');
  }
}
function getCurrentPosition(opts={}){
  return new Promise((res, rej)=>{
    if (!navigator.geolocation) return rej(new Error('Geolocation unsupported'));
    navigator.geolocation.getCurrentPosition(res, rej, opts);
  });
}

// ---------------- Orientation -> View mapping ----------------
function orientationToViewLabel(o){
  switch(o){
    case 'portrait-primary': return 'Portrait (Upright) — Alarm';
    case 'portrait-secondary': return 'Portrait (Upside Down) — Timer';
    case 'landscape-primary': return 'Landscape (Right-Side Up) — Weather';
    case 'landscape-secondary': return 'Landscape (Left-Side Up) — Stopwatch';
    default: return `Orientation: ${o}`;
  }
}
function orientationToViewId(o){
  switch(o){
    case 'portrait-primary': return 'alarm-view';
    case 'portrait-secondary': return 'timer-view';
    case 'landscape-primary': return 'weather-view';
    case 'landscape-secondary': return 'stopwatch-view';
    default: return 'alarm-view';
  }
}

function onOrientationChange(o){
  updateOrientationLabel(orientationToViewLabel(o));
  if (state.locked) return;
  const id = orientationToViewId(o);
  const changed = id !== state.currentView;
  setActiveView(id);
  if (changed) {
    // Lazy refresh weather when entering
    if (id === 'weather-view') fetchWeather();
  }
}

// ---------------- Init & Events ----------------
function init(){
  // UI bind
  qs('#helpBtn').addEventListener('click', ()=>qs('#helpDialog').showModal());
  qs('#lockToggle').addEventListener('click', (e)=>{
    state.locked = !state.locked;
    e.currentTarget.setAttribute('aria-pressed', String(state.locked));
    e.currentTarget.textContent = state.locked ? '🔒' : '🔓';
    showToast(state.locked ? 'Locked view' : 'Unlocked view');
  });

  // Alarm
  qs('#setAlarmBtn').addEventListener('click', ()=>{
    const t = qs('#alarmTime').value;
    if (!t) { showToast('Pick a time'); return; }
    state.alarm.timeStr = t;
    state.alarm.nextAt = scheduleNextAlarm(t);
    state.alarm.active = true;
    updateAlarmInfo();
    showToast('Alarm set');
  });
  qs('#cancelAlarmBtn').addEventListener('click', ()=>{
    state.alarm.active = false;
    updateAlarmInfo();
    showToast('Alarm canceled');
  });
  // Clicking alarm info/now stops sound
  qs('#alarm-view').addEventListener('click', ensureAudio);

  // Stopwatch
  qs('#swStartPauseBtn').addEventListener('click', ()=>{
    ensureAudio();
    if (state.sw.running) swPause(); else swStart();
  });
  qs('#swResetBtn').addEventListener('click', ()=>{ ensureAudio(); swReset(); });
  qs('#swLapBtn').addEventListener('click', ()=>{ ensureAudio(); swLap(); });

  // Timer
  qsa('#timerMin,#timerSec').forEach(inp=>inp.addEventListener('change', timerSetFromInputs));
  qsa('.chip').forEach(btn=>btn.addEventListener('click', ()=>{
    const min = btn.dataset.min ? parseInt(btn.dataset.min,10) : 0;
    const sec = btn.dataset.sec ? parseInt(btn.dataset.sec,10) : 0;
    const total = (min*60 + sec);
    qs('#timerMin').value = Math.floor(total/60);
    qs('#timerSec').value = total%60;
    timerSetFromInputs();
  }));
  qs('#timerStartPauseBtn').addEventListener('click', ()=>{
    ensureAudio();
    if (state.timer.running) timerPause(); else timerStart();
  });
  qs('#timerResetBtn').addEventListener('click', ()=>{ ensureAudio(); timerReset(); });
  qs('#timer-view').addEventListener('click', ensureAudio);

  // Weather
  qs('#refreshWeatherBtn').addEventListener('click', ()=>fetchWeather());
  qs('#setCityBtn').addEventListener('click', ()=>{
    qs('#cityInput').value = state.weather.city || '';
    qs('#cityDialog').showModal();
  });
  qs('#cityDialog').addEventListener('close', ()=>{
    // if closed via Save, value="default"
    if (qs('#cityDialog').returnValue === 'default') {
      const v = qs('#cityInput').value.trim();
      state.weather.city = v || null;
      if (!v) showToast('Cleared city');
      fetchWeather();
    }
  });

  // Start background operations
  startAlarmTicker();
  timerSetFromInputs();

  // Orientation
  const om = new OrientationManager(onOrientationChange);
  om.start();

  // Default view
  setActiveView(orientationToViewId(om.getState()));

  // First help for new users
  setTimeout(()=>{
    if (!localStorage.getItem('orientme.onboarded')) {
      qs('#helpDialog').showModal();
      localStorage.setItem('orientme.onboarded', '1');
    }
  }, 800);

  // Restore saved city
  const savedCity = localStorage.getItem('orientme.city');
  if (savedCity) state.weather.city = savedCity;
  // Persist city changes
  const persistCity = new MutationObserver(()=>{
    localStorage.setItem('orientme.city', state.weather.city || '');
  });
  persistCity.observe(qs('#weather-view'), {subtree:false, attributes:false, childList:false});

  // If we already know coordinates from earlier permission, weather will fetch on enter
  if (navigator.permissions && navigator.permissions.query) {
    // Pre-flight permissions (optional)
    navigator.permissions.query({name:'geolocation'}).then(p=>{
      // If granted or prompt, don't block; fetch will request
    }).catch(()=>{});
  }

  // Show location label when known
  updateLocationLabel();
}
function updateLocationLabel(){
  const el = qs('#locationLabel');
  if (state.weather.city) {
    el.textContent = `City: ${state.weather.city}`;
    el.classList.remove('hide');
  } else if (state.weather.coords) {
    el.textContent = `Using device location`;
    el.classList.remove('hide');
  } else {
    el.classList.add('hide');
  }
}

// Persist city to localStorage via setter
Object.defineProperty(state.weather, 'city', {
  set(v){
    this._city = v;
    try { localStorage.setItem('orientme.city', v || ''); } catch {}
    updateLocationLabel();
  },
  get(){ return this._city; }
});

// Kick off
window.addEventListener('DOMContentLoaded', init);