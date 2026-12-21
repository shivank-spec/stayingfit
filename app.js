/* Stayingfit app (vanilla JS, no build step) */
(function () {
'use strict';
/* a phone that still holds last week's copy of the page gets the current one before anything runs */
if (!document.getElementById('ctabs')) { let again = false; try { again = !sessionStorage.getItem('sf-fresh'); sessionStorage.setItem('sf-fresh', '1'); } catch (e) {} if (again) location.reload(); return; }

/* ---------- helpers ---------- */
const CFG = window.STAYINGFIT_CONFIG || {};
const COACH = CFG.coachName || 'your coach';
const $ = (s) => document.querySelector(s);
const APP_VER = '31';
/* when the app itself breaks on someone's phone, leave a short note for whoever looks after it */
let errSent = 0; const errSeen = {};
function reportError(msg, src) {
  try {
    const m = String(msg || '').trim().slice(0, 500);
    if (!m || errSent >= 5 || errSeen[m] || /Script error|ResizeObserver|Failed to fetch|Load failed|NetworkError|network|AbortError|JWT|refresh token|session/i.test(m)) return;
    if (!S.sb || !S.session) return;
    errSeen[m] = 1; errSent++;
    S.sb.rpc('log_error', { p_msg: m, p_src: String(src || '').slice(0, 300), p_ua: navigator.userAgent, p_ver: APP_VER }).then(() => {}, () => {});
  } catch (e) {}
}
window.addEventListener('error', (e) => { if (e && e.message) reportError(e.message, String(e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno); });
window.addEventListener('unhandledrejection', (e) => { const r = e && e.reason; reportError((r && (r.message || r.error_description)) || String(r), r && r.stack ? String(r.stack).split('\n').slice(0, 3).join(' | ') : 'promise'); });
const mb = (b) => (b >= 1073741824 ? (b / 1073741824).toFixed(b % 1073741824 ? 1 : 0) + ' GB' : Math.round(b / 1048576) + ' MB');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = (s) => { const a = String(s).slice(0, 10).split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const utc = (s) => { const a = String(s).slice(0, 10).split('-').map(Number); return Date.UTC(a[0], a[1] - 1, a[2]); };
const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
let TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const syncToday = () => { const t = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); const changed = t !== TODAY; TODAY = t; return changed; };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtShort = (s) => { const d = parse(s); return d.getDate() + ' ' + MON[d.getMonth()]; };
const fmtDay = (s) => { const d = parse(s); return DOW[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
/* change between the last two weigh-ins: how much, and when the earlier one was */
const wChange = (ws) => { if (!ws || ws.length < 2) return null; const a = ws[ws.length - 1], b = ws[ws.length - 2]; return { df: Math.round((a.v - b.v) * 10) / 10, prev: b.v, when: b.d === addDays(TODAY, -1) ? 'yesterday' : fmtShort(b.d) }; };
const wChangeTxt = (ch) => (ch.df === 0 ? 'same as ' + ch.when : (ch.df < 0 ? 'down ' : 'up ') + Math.abs(ch.df).toFixed(1) + ' kg from ' + ch.when + ' (' + ch.prev.toFixed(1) + ' kg)');
const wChangeHtml = (ch) => (ch ? '<span class="chg' + (ch.df < 0 ? ' down' : ch.df > 0 ? ' up' : '') + '">' + (ch.df === 0 ? 'No change' : (ch.df < 0 ? '↓ ' : '↑ ') + Math.abs(ch.df).toFixed(1) + ' kg') + '</span> <span class="muted">' + (ch.when === 'yesterday' ? 'yesterday ' : 'on ' + ch.when + ' ') + ch.prev.toFixed(1) + '</span>' : '');
const clock = () => new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
const initials = (n) => { const p = String(n || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean); return p.length ? (p[0][0] + (p[1] ? p[1][0] : '')).toUpperCase() : '?'; };
const short = (n) => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p[0] + ' ' + p[1][0] + '.' : p[0]; };
const first = (n) => String(n || '').trim().split(/\s+/)[0];
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const num = (v) => (v == null ? null : +v);

/* ---------- reference data ---------- */
const FOODS = [
  ['Roti','1 medium',120],['Chapati with ghee','1 medium',160],['Steamed rice','1 cup cooked',205],['Brown rice','1 cup cooked',215],
  ['Dal tadka','1 bowl',180],['Moong dal','1 bowl',150],['Rajma','1 bowl',240],['Chole','1 bowl',270],['Sambar','1 bowl',140],
  ['Paneer bhurji','1 bowl',290],['Palak paneer','1 bowl',280],['Paneer butter masala','1 bowl',350],['Paneer tikka','1 plate (6 pieces)',260],
  ['Idli','1 piece',60],['Plain dosa','1 dosa',170],['Masala dosa','1 dosa',390],['Poha','1 plate',250],['Upma','1 bowl',230],
  ['Besan chilla','1 chilla',110],['Moong dal chilla','1 chilla',130],['Oats chilla','1 chilla',140],['Ragi chilla','1 chilla',120],['Paneer stuffed chilla','1 chilla',200],['Vegetable khichdi','1 bowl',300],['Aloo paratha','1 paratha',300],['Mixed veg sabzi','1 bowl',150],
  ['Bhindi sabzi','1 bowl',140],['Lauki sabzi','1 bowl',110],['Chicken curry','1 bowl',300],['Grilled chicken breast','150 g',250],['Fish curry','1 bowl',240],
  ['Grilled fish','150 g',200],['Boiled egg','1 egg',78],['Masala omelette','1 omelette (2 eggs)',190],['Curd','1 bowl',100],['Raita','1 bowl',90],
  ['Buttermilk','1 glass',40],['Sprouts salad','1 bowl',150],['Oats with milk','1 bowl',250],['Banana','1 medium',105],['Apple','1 medium',95],
  ['Papaya','1 cup',60],['Almonds','10 almonds',70],['Roasted chana','1 handful',120],['Makhana','1 cup roasted',90],['Samosa','1 piece',260],['Masala chai','1 cup',90],
  ['Black coffee','1 cup',5],['Green tea','1 cup',2],['Coconut water','1 glass',45],['Cucumber salad','1 bowl',30],['Clear vegetable soup','1 bowl',70],
  ['Phulka without ghee','1 small',70],['Multigrain roti','1 medium',110],['Bajra roti','1 medium',120],['Jowar roti','1 medium',110],['Plain paratha','1 paratha',200],
  ['Paneer paratha','1 paratha',320],['Methi thepla','1 thepla',120],['Khakhra','1 piece',60],['Dhokla','1 piece',80],['Vegetable dalia','1 bowl',220],
  ['Sattu drink','1 glass',150],['Quinoa','1 cup cooked',220],['Vegetable pulao','1 cup',250],['Curd rice','1 bowl',280],['Kadhi','1 bowl',150],
  ['Aloo sabzi','1 bowl',200],['Gobi sabzi','1 bowl',140],['Mixed dal','1 bowl',170],['Tofu bhurji','1 bowl',220],['Paneer','100 g',265],
  ['Milk','1 glass',120],['Ghee','1 teaspoon',45],['Orange','1 medium',60],['Guava','1 medium',70],['Pomegranate','1 cup',140],['Watermelon','1 cup',45],
  ['Fruit bowl','1 bowl',120],['Walnuts','4 halves',52],['Peanuts','1 handful',170],['Vegetable sandwich','1 sandwich',250],['Bhel','1 plate',200],
  ['Pav bhaji','1 plate',400],['Vegetable biryani','1 plate',350],['Chicken biryani','1 plate',450],['Instant noodles','1 pack',310],['Pizza','1 slice',285],
  ['Veg burger','1 burger',350],['Gulab jamun','1 piece',150],['Rasgulla','1 piece',110],['Ice cream','1 scoop',140],['Marie biscuit','1 biscuit',25],
  ['Lemon water without sugar','1 glass',10],['Protein shake','1 scoop in water',120]
].map((f) => ({ n: f[0], s: f[1], k: f[2] }));
const MEALS = ['Breakfast', 'Mid meal', 'Lunch', 'Snack', 'Dinner'];
/* diets written before the mid meal was added hold four meals: breakfast, lunch, snack, dinner */
const dietMeals = (dt) => { const m = (dt && dt.meals) || []; return m.length === 4 ? [m[0], '', m[1], m[2], m[3]] : m; };
/* a guess at the calories of a food that is not on the list, from the closest dish that is */
function estimateFood(name) {
  const words = String(name).toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2); if (!words.length) return null;
  const same = (a, b) => a === b || (a.length > 3 && b.length > 3 && (a.indexOf(b) === 0 || b.indexOf(a) === 0));
  let best = null, bs = 0;
  FOODS.forEach((f) => { const fw = f.n.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);
    let sc = words.filter((w) => fw.some((x) => same(x, w))).length * 2; if (!sc) return;
    if (same(fw[fw.length - 1], words[words.length - 1])) sc += 3;
    sc -= fw.filter((x) => !words.some((w) => same(x, w))).length * 0.5;
    if (sc > bs) { bs = sc; best = f; } });
  return best;
}
const qtyTxt = (q) => (q === 0.5 ? '½' : q % 1 ? Math.floor(q) + '½' : String(q));
const G = {
  flame: 'M12 3c.8 3-2 4.6-2 7.4 0 1.3.9 2.3 2 2.3 1.5 0 2.2-1.2 2-2.8 1.9 1.5 3 3.7 3 5.8A5 5 0 0 1 7 16c0-4.5 3.8-6.6 5-13z',
  drop: 'M12 3.5c2.8 3.6 5.5 6.6 5.5 9.9a5.5 5.5 0 0 1-11 0c0-3.3 2.7-6.3 5.5-9.9z',
  meal: 'M7 3v6a2 2 0 0 0 2 2v10M11 3v6a2 2 0 0 1-2 2M16.5 21V3c-2 1.5-3 4-3 7h3',
  crown: 'M4 17 3 7l5 4 4-6 4 6 5-4-1 10zM5 20h14',
  leaf: 'M5 19C5 10 10 5 20 4c0 10-5 15-14 15zM5 19l7-7',
  star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4l-5.3 3 1.2-6-4.5-4.1 6-.7z'
};
const BADGES = [
  { k: 'streak7', name: '7-Day Streak', desc: 'Log your weight 7 days running', fill: 'var(--ember)', g: G.flame },
  { k: 'water', name: 'Water Master', desc: 'Finish all 10 glasses in a day', fill: 'var(--water)', g: G.drop },
  { k: 'meal', name: 'Meal Tracker', desc: 'Log 3 meals in one day', fill: 'var(--forest)', g: G.meal },
  { k: 'king', name: 'Consistency King', desc: 'Hold a 30-day streak', fill: 'var(--gold-fill)', g: G.crown },
  { k: 'detox', name: 'Detox Champion', desc: 'Complete 3 detox days', fill: 'var(--slate)', g: G.leaf }
];
const HEX = 'M32 3 L57 17.5 V46.5 L32 61 L7 46.5 V17.5 Z';
const LEVELS = ['Seedling', 'Sprout', 'Steady', 'Strong', 'Unstoppable', 'Legend'];

/* ---------- state ---------- */
const S = {};
const emptyDay = () => ({ water: 0, meals: [], exercise: [], photos: [], done: {} });

function friendly(e) {
  const m = (e && (e.message || e.error_description || e.msg)) || '';
  if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return 'No connection. Check your internet and try again.';
  if (/Invalid login credentials/i.test(m)) return 'That username and password don’t match. Passwords are case-sensitive.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute, then try again.';
  if (/JWT|refresh token|session/i.test(m)) return 'You were signed out. Sign in again.';
  if (/permission denied|row-level security/i.test(m)) return 'You don’t have access to do that.';
  return m || 'Something went wrong. Try again.';
}

/* ---------- fx ---------- */
let AC = null, SOUND = lsGet('sf-sound') !== '0';
function sfx(kind) {
  try { if (navigator.vibrate) navigator.vibrate(kind === 'win' ? [20, 40, 30] : 12); } catch (e) {}
  if (!SOUND) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    const t0 = AC.currentTime;
    const tone = (f, at, dur, type, vol, f2) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0 + at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + at + dur);
      g.gain.setValueAtTime(0.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur); o.connect(g).connect(AC.destination); o.start(t0 + at); o.stop(t0 + at + dur + 0.02); };
    if (kind === 'water') { tone(1250, 0, 0.09, 'sine', 0.1, 520); tone(900, 0.07, 0.12, 'sine', 0.07, 380); }
    else if (kind === 'star') { tone(880, 0, 0.12, 'triangle', 0.1); tone(1320, 0.08, 0.18, 'triangle', 0.1); }
    else if (kind === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.4, 'triangle', 0.09)); tone(1568, 0.36, 0.5, 'sine', 0.06); }
    else tone(660, 0, 0.05, 'sine', 0.05);
  } catch (e) {}
}
function toast(text, star) {
  const fx = $('#fx'), el = document.createElement('div');
  el.className = 'toast' + (star ? ' star' : ''); el.setAttribute('role', 'status');
  el.innerHTML = (star ? '<svg class="burst" viewBox="0 0 48 48" aria-hidden="true"><line class="ray" x1="24" y1="2" x2="24" y2="8"/><line class="ray" x1="24" y1="40" x2="24" y2="46"/><line class="ray" x1="2" y1="24" x2="8" y2="24"/><line class="ray" x1="40" y1="24" x2="46" y2="24"/><line class="ray" x1="8" y1="8" x2="12" y2="12"/><line class="ray" x1="36" y1="36" x2="40" y2="40"/><line class="ray" x1="40" y1="8" x2="36" y2="12"/><line class="ray" x1="8" y1="40" x2="12" y2="36"/><polygon class="st" points="24 11 27.8 19 36.5 19.9 30 25.8 31.8 34.4 24 30 16.2 34.4 18 25.8 11.5 19.9 20.2 19"/></svg>'
    : '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path class="ic" style="stroke-width:2.6" d="M4 12.5l5 5L20 6.5"/></svg>') + '<span>' + esc(text) + '</span>';
  fx.querySelectorAll('.toast').forEach((t) => t.remove());
  const ms = Math.max(3000, Math.min(7000, 1500 + String(text).length * 40));   // a long message stays long enough to be read
  if (ms > 3000) el.style.animationDuration = (ms - 200) + 'ms';
  fx.appendChild(el); setTimeout(() => el.remove(), ms); if (star) sfx('star');
}
function bumpStars() { const s = $('#st-stars'); s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); }
function growFlame() { const f = $('#flame'); f.classList.remove('grow'); void f.getBoundingClientRect(); f.classList.add('grow'); setTimeout(() => f.classList.remove('grow'), 950); }
let celQueue = Promise.resolve();
function celebrate(b, extra, eyebrow) {
  celQueue = celQueue.then(() => new Promise((done) => {
    const colors = ['var(--forest)', 'var(--slate)', 'var(--gold-fill)', 'var(--ember)', 'var(--water)'];
    let conf = ''; for (let i = 0; i < 36; i++) conf += '<i class="cf ' + 'abc'[i % 3] + '" style="left:' + ((i * 37 + 11) % 100) + '%;background:' + colors[i % 5] + ';animation-delay:' + ((i * 53) % 500) + 'ms"></i>';
    const el = document.createElement('div'); el.className = 'celebrate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'cel-t');
    el.innerHTML = conf + '<div class="cel-body"><svg viewBox="0 0 64 64" aria-hidden="true"><path style="fill:' + b.fill + '" d="' + HEX + '"/><g transform="translate(20 20)"><path class="gl on" d="' + b.g + '"/></g></svg><div class="eyebrow" style="color:var(--forest)">' + esc(eyebrow || 'Badge unlocked') + '</div><h2 id="cel-t" style="font-size:32px">' + esc(b.name) + '</h2><p class="muted">' + esc(b.desc) + '. ' + esc(extra || '') + '</p><button class="btn" type="button">Keep going</button></div>';
    const close = () => { if (!el.isConnected) return; el.remove(); document.removeEventListener('keydown', onKey); done(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    el.querySelector('button').addEventListener('click', close); document.addEventListener('keydown', onKey);
    $('#fx').appendChild(el); el.querySelector('button').focus(); sfx('win');
    setTimeout(close, 5000);
  }));
}
function setNum(sel, to, key) {
  const el = $(sel);
  if (S.counted[key] || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; S.counted[key] = 1; return; }
  S.counted[key] = 1; const t0 = performance.now();
  const step = (t) => { const k = Math.min((t - t0) / 900, 1); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* ---------- shared maths ---------- */
function dietDayOf(c) { return c && c.diet_anchor ? ((diffDays(c.diet_anchor, TODAY) % 4) + 4) % 4 + 1 : 1; }
function liveStreak(c) { return c.last_log_date && diffDays(c.last_log_date, TODAY) <= 1 ? c.streak : 0; }
function detoxUntil(c) { return diffDays(TODAY, addDays(c.last_detox, c.detox_freq)); }
function planLeft(c) { return diffDays(TODAY, c.plan_end); }
function lastLogAgo(c) { return c.last_log_date ? diffDays(c.last_log_date, TODAY) : 999; }
function curOf(c, ws) { return ws && ws.length ? ws[ws.length - 1].v : num(c.start_kg); }
function lossPctOf(c, ws) { return (num(c.start_kg) - curOf(c, ws)) / num(c.start_kg) * 100; }
function monthLoss(c, ws) { if (!ws || !ws.length) return 0; const m0 = TODAY.slice(0, 8) + '01'; const b = ws.filter((x) => x.d < m0); return (b.length ? b[b.length - 1].v : ws[0].v) - ws[ws.length - 1].v; }
function tierCls(t) { return t === 'Hand-holding' ? 'gold' : 'slate'; }

/* ---------- chart ---------- */
function renderChart(goal, w, box, start) {
  if (w.length < 2) { box.innerHTML = '<div class="empty">Your trend line appears after your second weigh-in.</div>'; box.dataset.sig = ''; return; }
  const sig = w.length + '|' + w[w.length - 1].v, anim = box.dataset.sig !== sig; box.dataset.sig = sig;
  const pts = w.slice(-30), W = Math.max(Math.round(box.clientWidth || 700), 280), H = W < 500 ? 200 : 250, pl = 38, pr = 14, pt = 24, pb = 30;
  const showStart = !!start && Math.abs(pts[0].v - start) > 0.05;
  const vals = pts.map((p) => p.v).concat(goal ? [goal] : []).concat(showStart ? [start] : []);
  let lo = Math.floor(Math.min(...vals) - 0.5), hi = Math.ceil(Math.max(...vals) + 0.5);
  const step = hi - lo <= 4 ? 1 : hi - lo <= 10 ? 2 : hi - lo <= 20 ? 5 : 10;
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const t0 = utc(pts[0].d), tspan = Math.max(utc(pts[pts.length - 1].d) - t0, 1);
  const X = (d) => pl + (utc(d) - t0) / tspan * (W - pl - pr), Y = (v) => pt + (hi - v) / (hi - lo) * (H - pt - pb);
  let s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Weight from ' + pts[0].v + ' kg on ' + fmtShort(pts[0].d) + ' to ' + pts[pts.length - 1].v + ' kg on ' + fmtShort(pts[pts.length - 1].d) + '">';
  for (let v = lo; v <= hi + 1e-9; v += step) s += '<line class="grid-l" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text x="' + (pl - 8) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end">' + v + '</text>';
  if (showStart) s += '<line style="stroke:var(--muted);stroke-width:1.5;stroke-dasharray:2 5" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(start).toFixed(1) + '" y2="' + Y(start).toFixed(1) + '"/><text style="fill:var(--muted);font-weight:600" x="' + (pl + 6) + '" y="' + (Y(start) - 7).toFixed(1) + '">STARTED AT ' + start.toFixed(1) + '</text>';
  if (goal) s += '<line class="goal" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(goal).toFixed(1) + '" y2="' + Y(goal).toFixed(1) + '"/><text class="goal-t" x="' + (W - pr) + '" y="' + (Y(goal) - 7).toFixed(1) + '" text-anchor="end">GOAL ' + goal.toFixed(1) + '</text>';
  const line = pts.map((p, i) => (i ? 'L' : 'M') + X(p.d).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
  s += '<path class="area' + (anim ? ' draw' : '') + '" d="' + line + ' L' + X(pts[pts.length - 1].d).toFixed(1) + ' ' + (H - pb) + ' L' + X(pts[0].d).toFixed(1) + ' ' + (H - pb) + ' Z"/><path class="line' + (anim ? ' draw' : '') + '" pathLength="1" d="' + line + '"/>';
  pts.slice(0, -1).forEach((p) => { s += '<circle class="dot" cx="' + X(p.d).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="3"/>'; });
  const L = pts[pts.length - 1], lx = X(L.d), ly = Y(L.v);
  s += '<circle class="halo" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="7"/><circle class="last" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="5.5"/><text class="tip" x="' + (lx - 10).toFixed(1) + '" y="' + (ly - 13).toFixed(1) + '" text-anchor="end">' + L.v.toFixed(1) + ' kg</text>';
  s += '<text x="' + pl + '" y="' + (H - 8) + '">' + fmtShort(pts[0].d) + '</text><text x="' + (W - pr) + '" y="' + (H - 8) + '" text-anchor="end">' + (L.d === TODAY ? 'Today' : fmtShort(L.d)) + '</text></svg>';
  box.innerHTML = s;
  const svg = box.querySelector('svg'), P = pts.map((p) => ({ x: X(p.d), y: Y(p.v), p }));
  const hov = document.createElementNS('http://www.w3.org/2000/svg', 'g'); svg.appendChild(hov);
  const move = (ev) => {
    const r = svg.getBoundingClientRect(), mx = (ev.clientX - r.left) / r.width * W;
    let b = P[0]; P.forEach((q) => { if (Math.abs(q.x - mx) < Math.abs(b.x - mx)) b = q; });
    const tw = 96, tx = Math.min(Math.max(b.x - tw / 2, pl), W - pr - tw), ty = b.y - 58 < 2 ? b.y + 14 : b.y - 52;
    hov.innerHTML = '<line class="hov-l" x1="' + b.x + '" x2="' + b.x + '" y1="' + pt + '" y2="' + (H - pb) + '"/><circle class="hov-d" cx="' + b.x + '" cy="' + b.y + '" r="6"/><rect class="hov-bg" x="' + tx + '" y="' + ty + '" width="' + tw + '" height="38" rx="3"/><text class="hov-t" x="' + (tx + 10) + '" y="' + (ty + 17) + '">' + b.p.v.toFixed(1) + ' kg</text><text class="hov-s" x="' + (tx + 10) + '" y="' + (ty + 30) + '">' + (b.p.d === TODAY ? 'TODAY' : fmtDay(b.p.d).toUpperCase()) + '</text>';
  };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', () => { hov.innerHTML = ''; });
}
function spark(ws) {
  const w = (ws || []).slice(-30); if (w.length < 2) return '<span class="small muted">No data</span>';
  const W = 96, H = 28, vs = w.map((x) => x.v), lo = Math.min(...vs), hi = Math.max(...vs), r = Math.max(hi - lo, 0.1);
  const pts = w.map((x, i) => [(i / (w.length - 1)) * (W - 6) + 2, 3 + (hi - x.v) / r * (H - 6)]), L = pts[pts.length - 1];
  return '<svg class="spark" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path d="' + pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ') + '"/><circle cx="' + L[0].toFixed(1) + '" cy="' + L[1].toFixed(1) + '" r="2.5"/></svg>';
}

/* ================================================================== */
/*  STATE                                                              */
/* ================================================================== */
const DOMAIN = CFG.loginDomain || 'stayingfit.app';
const ROLE_NAME = { client: 'Client', coach: 'Coach', assistant: 'Assistant' };
const REACTS = ['👍', '❤️', '👏', '🙏'];
const LVL = ['st-ok', 'st-warn', 'st-bad'];
const TESTS = [
  ['hba1c', 'HbA1c', '%', (v) => (v < 5.7 ? 0 : v < 6.5 ? 1 : 2), 'below 5.7', -1, ['Normal', 'Prediabetes range', 'Diabetes range']],
  ['ldl', 'LDL', 'mg/dL', (v) => (v < 100 ? 0 : v < 160 ? 1 : 2), 'below 100', -1, ['Optimal', 'Above optimal', 'High']],
  ['hdl', 'HDL', 'mg/dL', (v) => (v >= 50 ? 0 : v >= 40 ? 1 : 2), '40 or higher', 1, ['Good', 'Borderline', 'Low']],
  ['tg', 'Triglycerides', 'mg/dL', (v) => (v < 150 ? 0 : v < 200 ? 1 : 2), 'below 150', -1, ['Normal', 'Borderline', 'High']]
];
function freshState() {
  return {
    role: null, profile: null, pickRole: null, lastPw: '',
    me: null, weights: [], day: null, plan: null, board: [], photoUrls: {}, tests: [], reportUrls: {},
    threads: [], msgs: {}, openThread: null, dmId: null, kThread: null, pcs: [], zoom: null, pushOn: false, pushErr: '',
    clients: [], profiles: {}, allWeights: {}, days: {}, diets: {}, allTests: {}, ibox: 'mine', kOpen: false, dietFor: null,
    exType: 'Walk', q: '', pick: null, seen: {}, diet: null, dietNext: null, asstId: null, lb: 'loss', tier: 'All', cq: '', sortK: 'name', sortDir: 1, sel: null, drawer: null, drawerMode: null,
    counted: {}, lvlSeen: null, chain: Promise.resolve(), lastGlass: -1, tab: null, cred: null, ctab: 'home', seenLoaded: false, notes: {}, noteDraft: null, usage: null, tkOpen: {}, ciAll: false
  };
}
Object.assign(S, { sb: null, session: null, rt: null }, freshState());
const uidNow = () => (S.session && S.session.user.id) || '';
const isCoach = () => S.role === 'coach';
const isStaff = () => S.role === 'coach' || S.role === 'assistant';
const fixErr = (r) => { if (r && r.error) throw r.error; return r; };
/* ---------- the phone's back button ----------
   The app is one page, so opening a tab, a profile, a photo, a chat or the account sheet adds a step to the browser's history.
   Back then undoes the newest step instead of leaving the app. A step closed from inside the app is marked dead and skipped. */
const NAV = [], NREF = {};
let navHold = false, navUsed = false;
try { history.replaceState({ sfi: 0 }, ''); } catch (e) {}
function navPush(kind, undo) {
  const cur = NREF[kind]; if (cur && !cur.dead) { cur.undo = undo; return; }
  const top = NAV[NAV.length - 1], en = { kind, undo, dead: false };
  try {
    if (top && top.dead) { NAV[NAV.length - 1] = en; history.replaceState({ sfi: NAV.length }, ''); }
    else { NAV.push(en); history.pushState({ sfi: NAV.length }, ''); }
  } catch (e) { return; }
  NREF[kind] = en; navUsed = true;
}
function navKill(kind) { const en = NREF[kind]; if (en) { en.dead = true; NREF[kind] = null; } }
function navReset() { NAV.forEach((x) => { x.dead = true; }); Object.keys(NREF).forEach((k) => { NREF[k] = null; }); }
window.addEventListener('popstate', (e) => {
  if (navHold) { navHold = false; return; }
  /* the address gained a #link while the app was open: that is a new step, not a Back press. Adopt it and undo nothing */
  if (!e.state || e.state.sfi == null) { try { history.replaceState({ sfi: NAV.length }, ''); } catch (er) {} return; }
  const i = Math.max(0, +((e.state && e.state.sfi) || 0));
  if (i > NAV.length) { navHold = true; history.go(NAV.length - i); return; }   // Forward is not a thing here: step back to where the app is
  let undone = 0;
  while (NAV.length > i) { const en = NAV.pop(); if (en.dead) continue; en.dead = true; if (NREF[en.kind] === en) NREF[en.kind] = null; undone++; try { en.undo(); } catch (er) {} }
  if (!undone && navUsed) history.back();   // that press only cleared closed screens, so keep going
});
/* on a phone an open chat fills the screen, so Back should return to the list of chats */
function threadNav() { if (S.kOpen && window.matchMedia('(max-width: 860px)').matches) navPush('thread', () => { S.kOpen = false; renderInbox(); }); }
async function allRows(make) { let out = [], from = 0; for (;;) { const r = fixErr(await make().range(from, from + 999)); const rows = r.data || []; out = out.concat(rows); if (rows.length < 1000 || from >= 99000) break; from += 1000; } return { data: out }; }
const START_HTML = '<strong style="display:block;font:600 20px var(--display);color:var(--ink);margin-bottom:6px">Start by adding your first client</strong>You pick their username. The app makes a temporary password and a ready-to-send WhatsApp message.<br><br><button class="btn" type="button" data-first-client="1">Add your first client</button>';
const msgTime = (iso) => { const d = new Date(iso), day = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); return (day === TODAY ? '' : fmtShort(day) + ', ') + d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase(); };
const planHas = (p) => Array.isArray(p) && p.some((d) => Array.isArray(d) && d.some((x) => x && String(x).trim()));
const istHour = () => +new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false });
const appUrl = () => CFG.appUrl || (location.origin + location.pathname.replace(/index\.html$/, ''));
const WORDS = ['Wellness', 'Balance', 'Vitality', 'Healthy', 'Active', 'Energy', 'Strong', 'Fresh'];
function tempPassword() { const r = new Uint32Array(2); crypto.getRandomValues(r); return WORDS[r[0] % WORDS.length] + '@' + String(1000 + (r[1] % 9000)); }
function suggestUsername(name) { const p = String(name || '').toLowerCase().normalize('NFKD').replace(/[^a-z\s]/g, '').trim().split(/\s+/).filter(Boolean); if (!p.length) return ''; let u = p[0] + (p[1] ? p[1][0] : ''); if (u.length < 3) u = (u + 'fit').slice(0, 6); return u.slice(0, 30); }
function loginMessage(name, username, pw) {
  return 'Hi ' + first(name) + '! Here is your Stayingfit login.\n\nOpen: ' + appUrl() + '\nSign in with:\nUsername: ' + username + '\nPassword: ' + pw + '\n\nThe first time you sign in, you can change your username and password.\n\nTip: add the app to your home screen and turn on notifications when it asks, so you never miss your diet or a message from ' + COACH + '.';
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('Copied. Paste it into WhatsApp.'); } catch (e) { toast('Couldn’t copy. Select the text and copy it.'); } }

/* ================================================================== */
/*  SCREENS + SIGN-IN                                                  */
/* ================================================================== */
const GATES = ['gate-setup', 'gate-loading', 'gate-login', 'gate-newpw', 'gate-noprofile', 'gate-consent'];
function show(id) {
  GATES.forEach((g) => { $('#' + g).hidden = g !== id; });
  $('#app').hidden = id !== 'app';
  syncMbar(); renderNotify();
  const auto = { 'gate-login': '#li-user' }[id];
  if (auto) setTimeout(() => { const el = $(auto); if (el && !el.hidden && !el.value) el.focus(); }, 30);
}
function loading(text) { $('#loading-text').innerHTML = '<span class="spin"></span> ' + esc(text || 'Loading…'); show('gate-loading'); }

async function boot() {
  if (!CFG.supabaseUrl || /YOUR-/.test(CFG.supabaseUrl) || !CFG.supabaseAnonKey || /YOUR-/.test(CFG.supabaseAnonKey) || !window.supabase) { show('gate-setup'); return; }
  $('#land-sub').textContent = (CFG.coachFullName || 'Pushpanjali Khaitan') + '’s nutrition coaching';
  S.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'sf-auth' } });
  S.sb.auth.onAuthStateChange((ev, session) => {
    const had = !!S.session; S.session = session;
    if (S.quietOut) return;
    if (ev === 'SIGNED_OUT' || (!session && had)) { signedOut(); }
  });
  const { data } = await S.sb.auth.getSession();
  S.session = data.session;
  // Nobody is signed in: no diet text stays on the device. A sign-in that is still stored (the server could not be reached to renew it) keeps it.
  if (S.session) await route(); else { if (!lsGet('sf-auth')) trForget(); showLogin(); }
}
function signedOut() {
  if (S.rt && S.sb) { try { S.sb.removeChannel(S.rt); } catch (e) {} }
  S.rt = null; closeDrawer(); closeModal(); closeZoom(); forgetPush(); navReset();
  Object.assign(S, freshState()); S.session = null;
  document.body.classList.remove('readonly'); delete document.body.dataset.ctab; delete document.body.dataset.stab; setBadge(0);
  ['#li-pw', '#np-user', '#np-old', '#np-new', '#np-new2'].forEach((s) => { $(s).value = ''; }); clearSteps(); trForget(); trFresh();
  $('#view-client').hidden = true; $('#view-staff').hidden = true;
  showLogin();
}
async function signOut() { try { await Promise.race([dropPush(), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {} try { await S.sb.auth.signOut({ scope: 'local' }); } catch (e) {} signedOut(); }

async function route() {
  if (!S.session) { showLogin(); return; }
  loading('Opening your dashboard…');
  try {
    const { data: prof, error } = await S.sb.from('profiles').select('id,username,role,display_name,must_change_pw').eq('id', S.session.user.id).maybeSingle();
    if (error) throw error;
    if (!prof) { show('gate-noprofile'); return; }
    S.profile = prof; S.role = prof.role;
    if (prof.must_change_pw) { showFirst(); return; }
    S.lastPw = '';
    setWho();
    if (S.role === 'client') {
      await loadClient();
      if (!S.me) { show('gate-noprofile'); return; }
      if (!S.me.consent_at) { show('gate-consent'); return; }
      $('#view-staff').hidden = true; $('#view-client').hidden = false; show('app'); delete document.body.dataset.stab; setCTab(S.ctab); renderClient();
      if (S.justJoined) { S.justJoined = false; celebrate({ name: 'Welcome, ' + first(S.me.name), desc: 'You’re all set', fill: 'var(--forest)', g: G.leaf }, 'Start with your morning weigh-in to earn your first star.', 'Stayingfit'); }
    } else {
      document.body.classList.toggle('readonly', !isCoach()); delete document.body.dataset.ctab;
      await loadStaff();
      $('#view-client').hidden = true; $('#view-staff').hidden = false; show('app');
      if (!S.tab) S.tab = lsGet('sf-tab-' + S.role) || 'today';
      renderStaff();
    }
    startRealtime();
    syncPush().catch(() => { S.pushErr = 'Notifications couldn’t be set up in this browser. Private or incognito tabs can’t receive them.'; }).then(renderNotify);
    if (pendingLink) openLink(pendingLink);
  } catch (e) {
    if (/JWT|session|refresh/i.test((e && e.message) || '')) { signOut(); return; }
    $('#loading-text').innerHTML = esc(friendly(e)) + '<br><br><button class="btn" type="button" id="retry">Try again</button> <button class="ghost" style="height:44px" type="button" data-signout>Sign out</button>';
    show('gate-loading');
  }
}

/* sign-in form: the login itself decides which screens open */
const UNAME = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const UNAME_HELP = 'Usernames are 3 to 30 characters: small letters, numbers, dots, dashes or underscores.';
function showLogin() { $('#li-err').hidden = true; show('gate-login'); }
function setWho() { const p = S.profile; if (!p) return; $('#nav-who').textContent = p.display_name + ' · ' + ROLE_NAME[p.role] + ' · @' + p.username; $('#nav-av').textContent = initials(p.display_name); $('#nav-me-t').textContent = first(p.display_name); }
$('#li-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#li-err'), fail = (m) => { err.textContent = m; err.hidden = false; };
  let user = $('#li-user').value.trim().toLowerCase(); if (user.indexOf('@') > -1) user = user.split('@')[0];
  const pw = $('#li-pw').value;
  if (!user) return fail('Enter your username.');
  if (!pw) return fail('Enter your password.');
  err.hidden = true;
  const btn = $('#li-go'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Signing in…';
  try {
    const { data, error } = await S.sb.auth.signInWithPassword({ email: user + '@' + DOMAIN, password: pw });
    if (error) throw error;
    S.session = data.session; S.lastPw = pw; $('#li-pw').value = '';
    await route();
  } catch (ex) { fail(friendly(ex)); }
  finally { btn.disabled = false; btn.textContent = 'Sign in'; }
});

/* first sign-in: "do you want to change your username and password?" */
function showFirst() {
  const p = S.profile;
  $('#fl-h').textContent = 'Welcome, ' + first(p.display_name);
  $('#fl-user').textContent = p.username;
  $('#fl-ask').hidden = false; $('#np-form').hidden = true; $('#np-err').hidden = true;
  show('gate-newpw');
}
$('#fl-yes').addEventListener('click', () => {
  $('#np-user').value = S.profile.username; $('#np-old-f').hidden = !!S.lastPw;
  $('#fl-ask').hidden = true; $('#np-form').hidden = false; $('#np-user').focus();
});
$('#fl-back').addEventListener('click', () => { $('#np-form').hidden = true; $('#fl-ask').hidden = false; $('#np-err').hidden = true; });
$('#fl-no').addEventListener('click', async () => {
  const b = $('#fl-no'); b.disabled = true;
  const { error } = await S.sb.rpc('keep_my_login'); b.disabled = false;
  if (error) { toast(friendly(error)); return; }
  S.lastPw = ''; await route();
});
/* shared by the first sign-in form and the Account dialog; returns an error message or '' */
async function saveLogin(user, old, n1, n2) {
  user = String(user || '').trim().toLowerCase();
  const newUser = user !== S.profile.username, newPw = !!(n1 || n2);
  if (newUser && !UNAME.test(user)) return UNAME_HELP;
  if (newPw) {
    if (!old) return 'Enter your current password.';
    if (n1.length < 8) return 'Use at least 8 characters for the new password.';
    if (n1 !== n2) return 'The two new passwords don’t match.';
    if (n1 === old) return 'Pick a password different from the current one.';
  }
  if (newUser) {
    const r = await S.sb.rpc('change_my_username', { p_new: user });
    if (r.error) return friendly(r.error);
    S.profile.username = user; setWho(); $('#li-user').value = '';
  }
  if (newPw) {
    const r = await S.sb.rpc('change_my_password', { p_old: old, p_new: n1 });
    if (r.error) return friendly(r.error);
  }
  return '';
}
$('#np-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#np-err'), n1 = $('#np-new').value, n2 = $('#np-new2').value;
  const btn = $('#np-go'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Saving…';
  let msg = await saveLogin($('#np-user').value, S.lastPw || $('#np-old').value, n1, n2);
  if (!msg && !(n1 || n2)) { const r = await S.sb.rpc('keep_my_login'); if (r.error) msg = friendly(r.error); }
  btn.disabled = false; btn.textContent = 'Save and continue';
  if (msg) { if (/current password/i.test(msg)) { S.lastPw = ''; $('#np-old-f').hidden = false; } err.textContent = msg; err.hidden = false; return; }
  ['#np-old', '#np-new', '#np-new2'].forEach((x) => { $(x).value = ''; }); S.lastPw = '';
  toast('Saved'); await route();
});
$('#consent-box').addEventListener('change', (e) => { $('#consent-go').disabled = !e.target.checked; });
$('#consent-go').addEventListener('click', async () => {
  const b = $('#consent-go'); b.disabled = true;
  const { error } = await S.sb.rpc('give_consent'); b.disabled = false;
  if (error) { toast(friendly(error)); return; }
  S.justJoined = true;
  await route();
});

/* Account sheet: notifications, sounds, putting the app on the home screen, and the login */
function showLoginForm(on) {
  $('#pwm-form').hidden = !on; $('#me-login-btn').hidden = on; $('#me-login-btn').setAttribute('aria-expanded', String(on)); $('#pwm-err').hidden = true;
  if (on) { $('#pwm-user').value = S.profile.username; ['#pwm-old', '#pwm-new', '#pwm-new2'].forEach((x) => { $(x).value = ''; }); $('#pwm-user').focus(); }
}
function showInstall(on) { $('#me-inst').hidden = !on; $('#me-inst-btn').setAttribute('aria-expanded', String(on)); $('#me-inst-btn').textContent = on ? 'Hide' : 'How'; if (on) $('#me-inst').innerHTML = installHtml(); }
function openModal() { if (!S.profile) return; $('#pw-modal').hidden = false; showLoginForm(false); showInstall(false); renderMe(); navPush('modal', closeModal); }
function closeModal() { const m = $('#pw-modal'); if (m) m.hidden = true; navKill('modal'); }
function renderMe() {
  const p = S.profile; if (!p || $('#pw-modal').hidden) return;
  $('#me-av').textContent = initials(p.display_name); $('#pwm-h').textContent = p.display_name;
  $('#me-sub').textContent = ROLE_NAME[p.role] + ' · @' + p.username; $('#me-user').textContent = '@' + p.username;
  const perm = pushSupported() ? Notification.permission : '';
  let sub = 'Off on this device', btn = true;
  if (IOS && !standalone()) { sub = 'On an iPhone, put the app on your home screen first'; btn = false; }
  else if (!pushSupported()) { sub = 'This browser can’t show notifications'; btn = false; }
  else if (perm === 'denied') { sub = 'Blocked in this device’s settings'; btn = false; }
  else if (perm === 'granted' && S.pushOn) { sub = 'On for this device'; btn = false; }
  const nb = $('#me-nt-on'); nb.hidden = !btn; nb.disabled = false; nb.textContent = 'Turn on';
  $('#me-nt-sub').textContent = btn && S.pushErr ? S.pushErr : sub;
  const inst = standalone();
  $('#me-inst-sub').textContent = inst ? 'Installed on this device' : 'Put Stayingfit on your home screen';
  $('#me-inst-btn').hidden = inst; if (inst) $('#me-inst').hidden = true;
  const U = S.usage, ur = $('#me-use-row'); ur.hidden = !(isStaff() && U);
  if (isStaff() && U) $('#me-use').textContent = 'Photos ' + mb(U.file_bytes) + ' of ' + mb(U.file_limit) + ' · Data ' + mb(U.db_bytes) + ' of ' + mb(U.db_limit) + ' · ' + (U.last_backup ? 'Last backup ' + (isoDay(U.last_backup) === TODAY ? 'today, ' : '') + msgTime(U.last_backup) : 'No backup yet');
  $('#me-data').hidden = !isCoach();
  $('#me-ver').textContent = ' · Version ' + APP_VER;
}
/* the coach keeps her own copy of everything she can read */
async function downloadData(btn) {
  if (!isCoach() || btn.disabled) return;
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Preparing…';
  try {
    const T = [['clients', 'id'], ['profiles', 'id'], ['weights', 'client_id,d'], ['day_logs', 'client_id,d'], ['diets', 'id'], ['blood_tests', 'id'], ['liquids', 'id'], ['liquid_ticks', 'client_id,d,liquid_id'], ['threads', 'id'], ['thread_members', 'thread_id,client_id'], ['messages', 'id'], ['photo_comments', 'id'], ['client_notes', 'client_id']];
    const out = { app: 'Stayingfit', exported_at: new Date().toISOString(), exported_by: S.profile.username, note: 'Everything the coach can read. Meal photos and report files are not included. Keep this file private.', tables: {} };
    for (const [t, ord] of T) out.tables[t] = (await allRows(() => ord.split(',').reduce((q, k) => q.order(k), S.sb.from(t).select('*')))).data;
    const url = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })), a = document.createElement('a');
    a.href = url; a.download = 'stayingfit-data-' + TODAY + '.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast('Saved ' + out.tables.clients.length + ' clients’ data. Keep the file private.');
  } catch (e) { toast(friendly(e)); }
  btn.disabled = false; btn.textContent = 'Download data';
}
/* how to put the app on the home screen, for the device in hand */
function installHtml() {
  const now = installEvt ? '<button class="btn" type="button" id="me-inst-go" style="align-self:flex-start">Install now</button>' : '';
  if (IOS) return '<strong>On an iPhone or iPad</strong><ol><li>Open this page in <strong>Safari</strong>.</li><li>Tap the <strong>Share</strong> button (the square with an arrow pointing up).</li><li>Tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li><li>Open <strong>Stayingfit</strong> from the new icon and sign in.</li></ol>';
  if (SAMSUNG) return '<strong>On a Samsung phone, install it from Chrome</strong><span class="small">Installing from Samsung Internet can bring up an “Unsafe app blocked” warning. Chrome installs it without one.</span><ol><li><a href="' + esc(chromeLink()) + '">Open Stayingfit in Chrome</a> and sign in.</li><li>Tap the three dots at the top right.</li><li>Tap <strong>Add to Home screen</strong>, then <strong>Install</strong>.</li></ol>';
  if (ANDROID) return '<strong>On an Android phone</strong>' + now + '<ol><li>Open this page in <strong>Chrome</strong>.</li><li>Tap the three dots at the top right.</li><li>Tap <strong>Add to Home screen</strong>, then <strong>Install</strong>.</li></ol>';
  return '<strong>On a computer</strong>' + now + '<span class="small">In Chrome or Edge, click the install icon at the right end of the address bar. To install on a phone, open Stayingfit on the phone and come back to this screen.</span>';
}
$('#pw-open').addEventListener('click', openModal);
$('#pwm-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#pwm-err'), b = $('#pwm-go'); b.disabled = true;
  const msg = await saveLogin($('#pwm-user').value, $('#pwm-old').value, $('#pwm-new').value, $('#pwm-new2').value);
  b.disabled = false;
  if (msg) { err.textContent = msg; err.hidden = false; return; }
  closeModal(); toast('Saved');
});

/* ================================================================== */
/*  CLIENT                                                             */
/* ================================================================== */
async function loadClient() {
  const { data: c, error } = await S.sb.from('clients').select('*').eq('user_id', S.session.user.id).maybeSingle();
  if (error) throw error;
  S.me = c; if (!c || !c.consent_at) return;
  const [w, d, p, b, t] = await Promise.all([
    S.sb.from('weights').select('d,kg').eq('client_id', c.id).order('d'),
    S.sb.from('day_logs').select('*').eq('client_id', c.id).eq('d', TODAY).maybeSingle(),
    S.sb.from('diets').select('id,start_date,meals,notes,morning,night,created_at,i18n').eq('client_id', c.id).order('start_date', { ascending: false }).limit(8),
    S.sb.rpc('leaderboard_mine'),
    S.sb.from('blood_tests').select('*').eq('client_id', c.id).order('d')
  ]);
  [w, d, p, b, t].forEach(fixErr);
  S.weights = (w.data || []).map((x) => ({ d: x.d, v: num(x.kg) }));
  S.day = d.data || emptyDay();
  { const ds = dietsOf(p.data); S.diet = ds.cur; S.dietNext = ds.next; }
  S.lbMine = b.data || null; S.board = [];
  S.tests = t.data || [];
  { const dz = await S.sb.from('detox_menus').select('body,file_path,file_name').eq('client_id', c.id).maybeSingle(); S.detoxMine = dz.data || null; S.detoxUrl = null; }
  if (S.detoxMine && S.detoxMine.file_path) { const s = await S.sb.storage.from('detox').createSignedUrl(S.detoxMine.file_path, 3600); S.detoxUrl = s.data ? s.data.signedUrl : null; }
  await loadComments();
  await Promise.all([loadPhotoUrls((S.day.photos || []).map((x) => x.path).concat(S.pcs.map((x) => x.path))), loadReportUrls(S.tests)]);
  if (!S.dmId) { const r = fixErr(await S.sb.rpc('ensure_chat', { p_kind: 'dm' })); S.dmId = r.data; }
  if (!S.asstId) { const r = fixErr(await S.sb.rpc('ensure_chat', { p_kind: 'asst' })); S.asstId = r.data; }
  await loadThreads(); loadSeen();
  if (!S.openThread || !S.threads.find((x) => x.id === S.openThread)) S.openThread = S.dmId;
  await loadMsgs(S.openThread);
}
async function loadPhotoUrls(paths) {
  const need = paths.filter((p) => p && !S.photoUrls[p]); if (!need.length) return;
  const { data } = await S.sb.storage.from('meal-photos').createSignedUrls(need, 3600);
  (data || []).forEach((x) => { if (x.signedUrl) S.photoUrls[x.path] = x.signedUrl; });
}
async function loadReportUrls(tests) {
  const need = tests.map((x) => x.file_path).filter((p) => p && !S.reportUrls[p]); if (!need.length) return;
  const { data } = await S.sb.storage.from('reports').createSignedUrls(need, 3600);
  (data || []).forEach((x) => { if (x.signedUrl) S.reportUrls[x.path] = x.signedUrl; });
}
function queue(task) {
  S.chain = S.chain.then(task).catch((e) => { toast(friendly(e)); return refreshClient(); });
  return S.chain;
}
async function refreshClient() { try { await loadClient(); renderClient(); return true; } catch (e) { toast(friendly(e)); reportError('loadClient: ' + ((e && e.message) || e), 'load'); return false; } }
/* which chats hold something new: remembered on this device, so the badge survives closing the app */
const seenKey = () => 'sf-seen-' + uidNow();
function saveSeen() { lsSet(seenKey(), JSON.stringify(S.seen)); }
function loadSeen() {
  if (S.seenLoaded) return; S.seenLoaded = true;
  let st = null; try { st = JSON.parse(lsGet(seenKey()) || 'null'); } catch (e) {}
  if (st && typeof st === 'object') { S.seen = st; return; }
  const old = Date.now() - 2 * 864e5; S.threads.forEach((t) => { if (t.last_at && +new Date(t.last_at) < old) S.seen[t.id] = t.last_at; }); saveSeen();
}
const isUnread = (t) => !!t.last_text && t.last_sender !== uidNow() && (t.last_from_staff || !!t.last_sender) && S.seen[t.id] !== t.last_at;
function setBadge(n) { try { if (navigator.setAppBadge) { (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); } } catch (e) {} }
function paintUnread() {
  const n = S.role === 'client' ? S.threads.filter(isUnread).length : 0;
  document.querySelectorAll('[data-unread]').forEach((el) => { el.hidden = !n; el.textContent = n; });
  setBadge(S.role === 'client' ? n : isStaff() ? waitingThreads().length : 0);
}
/* the client's five screens */
const CTABS = ['home', 'diet', 'track', 'chat', 'me'];
function setCTab(id, focusId) {
  if (CTABS.indexOf(id) < 0) id = 'home';
  S.ctab = id; document.body.dataset.ctab = id;
  document.querySelectorAll('#mbar button').forEach((b) => b.classList.toggle('on', b.dataset.ctab === id));
  document.querySelectorAll('#ctabs .stab').forEach((b) => { const on = b.dataset.ctab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  if (S.me && id === 'track') renderChart(S.me.goal_kg ? num(S.me.goal_kg) : null, S.weights, $('#chart-box'), num(S.me.start_kg));
  if (S.me && id === 'chat') { renderClientMsgs(); const th = $('#c-thread'); th.scrollTop = th.scrollHeight; }
  const el = focusId && document.getElementById(focusId), card = el && (el.closest('.card') || el);
  window.scrollTo({ top: card ? Math.max(card.getBoundingClientRect().top + window.scrollY - 76, 0) : 0 });
  if (id === 'home') navKill('tab'); else navPush('tab', () => setCTab('home'));
}
async function openChat(tid) {
  if (tid && S.threads.find((x) => x.id === tid)) { S.openThread = tid; try { await loadMsgs(tid); } catch (e) { toast(friendly(e)); } }
  setCTab('chat');
}
function reward(r, msg, opts) {
  opts = opts || {};
  const gained = (r && r.gained) || 0, badges = (r && r.badges) || [];
  if (gained > 0) bumpStars();
  if (opts.weight && gained > 0) growFlame();
  if (gained > 0 && !badges.length && !(r && r.perfect)) toast('+' + gained + (gained === 1 ? ' star · ' : ' stars · ') + msg, true);
  badges.forEach((k) => { const b = BADGES.find((x) => x.k === k); if (b) celebrate(b, '+5 stars.'); });
  if (r && r.perfect) celebrate({ name: 'Perfect day', desc: 'All three challenges done today', fill: 'var(--gold-fill)', g: G.star }, '+5 bonus stars.', 'Challenge bonus');
}
function logDay(action, payload, msg) {
  return queue(async () => {
    const { data, error } = await S.sb.rpc('log_day', { p_action: action, p_payload: payload || {} });
    if (error) throw error;
    await loadClient(); renderClient(); reward(data, msg);
  });
}

function renderClient() {
  showSteps(S.day);
  const c = S.me; if (!c) return;
  const w = S.weights, d = S.day || emptyDay(), start = num(c.start_kg), goal = num(c.goal_kg);
  const cur = curOf(c, w), lost = start - cur, toGo = goal ? Math.max(cur - goal, 0) : 0;
  const meals = d.meals || [], ex = d.exercise || [], exMin = ex.reduce((a, e) => a + (+e.min || 0), 0), water = d.water || 0, done = d.done || {};
  const doneN = ['water', 'meals', 'move'].filter((k) => done[k]).length, logged = c.last_log_date === TODAY, streak = liveStreak(c);

  // renewal notice
  const pl = planLeft(c); $('#c-renew').hidden = pl > 3;
  $('#c-renew-t').innerHTML = '<strong>' + (pl < 0 ? 'Your plan ended ' + (-pl) + ' day' + (-pl === 1 ? '' : 's') + ' ago.' : pl === 0 ? 'Your plan ends today.' : 'Your plan ends in ' + pl + ' day' + (pl === 1 ? '' : 's') + '.') + '</strong> Message ' + esc(COACH) + ' to keep your ' + esc(c.tier) + ' check-ins going.';

  // hero
  const hr = +new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false });
  $('#c-date').innerHTML = fmtDay(TODAY) + ' · Day ' + (diffDays(c.plan_start, TODAY) + 1) + ' of your plan<span class="w-lg"> · ' + esc(c.tier) + ' check-ins</span>';
  $('#c-h1').textContent = (hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening') + ', ' + first(c.name) + '.';
  $('#c-line').textContent = (lost > 0.05 ? lost.toFixed(1) + ' kg down' + (goal ? (toGo > 0 ? ', ' + toGo.toFixed(1) + ' to go. ' : '. Goal reached! ') : '. ') : '')
    + (!logged ? (streak ? 'Log your morning weight to keep the ' + streak + '-day streak going.' : 'Log your morning weight to start a streak.') : ((left) => (left ? 'Weigh-in logged. ' + left + (left === 1 ? ' thing' : ' things') + ' left on today’s list.' : 'Everything on today’s list is done. A clean day.'))(todayRows().filter((r) => r[4] < 1).length));
  const gp = goal && start > goal ? Math.max(0, Math.min(lost / (start - goal), 1)) : 0, gr = $('#goal-ring');
  gr.hidden = !goal; gr.setAttribute('aria-label', Math.round(gp * 100) + '% of the way to the goal weight');
  if (!gr.firstChild) gr.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" class="gr-t"/><circle cx="60" cy="60" r="50" class="gr-v" style="stroke-dasharray:0 314.2"/></svg><div class="gr-in"><strong class="num">0%</strong><span>of goal</span></div>';
  requestAnimationFrame(() => { gr.querySelector('.gr-v').style.strokeDasharray = (gp * 314.2).toFixed(1) + ' 314.2'; });
  gr.querySelector('strong').textContent = Math.round(gp * 100) + '%';
  setNum('#v-stars', c.stars, c.id + 's'); setNum('#v-streak', streak, c.id + 'k');
  $('#v-lost').textContent = (Math.abs(lost) < 0.05 ? '' : lost > 0 ? '−' : '+') + Math.abs(lost).toFixed(1);
  $('#v-lost-sub').innerHTML = '<span class="w-lg">kg · ' + Math.abs(lost / start * 100).toFixed(1) + '% of start</span><span class="w-sm">kg so far</span>';
  $('#v-ch').textContent = doneN + '/3';
  const per = 50, lvl = Math.floor(c.stars / per) + 1, lvName = LEVELS[Math.min(lvl - 1, LEVELS.length - 1)];
  $('#lvl-n').textContent = 'Level ' + lvl; $('#lvl-name').textContent = lvName;
  $('#lvl-next').textContent = (per - c.stars % per) + ' stars to level ' + (lvl + 1);
  $('#lvl-fill').style.width = (c.stars % per / per * 100).toFixed(1) + '%';
  if (S.lvlSeen && lvl > S.lvlSeen) celebrate({ name: 'Level ' + lvl + ': ' + lvName, desc: 'You levelled up', fill: 'var(--slate)', g: G.star }, 'Next level at ' + (lvl * per) + ' stars.', 'Level up');
  S.lvlSeen = lvl;
  const wset = new Set(w.map((x) => x.d)); let cal = '';
  for (let i = 13; i >= 0; i--) { const dd = addDays(TODAY, -i), on = wset.has(dd); cal += '<span class="cal-d' + (on ? ' on' : '') + (i === 0 ? ' today' : '') + '" title="' + fmtDay(dd) + (on ? ' · weighed in' : ' · missed') + '">' + parse(dd).getDate() + '</span>'; }
  $('#cal').innerHTML = cal;

  // weight
  $('#goal-tag').textContent = goal ? 'Goal ' + goal.toFixed(1) + ' kg' : 'Goal not set';
  $('#wt-form').hidden = logged;
  const wd = $('#wt-done'); wd.hidden = !logged; wd.style.display = logged ? 'flex' : '';
  if (logged) wd.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="color:var(--forest);flex-shrink:0"><path class="ic" style="stroke-width:2.4" d="M4 12.5l5 5L20 6.5"/></svg><span style="flex:1"><strong>' + cur.toFixed(1) + ' kg</strong> logged today' + (wChange(w) ? ', ' + wChangeTxt(wChange(w)) : '') + '. Streak: ' + streak + (streak === 1 ? ' day.' : ' days.') + '</span><button class="ghost" type="button" id="wt-edit">Fix today’s weight</button>';
  renderChart(goal, w, $('#chart-box'), start);
  const wk = w.filter((x) => x.d >= addDays(TODAY, -7)), wkD = wk.length > 1 ? wk[wk.length - 1].v - wk[0].v : null;
  $('#wt-kv').innerHTML = '<div><span class="eyebrow">Start</span><strong class="num">' + start.toFixed(1) + ' kg</strong></div><div><span class="eyebrow">Last 7 days</span><strong class="num">' + (wkD == null ? '—' : (wkD > 0 ? '+' : '−') + Math.abs(wkD).toFixed(1) + ' kg') + '</strong></div><div><span class="eyebrow">Current</span><strong class="num">' + cur.toFixed(1) + ' kg</strong></div><div><span class="eyebrow">Goal</span><strong class="num" style="color:var(--slate)">' + (goal ? goal.toFixed(1) + ' kg' : '—') + '</strong></div>';
  const jr = $('#journey');
  if (goal && goal < start) {
    const total = start - goal, lostC = Math.max(0, lost), pct = Math.min(lostC / total, 1), marks = [];
    for (let k = 2; k < total - 0.5; k += 2) marks.push(k);
    const nxt = marks.find((k) => k > lostC);
    jr.hidden = false;
    jr.innerHTML = '<div class="jr-head"><span class="eyebrow">Your journey · ' + start.toFixed(1) + ' to ' + goal.toFixed(1) + ' kg</span><strong class="small">' + (pct >= 1 ? 'Goal reached.' : nxt ? 'Next milestone: ' + (start - nxt).toFixed(1) + ' kg · ' + (nxt - lostC).toFixed(1) + ' kg to go' : 'Final stretch: ' + (total - lostC).toFixed(1) + ' kg to go') + '</strong></div>'
      + '<div class="jr" role="img" aria-label="' + Math.round(pct * 100) + '% of the way to goal"><div class="jr-fill" style="width:' + (pct * 100).toFixed(1) + '%"></div>' + marks.map((k) => '<span class="jr-m' + (lostC >= k ? ' on' : '') + '" style="left:' + (k / total * 100).toFixed(1) + '%"><i></i><b>−' + k + ' kg</b></span>').join('')
      + '<span class="jr-m goal' + (pct >= 1 ? ' on' : '') + '" style="left:100%"><i></i><b>Goal</b></span><span class="jr-me" style="left:' + (pct * 100).toFixed(1) + '%"></span></div>';
  } else { jr.hidden = true; }

  // calories + photos
  const kcal = meals.reduce((a, m) => a + (+m.k || 0), 0), target = c.kcal_target || 1500;
  $('#kcal').textContent = kcal.toLocaleString('en-IN');
  $('#kcal-sub').textContent = 'of ' + target.toLocaleString('en-IN') + ' kcal · ' + (kcal <= target ? (target - kcal).toLocaleString('en-IN') + ' left' : 'over by ' + (kcal - target).toLocaleString('en-IN'));
  $('#meal-count').textContent = meals.length + ' of 3 meals logged';
  const ring = $('#ring'); ring.style.strokeDasharray = (Math.min(kcal / target, 1) * 276.5).toFixed(1) + ' 276.5'; ring.classList.toggle('over', kcal > target);
  $('#meals').innerHTML = meals.length ? meals.map((m, i) => '<div class="list-row"><span class="mono small muted" style="width:62px">' + esc(m.t) + '</span><span style="flex:1">' + esc(m.n) + '</span><span class="mono num small">' + (+m.k) + '</span><button class="x" type="button" data-rm-meal="' + i + '" aria-label="Remove ' + esc(m.n) + '"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path class="ic" d="M6 6l12 12M18 6L6 18"/></svg></button></div>').reverse().join('') : '<div class="small muted">Nothing logged yet today.</div>';
  renderFood();
  const ph = d.photos || [];
  renderPhotoComments();

  // water
  $('#wa-h').textContent = water + ' of 10 glasses';
  $('#wa-ml').textContent = (water * 250).toLocaleString('en-IN') + ' of 2,500 ml · tap a glass to fill it';
  const gl = $('#glasses');
  if (!gl.children.length) { let h = ''; for (let i = 0; i < 10; i++) h += '<button class="glass-btn" type="button" data-glass="' + i + '"><svg class="glass" viewBox="0 0 60 88" aria-hidden="true"><g class="wclip"><g class="wf" style="transform:translateY(88px)"><path class="wave" d="M-48 8 Q-42 3 -36 8 T-24 8 T-12 8 T0 8 T12 8 T24 8 T36 8 T48 8 T60 8 T72 8 V96 H-48 Z"/></g></g><path class="g-out" d="M6 4 H54 L48 84 H12 Z"/><path class="g-shine" d="M15 14 L18 72"/></svg><span>' + (i + 1) + '</span></button>'; gl.innerHTML = h; }
  paintGlasses(water);
  $('#wa-tip').textContent = water >= 10 ? 'Target reached. Anything more today is a bonus.' : water >= 5 ? 'Past halfway. Keep a bottle nearby for the afternoon.' : 'Aim for 5 glasses by lunch. ' + (5 - water) + ' to go.';

  // exercise
  $('#ex-types').innerHTML = ['Walk', 'Run', 'Yoga', 'Strength', 'Cycling', 'Dance'].map((t) => '<button class="chip" type="button" data-ex="' + t + '" aria-pressed="' + (t === S.exType) + '">' + t + '</button>').join('');
  $('#ex-btn').textContent = 'Log ' + S.exType.toLowerCase();
  $('#ex-total').textContent = exMin + ' of 30 min'; $('#ex-fill').style.width = Math.min(exMin / 30 * 100, 100) + '%';
  $('#ex-list').innerHTML = ex.map((e) => '<div class="list-row"><span style="flex:1">' + esc(e.type) + ' · ' + (+e.min) + ' min</span><span class="mono small muted">' + esc(e.t) + '</span></div>').join('') || '<div class="small muted">No workouts yet today. A 30-minute walk completes the challenge.</div>';

  // diet (a fresh one every 4 days) + tomorrow
  const diet = S.diet, nx = S.dietNext;
  renderClientDiet();
  renderClientLinks();
  const items = [];
  if (nx && dietDay1(nx) === addDays(TODAY, 1)) items.push(diet ? 'A new diet starts tomorrow' : 'Your diet starts tomorrow');
  items.push('Weigh in to reach a ' + (logged ? streak + 1 : streak ? streak + 1 : 1) + '-day streak');
  const u = detoxUntil(c) - 1; if (u >= 0 && u <= 3) items.push(u === 0 ? 'Detox day tomorrow' : 'Detox in ' + (u + 1) + ' days');
  $('#tomorrow').innerHTML = '<div class="tmr"><span class="eyebrow">Coming up tomorrow</span><ul>' + items.map((i) => '<li>' + esc(i) + '</li>').join('') + '</ul></div>';

  // challenges
  const ch = [['water', 'Drink 10 glasses', water, 10, 'glasses', 'var(--water)'], ['meals', 'Log 3 meals', Math.min(meals.length, 3), 3, 'meals', 'var(--ember)'], ['move', 'Move for 30 minutes', Math.min(exMin, 30), 30, 'min', 'var(--slate)']];
  $('#challenges').innerHTML = ch.map((x) => { const ok = !!done[x[0]], pct = Math.round(x[2] / x[3] * 100);
    return '<div style="display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><span style="display:flex;align-items:center;gap:8px;font-weight:600;font-size:16px">' + (ok ? '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style="color:var(--gold)"><path class="ic" style="stroke-width:2.6" d="M4 12.5l5 5L20 6.5"/></svg>' : '') + x[1] + '</span><span class="mono small muted num">' + x[2] + ' / ' + x[3] + ' ' + x[4] + ' · ' + (ok ? 'Done' : '+2') + '</span></div><div class="track" role="progressbar" aria-label="' + x[1] + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><div class="fill' + (ok ? ' done' : '') + '" style="width:' + pct + '%' + (ok ? '' : ';background:' + x[5]) + '"></div></div></div>'; }).join('');
  $('#ch-line').textContent = doneN === 3 ? 'All three done. Bonus collected: +5 stars.' : doneN === 0 ? 'Each challenge pays 2 stars. Finish all three for a 5-star bonus.' : doneN + ' down, ' + (3 - doneN) + ' to go. The bonus unlocks when all three are done.';

  // badges
  const bs = c.badges || {};
  const prog = { streak7: [Math.min(streak / 7, 1), Math.min(streak, 7) + ' / 7 days'], water: [water / 10, water + ' / 10 today'], meal: [Math.min(meals.length / 3, 1), Math.min(meals.length, 3) + ' / 3 today'], king: [Math.min(streak / 30, 1), Math.min(streak, 30) + ' / 30 days'], detox: [Math.min(c.detox_done / 3, 1), Math.min(c.detox_done, 3) + ' / 3 detox days'] };
  $('#ac-h').textContent = BADGES.filter((b) => bs[b.k]).length + ' of 5 badges';
  $('#badges').innerHTML = BADGES.map((b) => { const on = !!bs[b.k];
    return '<div class="badge"><svg viewBox="0 0 64 64" aria-hidden="true"><path ' + (on ? 'style="fill:' + b.fill + '"' : 'class="hex-l"') + ' d="' + HEX + '"/><g transform="translate(20 20)"><path class="gl' + (on ? ' on' : '') + '" d="' + b.g + '"/></g></svg><strong style="font-size:14px">' + b.name + '</strong><span class="small muted" style="line-height:1.35">' + b.desc + '</span>'
      + (on ? '<span class="mono small" style="color:var(--forest)">Earned ' + fmtShort(bs[b.k]) + '</span>' : '<div style="width:100%;display:flex;flex-direction:column;gap:4px"><div class="track" style="height:4px"><div class="fill" style="width:' + Math.round(prog[b.k][0] * 100) + '%"></div></div><span class="mono small muted">' + prog[b.k][1] + '</span></div>') + '</div>'; }).join('');

  renderLeaderboard();
  renderClientHealth();
  renderClientMsgs();
  renderToday();
}
/* The client's diet card. It is also drawn on its own when a translation arrives, so nothing else on the screen moves. */
function renderClientDiet() {
  const diet = S.diet, nx = S.dietNext, shown = diet || nx, d1 = shown ? dietDay1(shown) : '', dn = diet ? diffDays(d1, TODAY) + 1 : 0;
  const nxTxt = diet && nx ? 'Your next diet starts ' + startsTxt(nx) + '.<span class="home-only"> Open Diet to read it.</span>' : '';
  $('#pl-eyebrow').textContent = !shown ? 'Your diet' : !diet ? 'Your diet · starts ' + startsTxt(nx) : dn <= 4 ? 'Your diet · day ' + dn + ' of 4' : 'Your diet · new one due';
  $('#pl-h').textContent = 'From ' + COACH;
  const lg = curLang(), note = shown && lg !== 'en' ? liveTranslate([shown, diet ? nx : null], lg) : '';
  const box = $('#plan-today'), held = !!(document.activeElement && document.activeElement.matches('.lang-pick') && box.contains(document.activeElement));
  box.innerHTML = (shown ? dietHtml(shown, 96, lg)
    + '<div class="diet-foot"><span class="diet-dots" aria-hidden="true">' + [1, 2, 3, 4].map((k) => '<i class="' + (k < dn ? 'past' : k === dn ? 'now' : '') + '"></i>').join('') + '</span><span class="small">'
    + (!diet ? 'Day 1 is ' + fmtDay(d1) + '. Follow it until ' + fmtDay(addDays(d1, 3)) + '.'
      : dn < 4 ? 'Follow this until ' + fmtDay(addDays(d1, 3)) + '. ' + (nxTxt || 'New diet from ' + fmtDay(addDays(d1, 4)) + '.')
      : dn === 4 ? 'Last day of this diet. ' + (nxTxt || esc(COACH) + ' will send your next one.')
      : nxTxt ? nxTxt + ' Keep following this one until then.' : esc(COACH) + ' will send your next diet soon. Keep following this one until then.') + '</span></div>'
    + (diet && nx ? '<div class="diet-next"><span class="eyebrow">Next diet · starts ' + esc(startsTxt(nx)) + '</span>' + dietHtml(nx, 96, lg) + '</div>' : '')
    : '<div class="empty">' + esc(COACH) + ' hasn’t added your diet yet. It shows up here as soon as she does.</div>')
    + (shown ? '<div class="row lang-row"><select class="select lang-pick" aria-label="' + LBL[lg].lang + '">' + langOpts(lg) + '</select>'
      + (note ? '<span class="small muted lang-note" role="status">' + esc(LBL[lg][note]) + '</span>' : '') + '</div>' : '') + detoxBlock();
  if (held) { const sel = box.querySelector('.lang-pick'); if (sel) sel.focus(); }   // the picker keeps the keyboard's place
}
/* Home: what is done today and what is left. Each row opens the place where that thing is logged. */
const tileHtml = (ic, col) => '<span class="ictile t-' + col + '" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="ic" style="stroke-width:2" d="' + ICONS[ic] + '"/></svg></span>';
function todayRows() {
  const c = S.me, d = S.day || emptyDay(), meals = d.meals || [], water = d.water || 0, exMin = (d.exercise || []).reduce((a, e) => a + (+e.min || 0), 0), kcal = meals.reduce((a, m) => a + (+m.k || 0), 0);
  const logged = c.last_log_date === TODAY, chg = wChange(S.weights);
  const rows = [['scale', 'forest', 'Morning weigh-in', logged ? curOf(c, S.weights).toFixed(1) + ' kg' + (chg ? ' · ' + wChangeTxt(chg) : '') : 'Log today’s weight · +1 star', logged ? 1 : 0, 'track', 'wt-h', false]];
  rows.push(['drop', 'water', 'Water', water + ' of 10 glasses', Math.min(water / 10, 1), 'track', 'wa-h', true]);
  rows.push(['plate', 'ember', 'Meals', Math.min(meals.length, 3) + ' of 3 logged' + (kcal ? ' · ' + kcal.toLocaleString('en-IN') + ' kcal' : ''), Math.min(meals.length / 3, 1), 'track', 'cal-h', true]);
  rows.push(['run', 'gold', 'Movement', exMin + ' of 30 minutes', Math.min(exMin / 30, 1), 'track', 'ex-h', true]);
  return rows;
}
function renderToday() {
  const box = $('#td'); if (!S.me || !box) return;
  const rows = todayRows(), doneN = rows.filter((r) => r[4] >= 1).length, all = doneN === rows.length;
  $('#td-count').textContent = all ? 'All done' : doneN + ' of ' + rows.length + ' done'; $('#td-count').className = 'tag' + (all ? ' gold' : '');
  const who = (t) => (t.kind === 'family' ? t.title : t.id === S.asstId ? 'Assistant' : COACH);
  box.innerHTML = S.threads.filter(isUnread).slice(0, 3).map((t) => '<button class="td-row new" type="button" data-ctab="chat" data-thread="' + esc(t.id) + '" aria-label="' + esc('New message from ' + who(t) + ': ' + t.last_text) + '">' + tileHtml('chat', 'ember') + '<span class="td-t"><strong>' + esc(who(t)) + '<span class="td-new">New</span></strong><span class="small muted td-pv">' + esc(t.last_text) + '</span></span><span class="td-s"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path class="ic" style="stroke-width:2.2" d="M9 6l6 6-6 6"/></svg></span></button>').join('')
    + rows.map((r) => { const ok = r[4] >= 1;
      return '<button class="td-row' + (ok ? ' done' : '') + '" type="button" data-ctab="' + r[5] + '" data-focus="' + r[6] + '" aria-label="' + esc(r[2] + ': ' + r[3] + (ok ? ', done' : '')) + '">' + tileHtml(r[0], r[1]) + '<span class="td-t"><strong>' + r[2] + '</strong><span class="small muted">' + esc(r[3]) + '</span></span><span class="td-s">'
        + (ok ? '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path class="ic" style="stroke-width:3" d="M4 12.5l5 5L20 6.5"/></svg>'
          : r[7] ? '<svg class="td-ring" viewBox="0 0 36 36" aria-hidden="true"><circle class="tr-t" cx="18" cy="18" r="15"/><circle class="tr-v" cx="18" cy="18" r="15" style="stroke-dasharray:' + (r[4] * 94.25).toFixed(1) + ' 94.25"/></svg>'
          : '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path class="ic" style="stroke-width:2.2" d="M9 6l6 6-6 6"/></svg>') + '</span></button>'; }).join('');
}
function paintGlasses(water) {
  [...$('#glasses').children].forEach((b, i) => {
    const full = i < water;
    b.classList.toggle('full', full); b.classList.toggle('tapped', i === S.lastGlass);
    b.setAttribute('aria-pressed', full ? 'true' : 'false'); b.setAttribute('aria-label', 'Glass ' + (i + 1) + (full ? ', filled' : ', empty'));
    b.querySelector('.wf').style.transform = 'translateY(' + (full ? 0 : 88) + 'px)';
  });
}
// clients see only their own place (no other clients' names, no count); the team sees the full list
function renderMyRank() {
  const m = S.lbMine, key = S.lb;
  document.querySelectorAll('.lbtab').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lb === key ? 'true' : 'false'));
  if (!m) { $('#lb-h').textContent = 'Leaderboard'; $('#lb').innerHTML = '<div class="empty" style="margin:0 24px 24px">Your place shows here once you start logging.</div>'; return; }
  const r = m[key], v = key === 'loss' ? +m.loss_pct : key === 'stars' ? m.stars_v : m.streak_v;
  $('#lb-h').textContent = 'You’re #' + r + ' on ' + (key === 'loss' ? 'weight lost' : key);
  $('#lb').innerHTML = '<div class="lb-row me"><span class="rank' + (r === 1 ? ' first' : '') + '">' + r + '</span><span class="avatar">' + esc(initials(S.me && S.me.name)) + '</span><strong style="font-size:15px">You</strong><div class="lb-track" style="background:var(--soft)"><div class="lb-bar" style="width:100%"></div></div><span class="mono num" style="text-align:right;font-size:13px">' + (key === 'loss' ? v.toFixed(1) + '%' : v) + '</span></div>';
}
function renderLeaderboard() {
  if (!isStaff()) return renderMyRank();
  const key = S.lb, rows = S.board.map((r) => ({ ...r, loss_pct: +r.loss_pct, past_pct: +r.past_pct }));
  if (!rows.length) { $('#lb').innerHTML = '<div class="empty" style="margin:0 24px 24px">The leaderboard fills in as clients log.</div>'; return; }
  const val = (x) => key === 'loss' ? x.loss_pct : key === 'stars' ? x.stars : x.streak;
  rows.sort((a, b) => val(b) - val(a));
  const pastRank = {}; rows.slice().sort((a, b) => b.past_pct - a.past_pct).forEach((x, i) => { pastRank[x.client_id] = i + 1; });
  const max = Math.max(val(rows[0]) || 0, 0.0001), myRank = rows.findIndex((x) => x.is_me) + 1;
  $('#lb-h').textContent = myRank ? 'You’re #' + myRank + ' of ' + rows.length + ' on ' + (key === 'loss' ? 'weight lost' : key) : 'Leaderboard';
  document.querySelectorAll('.lbtab').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lb === key ? 'true' : 'false'));
  const shown = rows.slice(0, 5); if (myRank > 5) shown.push(rows[myRank - 1]);
  $('#lb').innerHTML = shown.map((x) => { const r = rows.indexOf(x) + 1, v = val(x), d = key === 'loss' ? pastRank[x.client_id] - r : null;
    const mv = d == null ? '' : '<span class="mv ' + (d > 0 ? 'up' : d < 0 ? 'down' : 'same') + '">' + (d > 0 ? '▲' + d : d < 0 ? '▼' + (-d) : '–') + '</span>';
    return '<div class="lb-row' + (x.is_me ? ' me' : '') + '"><span class="rank' + (r === 1 ? ' first' : '') + '">' + r + mv + '</span><span class="avatar">' + esc(x.initials) + '</span><strong style="font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (x.is_me ? 'You' : esc(x.label)) + '</strong><div class="lb-track" style="background:var(--soft)"><div class="lb-bar" style="width:' + Math.max(v / max * 100, 0).toFixed(1) + '%"></div></div><span class="mono num" style="text-align:right;font-size:13px">' + (key === 'loss' ? v.toFixed(1) + '%' : key === 'stars' ? v + ' stars' : v + ' days') + '</span></div>'; }).join('');
}
/* the client's photos for today, and what the team said about their photos this fortnight */
function renderPhotoComments() {
  const ph = (S.day && S.day.photos) || [];
  $('#photos').innerHTML = ph.length ? ph.map((p) => photoFig(p, 'Today, ' + p.t, p.t) || '<figure><figcaption>' + esc(p.t) + '</figcaption></figure>').join('') : '<span class="small muted" style="grid-column:1/-1">Snap each meal so ' + esc(COACH) + ' can check portions. +1 star per photo.</span>';
  const pcs = (S.pcs || []).slice().reverse().slice(0, 8), box = $('#pcs');
  box.hidden = !pcs.length;
  box.innerHTML = pcs.length ? '<strong class="small" id="pc-h">Comments on your photos</strong>' + pcs.map((x) => '<div class="pc-row">' + (S.photoUrls[x.path] ? '<button class="ph-btn pc-th" type="button" data-zoom="' + esc(x.path) + '" data-cap="Your meal photo" aria-label="Open the photo"><img loading="lazy" src="' + esc(S.photoUrls[x.path]) + '" alt=""></button>' : '<span class="pc-th"></span>') + pcHtml(x, false) + '</div>').join('') : '';
}
function renderFood() {
  const raw = S.q.trim(), q = raw.toLowerCase(), res = q ? FOODS.filter((f) => f.n.toLowerCase().indexOf(q) > -1).slice(0, 6) : [];
  const own = raw.length > 1 && !FOODS.some((f) => f.n.toLowerCase() === q);
  const box = $('#food-res'); box.hidden = !(res.length || own) || !!S.pick;
  box.innerHTML = res.map((f) => '<button class="result" type="button" role="listitem" data-food="' + esc(f.n) + '"><span style="display:flex;flex-direction:column"><span>' + esc(f.n) + '</span><span class="small muted">' + esc(f.s) + '</span></span><span style="display:flex;gap:10px;align-items:center"><span class="mono num small">' + f.k + ' kcal</span><strong style="color:var(--forest);font-size:13px">Choose</strong></span></button>').join('')
    + (own ? '<button class="result" type="button" role="listitem" data-food-own="1"><span style="display:flex;flex-direction:column"><span>Add “' + esc(raw.slice(0, 48)) + '”</span><span class="small muted">Not on the list? Add it as your own food</span></span><strong style="color:var(--forest);font-size:13px">Add</strong></button>' : '');
  renderPick();
}
/* after choosing a food: how many, and for your own foods, the calories in one */
function renderPick() {
  const p = S.pick, box = $('#food-pick'); box.hidden = !p; if (!p) { box.innerHTML = ''; return; }
  box.innerHTML = '<div style="display:flex;flex-direction:column;gap:2px"><strong>' + esc(p.n) + '</strong><span class="small muted">' + (p.own ? 'Your own food' : esc(p.s) + ' · ' + p.k + ' kcal each') + '</span></div>'
    + (p.own ? '<div class="field"><label class="lbl" for="fp-k">Calories in one serving</label><input class="input num" id="fp-k" type="number" inputmode="numeric" min="0" max="2000" step="1" value="' + (p.k == null ? '' : p.k) + '" style="max-width:160px"><span class="small muted">' + (p.est ? 'Estimated from ' + esc(p.est) + '. Change it if you know the real number.' : 'We couldn’t estimate this one. Enter your best guess.') + '</span></div>' : '')
    + '<div class="field"><span class="lbl" id="fp-ql">How many did you have?</span><div class="fp-q" role="group" aria-labelledby="fp-ql">' + [0.5, 1, 2, 3, 4].map((v) => '<button class="chip" type="button" data-fp-set="' + v + '" aria-pressed="' + (p.q === v) + '">' + qtyTxt(v) + '</button>').join('')
    + '<span class="stepper"><button class="st" type="button" data-fp-step="-0.5" aria-label="Half less">−</button><span class="num" id="fp-qv" aria-live="polite">' + qtyTxt(p.q) + '</span><button class="st" type="button" data-fp-step="0.5" aria-label="Half more">+</button></span></div></div>'
    + '<div class="err" id="fp-err" role="alert" hidden></div>'
    + '<div class="row"><button class="btn" type="button" id="fp-add"></button><button class="ghost" style="height:44px" type="button" id="fp-cancel">Cancel</button></div>';
  paintPickTotal();
}
function paintPickTotal() { const p = S.pick, b = $('#fp-add'); if (!p || !b) return; b.textContent = p.k == null || isNaN(p.k) ? 'Add' : 'Add · ' + Math.round(p.k * p.q) + ' kcal'; }
function addPicked() {
  const p = S.pick, err = $('#fp-err'), fail = (m) => { err.textContent = m; err.hidden = false; };
  if (p.k == null || isNaN(p.k) || p.k < 0) return fail('Enter the calories in one serving.');
  const total = Math.round(p.k * p.q);
  if (total > 3000) return fail('That is over 3,000 kcal. Check the number.');
  const label = p.n.slice(0, 50) + (p.q !== 1 ? ' × ' + qtyTxt(p.q) : '');
  S.pick = null; S.q = ''; $('#food-in').value = ''; renderFood();
  logDay('meal_add', { n: label, k: total, t: clock() }, label + ' logged');
}

/* client events */
$('#wt-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = parseFloat($('#wt-in').value), err = $('#wt-err');
  if (!(v >= 30 && v <= 250)) { err.textContent = 'Enter a weight between 30 and 250 kg, like 73.6.'; err.hidden = false; return; }
  err.hidden = true; $('#wt-in').value = '';
  queue(async () => {
    const before = start0(); const { data, error } = await S.sb.rpc('log_weight', { p_kg: Math.round(v * 10) / 10 });
    if (error) throw error;
    await loadClient(); renderClient(); reward(data, 'Morning weigh-in logged', { weight: true });
    const c = S.me, start = num(c.start_kg), goal = num(c.goal_kg), after = start - curOf(c, S.weights);
    const hit = Math.floor(after / 2) * 2;
    if (goal && curOf(c, S.weights) <= goal && before.cur > goal) celebrate({ name: 'Goal reached', desc: 'You hit ' + goal.toFixed(1) + ' kg', fill: 'var(--gold-fill)', g: G.star }, COACH + ' will set your maintenance plan.', 'Huge day');
    else if (hit >= 2 && hit > Math.floor(before.lost / 2) * 2) celebrate({ name: hit + ' kg down', desc: 'Another milestone on your journey', fill: 'var(--forest)', g: G.star }, 'Next stop: ' + (hit + 2) + ' kg.', 'Milestone');
  });
});
function start0() { const c = S.me, cur = curOf(c, S.weights); return { cur, lost: num(c.start_kg) - cur }; }
$('#ex-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const m = parseInt($('#ex-min').value, 10), err = $('#ex-err');
  if (!(m >= 5 && m <= 300)) { err.textContent = 'Enter between 5 and 300 minutes.'; err.hidden = false; return; }
  err.hidden = true; logDay('exercise', { type: S.exType, min: m, t: clock() }, S.exType + ' logged');
});
$('#food-in').addEventListener('input', (e) => { S.q = e.target.value; S.pick = null; renderFood(); });
$('#food-pick').addEventListener('input', (e) => { if (e.target.id === 'fp-k' && S.pick) { S.pick.k = e.target.value === '' ? null : Math.round(+e.target.value); $('#fp-err').hidden = true; paintPickTotal(); } });
$('#food-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const b = $('#food-res .result'); if (b) b.click(); } });
$('#ph-in').addEventListener('change', (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (!/^image\//.test(f.type)) { toast('Choose a photo (JPG or PNG).'); return; }
  if (((S.day && S.day.photos) || []).length >= 6) { toast('You can add up to 6 photos a day.'); return; }
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => {
    const k = Math.min(1, 880 / Math.max(img.width, img.height)), cv = document.createElement('canvas');
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
    cv.toBlob((blob) => {
      if (!blob) { toast('That photo couldn’t be read. Try another.'); return; }
      toast('Uploading photo…');
      queue(async () => {
        const rnd = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
        const path = S.me.id + '/' + TODAY + '/' + rnd + '.jpg';
        const up = await S.sb.storage.from('meal-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (up.error) throw up.error;
        const { data, error } = await S.sb.rpc('log_day', { p_action: 'photo', p_payload: { path, t: clock() } });
        if (error) throw error;
        await loadClient(); renderClient(); reward(data, 'Meal photo shared');
      });
    }, 'image/jpeg', 0.7);
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('That photo couldn’t be read. Try a JPG or PNG.'); };
  img.src = url;
});

// the team's dropdown lists for each meal (a table the team can rewrite in the Diet tab)
async function loadMealOpts() {
  const r = await S.sb.from('meal_options').select('category,label,sort').order('sort').order('label');
  S.mealOpts = {}; if (r.error) return;
  (r.data || []).forEach((x) => { (S.mealOpts[x.category] = S.mealOpts[x.category] || []).push(x.label); });
}
function renderPicks() {
  MEALS.forEach((name, i) => {
    const sel = $('#dc-pick-' + i), list = (S.mealOpts || {})[name] || [];
    const html = '<option value="">Pick from the list…</option>' + list.map((o) => '<option value="' + esc(o) + '">' + esc(o) + '</option>').join('');
    if (sel.dataset.sig !== html) { sel.innerHTML = html; sel.dataset.sig = html; }
    sel.hidden = !list.length;
  });
}
function fillMealOpts() { MEALS.forEach((name, i) => { $('#mo-' + i).value = ((S.mealOpts || {})[name] || []).join('\n'); }); }
$('#mo-box').addEventListener('toggle', (e) => { if (e.target.open) fillMealOpts(); });
$('#mo-form').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!isStaff()) return;
  const b = $('#mo-go'); b.disabled = true; b.innerHTML = '<span class="spin"></span> Saving…';
  let failed = '';
  for (let i = 0; i < MEALS.length; i++) {
    const items = $('#mo-' + i).value.split('\n').map((x) => x.trim()).filter(Boolean);
    const r = await S.sb.rpc('set_meal_options', { p_category: MEALS[i], p_items: items });
    if (r.error) { failed = MEALS[i] + ': ' + friendly(r.error); break; }
  }
  await loadMealOpts(); renderPicks();
  b.disabled = false; b.textContent = 'Save lists';
  if (failed) { $('#mo-err').textContent = failed; $('#mo-err').hidden = false; } else { $('#mo-err').hidden = true; toast('Dropdown lists saved'); }
});
$('#dc-form').addEventListener('change', (e) => {
  const p = e.target.closest('.dc-pick'); if (!p) return;
  const ta = $('#dc-m' + p.dataset.pick), v = p.value;
  if (v) ta.value = ta.value.trim() ? ta.value.trim() + '\n' + v : v;
  p.value = ''; ta.focus();
});
/* ---------- translation ----------
   The team writes a diet in English. The app turns it into Hindi, Bengali and Tamil with free public translation services.
   No key and no account is used, so any one of them may refuse at any moment: a line one service does not answer goes to the next.
   Each line is translated once and remembered on this device, so reading the same diet again needs no network. */
const TR_LANGS = ['hi', 'bn', 'ta'];
const TR_SCRIPT = { hi: /[\u0900-\u097F]/, bn: /[\u0980-\u09FF]/, ta: /[\u0B80-\u0BFF]/ };   // Devanagari, Bengali, Tamil
const TR_STORE = 'sf-tr1', TR_KEEP = 900, TR_WAIT = 8000, TR_REST = 60000;
const TR_PROBE = 'Drink water';   // travels with every batch: its answer shows whether the service is really translating
const trMem = new Map();          // "hi|1 bowl dal" → "1 कटोरी दाल", oldest first
let trSaveT = null, trEpoch = 0;
try { const a = JSON.parse(lsGet(TR_STORE) || '[]'); if (Array.isArray(a)) a.forEach((x) => { if (Array.isArray(x) && typeof x[0] === 'string' && typeof x[1] === 'string' && x[1]) trMem.set(x[0], x[1]); }); } catch (e) {}
function trRemember(lang, line, out) {
  const k = lang + '|' + line; trMem.delete(k); trMem.set(k, out);
  if (trMem.size > TR_KEEP) [...trMem.keys()].slice(0, 200).forEach((x) => trMem.delete(x));
  clearTimeout(trSaveT); trSaveT = setTimeout(() => lsSet(TR_STORE, JSON.stringify([...trMem])), 300);
}
/* signing out leaves no diet text behind on the device */
function trForget() { trEpoch++; trMem.clear(); clearTimeout(trSaveT); try { localStorage.removeItem(TR_STORE); } catch (e) {} }
const trLines = (text) => String(text == null ? '' : text).split(/\r?\n/);
/* a line with no English letters (a number, a dash, words already in another script) is shown as it is */
const trPlain = (s) => !/[A-Za-z]/.test(s);
/* one line in a language: its translation, the line itself when there is nothing to translate, or null while it is not known */
const trLine = (line, lang) => { const s = line.trim(), k = lang + '|' + s; return trPlain(s) ? line : trMem.has(k) ? trMem.get(k) : null; };
/* a whole text, for saving: '' unless every line of it is known */
function trText(text, lang) { const out = []; for (const l of trLines(text)) { const t = trLine(l, lang); if (t == null) return ''; out.push(t); } return out.join('\n'); }
/* a whole text, for reading: each line in the language where it is known, in English where it is not yet */
const trShow = (text, lang) => trLines(text).map((l) => { const t = trLine(l, lang); return t == null ? l : t; }).join('\n');
/* the lines of these texts that still have to be fetched */
function trMissing(texts, lang) { const need = new Set(); texts.forEach((t) => trLines(t).forEach((l) => { const s = l.trim(); if (!trPlain(s) && !trMem.has(lang + '|' + s)) need.add(s); })); return [...need]; }
async function trFetch(url, init) {
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), TR_WAIT);
  try {
    const r = await fetch(url, Object.assign({ signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }, init));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}
/* an answer that can be a translation of this line: some text, of a believable length, and no web page in it */
const trSane = (src, out) => typeof out === 'string' && !!out.trim() && out.length <= Math.max(80, src.length * 6) && (src.indexOf('<') > -1 || !/<\/?[a-z][^>]*>/i.test(out));
/* from a service that sends no proof it is translating, an answer has to be in the language's own script (short codes like B12 aside) */
const trTake = (src, out, lang) => (trSane(src, out) && (TR_SCRIPT[lang].test(out) || !/[A-Za-z]{4}/.test(src)) ? out.trim() : null);
/* one request per line, three at a time. Two refusals and the service is given up on. */
async function trEach(lines, out, one) {
  let next = 0, bad = 0;
  const work = async () => { while (next < lines.length && bad < 2) { const i = next++; try { out[i] = await one(lines[i]); } catch (e) { bad++; } } };
  await Promise.all([work(), work(), work()]);
  if (bad) throw new Error('refused');
}
/* each service fills `out` (in step with `lines`) with what it could translate, and throws when it refuses */
const TR_SERVICES = [
  ['google', async (lines, lang, out) => {   // many lines in one request, answered in the same order
    for (let i = 0; i < lines.length;) {
      let n = 0, size = 0; while (i + n < lines.length && n < 40 && (!n || size + lines[i + n].length <= 4000)) { size += lines[i + n].length; n++; }
      const part = [TR_PROBE].concat(lines.slice(i, i + n));
      const j = await trFetch('https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=' + lang, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: part.map((s) => 'q=' + encodeURIComponent(s)).join('&') });
      const got = Array.isArray(j) && j.length === part.length ? j.map((x) => (Array.isArray(x) ? x[0] : x)) : null;
      if (!got || typeof got[0] !== 'string' || !TR_SCRIPT[lang].test(got[0])) throw new Error('not translating');
      for (let k = 0; k < n; k++) if (trSane(lines[i + k], got[k + 1])) out[i + k] = got[k + 1].trim();
      i += n;
    }
  }],
  ['gtx', (lines, lang, out) => trEach(lines, out, async (s) => {
    const j = await trFetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=' + lang + '&dt=t&q=' + encodeURIComponent(s));
    if (!Array.isArray(j) || !Array.isArray(j[0])) throw new Error('shape');
    return trTake(s, j[0].map((x) => (Array.isArray(x) && typeof x[0] === 'string' ? x[0] : '')).join(''), lang);
  })],
  ['mymemory', (lines, lang, out) => trEach(lines, out, async (s) => {
    if (s.length > 450) return null;   // it takes 500 characters at most
    const j = await trFetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(s) + '&langpair=en|' + lang), t = j && j.responseData && j.responseData.translatedText;
    if (!j || +j.responseStatus !== 200 || typeof t !== 'string' || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(t)) throw new Error('refused');
    // It can also answer with the stored translation of some other, similar sentence. Only an exact match or its own machine
    // translation of this line is taken (an answer that does not say where it came from is taken as before).
    const ms = Array.isArray(j.matches) ? j.matches : [], mt = ms.find((x) => x && x['created-by'] === 'MT!' && typeof x.translation === 'string');
    let use = t; if (+j.responseData.match < 0.99 && !(mt && mt.translation === t)) { if (!mt) return null; use = mt.translation; }
    const ta = document.createElement('textarea'); ta.innerHTML = use;   // it writes ' and " as &#39; and &quot;
    return trTake(s, ta.value, lang);
  })]
];
const trOff = {};   // a service that has just refused is left alone for a minute
/* fetches every line of these texts that is not remembered yet. A line no service answers stays unknown. */
async function trLearn(texts, lang) {
  const epoch = trEpoch; let need = trMissing(texts, lang);
  // the lines of these texts that are remembered already count as fresh, so the clear-out cannot take them while this job runs
  if (need.length) texts.forEach((t) => trLines(t).forEach((l) => { const k = lang + '|' + l.trim(), v = trMem.get(k); if (v !== undefined) { trMem.delete(k); trMem.set(k, v); } }));
  for (const [id, run] of TR_SERVICES) {
    if (!need.length) break;
    if ((trOff[id] || 0) > Date.now()) continue;
    const out = need.map(() => null);
    try { await run(need, lang, out); } catch (e) { trOff[id] = Date.now() + TR_REST; }
    if (epoch !== trEpoch) return;
    out.forEach((t, i) => { if (t != null) trRemember(lang, need[i], t); });
    need = need.filter((_, i) => out[i] == null);
  }
}
/* a diet as its parts: [where it goes, the English text, the veg tag]. The meals are numbered 0 to 4. */
const dietParts = (en) => [['morning', String(en.morning || ''), ''], ['night', String(en.night || ''), ''], ['notes', String(en.notes || ''), '']].concat(en.meals.map((m, i) => [i, untag(m), tagOf(m)]));
const partOf = (o, k) => (typeof k === 'number' ? untag((o.meals || [])[k]) : String(o[k] || ''));
/* After a diet is saved: its Hindi, Bengali and Tamil versions.
   `was` is the diet as it stood before the save, when there was one. A part whose English did not change keeps the translation it had,
   so a translation the team corrected by hand survives; everything else is translated again. A part no service could translate is
   left empty, and the client's own app translates it when they open the diet. */
const trRun = {};   // per diet: its newest save. An older run that finishes late writes nothing.
const trShape = (o) => JSON.stringify([o.morning || '', o.night || '', o.notes || ''].concat([0, 1, 2, 3, 4].map((i) => (o.meals || [])[i] || '')));
async function translateDiet(id, en, was) {
  const run = trRun[id] = (trRun[id] || 0) + 1, mine = () => trRun[id] === run && isStaff();
  const wasEn = was ? dietIn(was, 'en') : null, same = (a, b) => a.trim() === b.trim(), parts = dietParts(en).filter((p) => p[1].trim());
  // the diet as it stands in the database: null when it has been deleted, undefined when it could not be read
  const read = () => S.sb.from('diets').select('meals,notes,morning,night,i18n').eq('id', id).maybeSingle().then((x) => (x.error ? undefined : x.data), () => undefined);
  const shape = trShape(en), base = await read();   // as this save left it
  if (!mine() || base === null) return;
  // Not the text this device has just saved: another device saved the same diet in between, and writes its own translations.
  if (base && trShape(base) !== shape) { reportError('translateDiet: the diet read back is not the one just saved (' + trShape(base).length + ' against ' + shape.length + ' characters)', 'tr'); return; }
  let open = 0, wrote = 0;
  for (const lang of TR_LANGS) {
    const old = (was && was.i18n && was.i18n[lang]) || {};
    const kept = parts.map((p) => (wasEn && same(p[1], partOf(wasEn, p[0])) ? partOf(old, p[0]).trim() : ''));
    await trLearn(parts.filter((p, i) => !kept[i]).map((p) => p[1]), lang);
    if (!mine()) return;
    const t = { morning: '', night: '', notes: '', meals: ['', '', '', '', ''] };
    parts.forEach(([k, text, tag], i) => { const v = kept[i] || trText(text, lang); if (!v) open++; if (typeof k === 'number') t.meals[k] = withTag(tag, v); else t[k] = v; });
    // Looked at again just before each write. Deleted, or saved with other words from another device while this was translating:
    // these translations belong to text that is no longer there, and that other save writes its own.
    const row = await read();
    if (!mine() || row === null || (row && trShape(row) !== shape)) return;
    if (trShape(t) === trShape(((row && row.i18n) || {})[lang] || {})) continue;   // already saved exactly like this
    const r = await S.sb.rpc('save_diet_translation', { p_id: id, p_lang: lang, p_morning: t.morning || null, p_meals: t.meals, p_night: t.night || null, p_notes: t.notes || null }).then((x) => x, () => ({ error: true }));
    if (!mine()) return;
    if (r.error) open++; else wrote++;
  }
  if (open) toast('Diet saved. Translation not finished: the client’s app will finish it when they open the diet.');
  else if (wrote) toast('Diet saved and translated: Hindi, Bengali, Tamil');
}
/* The client's own device translates whatever the saved translation does not cover.
   Returns the name of the note to show under the language picker: 'trBusy', 'trFail' or ''. */
const TR_AGAIN = 4;
let trJob = null, trTried = '', trTriedAt = 0, trAgainT = null, trAgainN = 0, trAgainFor = '';
/* a fresh start: the next look at the diet is a new try */
function trFresh() { trTried = ''; trAgainN = 0; trAgainFor = ''; clearTimeout(trAgainT); trAgainT = null; }
/* After a try that came to nothing: one more by itself once the services have rested, while the client is looking at the app.
   At most TR_AGAIN of them for the same lines; after that it waits for the client to do something. */
function trAgain(sig) {
  clearTimeout(trAgainT); trAgainT = null;
  if (sig !== trAgainFor) { trAgainFor = sig; trAgainN = 0; }
  if (trAgainN >= TR_AGAIN) return;
  const at = Math.max(trTriedAt + TR_REST, ...TR_SERVICES.map((x) => trOff[x[0]] || 0));
  trAgainT = setTimeout(() => { trAgainT = null; if (S.role === 'client' && S.me && !$('#app').hidden && document.visibilityState === 'visible') { trAgainN++; renderClientDiet(); } }, Math.max(0, at - Date.now()) + 250);
}
function liveTranslate(diets, lang) {
  const texts = [].concat(...diets.filter(Boolean).map((d) => { const en = dietIn(d, 'en'), tr = (d.i18n && d.i18n[lang]) || {}; return dietParts(en).filter((p) => !partOf(tr, p[0]).trim()).map((p) => p[1]); }));
  const need = trMissing(texts, lang); if (!need.length) { clearTimeout(trAgainT); trAgainT = null; return ''; }
  if (trJob) return 'trBusy';
  const sig = lang + '|' + need.join('\n'), now = Date.now();
  // just tried and nothing came of it, or every service has just refused and is being left alone (that is not counted as a try)
  if ((sig === trTried && now - trTriedAt < TR_REST) || TR_SERVICES.every((x) => (trOff[x[0]] || 0) > now)) { trAgain(sig); return 'trFail'; }
  trTried = sig; trTriedAt = now;
  trJob = trLearn(texts, lang).then(() => {}, () => {}).then(() => { trJob = null; if (S.role === 'client' && S.me && !$('#app').hidden) renderClientDiet(); });
  return 'trBusy';
}
/* the team's box for reading a saved translation and correcting it by hand */
const TR_BOX = (k) => (typeof k === 'number' ? '#tr-m' + k : { morning: '#tr-am', night: '#tr-pm', notes: '#tr-notes' }[k]);
// trDietId: the diet the box is for. trSrc: that diet as read from the database when the box was opened (its English is the hint in each box,
// and a translation is only saved while the English is still that). trShown: set once the boxes hold that diet's text.
let trDietId = null, trI18n = {}, trSrc = null, trShown = null;
const trGoing = {};   // per diet: the automatic translation still on its way after a save
const TR_EMPTY = { meals: ['', '', '', '', ''] }, TR_LOADING = 'Still loading this diet. Try again in a moment.';
const trAsk = (m) => { $('#tr-err').textContent = m || 'Press Translate under a diet first.'; $('#tr-err').hidden = false; };
const trFor = (text) => { const el = $('#tr-for'); if (el) el.textContent = text; };   // a page kept from before v29 has no such line
function trClose() { trDietId = null; trShown = null; trSrc = null; trI18n = {}; $('#tr-box').open = false; $('#tr-err').hidden = true; trFor(''); }
function trFill() {
  const lang = $('#tr-lang').value, v = trI18n[lang] || {}, ph = dietIn(trSrc || TR_EMPTY, 'en');
  dietParts(ph).forEach(([k]) => { const el = $(TR_BOX(k)); el.value = (typeof k === 'number' ? (v.meals || [])[k] : v[k]) || ''; el.placeholder = (typeof k === 'number' ? ph.meals[k] : ph[k]) || ''; });
}
async function openTranslate(id) {
  trClose(); trDietId = id;   // shut while it loads: nothing of another diet stays within reach of Save
  // the diet has just been saved and is still being translated: the box opens when that is done, so it shows what was saved
  if (trGoing[id]) { toast('Still translating this diet. The box opens in a moment.'); await Promise.race([trGoing[id].catch(() => {}), new Promise((r) => setTimeout(r, 20000))]); if (trDietId !== id) return; }
  const r = await S.sb.from('diets').select('client_id,start_date,meals,notes,morning,night,i18n').eq('id', id).maybeSingle();
  if (trDietId !== id) return;   // another diet was opened meanwhile
  if (r.error) { trClose(); return toast(friendly(r.error)); }
  if (!r.data) { trClose(); refreshStaff(); return toast('That diet is no longer there.'); }
  const d = r.data, c = S.clients.find((x) => x.id === d.client_id);
  trSrc = d; trI18n = d.i18n || {};
  trFor('Diet for ' + (c ? c.name : 'this client') + ', ' + fmtDay(dietDay1(d)) + ' to ' + fmtDay(addDays(dietDay1(d), 3)));
  $('#tr-err').hidden = true; $('#tr-box').open = true; trFill(); trShown = id;
  $('#tr-box').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
$('#tr-lang').addEventListener('change', trFill);
$('#tr-auto').addEventListener('click', async () => {
  const lang = $('#tr-lang').value, id = trDietId, b = $('#tr-auto');
  if (!isStaff()) return; if (!id) return trAsk(); if (trShown !== id) return trAsk(TR_LOADING);
  const parts = dietParts(dietIn(trSrc, 'en')).filter((p) => p[1].trim());
  b.disabled = true; b.textContent = 'Translating…';
  await trLearn(parts.map((p) => p[1]), lang);
  b.disabled = false; b.textContent = 'Translate from English';
  if (trDietId !== id || $('#tr-lang').value !== lang) return;   // another diet or language was opened meanwhile
  let done = 0;
  parts.forEach(([k, text, tag]) => { const t = trText(text, lang); if (t) { $(TR_BOX(k)).value = withTag(tag, t); done++; } });
  $('#tr-err').hidden = true;
  toast(done === parts.length ? 'Filled in. Check it, then save.' : done ? 'Some parts could not be translated just now. The rest is filled in.' : 'Translation is not available right now.');
});
$('#tr-form').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!isStaff()) return;
  const id = trDietId, lang = $('#tr-lang').value, b = $('#tr-go'), src = trSrc, had = trI18n[lang] || {};
  if (!id) return trAsk(); if (trShown !== id) return trAsk(TR_LOADING);
  // a meal box holding only its Veg / Non-veg label is an empty one
  const t = { morning: $('#tr-am').value.trim(), meals: MEALS.map((_, i) => { const v = $('#tr-m' + i).value.trim(); return withTag(tagOf(v), untag(v)); }), night: $('#tr-pm').value.trim(), notes: $('#tr-notes').value.trim() };
  b.disabled = true; b.innerHTML = '<span class="spin"></span> Saving…';
  // Looked at again first: a translation is saved only for the English it was written for, and never over a newer one from elsewhere.
  const now = await S.sb.from('diets').select('meals,notes,morning,night,i18n').eq('id', id).maybeSingle().then((x) => (x.error ? undefined : x.data), () => undefined);
  const stale = now === null ? 'This diet was deleted, so nothing was saved.'
    : now && trShape(now) !== trShape(src) ? 'The English text of this diet was changed after you opened it here, so nothing was saved. Press Translate under the diet to load the new text.'
    : now && trShape((now.i18n || {})[lang] || {}) !== trShape(had) ? 'A newer translation of this diet was saved after you opened it here, so nothing was saved. Press Translate under the diet to see it.' : '';
  if (stale) { b.disabled = false; b.textContent = 'Save translation'; if (trDietId === id) trAsk(stale); return; }
  trRun[id] = (trRun[id] || 0) + 1;   // a hand-written translation is never overwritten by an automatic one still on its way
  const r = await S.sb.rpc('save_diet_translation', { p_id: id, p_lang: lang, p_morning: t.morning || null, p_meals: t.meals, p_night: t.night || null, p_notes: t.notes || null });
  b.disabled = false; b.textContent = 'Save translation';
  if (r.error) { if (trDietId === id) { $('#tr-err').textContent = friendly(r.error); $('#tr-err').hidden = false; } return; }
  if (trDietId === id) { $('#tr-err').hidden = true; trI18n[lang] = t; }
  await refreshStaff(); toast('Translation saved');
});
// the client's links (set in config.js): the shop and the website, each tea on Amazon, then the social pages.
// Each tea: [its name, the config key of its Amazon page, the config key of its "ask about it" page]
const TEAS = [['Staying Slim Cinnamon', 'amazon', 'amazonhelp'], ['Staying Clean Fennel', 'amazon2', 'amazon2help'], ['Staying Calm Chamomile', 'chamomile', 'chamomilehelp']];
const SOCIALS = [['instagram', 'Instagram'], ['youtube', 'YouTube'], ['linkedin', 'LinkedIn'], ['facebook', 'Facebook']];
let linksHtml = null;
function renderClientLinks() {
  const K = CFG.links || {}, L = LBL[curLang()], box = $('#c-links');
  const a = (cls, url, inner, name) => '<a class="' + cls + '" href="' + esc(url) + '" target="_blank" rel="noopener"' + (name ? ' aria-label="' + esc(name) + '"' : '') + '>' + inner + '</a>';
  // a tea's link is written out in full where there is room; on a phone it is one short word beside the tea's name
  const tea = (url, full, short) => a('ghost', url, '<span class="lk-l">' + esc(full) + '</span><span class="lk-s">' + esc(short) + '</span>', full);
  const shop = (K.shop ? a('btn', K.shop, esc(L.shop)) : '') + (K.website ? a('ghost', K.website, esc(L.web)) : '');
  const teas = TEAS.filter((t) => K[t[1]] || K[t[2]]).map((t) => '<li><span class="lk-name">' + esc(t[0]) + '</span><span class="lk-acts">'
    + (K[t[1]] ? tea(K[t[1]], L.onAmazon(t[0]), 'Amazon') : '') + (K[t[2]] ? tea(K[t[2]], L.askAbout(t[0]), L.ask) : '') + '</span></li>').join('');
  const soc = SOCIALS.filter((s) => K[s[0]]).map((s) => a('ghost', K[s[0]], s[1])).join('');
  const html = (shop ? '<div class="lk-shop">' + shop + '</div>' : '') + (teas ? '<ul class="lk-teas" role="list">' + teas + '</ul>' : '')
    + (soc ? '<div class="lk-follow"><span class="eyebrow">' + esc(L.follow) + '</span><div class="lk-soc">' + soc + '</div></div>' : '');
  if (linksHtml !== html) { box.innerHTML = html; linksHtml = html; }   // left alone when nothing changed, so a link keeps its focus
  box.classList.toggle('lk-split', !!(teas && (shop || soc)));
  box.hidden = !html;
}
function langOpts(lg) { return [['en', 'English'], ['hi', 'हिन्दी'], ['bn', 'বাংলা'], ['ta', 'தமிழ்']].map((x) => '<option value="' + x[0] + '"' + (x[0] === lg ? ' selected' : '') + '>' + x[1] + '</option>').join(''); }
document.addEventListener('change', (e) => {
  if (!e.target.matches || !e.target.matches('.lang-pick')) return;
  S.lang = e.target.value; lsSet('sf-lang', S.lang); trFresh(); renderClient();   // picking a language is a fresh try at translating
});
function renderClientHealth() {
  const c = S.me, ok = !!c.health_consent_at;
  $('#hs-consent').hidden = ok; $('#hs-body').hidden = !ok; $('#bt-toggle').hidden = !ok;
  if (!ok) return;
  const tl = S.tests[S.tests.length - 1];
  $('#bt-h').textContent = tl ? 'Report from ' + fmtDay(tl.d) : 'No reports yet';
  $('#bt-view').innerHTML = testsHtml(S.tests, S.reportUrls);
}
// the client's detox menu: text, a file, or both (the team writes it in the Diet tab)
function detoxBlock() {
  const z = S.detoxMine; if (!z || (!z.body && !z.file_path)) return '';
  return '<div class="detox-block"><span class="eyebrow">' + qIco('leaf') + 'Detox menu</span>' + (z.body ? '<p class="detox-text">' + esc(z.body) + '</p>' : '')
    + (z.file_path ? '<a class="ghost" href="' + esc(S.detoxUrl || '#') + '" target="_blank" rel="noopener">Open ' + esc(z.file_name || 'the detox file') + '</a>' : '') + '</div>';
}
// Diet text in the language the client picked. A translation the team has not written yet falls back to English.
const LANGS = ['en', 'hi', 'bn', 'ta'];
const LBL = {
  en: { morning: 'Morning', night: 'Night', note: 'Note', meals: MEALS, share: 'Share diet', shop: 'Shop Our Teas', follow: 'Follow us', web: 'Website', copied: 'Diet copied to clipboard', lang: 'Language', ask: 'Ask', onAmazon: (n) => n + ' on Amazon', askAbout: (n) => 'Ask about ' + n, trBusy: 'Translating…', trFail: 'Some parts could not be translated right now and are shown in English.' },
  hi: { morning: 'सुबह', night: 'रात', note: 'नोट', meals: ['नाश्ता', 'मिड मील', 'दोपहर का खाना', 'स्नैक', 'रात का खाना'], share: 'डाइट शेयर करें', shop: 'हमारी चाय खरीदें', follow: 'हमें फॉलो करें', web: 'वेबसाइट', copied: 'डाइट कॉपी हो गई', lang: 'भाषा', ask: 'पूछें', onAmazon: (n) => 'Amazon पर ' + n, askAbout: (n) => n + ' के बारे में पूछें', trBusy: 'अनुवाद हो रहा है…', trFail: 'अभी कुछ हिस्सों का अनुवाद नहीं हो सका, वे अंग्रेज़ी में दिख रहे हैं।' },
  bn: { morning: 'সকাল', night: 'রাত', note: 'নোট', meals: ['সকালের খাবার', 'মিড মিল', 'দুপুরের খাবার', 'স্ন্যাক', 'রাতের খাবার'], share: 'ডায়েট শেয়ার করুন', shop: 'আমাদের চা কিনুন', follow: 'আমাদের ফলো করুন', web: 'ওয়েবসাইট', copied: 'ডায়েট কপি হয়েছে', lang: 'ভাষা', ask: 'জিজ্ঞাসা', onAmazon: (n) => 'Amazon-এ ' + n, askAbout: (n) => n + ' সম্পর্কে জিজ্ঞাসা করুন', trBusy: 'অনুবাদ হচ্ছে…', trFail: 'এখন কিছু অংশ অনুবাদ করা যায়নি, সেগুলি ইংরেজিতে দেখানো হচ্ছে।' },
  ta: { morning: 'காலை', night: 'இரவு', note: 'குறிப்பு', meals: ['காலை உணவு', 'இடைவேளை உணவு', 'மதிய உணவு', 'சிற்றுண்டி', 'இரவு உணவு'], share: 'உணவுத் திட்டத்தைப் பகிர்', shop: 'எங்கள் தேநீரை வாங்குங்கள்', follow: 'எங்களைப் பின்தொடருங்கள்', web: 'இணையதளம்', copied: 'நகல் எடுக்கப்பட்டது', lang: 'மொழி', ask: 'கேளுங்கள்', onAmazon: (n) => 'Amazon-இல் ' + n, askAbout: (n) => n + ' பற்றி கேளுங்கள்', trBusy: 'மொழிபெயர்க்கப்படுகிறது…', trFail: 'இப்போது சில பகுதிகளை மொழிபெயர்க்க முடியவில்லை; அவை ஆங்கிலத்தில் காட்டப்படுகின்றன.' },
};
const curLang = () => { const l = S.lang || lsGet('sf-lang'); return LANGS.includes(l) ? l : 'en'; };
// the diet as it is read: { morning, meals[5], night, notes }.
// In another language each part is the translation saved with the diet; a part without one is translated by this device, line by line.
function dietIn(diet, lang) {
  const m = dietMeals(diet);
  if (lang === 'en') return { morning: diet.morning, night: diet.night, notes: diet.notes, meals: m.slice() };
  const tr = (diet.i18n && diet.i18n[lang]) || {}, tm = tr.meals || [], live = (t) => (t ? trShow(t, lang) : t);
  return { morning: tr.morning || live(diet.morning), night: tr.night || live(diet.night), notes: tr.notes || live(diet.notes),
    // a saved meal counts only when it has text; the Veg / Non-veg label is the English one's
    meals: m.map((x, i) => (untag(tm[i]).trim() ? withTag(tagOf(x) || tagOf(tm[i]), untag(tm[i])) : x ? withTag(tagOf(x), live(untag(x))) : x)) };
}
// a meal can carry an optional "[Veg]" or "[Non-veg]" tag in front of its text
const TAG_RE = /^\[(Veg|Non-veg)\]\s*/;
const tagOf = (t) => { const m = String(t || '').match(TAG_RE); return m ? m[1] : ''; };
const untag = (t) => String(t || '').replace(TAG_RE, '');
const withTag = (tag, t) => (tag && String(t || '').trim() ? '[' + tag + '] ' + String(t).trim() : String(t || '').trim());
const tagBadge = (t) => { const g = tagOf(t); return g ? '<span class="veg-tag ' + (g === 'Veg' ? 'veg' : 'nonveg') + '">' + g + '</span>' : ''; };
function dietHtml(diet, w, lang) {
  const L = LBL[lang || 'en'], d = dietIn(diet, lang || 'en'), row = (name, text) => (text && String(text).trim() ? '<div class="diet-row" style="grid-template-columns:' + w + 'px minmax(0,1fr)"><span class="eyebrow" style="padding-top:3px">' + name + '</span><span style="white-space:pre-line">' + tagBadge(text) + esc(untag(text)) + '</span></div>' : '');
  return row(L.morning, d.morning) + L.meals.map((name, i) => row(name, d.meals[i])).join('') + row(L.night, d.night)
    + (d.notes ? '<div class="notice" style="margin-top:12px"><strong>' + L.note + ':</strong> <span style="white-space:pre-line">' + esc(d.notes) + '</span></div>' : '');
}
// plain text for WhatsApp, Messages or any app (the Web Share API)
function dietText(diet, lang) {
  const L = LBL[lang || 'en'], d = dietIn(diet, lang || 'en'), line = (name, t) => (t && String(t).trim() ? name + ': ' + String(t).trim() : '');
  return [COACH + ' · ' + fmtDay(dietDay1(diet)) + ' – ' + fmtDay(addDays(dietDay1(diet), 3)), line(L.morning, d.morning)]
    .concat(L.meals.map((name, i) => line(name, d.meals[i])), [line(L.night, d.night), d.notes ? L.note + ': ' + d.notes : ''])
    .filter(Boolean).join('\n');
}
async function shareDiet(diet, lang) {
  const text = dietText(diet, lang), L = LBL[lang || 'en'];
  try {
    if (navigator.share) { await navigator.share({ title: COACH + ' · diet', text }); return; }
    await navigator.clipboard.writeText(text); toast(L.copied);
  } catch (e) { if (e && e.name !== 'AbortError') toast('Could not share. Try again.'); }
}
function renderClientMsgs() {
  if (!S.me) return;
  const fam = S.threads.filter((t) => t.kind === 'family');
  const opts = [{ id: S.dmId, label: COACH }, { id: S.asstId, label: 'Assistant' }].concat(fam.map((t) => ({ id: t.id, label: t.title + ' · family' })));
  const th = S.threads.find((t) => t.id === S.openThread);
  if (th && S.ctab === 'chat' && document.visibilityState === 'visible' && S.seen[th.id] !== th.last_at) { S.seen[th.id] = th.last_at; saveSeen(); }
  const fresh = (id) => { const t = S.threads.find((x) => x.id === id); return !!t && id !== S.openThread && isUnread(t); };
  $('#c-threads').innerHTML = opts.map((o) => '<button class="chip" type="button" data-thread="' + esc(o.id) + '" aria-pressed="' + (o.id === S.openThread) + '">' + esc(o.label) + (fresh(o.id) ? '<span class="dot-new" style="margin-left:8px"></span>' : '') + '</button>').join('');
  const asst = S.openThread === S.asstId;
  $('#ms-h').textContent = th && th.kind === 'family' ? th.title : asst ? 'Chat with the assistant' : 'Chat with ' + COACH;
  paintThread('#c-thread', S.openThread, 'No messages yet. Say hello to ' + (asst ? 'the assistant' : COACH) + '.');
  paintUnread();
}
$('#hs-agree').addEventListener('click', () => queue(async () => { fixErr(await S.sb.rpc('give_health_consent')); await loadClient(); renderClient(); toast('Blood test tracking is on'); }));
$('#bt-toggle').addEventListener('click', (e) => { const f = $('#bt-form'); f.hidden = !f.hidden; e.currentTarget.setAttribute('aria-expanded', String(!f.hidden)); e.currentTarget.textContent = f.hidden ? 'Add a result' : 'Cancel'; if (!f.hidden) { $('#bt-d').value = TODAY; $('#bt-d').max = TODAY; $('#bt-a').focus(); } });
$('#bt-file').addEventListener('change', (e) => { const f = e.target.files[0]; $('#bt-file-l').textContent = f ? f.name.slice(0, 22) : 'Attach report'; });
$('#bt-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const err = $('#bt-err'), val = (id) => { const v = $(id).value.trim(); return v ? +v : null; };
  const d = $('#bt-d').value || TODAY, row = { hba1c: val('#bt-a'), ldl: val('#bt-l'), hdl: val('#bt-hd'), tg: val('#bt-t') }, file = $('#bt-file').files[0];
  const fail = (m) => { err.textContent = m; err.hidden = false; };
  if (Object.values(row).every((v) => v == null)) return fail('Enter at least one result from your report.');
  if (d > TODAY) return fail('The test date can’t be in the future.');
  if (row.hba1c != null && !(row.hba1c >= 3 && row.hba1c <= 20)) return fail('HbA1c is usually between 4 and 14%. Check the number.');
  if (row.ldl != null && !(row.ldl >= 10 && row.ldl <= 500)) return fail('LDL should be between 10 and 500 mg/dL.');
  if (row.hdl != null && !(row.hdl >= 5 && row.hdl <= 200)) return fail('HDL should be between 5 and 200 mg/dL.');
  if (row.tg != null && !(row.tg >= 10 && row.tg <= 2000)) return fail('Triglycerides should be between 10 and 2000 mg/dL.');
  if (file && file.size > 10 * 1024 * 1024) return fail('That file is over 10 MB. Try a photo of the report instead.');
  if (file && !/^(image\/(jpeg|png|webp|heic)|application\/pdf)$/.test(file.type)) return fail('Attach a photo (JPG or PNG) or a PDF.');
  err.hidden = true;
  queue(async () => {
    let path = null;
    if (file) { path = S.me.id + '/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + '-' + file.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-60); fixErr(await S.sb.storage.from('reports').upload(path, file, { contentType: file.type })); }
    const r = fixErr(await S.sb.rpc('add_blood_test', { p_d: d, p_hba1c: row.hba1c, p_ldl: row.ldl, p_hdl: row.hdl, p_tg: row.tg, p_file: path }));
    $('#bt-form').reset(); $('#bt-file-l').textContent = 'Attach report'; $('#bt-form').hidden = true; $('#bt-toggle').textContent = 'Add a result'; $('#bt-toggle').setAttribute('aria-expanded', 'false');
    await loadClient(); renderClient();
    if (r.data && r.data.gained) reward(r.data, 'Blood test saved'); else toast('Blood test saved');
  });
});
$('#c-comp').addEventListener('submit', (e) => {
  e.preventDefault(); const v = $('#c-comp-in').value.trim(); if (!v || !S.openThread) return;
  $('#c-comp-in').value = '';
  queue(async () => { fixErr(await S.sb.rpc('send_message', { p_thread: S.openThread, p_body: v })); await loadMsgs(S.openThread); await loadThreads(); renderClientMsgs(); });
});

/* ================================================================== */
/*  COACH + ASSISTANT                                                  */
/* ================================================================== */
async function loadStaff() {
  const since = addDays(TODAY, -120);
  const dcols = 'id,client_id,start_date,meals,notes,morning,night,created_at';
  const [c, p, w, d, dt, t, us, nt] = await Promise.all([
    S.sb.from('clients').select('*').order('name'),
    S.sb.from('profiles').select('id,username,role,display_name,must_change_pw'),
    allRows(() => S.sb.from('weights').select('client_id,d,kg,at').gte('d', since).order('d').order('client_id')),
    S.sb.from('day_logs').select('*').eq('d', TODAY),
    allRows(() => S.sb.from('diets_recent').select(dcols).order('start_date').order('id'))
      .catch(() => allRows(() => S.sb.from('diets').select(dcols).gte('start_date', addDays(TODAY, -45)).order('start_date').order('id'))),
    allRows(() => S.sb.from('blood_tests').select('*').order('d').order('id')),
    S.sb.rpc('app_usage').then((r) => r, () => ({ error: true })),
    S.sb.from('client_notes').select('client_id,body,updated_at,updated_by'),
    loadComments(), loadThreads()
  ]);
  if (us && !us.error && us.data) S.usage = us.data;
  await loadMealOpts();
  [c, p, w, d, dt, t].forEach(fixErr);
  S.clients = c.data || []; S.profiles = {}; S.allWeights = {}; S.days = {}; S.diets = {}; S.allTests = {};
  (p.data || []).forEach((x) => { S.profiles[x.id] = x; });
  (w.data || []).forEach((x) => { (S.allWeights[x.client_id] = S.allWeights[x.client_id] || []).push({ d: x.d, v: num(x.kg), at: x.at }); });
  (d.data || []).forEach((x) => { S.days[x.client_id] = x; });
  (dt.data || []).forEach((x) => { (S.diets[x.client_id] = S.diets[x.client_id] || []).push(x); });
  (t.data || []).forEach((x) => { (S.allTests[x.client_id] = S.allTests[x.client_id] || []).push(x); });
  { const dz = await S.sb.from('detox_menus').select('client_id,body,file_path,file_name,updated_at'); S.detox = {}; (dz.data || []).forEach((x) => { S.detox[x.client_id] = x; }); }
  if (!nt.error) { S.notes = {}; (nt.data || []).forEach((x) => { S.notes[x.client_id] = x; }); }
  if (!S.threads.some((x) => x.kind === 'team')) { const r = await S.sb.rpc('ensure_team'); if (!r.error) await loadThreads(); }
  const mine = inboxThreads();
  if (!S.kThread || !mine.find((x) => x.id === S.kThread)) { const wt = mine.find(needsMe) || mine.find((x) => x.kind !== 'team') || mine[0]; S.kThread = wt ? wt.id : null; }
  await loadMsgs(S.kThread);
}
let staffBusy = false;
async function refreshStaff() {
  if (staffBusy) return; staffBusy = true;
  try { await loadStaff(); renderStaff(); if (S.drawer) renderDrawer(); return true; } catch (e) { toast(friendly(e)); reportError('loadStaff: ' + ((e && e.message) || e), 'load'); return false; } finally { staffBusy = false; }
}
const wsOf = (c) => S.allWeights[c.id] || [];
const profOf = (c) => S.profiles[c.user_id] || {};
/* the coach's own inbox is her chats and family groups; she can also look at the assistant's chats */
const inboxKinds = () => (isCoach() ? (S.ibox === 'asst' ? ['asst'] : ['team', 'dm', 'family']) : ['team', 'asst', 'family']);
const inboxThreads = () => S.threads.filter((t) => inboxKinds().indexOf(t.kind) > -1).sort((a, b) => (b.kind === 'team') - (a.kind === 'team'));
/* a client chat needs the team when the client spoke last; the team chat needs me when the other person spoke last */
const needsMe = (t) => (t.kind === 'team' ? !!t.last_sender && t.last_sender !== S.session.user.id : !t.last_from_staff);
const waitingThreads = () => S.threads.filter((t) => needsMe(t) && (!isCoach() || t.kind !== 'asst'));
const teamThread = () => S.threads.find((t) => t.kind === 'team');
/* who is on the other side of the team chat: the assistant for the coach, the coach for the assistant */
const teamName = () => { const other = Object.values(S.profiles).filter((p) => p.role === (isCoach() ? 'assistant' : 'coach')); return other.length === 1 ? other[0].display_name : isCoach() ? (other.length ? 'Assistants' : 'Assistant') : COACH; };
const threadName = (t) => (t.kind === 'team' ? teamName() : t.kind === 'family' ? t.title : ((S.clients.find((c) => c.id === t.client_id) || {}).name || t.title));
/* Day 1 of a diet is the start date the team picked, exactly as saved (it no longer moves to the day after it was sent) */
const dietDay1 = (d) => d.start_date;
/* out of a client's diets: the one being followed today, and the next one already sent */
const dietsOf = (list) => {
  const ds = (list || []).slice().sort((a, b) => (dietDay1(a) + (a.created_at || '')).localeCompare(dietDay1(b) + (b.created_at || ''))), up = ds.filter((x) => dietDay1(x) > TODAY);
  return { cur: ds.filter((x) => dietDay1(x) <= TODAY).pop() || null, next: up.filter((x) => dietDay1(x) === dietDay1(up[0])).pop() || null };
};
const curDiet = (c) => dietsOf(S.diets[c.id]).cur;
const nextDiet = (c) => dietsOf(S.diets[c.id]).next;
const dietDay = (dt) => diffDays(dietDay1(dt), TODAY) + 1;
const startsTxt = (dt) => (dietDay1(dt) === addDays(TODAY, 1) ? 'tomorrow' : fmtDay(dietDay1(dt)));
const tmin = (t) => { const m = /^(\d+):(\d+)\s*(AM|PM)$/i.exec(String(t || '').trim()); if (!m) return -1; let h = +m[1] % 12; if (/pm/i.test(m[3])) h += 12; return h * 60 + +m[2]; };
const isoSeen = new Map();
const isoDay = (iso) => { let v = isoSeen.get(iso); if (!v) { if (isoSeen.size > 5000) isoSeen.clear(); v = new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); isoSeen.set(iso, v); } return v; };
const isoMin = (iso) => { const x = new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }); return +x.slice(0, 2) * 60 + +x.slice(3, 5); };
const minLabel = (m) => (m < 0 ? 'TODAY' : ((Math.floor(m / 60) + 11) % 12 + 1) + ':' + pad(m % 60) + (m < 720 ? ' AM' : ' PM'));
async function coachUpdate(id, patch, msg) {
  if (!isStaff()) return false;
  const { data, error } = await S.sb.from('clients').update(patch).eq('id', id).select('id');
  if (error || !data || !data.length) { toast(error ? friendly(error) : 'That change didn’t save. Try again.'); return false; }
  if (msg) toast(msg); await refreshStaff(); return true;
}

function staffTabs() {
  const t = [['today', isCoach() ? 'Today' : 'Follow-ups'], ['weighins', 'Weigh-ins'], ['clients', 'Clients'], ['messages', 'Messages'], ['plans', 'Renewals & detox']];
  if (isStaff()) t.splice(4, 0, ['diet', 'Diet plans']);
  return t;
}
function setTab(id) {
  if (!staffTabs().some((t) => t[0] === id)) id = 'today';
  const moved = S.tab !== id; S.tab = id; lsSet('sf-tab-' + S.role, id); document.body.dataset.stab = id;
  ['today', 'weighins', 'clients', 'messages', 'diet', 'plans'].forEach((k) => { $('#p-' + k).hidden = k !== id; });
  if (moved) window.scrollTo({ top: 0 });
  if (moved && id !== 'messages' && S.kOpen) { S.kOpen = false; navKill('thread'); }
  if (id === 'today') navKill('tab'); else navPush('tab', () => setTab('today'));
  document.querySelectorAll('#stabs .stab').forEach((b) => { const on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  document.querySelectorAll('#sbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === id));
  if (id === 'messages') { const th = $('#k-thread'); th.scrollTop = th.scrollHeight; }
}

function renderStaff() {
  const cs = S.clients, n = cs.length, hr = istHour();
  const logged = cs.filter((c) => c.last_log_date === TODAY).length, waiting = waitingThreads().length, tasks = buildTasks();
  $('#k-eyebrow').textContent = fmtDay(TODAY) + ' · ' + (isCoach() ? 'Coach' : 'Assistant');
  $('#k-h1').textContent = (hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening') + ', ' + first(S.profile.display_name) + '.';
  $('#k-line').textContent = !n ? 'No clients yet. Open Clients and tap Add client to create the first login.'
    : (tasks.length ? tasks.length + ' thing' + (tasks.length > 1 ? 's' : '') + ' need' + (tasks.length > 1 ? '' : 's') + ' attention today. ' : 'Nothing needs attention right now. ') + logged + ' of ' + n + ' clients have weighed in.';
  const avgLoss = n ? cs.reduce((a, c) => a + lossPctOf(c, wsOf(c)), 0) / n : 0;
  // every card is a button that opens its page: weigh-ins, messages, clients (sorted by loss for "avg lost")
  $('#kpis').innerHTML = [['clients', n, 'clients', '', 'data-tab="clients"'], ['weighins', logged + '/' + n, 'weighed in today', '', 'data-tab="weighins"'], ['messages', waiting, 'waiting for a reply', waiting ? 'warm' : '', 'data-tab="messages"'], ['loss', avgLoss.toFixed(1) + '%', 'avg lost since start', '', 'data-kpi-sort="loss"']]
    .map((k, i) => '<button class="kpi" type="button" ' + k[4] + ' aria-label="' + esc(k[2]) + ': ' + esc(String(k[1])) + '. Open"><span class="kpi-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path class="ic" d="' + [ICONS.users, ICONS.scale, ICONS.chat, ICONS.leaf][i] + '"/></svg></span><strong class="num ' + k[3] + '">' + k[1] + '</strong><span class="small muted">' + k[2] + '</span></button>').join('');
  const counts = { today: tasks.length, messages: waiting };
  $('#stabs').innerHTML = staffTabs().map((t) => '<button class="stab" type="button" role="tab" id="t-' + t[0] + '" aria-controls="p-' + t[0] + '" data-tab="' + t[0] + '">' + t[1] + (counts[t[0]] ? '<span class="cnt">' + counts[t[0]] + '</span>' : '') + '</button>').join('');
  const SB = { today: ['M3 11l9-7 9 7v9H3z', isCoach() ? 'Today' : 'Tasks'], weighins: [ICONS.scale, 'Weigh-ins'], clients: [ICONS.users, 'Clients'], messages: [ICONS.chat, 'Chat'], diet: [G.leaf, 'Diets'], plans: [ICONS.clock, 'Plans'] };
  $('#sbar').innerHTML = staffTabs().map((t) => '<button type="button" data-tab="' + t[0] + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="ic" d="' + SB[t[0]][0] + '"/></svg>' + SB[t[0]][1] + (counts[t[0]] ? '<span class="cnt">' + counts[t[0]] + '</span>' : '') + '</button>').join('');
  setTab(S.tab || 'today');
  renderTasks(tasks); renderCheckins(); renderQuick(); renderPhotos(); renderWeek(); renderActivity(); renderW7();
  renderClientsTable(); renderInbox(); renderGroupPeople();
  if (isStaff()) renderDiet();
  renderPlans(); paintUnread();
}
function renderQuick() {
  $('#k-quick').innerHTML = '<button class="btn" type="button" data-first-client="1">' + qIco('users') + 'Add client</button>'
    + '<button class="ghost" type="button" data-open-bc="1">' + qIco('chat') + 'Broadcast a message</button>'
    + (isStaff() ? '<button class="ghost" type="button" data-tab="diet">' + qIco('plate') + 'Write a diet</button>' : '<button class="ghost" type="button" data-tab="messages">' + qIco('chat') + 'Open inbox</button>')
    + (teamThread() ? '<button class="ghost" type="button" data-kth="' + esc(teamThread().id) + '" data-go="messages">' + qIco('chat') + 'Message ' + esc(isCoach() ? 'the assistant' : teamName()) + '</button>' : '');
}
/* every meal photo sent today, across all clients */
async function renderPhotos() {
  const items = []; S.clients.forEach((c) => (((S.days[c.id] || {}).photos) || []).forEach((ph) => items.push({ c, ph })));
  $('#ph-h').textContent = items.length ? items.length + ' photo' + (items.length > 1 ? 's' : '') + ' today' : 'Today’s photos';
  const box = $('#k-photos'), sig = items.map((x) => x.ph.path + pcOf(x.ph.path).length + (S.rx || []).filter((r) => r.path === x.ph.path).map((r) => r.author + r.kind).join('')).join();
  if (!items.length) { box.dataset.sig = ''; box.innerHTML = '<div class="empty" style="grid-column:1/-1">No meal photos yet today. They show up here as clients upload them.</div>'; return; }
  if (box.dataset.sig === sig) return;
  await loadPhotoUrls(items.map((x) => x.ph.path));
  box.dataset.sig = sig;
  box.innerHTML = items.slice().reverse().map((x) => photoFig(x.ph, x.c.name + ' · ' + x.ph.t, first(x.c.name) + ' · ' + x.ph.t)).join('');
}
function photoFig(ph, cap, label) {
  return S.photoUrls[ph.path] ? '<figure><button class="ph-btn" type="button" data-zoom="' + esc(ph.path) + '" data-cap="' + esc(cap) + '" aria-label="Open photo, ' + esc(cap) + '"><img loading="lazy" src="' + esc(S.photoUrls[ph.path]) + '" alt="Meal photo, ' + esc(cap) + '"></button><figcaption>' + esc(label + pcCount(ph.path)) + '</figcaption>' + rxBar(ph.path) + '</figure>' : '';
}
/* quick reactions on a meal photo: the team taps one (tap again to remove it); the client sees the ones given */
const RX = [['thumbs', '👍', 'Thumbs up'], ['heart', '❤️', 'Heart'], ['clap', '👏', 'Clap']];
function rxBar(path) {
  const list = (S.rx || []).filter((x) => x.path === path);
  const n = (k) => list.filter((x) => x.kind === k).length;
  if (isStaff()) {
    const mine = list.find((x) => x.author === S.session.user.id);
    return '<div class="rx" role="group" aria-label="React to this photo">' + RX.map(([k, e, lab]) => '<button class="rx-b" type="button" data-rx-path="' + esc(path) + '" data-rx-kind="' + k + '" aria-pressed="' + (!!mine && mine.kind === k) + '" aria-label="' + lab + (n(k) ? ', ' + n(k) : '') + '">' + e + (n(k) ? '<span>' + n(k) + '</span>' : '') + '</button>').join('') + '</div>';
  }
  const shown = RX.filter(([k]) => n(k));
  return shown.length ? '<div class="rx" aria-label="Reactions from ' + esc(COACH) + ' and the team">' + shown.map(([k, e]) => '<span class="rx-c">' + e + ' <span>' + n(k) + '</span></span>').join('') + '</div>' : '';
}
async function reactPhoto(btn) {
  if (!isStaff()) return;
  const bar = btn.closest('.rx'); if (bar) bar.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  const r = await S.sb.rpc('react_photo', { p_path: btn.dataset.rxPath, p_kind: btn.dataset.rxKind });
  if (r.error) toast(friendly(r.error));
  await loadComments();
  if (S.zoom) renderZoom();
  if (S.drawer) renderDrawer();
  renderStaff();
}
/* ---------- comments on meal photos ---------- */
const pcOf = (path) => (S.pcs || []).filter((x) => x.path === path);
const pcCount = (path) => { const n = pcOf(path).length; return n ? ' · ' + n + (n === 1 ? ' comment' : ' comments') : ''; };
const pcHtml = (x, canDel) => '<div class="pc"><div class="pc-h"><strong>' + esc(x.author_name) + '</strong><span class="small muted">' + msgTime(x.created_at) + '</span>' + (canDel ? '<button class="linkbtn" style="padding:0" type="button" data-pc-del="' + esc(x.id) + '">Delete</button>' : '') + '</div><span style="white-space:pre-line">' + esc(x.body) + '</span></div>';
async function loadComments() {
  const since = new Date(Date.now() - 14 * 864e5).toISOString();
  const [r, x] = await Promise.all([
    S.sb.from('photo_comments').select('id,client_id,path,author,author_name,body,created_at').gte('created_at', since).order('created_at'),
    S.sb.from('photo_reactions').select('path,author,kind').gte('created_at', since)
  ]);
  S.pcs = r.error ? (S.pcs || []) : (r.data || []);
  if (!x.error) S.rx = x.data || [];
}
function openZoom(path, cap) { S.zoom = { path, cap: cap || '' }; renderZoom(); navPush('zoom', closeZoom); }
function closeZoom() { S.zoom = null; const z = $('#zoom'); if (z) z.remove(); navKill('zoom'); }
/* the photo opened large, with the team's comments; the team can add one */
function renderZoom() {
  let z = $('#zoom'); if (!S.zoom) { if (z) z.remove(); return; }
  const old = z && z.querySelector('#pc-text'), draft = old ? old.value : '';
  if (!z) {
    z = document.createElement('div'); z.id = 'zoom'; z.className = 'pz'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-label', 'Meal photo'); document.body.appendChild(z);
    z.addEventListener('click', (e) => {
      if (e.target === z || e.target.closest('[data-zoom-close]')) { closeZoom(); return; }
      const del = e.target.closest('[data-pc-del]');
      if (del) { del.disabled = true; S.sb.rpc('delete_photo_comment', { p_id: del.dataset.pcDel }).then(async (r) => { if (r.error) { toast(friendly(r.error)); del.disabled = false; return; } await loadComments(); renderZoom(); if (isStaff()) renderStaff(); }); }
    });
    z.addEventListener('submit', async (e) => {
      e.preventDefault(); if (!S.zoom || !isStaff()) return;
      const v = $('#pc-text').value.trim(), err = $('#pc-err'), b = $('#pc-go');
      if (!v) { err.textContent = 'Write the comment first.'; err.hidden = false; return; }
      err.hidden = true; b.disabled = true;
      const r = await S.sb.rpc('comment_photo', { p_path: S.zoom.path, p_body: v });
      if (r.error) { b.disabled = false; err.textContent = friendly(r.error); err.hidden = false; return; }
      $('#pc-text').value = ''; await loadComments(); renderZoom(); renderStaff(); toast('Comment sent');
    });
  }
  const list = pcOf(S.zoom.path), staff = isStaff();
  z.innerHTML = '<div class="pz-in"><div class="pz-top"><span class="small">' + esc(S.zoom.cap) + '</span><button class="ghost" type="button" data-zoom-close="1">Close</button></div>'
    + '<img src="' + esc(S.photoUrls[S.zoom.path] || '') + '" alt="Meal photo">' + '<div class="pz-rx">' + rxBar(S.zoom.path) + '</div>'
    + '<div class="pz-c">' + (list.length ? list.map((x) => pcHtml(x, staff && (isCoach() || x.author === S.session.user.id))).join('') : '<span class="small muted">' + (staff ? 'No comments yet. The client sees what you write here.' : 'No comments on this photo yet.') + '</span>')
    + (staff ? '<form id="pc-form" novalidate style="display:flex;flex-direction:column;gap:10px"><label class="lbl" for="pc-text">Comment for the client</label><textarea class="ta" id="pc-text" maxlength="500" rows="2" placeholder="e.g. Good portion. Add more salad next time."></textarea><div class="err" id="pc-err" role="alert" hidden></div><button class="btn" type="submit" id="pc-go" style="align-self:flex-start">Send comment</button></form>' : '') + '</div></div>';
  if (draft && $('#pc-text')) $('#pc-text').value = draft;
}

/* ---------- phone notifications ---------- */
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const ANDROID = /Android/i.test(navigator.userAgent), SAMSUNG = /SamsungBrowser/i.test(navigator.userAgent);
/* Samsung Internet's installer sets off a Play Protect warning, so Samsung phones are sent to Chrome to install */
const chromeLink = () => 'intent://' + location.host + location.pathname + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(location.origin + location.pathname) + ';end';
let installEvt = null, pendingLink = /^#(chat=[0-9a-f-]{36}|photos)$/.test(location.hash) ? location.hash : null;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && typeof e.data.sfOpen === 'string') openLink(e.data.sfOpen); });
}
window.addEventListener('hashchange', () => { if (/^#(chat=[0-9a-f-]{36}|photos)$/.test(location.hash)) openLink(location.hash); });
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; renderNotify(); });
window.addEventListener('appinstalled', () => { installEvt = null; renderNotify(); renderMe(); });
const keyBytes = (k) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const bytesKey = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('The app isn’t ready for notifications yet. Close it and open it again.')), 8000))]);
/* register this phone for the signed-in person (only once they have allowed notifications) */
async function syncPush() {
  if (!pushSupported() || Notification.permission !== 'granted' || !S.session) return false;
  const reg = await swReady(), key = (await S.sb.rpc('push_key')).data;
  if (!key) return false;
  let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options && sub.options.applicationServerKey && bytesKey(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  const j = sub.toJSON(), r = await S.sb.rpc('save_push_sub', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 300) });
  if (r.error) throw r.error;
  S.pushOn = true; S.pushErr = ''; return true;
}
/* on sign-out this phone must stop getting that person's notifications */
async function dropPush() {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription(); if (!sub) return;
  try { if (S.session) await S.sb.rpc('drop_push_sub', { p_endpoint: sub.endpoint }); } catch (e) {}
  try { await sub.unsubscribe(); } catch (e) {}
}
function forgetPush() { if (!pushSupported()) return; navigator.serviceWorker.getRegistration().then((r) => r && r.pushManager.getSubscription()).then((sub) => sub && sub.unsubscribe()).catch(() => {}); }
async function enablePush(btn) {
  const b = btn || $('#nt-on'); if (b) { b.disabled = true; b.innerHTML = '<span class="spin"></span> Turning on…'; }
  S.pushErr = '';
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      if (await syncPush()) { toast('Notifications are on'); try { (await swReady()).showNotification('Notifications are on', { body: 'You’ll get a notification here when there is a new message.', icon: 'icon-192.png', badge: 'badge-96.png', tag: 'sf-hello' }); } catch (e) {} }
      else S.pushErr = 'Notifications aren’t ready yet. Try again in a minute.';
    }
  } catch (e) { S.pushErr = 'Couldn’t turn notifications on. ' + ((e && e.message) || ''); }
  renderNotify(); renderMe();
}
function renderNotify() {
  const box = $('#nt'); if (!box) return;
  const live = !$('#app').hidden && !!S.session && !!S.role && (S.role !== 'client' || !!(S.me && S.me.consent_at));
  const who = S.role === 'client' ? COACH + ' or the assistant messages you' : 'a client messages you';
  const later = Date.now() < (+lsGet('sf-nt-later') || 0), perm = pushSupported() ? Notification.permission : '';
  const card = (title, text, extra, btns) => '<div class="nt-card"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" style="color:var(--forest);flex-shrink:0;margin-top:2px"><path class="ic" d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/></svg><div class="nt-t"><strong>' + title + '</strong><span class="small">' + text + '</span>' + (extra || '') + '<div class="row" style="margin-top:4px">' + (btns || '') + '<button class="ghost" style="height:44px" type="button" id="nt-later">Not now</button></div></div></div>';
  let h = '';
  if (live && !later) {
    if (IOS && !standalone()) h = card('Get notifications on your iPhone', 'Add Stayingfit to your home screen to get a notification when ' + esc(who) + '.', '<ol class="nt-steps"><li>Open this page in <strong>Safari</strong>.</li><li>Tap the <strong>Share</strong> button (the square with an arrow pointing up).</li><li>Scroll down and tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</li><li>Open <strong>Stayingfit</strong> from the new icon, sign in, and tap <strong>Turn on notifications</strong>.</li></ol>', '');
    else if (perm === 'default' || (perm === 'granted' && S.pushErr)) h = card('Turn on notifications', 'Get a notification on this device when ' + esc(who) + ', even when the app is closed.', (S.pushErr ? '<span class="small" style="color:var(--danger)">' + esc(S.pushErr) + '</span>' : '') + (SAMSUNG && !standalone() ? '<span class="small muted">On a Samsung phone, install the app from Chrome to avoid an “Unsafe app” warning. <a href="' + esc(chromeLink()) + '">Open in Chrome</a></span>' : ''), '<button class="btn" type="button" id="nt-on">Turn on notifications</button>' + (installEvt && !standalone() && !SAMSUNG ? '<button class="ghost" style="height:44px" type="button" id="nt-install">Add to home screen</button>' : ''));
    else if (perm === 'denied') h = card('Notifications are blocked on this device', 'To get a notification when ' + esc(who) + ', allow notifications for Stayingfit, then close the app and open it again.', '<span class="small muted">' + (IOS ? 'iPhone: Settings, then Notifications, then Stayingfit, then turn on Allow Notifications.' : 'Android: press and hold the Stayingfit icon, tap App info, then Notifications, and turn them on. In Chrome: tap the icon to the left of the address bar, then Permissions.') + '</span>', '');
  }
  box.hidden = !h; box.innerHTML = h;
}
/* a tapped notification opens the right place */
async function openLink(h) {
  h = String(h || ''); if (!h) return;
  if (!S.session || !S.role || $('#app').hidden) { pendingLink = h; return; }
  pendingLink = null;
  try { history.replaceState({ sfi: NAV.length }, '', location.pathname + location.search); } catch (e) {}
  const m = /^#chat=([0-9a-f-]{36})$/.exec(h);
  try {
    if (m) {
      await loadThreads(); const th = S.threads.find((x) => x.id === m[1]); if (!th) return;
      if (S.role === 'client') { await openChat(th.id); }
      else { closeDrawer(); S.ibox = isCoach() && th.kind === 'asst' ? 'asst' : 'mine'; S.kThread = th.id; S.kOpen = true; setTab('messages'); threadNav(); await loadMsgs(th.id); renderInbox(); window.scrollTo({ top: 0 }); }
    } else if (h === '#photos' && S.role === 'client') { await refreshClient(); setCTab('track', 'cal-h'); const el = $('#pcs'); if (el && !el.hidden) el.scrollIntoView({ block: 'center' }); }
  } catch (e) { /* opening the app is enough */ }
}
function renderWeek() {
  const from = addDays(TODAY, -7), rows = [];
  S.clients.forEach((c) => { const ws = wsOf(c); if (ws.length < 2) return;
    const before = ws.filter((x) => x.d <= from), base = before.length ? before[before.length - 1] : ws[0], cur = ws[ws.length - 1];
    if (cur.d > from && base !== cur) rows.push({ c, loss: base.v - cur.v }); });
  const top = rows.filter((x) => x.loss > 0.05).sort((a, b) => b.loss - a.loss).slice(0, 3);
  const st = S.clients.map((c) => ({ c, n: liveStreak(c) })).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3);
  $('#k-week').innerHTML = (top.length || st.length)
    ? (top.length ? '<span class="eyebrow">Most weight lost</span>' + top.map((x) => '<div class="wk-row"><span>' + esc(x.c.name) + '</span><strong class="num" style="color:var(--forest)">−' + x.loss.toFixed(1) + ' kg</strong></div>').join('') : '')
      + (st.length ? '<span class="eyebrow" style="display:block;margin-top:' + (top.length ? 14 : 0) + 'px">Longest streaks</span>' + st.map((x) => '<div class="wk-row"><span>' + esc(x.c.name) + '</span><strong class="num">' + x.n + ' days</strong></div>').join('') : '')
    : '<div class="small muted">Leaders show up here after a few days of weigh-ins.</div>';
}
function renderActivity() {
  const ev = [];
  S.clients.forEach((c) => {
    const ws = wsOf(c), lw = ws[ws.length - 1], d = S.days[c.id];
    if (lw && lw.d === TODAY && c.last_log_date === TODAY) ev.push({ m: lw.at && isoDay(lw.at) === TODAY ? isoMin(lw.at) : -1, c, t: 'weighed in at ' + lw.v.toFixed(1) + ' kg' + (wChange(ws) ? ', ' + wChangeTxt(wChange(ws)) : '') });
    if (d) {
      (d.meals || []).forEach((x) => ev.push({ m: tmin(x.t), c, t: 'logged ' + x.n }));
      (d.exercise || []).forEach((x) => ev.push({ m: tmin(x.t), c, t: 'did ' + (+x.min) + ' min of ' + String(x.type).toLowerCase() }));
      (d.photos || []).forEach((x) => ev.push({ m: tmin(x.t), c, t: 'sent a meal photo' }));
      if ((d.water || 0) >= 10) ev.push({ m: -1, c, t: 'finished all 10 glasses of water' });
    }
  });
  inboxThreads().forEach((t) => { const c = S.clients.find((x) => x.id === t.client_id); if (c && !t.last_from_staff && t.last_text && isoDay(t.last_at) === TODAY) ev.push({ m: isoMin(t.last_at), c, t: 'sent a message: “' + t.last_text + '”' }); });
  ev.sort((a, b) => b.m - a.m);
  $('#ac2-h').textContent = ev.length ? ev.length + ' update' + (ev.length > 1 ? 's' : '') + ' today' : 'Activity';
  $('#k-activity').innerHTML = ev.length ? ev.slice(0, 14).map((x) => '<div class="act"><span class="mono muted">' + minLabel(x.m) + '</span><span class="avatar" style="width:28px;height:28px;font-size:10px">' + esc(initials(x.c.name)) + '</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><button class="linkbtn" style="padding:0;text-decoration:none;color:var(--ink);font-weight:700" type="button" data-pick="' + esc(x.c.id) + '">' + esc(first(x.c.name)) + '</button> ' + esc(x.t) + '</span></div>').join('')
    : '<div class="empty">Nothing logged yet today. Weigh-ins, meals and photos show up here as they happen.</div>';
}
function renderW7() {
  const n = S.clients.length, days = []; for (let i = 6; i >= 0; i--) days.push(addDays(TODAY, -i));
  const cnt = days.map((d) => S.clients.filter((c) => wsOf(c).some((x) => x.d === d)).length), max = Math.max(n, 1);
  $('#k-w7').innerHTML = days.map((d, i) => '<div title="' + fmtDay(d) + ': ' + cnt[i] + ' of ' + n + ' weighed in"><b class="num">' + cnt[i] + '</b><i class="' + (cnt[i] ? '' : 'zero') + '" style="height:' + Math.round(cnt[i] / max * 86) + 'px"></i><span>' + (i === 6 ? 'Today' : DOW[parse(d).getDay()]) + '</span></div>').join('');
}

/* follow-ups: what needs doing today, most urgent first */
function buildTasks() {
  const out = [], hr = istHour(), U = S.usage;
  if (U) {
    const fp = U.file_limit ? U.file_bytes / U.file_limit : 0, dp = U.db_limit ? U.db_bytes / U.db_limit : 0;
    if (fp >= 0.8) out.push({ g: 'app', p: fp >= 0.95 ? 1 : 2, title: 'Photo space is ' + Math.round(fp * 100) + '% full', sub: mb(U.file_bytes) + ' of ' + mb(U.file_limit) + ' used. Once it is full, clients can’t add photos. Ask for more space now.', acts: [] });
    if (dp >= 0.8) out.push({ g: 'app', p: dp >= 0.95 ? 1 : 2, title: 'The database is ' + Math.round(dp * 100) + '% full', sub: mb(U.db_bytes) + ' of ' + mb(U.db_limit) + ' used. Once it is full, nothing new can be saved. Ask for more space now.', acts: [] });
    if (isCoach() && (!U.last_backup || Date.now() - new Date(U.last_backup).getTime() > 36 * 36e5)) out.push({ g: 'app', p: 1, title: 'The nightly backup ' + (U.last_backup ? 'hasn’t run since ' + msgTime(U.last_backup) : 'has never run'), sub: 'Your data isn’t being copied each night. Report this today.', acts: [] });
  }
  waitingThreads().forEach((t) => out.push({ g: 'reply', p: 1, title: t.kind === 'team' ? threadName(t) + ' sent you a message' : threadName(t) + (t.kind === 'family' ? ' (family group)' : '') + ' is waiting for a reply', sub: '“' + (t.last_text || '') + '” · ' + msgTime(t.last_at), acts: [['Reply', 'data-kth="' + esc(t.id) + '" data-go="messages"', 'btn'], ['Mark done', 'data-done-thread="' + esc(t.id) + '"', 'ghost']] }));
  S.clients.forEach((c) => {
    const pr = profOf(c), ago = lastLogAgo(c), age = diffDays(String(c.created_at).slice(0, 10), TODAY);
    if (!c.consent_at) { if (age >= 1) out.push({ g: 'signin', p: 3, title: c.name + ' hasn’t signed in yet', sub: 'Added ' + fmtShort(String(c.created_at).slice(0, 10)) + '. Check they got their login.', acts: isStaff() ? [['Send new login', 'data-pick="' + esc(c.id) + '" data-dmode="reset"', 'ghost']] : [] }); return; }
    if (ago >= 2 && (c.last_log_date || age >= 2)) out.push({ g: 'quiet', p: c.tier === 'Hand-holding' ? 1 : 2, title: c.name + (c.last_log_date ? ' hasn’t logged for ' + ago + ' days' : ' hasn’t logged anything yet'), sub: c.tier + ' check-ins' + (c.last_log_date ? ' · last weigh-in ' + fmtShort(c.last_log_date) : ''), acts: [['Message', 'data-msg-client="' + esc(c.id) + '" data-draft="checkin"', 'ghost']] });
    else if (c.tier === 'Hand-holding' && ago >= 1 && hr >= 11) out.push({ g: 'quiet', p: 2, title: c.name + ': no weigh-in yet today', sub: 'Hand-holding · streak ' + liveStreak(c) + ' days', acts: [['Nudge', 'data-msg-client="' + esc(c.id) + '" data-draft="nudge"', 'ghost']] });
    const pl = planLeft(c);
    if (pl <= 3) out.push({ g: 'plan', p: pl < 0 ? 1 : 2, title: c.name + '’s plan ' + (pl < 0 ? 'ended ' + (-pl) + ' day' + (pl === -1 ? '' : 's') + ' ago' : pl === 0 ? 'ends today' : 'ends in ' + pl + ' day' + (pl === 1 ? '' : 's')), sub: pl <= -83 && isCoach() ? 'Your privacy notice promises to delete their data within 90 days of the plan ending. Renew the plan, or delete the client.' : c.tier + ' · ' + fmtDay(c.plan_end), acts: [['Send reminder', 'data-remind="' + esc(c.id) + '"', 'ghost']].concat(isCoach() ? [['Renew 30 days', 'data-renew="' + esc(c.id) + '"', 'ghost']] : [], pl <= -83 && isCoach() ? [['Open profile', 'data-pick="' + esc(c.id) + '"', 'ghost']] : []) });
    const dx = detoxUntil(c);
    if (dx <= 1) out.push({ g: 'detox', p: dx < 0 ? 2 : 3, title: c.name + ': detox day ' + (dx < 0 ? 'overdue by ' + (-dx) + ' day' + (dx === -1 ? '' : 's') : dx === 0 ? 'today' : 'tomorrow'), sub: 'Every ' + c.detox_freq + ' days · ' + c.detox_done + ' done', acts: isCoach() ? [['Mark done', 'data-detox="' + esc(c.id) + '"', 'ghost']] : [['Message', 'data-msg-client="' + esc(c.id) + '" data-draft="detox"', 'ghost']] });
    if (c.consent_at) {
      const dt = curDiet(c), nx = nextDiet(c), dn = dt ? dietDay(dt) : 0, wd = [['Write diet', 'data-edit-plan="' + esc(c.id) + '"', 'ghost']];
      if (nx) { /* the next diet is already sent */ }
      else if (isStaff() && !dt) out.push({ g: 'diet', p: 2, title: c.name + ' has no diet yet', sub: 'Write their first 4-day diet', acts: wd });
      else if (isStaff() && dn > 4) out.push({ g: 'diet', p: 1, title: c.name + ' needs a new diet', sub: 'The last one ended ' + fmtDay(addDays(dietDay1(dt), 3)), acts: wd });
      else if (isStaff() && dn === 4) out.push({ g: 'diet', p: 3, title: c.name + '’s diet ends today', sub: 'Send the next one today and it starts ' + fmtDay(addDays(TODAY, 1)), acts: wd });
    }
    const ts = S.allTests[c.id] || [], tl = ts[ts.length - 1];
    if (tl && diffDays(String(tl.created_at).slice(0, 10), TODAY) <= 7) { const bad = TESTS.filter((T) => tl[T[0]] != null && T[3](+tl[T[0]]) === 2).map((T) => T[1] + ' ' + (+tl[T[0]])); if (bad.length) out.push({ g: 'health', p: 2, title: c.name + ': blood test needs a look', sub: bad.join(' · ') + ' · report ' + fmtShort(tl.d), acts: [['View', 'data-pick="' + esc(c.id) + '"', 'ghost']] }); }
  });
  return out.sort((a, b) => a.p - b.p);
}
const TK_GROUPS = [['app', 'The app'], ['reply', 'Waiting for a reply'], ['diet', 'Diets'], ['plan', 'Plans'], ['quiet', 'Not logging'], ['signin', 'Not signed in yet'], ['detox', 'Detox days'], ['health', 'Blood tests']];
/* a short list stays as it is; a long one is grouped, with three shown per group until it is opened */
function tasksHtml(tasks, row) {
  if (tasks.length <= 12) return tasks.map(row).join('');
  return TK_GROUPS.map(([g, label]) => {
    const list = tasks.filter((t) => t.g === g); if (!list.length) return '';
    const open = !!S.tkOpen[g], shown = open ? list : list.slice(0, 3);
    return '<div class="fu-g"><span class="eyebrow">' + label + ' · ' + list.length + '</span>' + (list.length > 3 ? '<button class="linkbtn" type="button" data-tk-group="' + g + '" aria-expanded="' + open + '">' + (open ? 'Show fewer' : 'Show all ' + list.length) + '</button>' : '') + '</div>' + shown.map(row).join('');
  }).join('') + tasks.filter((t) => !TK_GROUPS.some((x) => x[0] === t.g)).map(row).join('');
}
function renderTasks(tasks) {
  $('#tk-eyebrow').textContent = isCoach() ? 'Needs you today' : 'Your list for today';
  $('#tk-count').textContent = tasks.length ? tasks.length + ' open' : '';
  const row = (t) => '<div class="fu"><span class="dot p' + t.p + '" aria-hidden="true"></span><div class="fu-t"><strong>' + esc(t.title) + '</strong><span class="small muted">' + esc(t.sub) + '</span></div><div class="fu-a">' + t.acts.map((a) => '<button class="' + a[2] + '" type="button" ' + a[1] + ' style="height:36px">' + a[0] + '</button>').join('') + '</div></div>';
  $('#tasks').innerHTML = tasks.length ? tasksHtml(tasks, row)
    : '<div class="empty">' + (S.clients.length ? 'All clear. Nobody needs a follow-up right now.' : (isCoach() ? START_HTML : 'Follow-ups appear here once ' + esc(COACH) + ' adds clients.')) + '</div>';
}
function ciRow(c) {
  const d = S.days[c.id], ok = c.last_log_date === TODAY;
  return '<button class="ci-row" type="button" data-pick="' + esc(c.id) + '" style="width:100%;text-align:left;background:none;border:0;font:inherit;color:inherit;cursor:pointer"><span class="avatar">' + esc(initials(c.name)) + '</span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(c.name) + '</span><span class="small ' + (ok ? 'ok' : 'no') + '">' + (ok ? 'Weighed in' : 'Not yet') + (d ? ' · ' + (d.water || 0) + '/10 water' : '') + '</span></button>';
}
function renderCheckins() {
  const cs = S.clients, n = cs.length, done = cs.filter((c) => c.last_log_date === TODAY);
  $('#ci-h').textContent = n ? done.length + ' of ' + n + ' weighed in' : 'Weigh-ins';
  $('#ci-fill').style.width = n ? (done.length / n * 100).toFixed(1) + '%' : '0%';
  const rows = cs.slice().sort((a, b) => (b.last_log_date === TODAY) - (a.last_log_date === TODAY) || a.name.localeCompare(b.name));
  const few = n > 10 && !S.ciAll;
  $('#ci-list').innerHTML = n ? (few ? rows.slice(0, 8) : rows).map(ciRow).join('') + (n > 10 ? '<button class="linkbtn" type="button" data-ci-all="1" aria-expanded="' + !few + '">' + (few ? 'Show all ' + n : 'Show fewer') + '</button>' : '')
    : '<div class="small muted">No clients yet.</div>';
  renderWeighins();
}
// the full weigh-in page: everyone who has weighed in today first, then who has not; each row opens the client
function renderWeighins() {
  const cs = S.clients, n = cs.length, done = cs.filter((c) => c.last_log_date === TODAY), todo = cs.filter((c) => c.last_log_date !== TODAY);
  $('#wi-count').textContent = n ? done.length + ' of ' + n + ' weighed in' : '';
  $('#wi-fill').style.width = n ? (done.length / n * 100).toFixed(1) + '%' : '0%';
  const byName = (a, b) => a.name.localeCompare(b.name);
  $('#wi-list').innerHTML = !n ? '<div class="small muted">No clients yet.</div>'
    : '<span class="eyebrow" style="display:block;margin:8px 0 4px">Weighed in (' + done.length + ')</span>' + (done.length ? done.sort(byName).map(ciRow).join('') : '<div class="small muted" style="padding:8px 0">Nobody yet today.</div>')
    + '<span class="eyebrow" style="display:block;margin:16px 0 4px">Not yet (' + todo.length + ')</span>' + (todo.length ? todo.sort(byName).map(ciRow).join('') : '<div class="small muted" style="padding:8px 0">Everyone has weighed in.</div>');
}

/* clients table */
function renderClientsTable() {
  const cs = S.clients;
  $('#tiers').innerHTML = ['All', 'Hand-holding', 'Weekly', 'Quiet 2+ days'].map((t) => '<button class="chip" type="button" data-tier="' + t + '" aria-pressed="' + (S.tier === t) + '">' + t + '</button>').join('');
  const cols = [['name', 'Client'], ['cur', 'Weight'], ['trend', 'Trend'], ['loss', 'Lost'], ['tier', 'Check-ins'], ['streak', 'Streak'], ['today', 'Today'], ['last', 'Last weigh-in'], ['end', 'Plan ends']];
  $('#thead').innerHTML = cols.map((c) => { const on = S.sortK === c[0]; return '<th scope="col" aria-sort="' + (on ? (S.sortDir > 0 ? 'ascending' : 'descending') : 'none') + '"><button class="th' + (on ? ' on' : '') + '" type="button" data-sort="' + c[0] + '">' + c[1] + (on ? (S.sortDir > 0 ? ' ↑' : ' ↓') : '') + '</button></th>'; }).join('');
  const dayScore = (c) => { const d = S.days[c.id]; return d ? (d.water || 0) / 10 + Math.min((d.meals || []).length / 3, 1) : 0; };
  const get = { name: (c) => c.name.toLowerCase(), cur: (c) => curOf(c, wsOf(c)), trend: (c) => monthLoss(c, wsOf(c)), loss: (c) => lossPctOf(c, wsOf(c)), tier: (c) => (c.tier === 'Hand-holding' ? 1 : 0), streak: liveStreak, today: dayScore, last: lastLogAgo, end: planLeft };
  const q = S.cq.trim().toLowerCase();
  const list = cs.filter((c) => (S.tier === 'All' || c.tier === S.tier || (S.tier === 'Quiet 2+ days' && lastLogAgo(c) >= 2))
      && (!q || c.name.toLowerCase().indexOf(q) > -1 || String(profOf(c).username || '').indexOf(q) > -1))
    .sort((a, b) => { const x = get[S.sortK](a), y = get[S.sortK](b); return (x < y ? -1 : x > y ? 1 : 0) * S.sortDir; });
  const maxL = Math.max(...cs.map((c) => lossPctOf(c, wsOf(c))), 0.0001);
  $('#cl-h').textContent = cs.length ? cs.length + ' client' + (cs.length > 1 ? 's' : '') : 'All clients';
  $('#tbl-empty').hidden = !!list.length;
  $('#tbl-empty').textContent = cs.length ? 'No clients match.' : 'No clients yet. Tap Add client to create the first login.';
  $('#tbody').innerHTML = list.map((c) => { const ago = lastLogAgo(c), lp = lossPctOf(c, wsOf(c)), d = S.days[c.id], pr = profOf(c), pl = planLeft(c);
    const today = d ? (d.water || 0) + '/10 water · ' + (d.meals || []).length + ((d.meals || []).length === 1 ? ' meal' : ' meals') + ((d.photos || []).length ? ' · ' + d.photos.length + ' photo' + (d.photos.length > 1 ? 's' : '') : '') : '<span class="muted">Nothing yet</span>';
    return '<tr class="click' + (c.id === S.drawer ? ' sel' : '') + '" data-row="' + esc(c.id) + '"><td><span style="display:flex;align-items:center;gap:10px"><span class="avatar">' + esc(initials(c.name)) + '</span><span style="display:flex;flex-direction:column"><button class="linkbtn" style="padding:0;text-decoration:none;color:var(--ink);font-weight:700" type="button" data-pick="' + esc(c.id) + '">' + esc(c.name) + '</button><span class="small muted">@' + esc(pr.username || '') + (!c.consent_at ? ' · not signed in yet' : pr.must_change_pw ? ' · temporary password' : '') + '</span></span></span></td>'
      + '<td class="num">' + curOf(c, wsOf(c)).toFixed(1) + ' kg' + (wChange(wsOf(c)) ? '<span class="small" style="display:block;white-space:nowrap">' + wChangeHtml(wChange(wsOf(c))) + '</span>' : '') + '</td><td>' + spark(wsOf(c)) + '</td><td class="num"><span class="minibar"><i style="width:' + Math.max(lp / maxL * 100, 0).toFixed(0) + '%"></i></span>' + lp.toFixed(1) + '%</td>'
      + '<td><span class="tag ' + tierCls(c.tier) + '">' + esc(c.tier) + '</span></td><td class="num">' + liveStreak(c) + (liveStreak(c) === 1 ? ' day' : ' days') + '</td><td class="small">' + today + '</td>'
      + '<td><span class="status ' + (ago >= 2 ? 'over' : 'ok') + '" style="text-align:left">' + (ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : ago > 900 ? 'Never' : ago + ' days ago') + '</span></td>'
      + '<td><span class="status ' + (pl < 0 ? 'over' : pl <= 7 ? 'soon' : 'ok') + '" style="text-align:left">' + (pl < 0 ? 'Ended ' + fmtShort(c.plan_end) : fmtShort(c.plan_end)) + '</span></td></tr>'; }).join('');
  $('#cl-cards').innerHTML = list.map((c) => { const ago = lastLogAgo(c), lp = lossPctOf(c, wsOf(c)), d = S.days[c.id], pr = profOf(c);
    const bits = []; if (d) { bits.push((d.water || 0) + '/10 water'); bits.push((d.meals || []).length + ((d.meals || []).length === 1 ? ' meal' : ' meals')); if ((d.photos || []).length) bits.push(d.photos.length + (d.photos.length === 1 ? ' photo' : ' photos')); }
    return '<button class="cl-card" type="button" data-pick="' + esc(c.id) + '"><span class="avatar">' + esc(initials(c.name)) + '</span><span class="cl-c-t"><strong>' + esc(c.name) + '</strong><span class="small">' + curOf(c, wsOf(c)).toFixed(1) + ' kg · ' + lp.toFixed(1) + '% lost · ' + liveStreak(c) + '-day streak</span>' + (wChange(wsOf(c)) ? '<span class="small">' + wChangeHtml(wChange(wsOf(c))) + '</span>' : '') + '<span class="small muted">' + (bits.length ? esc(bits.join(' · ')) : (!c.consent_at ? 'Not signed in yet' : 'Nothing logged today')) + '</span></span><span class="status ' + (ago >= 2 ? 'over' : 'ok') + '">' + (ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : ago > 900 ? 'Never' : ago + 'd ago') + '</span></button>'; }).join('');
  renderCred();
}
function renderCred() {
  const box = $('#add-cred'), c = S.cred;
  box.innerHTML = c && c.where === 'add' ? '<div class="cred"><strong>' + esc(c.name) + ' is set up. Send them this login.</strong><pre id="cred-text">' + esc(c.text) + '</pre><div class="row"><button class="btn" type="button" data-copy-cred="1">Copy message</button><a class="ghost wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(c.text) + '">Send on WhatsApp</a><button class="ghost" style="height:44px" type="button" data-cred-close="1">Done</button></div><span class="small muted">The password isn’t stored anywhere you can see it again. If it’s lost, use Reset password on their profile.</span></div>' : '';
}
$('#add-toggle').addEventListener('click', (e) => {
  const f = $('#add-form'); f.hidden = !f.hidden;
  e.currentTarget.setAttribute('aria-expanded', String(!f.hidden)); e.currentTarget.textContent = f.hidden ? 'Add client' : 'Close';
  if (!f.hidden) { if (!$('#add-pw').value) $('#add-pw').value = tempPassword(); $('#add-name').focus(); }
});
$('#add-name').addEventListener('input', () => { const u = $('#add-user'); if (!u.dataset.touched) u.value = suggestUsername($('#add-name').value); });
$('#add-user').addEventListener('input', (e) => { e.target.dataset.touched = e.target.value ? '1' : ''; });
$('#add-pw-new').addEventListener('click', () => { $('#add-pw').value = tempPassword(); });
$('#add-form').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!isStaff()) return;
  const err = $('#add-err'), fail = (m) => { err.textContent = m; err.hidden = false; };
  const name = $('#add-name').value.trim().replace(/\s+/g, ' '), user = $('#add-user').value.trim().toLowerCase(), pw = $('#add-pw').value.trim();
  const start = parseFloat($('#add-start').value), goalRaw = $('#add-goal').value.trim(), goal = goalRaw ? parseFloat(goalRaw) : null;
  if (!name) return fail('Enter the client’s name.');
  if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(user)) return fail('Usernames are 3 to 30 characters: small letters, numbers, dots, dashes or underscores.');
  if (pw.length < 8) return fail('The temporary password needs at least 8 characters.');
  if (!(start >= 30 && start <= 250)) return fail('Enter a start weight between 30 and 250 kg.');
  if (goalRaw && !(goal >= 30 && goal <= 250)) return fail('Enter a goal between 30 and 250 kg, or leave it blank.');
  err.hidden = true;
  const b = $('#add-go'); b.disabled = true; b.innerHTML = '<span class="spin"></span> Creating…';
  const { error } = await S.sb.rpc('add_client', { p_username: user, p_password: pw, p_name: name, p_start_kg: Math.round(start * 10) / 10, p_goal_kg: goal == null ? null : Math.round(goal * 10) / 10, p_tier: $('#add-tier').value, p_days: +$('#add-days').value });
  b.disabled = false; b.textContent = 'Create client and login';
  if (error) return fail(friendly(error));
  S.cred = { where: 'add', name, text: loginMessage(name, user, pw) };
  ['#add-name', '#add-user', '#add-start', '#add-goal'].forEach((s) => { $(s).value = ''; }); $('#add-user').dataset.touched = ''; $('#add-pw').value = tempPassword();
  $('#add-form').hidden = true; $('#add-toggle').textContent = 'Add client'; $('#add-toggle').setAttribute('aria-expanded', 'false');
  await refreshStaff(); toast(name + ' added');
});
$('#cl-q').addEventListener('input', (e) => { S.cq = e.target.value; renderClientsTable(); });

/* a deleted client's photos and report files go first, then the client and everything they logged */
async function deleteClient(id) {
  try {
    const f = await S.sb.rpc('client_files', { p_client: id });
    if (f.error && f.error.code !== 'PGRST202') return friendly(f.error);
    const by = {}; ((!f.error && f.data) || []).forEach((x) => { (by[x.bucket] = by[x.bucket] || []).push(x.path); });
    for (const b of Object.keys(by)) for (let i = 0; i < by[b].length; i += 100) {
      const r = await S.sb.storage.from(b).remove(by[b].slice(i, i + 100));
      if (r.error) return 'Their photos couldn’t be removed, so nothing was deleted. Try again.';
    }
    const { error } = await S.sb.rpc('delete_client', { p_client: id });
    return error ? friendly(error) : null;
  } catch (e) { return friendly(e); }
}

/* client profile drawer */
function openDrawer(id, mode) {
  S.drawer = id; S.drawerMode = mode || null; S.rmConfirm = null; S.dcred = null;
  let root = $('#drawer-root');
  if (!root) { root = document.createElement('div'); root.id = 'drawer-root'; document.body.appendChild(root); }
  root.innerHTML = '<div class="drawer-bg" data-close-drawer="1"></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-h" id="drawer-body"></aside>';
  renderDrawer(); const x = $('#dr-close'); if (x) x.focus();
  navPush('drawer', closeDrawer);
}
function closeDrawer() { S.drawer = null; S.drawerMode = null; S.rmConfirm = null; S.dcred = null; const r = $('#drawer-root'); if (r) r.innerHTML = ''; navKill('drawer'); }
/* small icon for the quick-action buttons (uses the shared ICONS paths) */
const qIco = (k) => ICONS[k] ? '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style="flex:none"><path class="ic" style="stroke-width:2" d="' + ICONS[k] + '"/></svg>' : '';
/* staff: add a blood-test report for a client (same fields as the client's own form) */
function sbtBlock(c) {
  if (S.sbtOpen !== c.id) return '<button class="ghost" type="button" data-sbt="1" style="height:44px;align-self:flex-start">+ Add blood test report</button>';
  return '<form class="card" id="sbt-form" data-for="' + esc(c.id) + '" style="padding:18px;gap:10px;animation:none" novalidate><span class="eyebrow">Add blood test · ' + esc(first(c.name)) + '</span>'
    + '<div class="field"><label class="lbl" for="sbt-d">Test date</label><input class="input" id="sbt-d" type="date" max="' + TODAY + '"></div>'
    + '<div class="field"><label class="lbl" for="sbt-a">HbA1c (%)</label><input class="input num" id="sbt-a" type="number" step="0.1" inputmode="decimal"></div>'
    + '<div class="field"><label class="lbl" for="sbt-l">LDL</label><input class="input num" id="sbt-l" type="number" inputmode="numeric"></div>'
    + '<div class="field"><label class="lbl" for="sbt-hd">HDL</label><input class="input num" id="sbt-hd" type="number" inputmode="numeric"></div>'
    + '<div class="field"><label class="lbl" for="sbt-t">Triglycerides</label><input class="input num" id="sbt-t" type="number" inputmode="numeric"></div>'
    + '<label class="ghost filebtn" style="height:44px;justify-content:center"><span>Attach report (photo or PDF)</span><input type="file" id="sbt-file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"></label>'
    + '<div class="err" id="sbt-err" role="alert" hidden></div>'
    + '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="submit">Save report</button><button class="ghost" type="button" data-sbt="1" style="height:44px">Cancel</button></div></form>';
}
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'sbt-form') return;
  e.preventDefault();
  const cid = e.target.dataset.for, err = $('#sbt-err'), fail = (m) => { err.textContent = m; err.hidden = false; };
  const d = $('#sbt-d').value, num = (id) => { const v = $(id).value.trim(); return v === '' ? null : +v; };
  const row = { hba1c: num('#sbt-a'), ldl: num('#sbt-l'), hdl: num('#sbt-hd'), tg: num('#sbt-t') }, file = $('#sbt-file').files[0] || null;
  if (!d) return fail('Pick the test date.');
  if (d > TODAY) return fail('The test date can’t be in the future.');
  if (row.hba1c == null && row.ldl == null && row.hdl == null && row.tg == null && !file) return fail('Enter at least one result or attach the report.');
  if (file && file.size > 10 * 1024 * 1024) return fail('That file is over 10 MB. Try a photo of the report instead.');
  if (file && !/^(image\/(jpeg|png|webp|heic)|application\/pdf)$/.test(file.type)) return fail('Attach a photo (JPG or PNG) or a PDF.');
  err.hidden = true;
  queue(async () => {
    let path = null;
    if (file) {
      path = cid + '/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + '-' + file.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-60);
      const up = await S.sb.storage.from('reports').upload(path, file, { contentType: file.type });
      if (up.error) return fail(friendly(up.error));
    }
    const r = await S.sb.rpc('staff_add_blood_test', { p_client: cid, p_d: d, p_hba1c: row.hba1c, p_ldl: row.ldl, p_hdl: row.hdl, p_tg: row.tg, p_file: path });
    if (r.error) return fail(friendly(r.error));
    S.sbtOpen = null; toast('Blood test saved'); await refreshStaff(); renderDrawer();
  });
});

async function renderDrawer() {
  const body = $('#drawer-body'); if (!body) return;
  const c = S.clients.find((x) => x.id === S.drawer); if (!c) { closeDrawer(); return; }
  const ws = wsOf(c), d = S.days[c.id] || emptyDay(), meals = d.meals || [], ex = d.exercise || [], exMin = ex.reduce((a, e) => a + (+e.min || 0), 0);
  const kcal = meals.reduce((a, m) => a + (+m.k || 0), 0), ago = lastLogAgo(c), bs = c.badges || {}, dt = curDiet(c), dn = dt ? dietDay(dt) : 0, pr = profOf(c), ts = S.allTests[c.id] || [];
  await Promise.all([loadPhotoUrls((d.photos || []).map((p) => p.path)), loadReportUrls(ts.slice(-1))]);
  if (!$('#drawer-body')) return;
  const keep = body.scrollTop, mode = S.drawerMode, nt = S.notes[c.id], nby = nt && S.profiles[nt.updated_by], ndraft = S.noteDraft && S.noteDraft.id === c.id && S.noteDraft.v !== (nt ? nt.body : '') ? S.noteDraft.v : null;
  let h = '<div style="display:flex;align-items:center;gap:14px"><span class="avatar" style="width:48px;height:48px;font-size:15px;background:var(--forest);color:var(--btn-ink)">' + esc(initials(c.name)) + '</span>'
    + '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px"><h2 id="dr-h" style="font-size:26px">' + esc(c.name) + '</h2><span style="display:flex;gap:8px;flex-wrap:wrap"><span class="tag ' + tierCls(c.tier) + '">' + esc(c.tier) + '</span><span class="tag ' + (ago >= 2 ? 'danger' : '') + '">' + (ago === 0 ? 'Weighed in today' : ago === 1 ? 'Last weigh-in yesterday' : ago > 900 ? 'No weigh-ins yet' : 'Quiet for ' + ago + ' days') + '</span></span><span class="small muted">@' + esc(pr.username || '') + (!c.consent_at ? ' · hasn’t signed in yet' : pr.must_change_pw ? ' · still on a temporary password' : '') + '</span></div>'
    + '<button class="x" id="dr-close" type="button" data-close-drawer="1" aria-label="Close profile"><svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path class="ic" d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  h += '<div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn" type="button" data-msg-client="' + esc(c.id) + '">Message ' + esc(first(c.name)) + '</button>'
    + (isStaff() ? '<button class="ghost" style="height:44px" type="button" data-dmode="edit" data-for="' + esc(c.id) + '">Edit details</button>' : '') + (isStaff() ? '<button class="ghost" style="height:44px" type="button" data-edit-plan="' + esc(c.id) + '">Diet plan</button>' : '') + (isStaff() ? '<button class="ghost" style="height:44px" type="button" data-dmode="reset" data-for="' + esc(c.id) + '">Reset password</button>' : '') + '</div>';
  if (isStaff() && mode === 'edit') {
    h += '<form class="card dform" id="dr-edit" style="padding:16px;animation:none" novalidate><span class="eyebrow" style="grid-column:1/-1">Edit details</span>'
      + '<div class="field" style="grid-column:1/-1"><label class="lbl" for="de-name">Name</label><input class="input" id="de-name" maxlength="80" value="' + esc(c.name) + '"></div>'
      + '<div class="field"><label class="lbl" for="de-goal">Goal (kg)</label><input class="input num" id="de-goal" type="number" step="0.1" value="' + (c.goal_kg == null ? '' : num(c.goal_kg)) + '"></div>'
      + '<div class="field"><label class="lbl" for="de-kcal">Calories / day</label><input class="input num" id="de-kcal" type="number" step="50" value="' + c.kcal_target + '"></div>'
      + '<div class="field"><label class="lbl" for="de-tier">Check-ins</label><select class="select" id="de-tier"><option' + (c.tier === 'Hand-holding' ? ' selected' : '') + '>Hand-holding</option><option' + (c.tier === 'Weekly' ? ' selected' : '') + '>Weekly</option></select></div>'
      + '<div class="field"><label class="lbl" for="de-end">Plan ends</label><input class="input" id="de-end" type="date" value="' + esc(c.plan_end) + '"></div>'
      + '<div class="field"><label class="lbl" for="de-detox">Detox every</label><select class="select" id="de-detox">' + [20, 22, 25].concat([20, 22, 25].indexOf(c.detox_freq) < 0 ? [c.detox_freq] : []).map((k) => '<option value="' + k + '"' + (k === c.detox_freq ? ' selected' : '') + '>' + k + ' days</option>').join('') + '</select></div>'
      + '<div class="row" style="grid-column:1/-1"><button class="btn" type="submit">Save changes</button><button class="ghost" style="height:44px" type="button" data-dmode="" data-for="' + esc(c.id) + '">Cancel</button></div><div class="err" id="de-err" role="alert" hidden style="grid-column:1/-1"></div></form>';
  }
  if (isStaff() && mode === 'reset') {
    h += S.dcred ? '<div class="cred"><strong>New password set for ' + esc(first(c.name)) + '.</strong><pre>' + esc(S.dcred) + '</pre><div class="row"><button class="btn" type="button" data-copy-dcred="1">Copy message</button><a class="ghost wa" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(S.dcred) + '">Send on WhatsApp</a><button class="ghost" style="height:44px" type="button" data-dmode="" data-for="' + esc(c.id) + '">Done</button></div><span class="small muted">They’re signed out on other devices. When they sign in, they’re asked if they want to change it.</span></div>'
      : '<div class="card" style="padding:16px;gap:12px;animation:none"><span class="eyebrow">Reset password</span><p class="small">Sets a new temporary password for @' + esc(pr.username || '') + ' and signs them out everywhere. Next time they sign in, they’re asked if they want to change it.</p><div class="row"><button class="btn" type="button" data-reset-go="' + esc(c.id) + '">Set a new password</button><button class="ghost" style="height:44px" type="button" data-dmode="" data-for="' + esc(c.id) + '">Cancel</button></div></div>';
  }
  h += '<div class="d-stats"><div><span class="eyebrow">Current</span><strong class="num">' + curOf(c, ws).toFixed(1) + '</strong><span class="small muted">kg · goal ' + (c.goal_kg ? num(c.goal_kg).toFixed(1) : '—') + '</span>' + (wChange(ws) ? '<span class="small">' + wChangeHtml(wChange(ws)) + '</span>' : '') + '</div><div><span class="eyebrow">Lost</span><strong class="num">' + lossPctOf(c, ws).toFixed(1) + '%</strong><span class="small muted">' + (num(c.start_kg) - curOf(c, ws)).toFixed(1) + ' kg</span></div><div><span class="eyebrow">Stars</span><strong class="num">' + c.stars + '</strong><span class="small muted">level ' + (Math.floor(c.stars / 50) + 1) + '</span></div><div><span class="eyebrow">Streak</span><strong class="num">' + liveStreak(c) + '</strong><span class="small muted">days</span></div></div>'
    + '<form class="card" id="dn-form" style="padding:18px;gap:10px;animation:none" novalidate><label class="eyebrow" for="dn-text">Private notes · clients never see this</label><textarea class="ta" id="dn-text" maxlength="2000" rows="3" placeholder="e.g. Vegetarian, no onion or garlic. Travels on weekends. Prefers a call after 6 pm.">' + esc(ndraft != null ? ndraft : nt ? nt.body : '') + '</textarea><div class="err" id="dn-err" role="alert" hidden></div><div class="row" style="align-items:center"><button class="ghost" type="submit" id="dn-save" style="height:40px">Save note</button><span class="small muted" id="dn-meta">' + (ndraft != null ? 'Not saved yet' : nt ? 'Saved ' + fmtShort(isoDay(nt.updated_at)) + (nby ? ' by ' + esc(first(nby.display_name)) : '') : 'Only you and ' + (isCoach() ? 'the assistant' : esc(COACH)) + ' can read this.') + '</span></div></form>'
    + (isStaff() ? '<form class="card" id="dw-form" style="padding:18px;gap:10px;animation:none" novalidate><span class="eyebrow">Enter a weight by hand</span><span class="small muted">For a weight the client sent in the group. It doesn’t add stars or change the streak.</span><div class="row" style="align-items:flex-end"><div class="field"><label class="lbl" for="dw-date">Day</label><input class="input" id="dw-date" type="date" value="' + TODAY + '" min="' + addDays(TODAY, -14) + '" max="' + TODAY + '"></div><div class="field"><label class="lbl" for="dw-kg">Weight (kg)</label><input class="input num" id="dw-kg" type="number" step="0.1" min="30" max="250" inputmode="decimal" placeholder="e.g. 73.6"></div><button class="btn" type="submit" id="dw-go">Save weight</button></div><div class="err" id="dw-err" role="alert" hidden></div></form>' + swStaffHtml(S.days[c.id]) : '')
    + '<div class="card" style="padding:18px;gap:12px;animation:none"><div class="card-h"><div><span class="eyebrow">Weight trend</span></div><span class="small muted">Started at ' + num(c.start_kg).toFixed(1) + ' kg</span></div><div id="dr-chart"></div></div>'
    + '<div class="card" style="padding:18px;gap:12px;animation:none"><span class="eyebrow">Today so far</span>'
    + [['Water', (d.water || 0) + ' / 10 glasses', (d.water || 0) / 10], ['Meals', meals.length + ' logged · ' + kcal.toLocaleString('en-IN') + ' of ' + c.kcal_target + ' kcal', Math.min(meals.length / 3, 1)], ['Movement', exMin + ' / 30 min', Math.min(exMin / 30, 1)]].map((r) => '<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between" class="small"><strong>' + r[0] + '</strong><span class="muted num">' + r[1] + '</span></div><div class="track"><div class="fill' + (r[2] >= 1 ? ' done' : '') + '" style="width:' + (r[2] * 100).toFixed(0) + '%"></div></div></div>').join('')
    + (stepsLine(d) ? '<div class="small" style="display:flex;justify-content:space-between;gap:12px"><strong>Steps and workout</strong><span class="muted" style="text-align:right">' + stepsLine(d) + '</span></div>' : '')
    + (meals.length ? '<div class="small muted">' + meals.map((m) => esc(m.n)).join(' · ') + '</div>' : '')
    + ((d.photos || []).length ? '<div class="photos big">' + d.photos.map((ph) => photoFig(ph, c.name + ' · ' + ph.t, ph.t)).join('') + '</div>' : '') + '</div>'
    + '<div class="card" style="padding:18px;gap:4px;animation:none"><span class="eyebrow">Last 7 days</span><div id="dr-log"><span class="small muted">Loading…</span></div></div>'
    + (ts.length ? '<div class="card" style="padding:18px;gap:12px;animation:none"><span class="eyebrow">Blood test · ' + fmtShort(ts[ts.length - 1].d) + '</span>' + testsHtml(ts, S.reportUrls) + '</div>' : (c.health_consent_at ? '' : '<div class="small muted">Blood tests: not shared yet.</div>'))
    + (isStaff() ? sbtBlock(c) : '')
    + '<div class="card" style="padding:18px;gap:10px;animation:none"><span class="eyebrow">Meal photos · earlier this week</span><div id="dr-week"><span class="small muted">Loading…</span></div></div>'
    + '<div class="card" style="padding:18px;gap:6px;animation:none"><div class="card-h"><span class="eyebrow">' + (dt ? (dn <= 4 ? 'Diet · day ' + dn + ' of 4' : 'Diet · new one due') : nextDiet(c) ? 'Diet · starts ' + startsTxt(nextDiet(c)) : 'Diet') + '</span>' + (isStaff() ? '<button class="ghost" type="button" data-edit-plan="' + esc(c.id) + '">' + (dt || nextDiet(c) ? 'Write new diet' : 'Write diet') + '</button>' : '') + '</div>' + (dt || nextDiet(c) ? dietHtml(dt || nextDiet(c), 86) + (dt && nextDiet(c) ? '<span class="small muted" style="padding-top:8px">The next diet is sent and starts ' + startsTxt(nextDiet(c)) + '.</span>' : '') : '<span class="small muted">No diet yet.</span>') + '</div>'
    + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span class="eyebrow" style="width:100%">Badges</span>' + BADGES.map((b) => '<span style="display:flex;align-items:center;gap:6px" class="small"><svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true"><path ' + (bs[b.k] ? 'style="fill:' + b.fill + '"' : 'class="hex-l"') + ' d="' + HEX + '"/><g transform="translate(20 20)"><path class="gl' + (bs[b.k] ? ' on' : '') + '" d="' + b.g + '"/></g></svg>' + (bs[b.k] ? b.name : '<span class="muted">' + b.name + '</span>') + '</span>').join('') + '</div>'
    + '<div class="small">Plan ' + fmtShort(c.plan_start) + ' to ' + fmtDay(c.plan_end) + (planLeft(c) < 0 ? ' (ended)' : '') + ' · detox every ' + c.detox_freq + ' days · ' + c.kcal_target + ' kcal target</div>';
  if (isStaff()) h += '<div style="display:flex;gap:10px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:16px"><button class="ghost" style="height:44px" type="button" data-renew="' + esc(c.id) + '">Renew 30 days</button>'
    + (S.rmConfirm === c.id ? '<span class="small" style="align-self:center;flex-basis:100%">Delete ' + esc(first(c.name)) + ', their login, all their logs and their photos? This can’t be undone.</span><button class="ghost" style="height:44px" type="button" data-rm-no="1">Keep</button><button class="ghost danger" style="height:44px" type="button" data-rm-yes="' + esc(c.id) + '">Delete for good</button>' : '<button class="ghost danger" style="height:44px" type="button" data-rm="' + esc(c.id) + '">Delete client</button>') + '</div>';
  body.innerHTML = h; body.scrollTop = keep;
  renderChart(c.goal_kg ? num(c.goal_kg) : null, ws, $('#dr-chart'), num(c.start_kg));
  loadWeekPhotos(c);
  wireStaffSteps(c);
  const wf = $('#dw-form');
  if (wf) wf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const er = $('#dw-err'), fail = (m) => { er.textContent = m; er.hidden = false; };
    const d = $('#dw-date').value, v = parseFloat($('#dw-kg').value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return fail('Pick the day this weight is for.');
    if (!(v >= 30 && v <= 250)) return fail('Enter a weight between 30 and 250 kg, like 73.6.');
    er.hidden = true; const b = $('#dw-go'); b.disabled = true;
    const r = await S.sb.rpc('staff_log_weight', { p_client: c.id, p_d: d, p_kg: Math.round(v * 10) / 10 });
    b.disabled = false;
    if (r.error) return fail(friendly(r.error));
    toast('Weight saved for ' + first(c.name)); await refreshStaff();
  });
  const nf = $('#dn-form');
  if (nf) {
    $('#dn-text').addEventListener('input', (e) => { S.noteDraft = { id: c.id, v: e.target.value }; $('#dn-meta').textContent = 'Not saved yet'; });
    nf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const b = $('#dn-save'), er = $('#dn-err'), v = $('#dn-text').value.trim(); b.disabled = true; er.hidden = true;
      const r = await S.sb.rpc('save_client_note', { p_client: c.id, p_body: v });
      if (r.error) { b.disabled = false; er.textContent = friendly(r.error); er.hidden = false; return; }
      S.noteDraft = null; if (v) S.notes[c.id] = { client_id: c.id, body: v, updated_at: new Date().toISOString(), updated_by: uidNow() }; else delete S.notes[c.id];
      toast(v ? 'Note saved' : 'Note cleared'); renderDrawer();
    });
  }
  const ef = $('#dr-edit');
  if (ef) ef.addEventListener('submit', async (e) => {
    e.preventDefault();
    const er = $('#de-err'), fail = (m) => { er.textContent = m; er.hidden = false; };
    const name = $('#de-name').value.trim().replace(/\s+/g, ' '), gRaw = $('#de-goal').value.trim(), g = gRaw ? parseFloat(gRaw) : null, k = parseInt($('#de-kcal').value, 10), end = $('#de-end').value;
    if (!name) return fail('Enter a name.');
    if (gRaw && !(g >= 30 && g <= 250)) return fail('Goal must be between 30 and 250 kg.');
    if (!(k >= 800 && k <= 4000)) return fail('Calories must be between 800 and 4000.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return fail('Pick the plan end date.');
    S.drawerMode = null;
    await coachUpdate(c.id, { name, goal_kg: g == null ? null : Math.round(g * 10) / 10, kcal_target: k, tier: $('#de-tier').value, plan_end: end, detox_freq: +$('#de-detox').value }, 'Saved');
  });
}

async function loadWeekPhotos(c) {
  const box = $('#dr-week'); if (!box) return;
  const r = await S.sb.from('day_logs').select('d,water,meals,exercise,photos,steps,workout_note').eq('client_id', c.id).gte('d', addDays(TODAY, -6)).lte('d', TODAY).order('d', { ascending: false });
  if (S.drawer !== c.id || !$('#dr-week')) return;
  const lg = $('#dr-log');
  if (lg) {
    const by = {}, kg = {}, cell = (v) => (v ? v : '<span class="none">—</span>'); (r.data || []).forEach((x) => { by[x.d] = x; }); wsOf(c).forEach((x) => { kg[x.d] = x.v; });
    let h = '<div class="wk7 wk7-h"><span>Day</span><span>Kg</span><span>Water</span><span>Meals</span><span>Kcal</span><span>Min</span></div>';
    for (let i = 0; i < 7; i++) {
      const dd = addDays(TODAY, -i), x = by[dd] || {}, m = x.meals || [], mins = (x.exercise || []).reduce((a, e) => a + (+e.min || 0), 0), k = m.reduce((a, e) => a + (+e.k || 0), 0);
      h += '<div class="wk7"><strong>' + (i === 0 ? 'Today' : DOW[parse(dd).getDay()] + ' ' + parse(dd).getDate()) + '</strong><span class="num">' + cell(kg[dd] != null ? kg[dd].toFixed(1) : '') + '</span><span class="num">' + cell(x.water ? x.water + '/10' : '') + '</span><span class="num">' + cell(m.length || '') + '</span><span class="num">' + cell(k ? k.toLocaleString('en-IN') : '') + '</span><span class="num">' + cell(mins || '') + '</span>' + (stepsLine(x) ? '<span class="muted" style="grid-column:1/-1;text-align:left;font-size:12px">' + stepsLine(x) + '</span>' : '') + '</div>';
    }
    lg.innerHTML = r.error ? '<span class="small muted">Couldn’t load the week.</span>' : h;
  }
  const days = ((r.data || [])).filter((x) => x.d < TODAY && (x.photos || []).length);
  if (r.error || !days.length) { $('#dr-week').innerHTML = '<span class="small muted">' + (r.error ? 'Couldn’t load photos.' : 'No photos in the six days before today.') + '</span>'; return; }
  await loadPhotoUrls([].concat(...days.map((x) => x.photos.map((ph) => ph.path))));
  if (S.drawer !== c.id || !$('#dr-week')) return;
  $('#dr-week').innerHTML = days.map((x) => '<span class="eyebrow" style="display:block;margin:8px 0 6px">' + fmtDay(x.d) + '</span><div class="photos big">' + x.photos.map((ph) => photoFig(ph, c.name + ' · ' + fmtDay(x.d) + ' ' + ph.t, ph.t)).join('') + '</div>').join('');
}

/* inbox */
function renderInbox() {
  const ths = inboxThreads(), waiting = ths.filter(needsMe), asstView = isCoach() && S.ibox === 'asst';
  $('#ib-count').textContent = waiting.length ? waiting.length + ' waiting for a reply' : 'All caught up';
  $('#ib-filter').innerHTML = isCoach() ? [['mine', 'My chats'], ['asst', 'Assistant’s chats']].map((f) => '<button class="chip" type="button" data-ibox="' + f[0] + '" aria-pressed="' + ((S.ibox || 'mine') === f[0]) + '">' + f[1] + '</button>').join('') : '';
  if (S.kThread && !ths.find((t) => t.id === S.kThread)) S.kThread = null;
  $('#k-threads').innerHTML = ths.length ? ths.map((t) => '<button class="th-item" type="button" data-kth="' + esc(t.id) + '" aria-pressed="' + (t.id === S.kThread) + '"><span class="avatar"' + (t.kind === 'family' ? ' style="background:var(--slate);color:#fff"' : t.kind === 'team' ? ' style="background:var(--forest);color:#fff"' : '') + '>' + esc(t.kind === 'family' ? 'FG' : initials(threadName(t))) + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><strong style="font-size:14px">' + esc(threadName(t)) + (t.kind === 'family' ? ' <span class="small muted" style="font-weight:500">· family</span>' : t.kind === 'team' ? ' <span class="small muted" style="font-weight:500">· team chat</span>' : '') + '</strong><span class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(t.last_text || (t.kind === 'team' ? 'Only you and ' + (isCoach() ? 'the assistant' : teamName()) + ' see this chat' : 'No messages yet')) + '</span></span>' + (needsMe(t) ? '<span class="dot-new" title="Waiting for a reply"></span>' : '') + '</button>').join('')
    : '<div class="small muted" style="padding:12px">' + (asstView ? 'No chats between clients and the assistant yet.' : 'No conversations yet. Open a client’s profile and tap Message.') + '</div>';
  const kt = ths.find((t) => t.id === S.kThread);
  $('#k-inbox').classList.toggle('open', !!kt && !!S.kOpen);
  $('#k-thread-h').textContent = kt ? threadName(kt) + (kt.kind === 'team' ? ' · team chat, clients can’t see this' : kt.kind === 'family' ? ' · family group' : kt.kind === 'asst' && isCoach() ? ' · with the assistant' : '') + ' · ' + msgTime(kt.last_at) : '';
  $('#k-thread-act').innerHTML = kt && needsMe(kt) ? '<button class="ghost" type="button" data-done-thread="' + esc(kt.id) + '">Mark done</button>' : '';
  $('#k-comp').hidden = !kt;
  paintThread('#k-thread', S.kThread, kt ? 'No messages yet. Say hello.' : 'Pick a conversation.');
}
function renderGroupPeople() {
  const box = $('#grp-people'), sig = S.clients.map((c) => c.id).join();
  if (box.dataset.sig === sig) return; box.dataset.sig = sig;
  box.innerHTML = S.clients.map((c) => '<label style="display:flex;gap:10px;align-items:center;font-size:14px;cursor:pointer"><input type="checkbox" class="cbx" value="' + esc(c.id) + '"> ' + esc(c.name) + '</label>').join('') || '<span class="small muted">Add clients first.</span>';
}
const DRAFTS = {
  checkin: (c) => 'Hi ' + first(c.name) + ', I haven’t seen your logs for a couple of days. How are you doing? Even a quick weigh-in helps us keep your plan on track.',
  nudge: (c) => 'Good morning ' + first(c.name) + '! Don’t forget your weigh-in today.',
  detox: (c) => 'Hi ' + first(c.name) + ', your detox day is coming up. Let us know if you have any questions about it.'
};
function renewalText(c) { const d = planLeft(c); return 'Hi ' + first(c.name) + ', your ' + c.tier + ' plan ' + (d < 0 ? 'ended on ' : 'ends on ') + fmtDay(c.plan_end) + '. Reply here if you’d like to continue and we’ll renew it for you.'; }
async function openClientChat(clientId, draft) {
  const r = await S.sb.rpc('ensure_chat', { p_client: clientId }); if (r.error) { toast(friendly(r.error)); return; }
  S.ibox = 'mine'; S.kThread = r.data; S.kOpen = true; await loadThreads(); await loadMsgs(S.kThread); closeDrawer();
  setTab('messages'); threadNav(); renderInbox(); window.scrollTo({ top: 0, behavior: 'smooth' });
  if (draft != null) $('#k-comp-in').value = draft;
  $('#k-comp-in').focus({ preventScroll: true });
}
function openBroadcast() { setTab('messages'); const f = $('#bc-form'); f.hidden = false; $('#bc-open').setAttribute('aria-expanded', 'true'); $('#bc-err').hidden = true; window.scrollTo({ top: 0, behavior: 'smooth' }); $('#bc-text').focus({ preventScroll: true }); }
function closeBroadcast() { $('#bc-form').hidden = true; $('#bc-open').setAttribute('aria-expanded', 'false'); }
$('#bc-open').addEventListener('click', () => { if ($('#bc-form').hidden) openBroadcast(); else closeBroadcast(); });
$('#bc-cancel').addEventListener('click', closeBroadcast);
$('#bc-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = $('#bc-text').value.trim(), err = $('#bc-err'), tier = $('#bc-tier').value;
  const who = S.clients.filter((c) => tier === 'All' || c.tier === tier).length;
  if (!v) { err.textContent = 'Write the message first.'; err.hidden = false; return; }
  if (!who) { err.textContent = 'There are no clients in that group.'; err.hidden = false; return; }
  if (S.bcConfirm !== v + '|' + tier) { S.bcConfirm = v + '|' + tier; err.textContent = 'This goes to ' + who + ' client' + (who > 1 ? 's' : '') + '. Tap Send broadcast again to confirm.'; err.hidden = false; return; }
  err.hidden = true; const b = $('#bc-go'); b.disabled = true;
  const r = await S.sb.rpc('broadcast', { p_body: v, p_tier: tier }); b.disabled = false; S.bcConfirm = null;
  if (r.error) { err.textContent = friendly(r.error); err.hidden = false; return; }
  $('#bc-text').value = ''; closeBroadcast(); toast('Sent to ' + r.data + ' client' + (r.data === 1 ? '' : 's'));
  await loadThreads(); await loadMsgs(S.kThread); renderStaff();
});
$('#ib-back').addEventListener('click', () => { S.kOpen = false; navKill('thread'); renderInbox(); });
$('#k-comp').addEventListener('submit', async (e) => {
  e.preventDefault(); const v = $('#k-comp-in').value.trim(); if (!v || !S.kThread) return;
  $('#k-comp-in').value = '';
  const r = await S.sb.rpc('send_message', { p_thread: S.kThread, p_body: v });
  if (r.error) { toast(friendly(r.error)); $('#k-comp-in').value = v; return; }
  await loadMsgs(S.kThread); await loadThreads(); renderStaff();
});
$('#k-newgroup').addEventListener('click', (e) => { const f = $('#grp-form'); f.hidden = !f.hidden; e.currentTarget.setAttribute('aria-expanded', String(!f.hidden)); e.currentTarget.textContent = f.hidden ? 'New family group' : 'Cancel'; if (!f.hidden) $('#grp-title').focus(); });
$('#grp-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('#grp-title').value.trim(), ids = [...document.querySelectorAll('#grp-people input:checked')].map((x) => x.value), err = $('#grp-err');
  if (!title) { err.textContent = 'Give the group a name.'; err.hidden = false; return; }
  if (ids.length < 2) { err.textContent = 'Pick at least two people.'; err.hidden = false; return; }
  err.hidden = true;
  const r = await S.sb.rpc('create_family_group', { p_title: title, p_clients: ids });
  if (r.error) { err.textContent = friendly(r.error); err.hidden = false; return; }
  $('#grp-form').reset(); $('#grp-form').hidden = true; $('#k-newgroup').textContent = 'New family group'; $('#k-newgroup').setAttribute('aria-expanded', 'false');
  S.kThread = r.data; await loadThreads(); await loadMsgs(S.kThread); renderInbox(); toast(title + ' created');
});

/* diets: the coach writes a fresh one for each client every 4 days */
function dietStatus(c) {
  const dt = curDiet(c), nx = nextDiet(c); if (!dt) return nx ? ['ok', 'Starts ' + startsTxt(nx), 3] : ['over', 'No diet yet', 0];
  const dn = dietDay(dt);
  if (nx && dn >= 4) return ['ok', 'Next starts ' + startsTxt(nx), 3];
  return dn > 4 ? ['over', 'Due ' + (dn - 4) + (dn - 4 === 1 ? ' day ago' : ' days ago'), 1] : dn === 4 ? ['soon', 'Ends today', 2] : ['ok', 'Day ' + dn + ' of 4', 3];
}
function fillDiet(dt) { const m = dietMeals(dt); [0, 1, 2, 3, 4].forEach((i) => { $('#dc-m' + i).value = untag(m[i]); $('#dc-veg-' + i).value = tagOf(m[i]); }); $('#dc-notes').value = dt.notes || ''; $('#dc-am').value = dt.morning || ''; $('#dc-pm').value = dt.night || ''; }
// the links the client sees (set in config.js), with copy buttons for the team
const linkLabels = () => [['shop', LBL.en.shop], ['website', LBL.en.web]].concat(...TEAS.map((t) => [[t[1], LBL.en.onAmazon(t[0])]].concat(t[2] ? [[t[2], LBL.en.askAbout(t[0])]] : [])), SOCIALS);
function renderAppLinks() {
  const K = CFG.links || {};
  $('#app-links-list').innerHTML = linkLabels().map(([k, l]) => K[k]
    ? '<div class="list-row"><span style="flex:1;min-width:0"><strong>' + l + '</strong><br><a href="' + esc(K[k]) + '" target="_blank" rel="noopener" class="small" style="word-break:break-all">' + esc(K[k]) + '</a></span><button class="ghost" type="button" data-copy-link="' + esc(K[k]) + '">Copy</button></div>'
    : '<div class="list-row"><span style="flex:1"><strong>' + l + '</strong> <span class="small muted">not added yet</span></span></div>').join('');
}
function renderDiet() {
  renderAppLinks(); loadRecipes();
  const rank = new Map(S.clients.map((c) => [c.id, dietStatus(c)[2]]));
  const cs = S.clients.slice().sort((a, b) => rank.get(a.id) - rank.get(b.id) || a.name.localeCompare(b.name));
  if (!S.sel || !cs.find((c) => c.id === S.sel)) { S.sel = cs[0] ? cs[0].id : null; S.dietFor = null; }
  const sc = cs.find((c) => c.id === S.sel), dsel = $('#dc-client');
  $('#dc-list').innerHTML = cs.length ? cs.map((c) => { const st = dietStatus(c);
    return '<button class="th-item" type="button" data-diet-client="' + esc(c.id) + '" aria-pressed="' + (c.id === S.sel) + '"><span class="avatar">' + esc(initials(c.name)) + '</span><span style="flex:1;min-width:0;display:flex;flex-direction:column"><strong style="font-size:14px">' + esc(c.name) + '</strong><span class="status ' + st[0] + '" style="text-align:left">' + st[1] + '</span></span></button>'; }).join('')
    : '<div class="small muted" style="padding:12px">Add a client first.</div>';
  const opts = cs.map((c) => '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join('');
  if (dsel.dataset.sig !== opts) { dsel.innerHTML = opts; dsel.dataset.sig = opts; }
  $('#dc-form').hidden = !sc;
  if (!sc) { $('#dc-h').textContent = 'Diet'; $('#dc-eyebrow').textContent = 'Diet'; $('#dc-current').innerHTML = '<div class="empty">Add a client to write their diet.</div>'; $('#dc-history').innerHTML = ''; renderDetoxStaff(null); if (trDietId) trClose(); return; }
  dsel.value = sc.id;
  const all = S.diets[sc.id] || [], dt = curDiet(sc), nx = nextDiet(sc), dn = dt ? dietDay(dt) : 0, st = dietStatus(sc), span = (x) => fmtDay(dietDay1(x)) + ' to ' + fmtDay(addDays(dietDay1(x), 3));
  if (trDietId && !all.some((x) => x.id === trDietId)) trClose();   // the translation box was open for another client's diet, or one that is gone
  $('#dc-h').textContent = sc.name; $('#dc-eyebrow').textContent = 'Diet · ' + st[1];
  $('#dc-current').innerHTML = (dt ? '<div class="notice" style="margin-bottom:6px"><strong>' + (dn <= 4 ? 'Current diet' : 'Last diet') + '</strong> · ' + span(dt) + (dn > 4 && !nx ? ' · ' + esc(first(sc.name)) + ' is still following this until you send a new one' : '') + '</div>' + dietHtml(dt, 96) + '<div class="row" style="margin:8px 0 0"><button class="ghost" type="button" data-diet-edit="' + esc(dt.id) + '">Edit this diet</button><button class="ghost" type="button" data-diet-share="' + esc(dt.id) + '">Share diet</button><button class="ghost" type="button" data-diet-tr="' + esc(dt.id) + '">Translate</button></div>' : '')
    + (nx ? '<div class="notice" style="margin:' + (dt ? 16 : 0) + 'px 0 6px"><strong>' + (dt ? 'Next diet' : 'New diet') + '</strong> · ' + span(nx) + ' · sent, ' + esc(first(sc.name)) + ' can already see it</div>' + dietHtml(nx, 96) + '<div class="row" style="margin:8px 0 0"><button class="ghost" type="button" data-diet-edit="' + esc(nx.id) + '">Edit the next diet</button><button class="ghost" type="button" data-diet-share="' + esc(nx.id) + '">Share diet</button><button class="ghost" type="button" data-diet-tr="' + esc(nx.id) + '">Translate</button></div>' : '')
    || '<div class="empty">' + esc(first(sc.name)) + ' has no diet yet. Write the first one below.</div>';
  if (S.dietFor !== sc.id) {
    S.dietFor = sc.id; S.dietEdit = null; fillDiet({ meals: [], notes: '' }); $('#dc-err').hidden = true;
    const tmr = addDays(TODAY, 1), after = nx ? addDays(dietDay1(nx), 4) : dt && dn <= 4 ? addDays(dietDay1(dt), 4) : tmr;
    $('#dc-start').value = after > tmr ? after : tmr;
  }
  // editing a diet that is already sent: the form keeps its start date, so saving updates that diet in place
  const ed = S.dietEdit ? all.find((x) => x.id === S.dietEdit) : null;
  S.dietEdit = ed ? ed.id : null;
  $('#dc-start').disabled = !!ed;
  $('#dc-form-h').textContent = ed ? 'Editing the diet from ' + fmtDay(dietDay1(ed)) + ' for ' + first(sc.name) : 'New diet for ' + first(sc.name);
  $('#dc-go').textContent = ed ? 'Save changes' : 'Send diet';
  $('#dc-cancel').hidden = !ed;
  renderDetoxStaff(sc);
  renderPicks();
  $('#dc-copy').hidden = !all.length;
  const others = cs.filter((c) => c.id !== sc.id && (S.diets[c.id] || []).length), fsel = $('#dc-from'), fo = '<option value="">Copy from another client…</option>' + others.map((c) => '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join('');
  fsel.hidden = !others.length; if (fsel.dataset.sig !== fo) { fsel.innerHTML = fo; fsel.dataset.sig = fo; }
  const past = all.slice().reverse().slice(0, 6);
  $('#dc-history').innerHTML = past.length ? '<span class="eyebrow" style="display:block;margin-bottom:4px">Diets sent to ' + esc(first(sc.name)) + '</span>' + past.map((x) => {
    const open = S.dietView === x.id;
    return '<div class="dc-hist"><span style="min-width:0;display:flex;flex-direction:column"><strong style="font-size:14px">' + span(x) + (dietDay1(x) > TODAY ? ' · upcoming' : '') + '</strong><span class="small muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc([x.morning].concat(dietMeals(x), [x.night]).filter(Boolean).join(' · ')) + '</span></span>'
      + '<span style="display:flex;gap:6px;flex-wrap:wrap"><button class="ghost" type="button" aria-expanded="' + open + '" data-diet-view="' + esc(x.id) + '">' + (open ? 'Hide' : 'View') + '</button><button class="ghost" type="button" data-diet-reuse="' + esc(x.id) + '">Reuse</button><button class="ghost danger" type="button" data-diet-del="' + esc(x.id) + '">Delete</button></span></div>'
      + (open ? '<div style="padding:4px 0 14px">' + dietHtml(x, 96) + '</div>' : '');
  }).join('') : '';
}
$('#dc-client').addEventListener('change', (e) => { S.sel = e.target.value; S.dietFor = null; S.dietEdit = null; renderDiet(); });
$('#dc-copy').addEventListener('click', () => { const all = S.diets[S.sel] || []; if (all.length) { fillDiet(all[all.length - 1]); $('#dc-m0').focus(); } });
$('#dc-from').addEventListener('change', (e) => { const id = e.target.value, all = S.diets[id] || [], c = S.clients.find((x) => x.id === id); e.target.value = ''; if (!all.length || !c) return; fillDiet(all[all.length - 1]); toast('Copied ' + first(c.name) + '’s latest diet. Edit it, then send.'); $('#dc-m0').focus(); });
$('#dc-form').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!isStaff() || !S.sel) return;
  const err = $('#dc-err'), fail = (m) => { err.textContent = m; err.hidden = false; };
  const texts = [0, 1, 2, 3, 4].map((i) => $('#dc-m' + i).value.trim()), meals = texts.map((x, i) => withTag($('#dc-veg-' + i).value, x)), start = $('#dc-start').value, cid = S.sel, c = S.clients.find((x) => x.id === cid);
  const en = { morning: $('#dc-am').value.trim(), meals, night: $('#dc-pm').value.trim(), notes: $('#dc-notes').value.trim() };
  if (!texts.some(Boolean)) return fail('Write at least one meal.');
  // a meal is stored with its Veg / Non-veg label in front, 400 characters in all: said here, so nothing is cut off silently
  const long = meals.findIndex((m) => m.length > 400), over = long > -1 ? meals[long].length - 400 : 0;
  if (over) return fail(MEALS[long] + ' is too long by ' + over + (over === 1 ? ' character' : ' characters') + (tagOf(meals[long]) ? ' (its ' + tagOf(meals[long]) + ' label counts too)' : '') + '. Shorten it, then try again.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return fail('Pick the day this diet starts.');
  err.hidden = true; const b = $('#dc-go'), editing = !!S.dietEdit; b.disabled = true; b.innerHTML = '<span class="spin"></span> ' + (editing ? 'Saving…' : 'Sending…');
  // the diet this save replaces, when there is one: its translations carry over where the English stays the same
  const old = () => S.sb.from('diets').select('meals,notes,morning,night,i18n').eq('client_id', cid), got = (q) => q.maybeSingle().then((x) => x.data || null, () => null);
  // a new diet: the client's latest one stands in, so a diet copied from it keeps the translations (and the team's corrections) of the parts left as they were
  const was = (await got(old().eq('start_date', start))) || (await got(old().order('start_date', { ascending: false }).limit(1)));
  const r = await S.sb.rpc('save_diet', { p_client: cid, p_start: start, p_meals: meals, p_notes: en.notes || null, p_morning: en.morning || null, p_night: en.night || null });
  b.textContent = editing ? 'Save changes' : 'Send diet';
  if (r.error) { b.disabled = false; return fail(friendly(r.error)); }
  if (trDietId === r.data) trClose();   // the translation box holds the text this save has just replaced
  if (r.data) { const id = r.data, go = translateDiet(id, en, was); trGoing[id] = go; go.finally(() => { if (trGoing[id] === go) delete trGoing[id]; }); }
  S.dietFor = null; S.dietEdit = null; toast((editing ? 'Changes saved for ' : 'Diet sent to ') + first(c.name));
  // the button stays off until the list shows this save: a second press would save from a list that does not have it yet
  try { for (let i = 0; staffBusy && i < 100; i++) await new Promise((res) => setTimeout(res, 50)); await refreshStaff(); } finally { b.disabled = false; }
});

// the team's detox card in the Diet tab: shows the current menu, and saves a new one (text, a file, or both)
function renderDetoxStaff(sc) {
  $('#dz-card').hidden = !sc; if (!sc) return;
  const z = (S.detox || {})[sc.id], has = z && (z.body || z.file_path);
  $('#dz-h').textContent = 'Detox menu for ' + first(sc.name);
  $('#dz-current').innerHTML = has
    ? '<div class="notice" style="margin-bottom:10px"><strong>Current menu</strong> · updated ' + esc(fmtShort(String(z.updated_at).slice(0, 10))) + '. Saving below replaces it.</div>'
      + (z.body ? '<p class="detox-text">' + esc(z.body) + '</p>' : '') + (z.file_path ? '<span class="small">File: ' + esc(z.file_name || 'attached file') + '</span>' : '')
      + '<div class="row" style="margin:8px 0 14px"><button class="ghost danger" type="button" data-detox-del="' + esc(sc.id) + '">Remove this detox menu</button></div>'
    : '<div class="small muted" style="margin-bottom:12px">No detox menu yet for ' + esc(first(sc.name)) + '.</div>';
}
$('#dz-form').addEventListener('submit', (e) => {
  e.preventDefault(); if (!isStaff() || !S.sel) return;
  const err = $('#dz-err'), fail = (m) => { err.textContent = m; err.hidden = false; };
  const body = $('#dz-body').value.trim(), file = $('#dz-file').files[0], c = S.clients.find((x) => x.id === S.sel);
  if (!body && !file) return fail('Write the menu or attach a file.');
  if (file && file.size > 50 * 1024 * 1024) return fail('That file is over 50 MB.');
  err.hidden = true; const b = $('#dz-go'); b.disabled = true; b.innerHTML = '<span class="spin"></span> Saving…';
  const reset = () => { b.disabled = false; b.textContent = 'Save detox menu'; };
  (async () => {
    let path = null, name = null;
    if (file) {
      path = S.sel + '/' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + '-' + file.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(-60);
      name = file.name.slice(0, 200);
      const up = await S.sb.storage.from('detox').upload(path, file, { contentType: file.type || 'application/octet-stream' });
      if (up.error) { reset(); return fail(friendly(up.error)); }
    }
    const r = await S.sb.rpc('save_detox_menu', { p_client: S.sel, p_body: body || null, p_file: path, p_file_name: name });
    reset();
    if (r.error) return fail(friendly(r.error));
    $('#dz-body').value = ''; $('#dz-file').value = ''; toast('Detox menu saved for ' + first(c.name)); await refreshStaff();
  })();
});

/* renewals + detox */
function renderPlans() {
  const cs = S.clients;
  const rn = cs.filter((c) => planLeft(c) <= 14).sort((a, b) => planLeft(a) - planLeft(b));
  $('#rn-list').innerHTML = rn.length ? rn.map((c) => { const d = planLeft(c);
    return '<div class="dx-row" style="grid-template-columns:minmax(0,1fr) auto"><span style="display:flex;flex-direction:column;min-width:0"><strong style="font-size:14px">' + esc(c.name) + '</strong><span class="small muted">' + esc(c.tier) + ' · ' + (d < 0 ? 'ended ' + fmtShort(c.plan_end) : 'ends ' + fmtDay(c.plan_end)) + '</span></span><span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end"><span class="status ' + (d < 0 ? 'over' : d <= 3 ? 'soon' : 'ok') + '">' + (d < 0 ? 'Lapsed ' + (-d) + 'd' : d === 0 ? 'Today' : d + 'd left') + '</span><button class="ghost" type="button" data-remind="' + esc(c.id) + '">Remind</button><button class="ghost coach-only" type="button" data-renew="' + esc(c.id) + '">Renew 30 days</button></span></div>'; }).join('') : '<div class="small muted">No plans end in the next 14 days.</div>';
  const dx = cs.filter((c) => detoxUntil(c) <= 7).sort((a, b) => detoxUntil(a) - detoxUntil(b));
  $('#dx-list').innerHTML = dx.length ? dx.map((c) => { const u = detoxUntil(c);
    return '<div class="dx-row" style="grid-template-columns:minmax(0,1fr) auto"><span style="display:flex;flex-direction:column;min-width:0"><strong style="font-size:14px">' + esc(c.name) + '</strong><span class="small muted">' + (u < 0 ? 'Was due ' : 'Due ') + fmtDay(addDays(TODAY, u)) + ' · every ' + c.detox_freq + ' days · ' + c.detox_done + ' done</span></span>'
      + '<span style="display:flex;gap:6px;align-items:center"><span class="status ' + (u < 0 ? 'over' : u <= 1 ? 'soon' : 'ok') + '">' + (u < 0 ? 'Overdue ' + (-u) + 'd' : u === 0 ? 'Today' : 'In ' + u + 'd') + '</span><button class="ghost coach-only" type="button" data-detox="' + esc(c.id) + '">Mark done</button></span></div>'; }).join('') : '<div class="small muted">No detox days in the next week.</div>';
}

/* ================================================================== */
/*  MESSAGING (shared)                                                 */
/* ================================================================== */
async function loadThreads() { const r = fixErr(await S.sb.from('threads').select('*').order('last_at', { ascending: false })); S.threads = r.data || []; }
async function loadMsgs(tid) {
  if (!tid) return;
  const r = fixErr(await S.sb.from('messages').select('id,thread_id,sender,sender_name,from_staff,body,reactions,broadcast,created_at').eq('thread_id', tid).order('created_at', { ascending: false }).limit(200));
  S.msgs[tid] = (r.data || []).slice().reverse();
}
function threadHtml(rows, emptyText) {
  const me = uidNow();
  if (!rows || !rows.length) return '<div class="small muted" style="margin:auto;text-align:center">' + esc(emptyText) + '</div>';
  return rows.map((m) => {
    const mine = m.sender === me, re = m.reactions || {};
    const btns = REACTS.map((e) => { const who = re[e] || [], on = who.indexOf(me) > -1; if (!who.length && mine) return '';
      return '<button class="react" type="button" data-react="' + e + '" data-mid="' + esc(m.id) + '" aria-pressed="' + on + '" aria-label="React ' + e + (who.length ? ' (' + who.length + ')' : '') + '">' + e + (who.length ? '<span class="n">' + who.length + '</span>' : '') + '</button>'; }).join('');
    return '<div class="msg' + (mine ? ' mine' : '') + (m.from_staff ? ' coachmsg' : '') + '"><span class="who">' + esc(mine ? 'You' : m.sender_name) + ' · ' + msgTime(m.created_at) + (m.broadcast ? ' · sent to all clients' : '') + '</span><div class="bubble">' + esc(m.body) + '</div>' + (btns ? '<div class="reacts">' + btns + '</div>' : '') + '</div>';
  }).join('');
}
function paintThread(sel, tid, emptyText) {
  const box = $(sel), rows = S.msgs[tid] || [], sig = tid + ':' + rows.length + ':' + (rows.length ? rows[rows.length - 1].id : '');
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.innerHTML = threadHtml(rows, emptyText);
  if (box.dataset.sig !== sig || nearBottom) box.scrollTop = box.scrollHeight;
  box.dataset.sig = sig;
}
function testsHtml(list, urls) {
  const tl = list[list.length - 1], tp = list[list.length - 2];
  if (!tl) return '<div class="empty">No blood tests yet. Add your latest report to track HbA1c and cholesterol over time.</div>';
  return '<div class="hl">' + TESTS.map((T) => { const v = tl[T[0]] == null ? null : +tl[T[0]];
    if (v == null) return '<div><span class="eyebrow">' + T[1] + '</span><strong>—</strong><span class="small muted">Not tested</span></div>';
    const l = T[3](v), pv = tp && tp[T[0]] != null ? +tp[T[0]] : null, dl = pv == null ? null : v - pv, better = dl == null ? null : dl * T[5] > 0;
    return '<div><span class="eyebrow">' + T[1] + '</span><strong class="num ' + LVL[l] + '">' + v + '<span class="small muted" style="font:500 12px var(--sans)"> ' + T[2] + '</span></strong><span class="small ' + LVL[l] + '" style="font-weight:600">' + T[6][l] + '</span><span class="small muted">'
      + (dl == null || dl === 0 ? 'Target ' + T[4] : (dl > 0 ? '▲ ' : '▼ ') + Math.abs(dl).toFixed(T[0] === 'hba1c' ? 1 : 0) + ' · ' + (better ? '<span class="st-ok">better</span>' : '<span class="st-bad">worse</span>')) + '</span></div>'; }).join('') + '</div>'
    + (tl.file_path && urls && urls[tl.file_path] ? '<a class="small" href="' + esc(urls[tl.file_path]) + '" target="_blank" rel="noopener">Open the attached report</a>' : '');
}
let liveTimer = null, coachTimer = null;
function startRealtime() {
  if (S.rt || !S.sb.channel) return;
  const kick = () => { clearTimeout(liveTimer); liveTimer = setTimeout(onLive, 250); };
  // client, diet and blood-test changes: the team's screens reload straight away (not on the 60-second timer)
  const kickCoach = () => { clearTimeout(coachTimer); coachTimer = setTimeout(() => { if (S.session && !$('#app').hidden && S.role !== 'client' && !S.drawer) refreshStaff(); }, 250); };
  try {
    S.rt = S.sb.channel('sf-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, kick)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'threads' }, kick)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'photo_comments' }, kick)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'photo_reactions' }, kick)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'clients' }, kickCoach)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'diets' }, kickCoach)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'detox_menus' }, kickCoach)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'blood_tests' }, kickCoach)
      .subscribe();
  } catch (e) { S.rt = null; }
}
async function onLive() {
  if (!S.session || $('#app').hidden) return;
  try {
    await loadThreads(); await loadComments();
    if (S.role === 'client') { await loadPhotoUrls(S.pcs.map((x) => x.path)); await loadMsgs(S.openThread); renderClientMsgs(); renderPhotoComments(); renderToday(); }
    else { await loadMsgs(S.kThread); renderInbox(); renderStaff(); }
    if (S.zoom) renderZoom();
  } catch (e) { /* the next refresh catches up */ }
}

/* ================================================================== */
/*  CLICKS + LIFECYCLE                                                 */
/* ================================================================== */
document.addEventListener('click', (e) => {
  if (e.target.closest('.drawer-bg')) { closeDrawer(); return; }
  const row = e.target.closest('tr[data-row]');
  const t = e.target.closest('button');
  if (!t && row) { openDrawer(row.dataset.row); return; }
  if (!t) return;
  if (t.dataset.eye) { const i = document.getElementById(t.dataset.eye), on = i.type === 'password'; i.type = on ? 'text' : 'password'; t.textContent = on ? 'Hide' : 'Show'; t.setAttribute('aria-pressed', String(on)); t.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); return; }
  if (t.id === 'retry') { route(); return; }
  if (t.hasAttribute('data-signout')) { signOut(); return; }
  if (t.dataset.closeModal) { closeModal(); return; }
  if (t.id === 'me-login-btn') { showLoginForm(true); return; }
  if (t.id === 'me-login-cancel') { showLoginForm(false); return; }
  if (t.id === 'me-inst-btn') { showInstall($('#me-inst').hidden); return; }
  if (t.id === 'me-data') { downloadData(t); return; }
  if (t.id === 'me-inst-go' && installEvt) { const ev = installEvt; installEvt = null; ev.prompt(); showInstall(false); return; }
  if (t.id === 'snd') { SOUND = !SOUND; lsSet('sf-sound', SOUND ? '1' : '0'); syncSound(); if (SOUND) sfx('star'); return; }
  if (!S.session) return;
  if (t.dataset.zoom) { openZoom(t.dataset.zoom, t.dataset.cap); return; }
  if (t.id === 'nt-on' || t.id === 'me-nt-on') { enablePush(t); return; }
  if (t.id === 'rf') { if (t.classList.contains('busy')) return; t.classList.add('busy'); (S.role === 'client' ? refreshClient() : refreshStaff()).then((ok) => { t.classList.remove('busy'); if (ok) toast('Up to date'); }); return; }
  if (t.id === 'nt-later') { lsSet('sf-nt-later', String(Date.now() + 3 * 864e5)); renderNotify(); return; }
  if (t.id === 'nt-install' && installEvt) { const ev = installEvt; installEvt = null; ev.prompt(); renderNotify(); return; }
  // client
  if (t.dataset.ctab && S.role === 'client') { if (t.dataset.ctab === 'chat' && t.dataset.thread) openChat(t.dataset.thread); else setCTab(t.dataset.ctab, t.dataset.focus); return; }
  if (t.id === 'wt-edit') { $('#wt-form').hidden = false; $('#wt-done').hidden = true; $('#wt-done').style.display = ''; $('#wt-in').value = curOf(S.me, S.weights).toFixed(1); $('#wt-in').focus(); return; }
  if (t.dataset.glass != null) {
    sfx('water'); const i = +t.dataset.glass, cur = (S.day && S.day.water) || 0, next = (i + 1 === cur) ? i : i + 1;
    S.lastGlass = i; S.day = Object.assign(S.day || emptyDay(), { water: next }); paintGlasses(next); $('#wa-h').textContent = next + ' of 10 glasses';
    logDay('water', { n: next }, 'Water goal done'); return;
  }
  if (t.dataset.food) { const f = FOODS.find((x) => x.n === t.dataset.food); S.pick = { n: f.n, s: f.s, k: f.k, q: 1 }; renderFood(); $('#fp-add').focus({ preventScroll: true }); return; }
  if (t.dataset.foodOwn) { const nm = S.q.trim().replace(/\s+/g, ' ').slice(0, 48), est = estimateFood(nm); S.pick = { n: nm.charAt(0).toUpperCase() + nm.slice(1), own: true, k: est ? est.k : null, est: est ? est.n + ' (' + est.s + ')' : null, q: 1 }; renderFood(); $(est ? '#fp-add' : '#fp-k').focus({ preventScroll: true }); return; }
  if (t.dataset.fpSet && S.pick) { S.pick.q = +t.dataset.fpSet; renderPick(); return; }
  if (t.dataset.fpStep && S.pick) { S.pick.q = Math.min(20, Math.max(0.5, S.pick.q + +t.dataset.fpStep)); renderPick(); return; }
  if (t.id === 'fp-add' && S.pick) { addPicked(); return; }
  if (t.id === 'fp-cancel') { S.pick = null; renderFood(); $('#food-in').focus(); return; }
  if (t.dataset.rmMeal != null) { logDay('meal_remove', { i: +t.dataset.rmMeal }, ''); return; }
  if (t.dataset.ex) { S.exType = t.dataset.ex; renderClient(); return; }
  if (t.dataset.lb) { S.lb = t.dataset.lb; renderLeaderboard(); return; }
  if (t.dataset.thread) { S.openThread = t.dataset.thread; loadMsgs(S.openThread).then(renderClientMsgs).catch((er) => toast(friendly(er))); return; }
  if (t.dataset.react) {
    const tid = S.role === 'client' ? S.openThread : S.kThread;
    S.sb.rpc('react', { p_message: t.dataset.mid, p_emoji: t.dataset.react }).then(async (r) => { if (r.error) { toast(friendly(r.error)); return; } sfx('tap'); await loadMsgs(tid); if (S.role === 'client') renderClientMsgs(); else renderInbox(); });
    return;
  }
  if (!isStaff()) return;
  // staff
  // "avg lost" opens the clients table sorted by loss, highest first
  if (t.dataset.kpiSort) { S.sortK = t.dataset.kpiSort; S.sortDir = -1; S.tier = 'All'; S.cq = ''; setTab('clients'); renderClientsTable(); return; }
  if (t.dataset.tab && !t.dataset.go) { setTab(t.dataset.tab); return; }
  if (t.dataset.kth) { S.kThread = t.dataset.kth; S.kOpen = true; if (t.dataset.go) { S.ibox = 'mine'; setTab(t.dataset.go); } threadNav(); loadMsgs(S.kThread).then(() => { renderInbox(); if (t.dataset.go) window.scrollTo({ top: 0, behavior: 'smooth' }); }).catch((er) => toast(friendly(er))); return; }
  if (t.dataset.doneThread) { S.sb.rpc('mark_thread_done', { p_thread: t.dataset.doneThread }).then(async (r) => { if (r.error) { toast(friendly(r.error)); return; } await loadThreads(); renderStaff(); toast('Marked as done'); }); return; }
  if (t.dataset.msgClient) { const c = S.clients.find((x) => x.id === t.dataset.msgClient); const dr = t.dataset.draft && DRAFTS[t.dataset.draft]; openClientChat(t.dataset.msgClient, c ? (dr ? dr(c) : 'Hi ' + first(c.name) + ', ') : ''); return; }
  if (t.dataset.remind) {
    const c = S.clients.find((x) => x.id === t.dataset.remind); if (!c) return; t.disabled = true;
    S.sb.rpc('ensure_chat', { p_client: c.id }).then(async (r) => {
      if (r.error) { toast(friendly(r.error)); t.disabled = false; return; }
      const s2 = await S.sb.rpc('send_message', { p_thread: r.data, p_body: renewalText(c) });
      if (s2.error) { toast(friendly(s2.error)); t.disabled = false; return; }
      toast('Renewal reminder sent to ' + first(c.name)); await loadThreads(); renderStaff();
    });
    return;
  }
  if (t.dataset.tier) { S.tier = t.dataset.tier; renderClientsTable(); return; }
  if (t.dataset.tkGroup) { S.tkOpen[t.dataset.tkGroup] = !S.tkOpen[t.dataset.tkGroup]; renderTasks(buildTasks()); return; }
  if (t.dataset.ciAll) { S.ciAll = !S.ciAll; renderCheckins(); return; }
  if (t.dataset.sort) { const k = t.dataset.sort; if (S.sortK === k) S.sortDir = -S.sortDir; else { S.sortK = k; S.sortDir = (k === 'name' || k === 'last' || k === 'end') ? 1 : -1; } renderClientsTable(); return; }
  if (t.dataset.pick) { openDrawer(t.dataset.pick, t.dataset.dmode || null); return; }
  if (t.dataset.closeDrawer) { closeDrawer(); return; }
  if (t.dataset.ibox) { S.ibox = t.dataset.ibox; S.kOpen = false; navKill('thread'); const m = inboxThreads(); S.kThread = (m.find(needsMe) || m[0] || {}).id || null; loadMsgs(S.kThread).then(renderInbox).catch((er) => toast(friendly(er))); return; }
  if (t.dataset.openBc) { openBroadcast(); return; }
  if (t.dataset.dietClient) { S.sel = t.dataset.dietClient; S.dietFor = null; S.dietEdit = null; renderDiet(); return; }
  if (t.dataset.detoxDel && isStaff()) {
    if (!window.confirm('Remove this detox menu? The client will no longer see it.')) return;
    t.disabled = true; S.sb.rpc('delete_detox_menu', { p_client: t.dataset.detoxDel }).then(({ error }) => { if (error) { toast(friendly(error)); t.disabled = false; } else { toast('Detox menu removed'); refreshStaff(); } }); return;
  }
  if (t.dataset.rxKind) { reactPhoto(t); return; }
  if (t.dataset.dietView && isStaff()) { S.dietView = S.dietView === t.dataset.dietView ? null : t.dataset.dietView; renderDiet(); return; }
  if (t.dataset.dietReuse && isStaff()) { const dd = [].concat(...Object.values(S.diets)).find((x) => x.id === t.dataset.dietReuse); if (dd) { S.dietFor = null; S.dietEdit = null; renderDiet(); fillDiet(dd); $('#dc-m0').focus(); } return; }
  if (t.dataset.dietShare) { const dd = [S.diet, S.dietNext].concat([].concat(...Object.values(S.diets || {}))).filter(Boolean).find((x) => x.id === t.dataset.dietShare); if (dd) shareDiet(dd, isStaff() ? 'en' : curLang()); return; }
  if (t.dataset.dietTr && isStaff()) { openTranslate(t.dataset.dietTr); return; }
  if (t.dataset.dietEdit && isStaff()) { const dd = (S.diets[S.sel] || []).find((x) => x.id === t.dataset.dietEdit); if (dd) { S.dietEdit = dd.id; S.dietFor = S.sel; fillDiet(dd); $('#dc-start').value = dd.start_date; $('#dc-err').hidden = true; renderDiet(); $('#dc-form').scrollIntoView({ block: 'start', behavior: 'smooth' }); } return; }
  if (t.id === 'dc-cancel' && isStaff()) { S.dietFor = null; S.dietEdit = null; renderDiet(); return; }
  if (t.dataset.dietDel && isStaff()) {
    if (!window.confirm('Delete this diet? The client will no longer see it, and it can’t be undone.')) return;
    t.disabled = true; S.sb.rpc('delete_diet', { p_id: t.dataset.dietDel }).then(({ error }) => { if (error) { toast(friendly(error)); t.disabled = false; } else { toast('Diet deleted'); refreshStaff(); } }); return;
  }
  if (t.dataset.firstClient) { setTab('clients'); if ($('#add-form').hidden) $('#add-toggle').click(); return; }
  if (t.dataset.copyLink) { copyText(t.dataset.copyLink); return; }
  if (t.dataset.copyCred) { copyText(S.cred ? S.cred.text : ''); return; }
  if (t.dataset.credClose) { S.cred = null; renderCred(); return; }
  if (t.dataset.copyDcred) { copyText(S.dcred || ''); return; }
  if (!isStaff()) return;
  if (t.dataset.sbt != null) { S.sbtOpen = S.sbtOpen === S.drawer ? null : S.drawer; renderDrawer(); return; }
  // the assistant may edit details, renew, and delete clients; everything below is coach only
  const staffOk = t.dataset.dmode === 'edit' || t.dataset.renew != null || t.dataset.rm != null || t.dataset.rmNo != null || t.dataset.rmYes != null || t.dataset.editPlan != null;
  // the team (coach and assistant) can use everything below
  // coach only
  if (t.dataset.dmode != null && t.dataset.for) { S.drawerMode = t.dataset.dmode || null; S.dcred = null; S.rmConfirm = null; renderDrawer(); return; }
  if (t.dataset.resetGo) {
    const c = S.clients.find((x) => x.id === t.dataset.resetGo), pr = c && profOf(c); if (!pr || !pr.username) return;
    const pw = tempPassword(); t.disabled = true;
    S.sb.rpc('reset_password', { p_username: pr.username, p_new_password: pw }).then(async (r) => {
      if (r.error) { toast(friendly(r.error)); t.disabled = false; return; }
      S.dcred = loginMessage(c.name, pr.username, pw); await refreshStaff(); S.drawerMode = 'reset'; renderDrawer();
    });
    return;
  }
  if (t.dataset.renew) { const c = S.clients.find((x) => x.id === t.dataset.renew); if (!c) return; const base = planLeft(c) < 0 ? TODAY : c.plan_end; coachUpdate(c.id, { plan_end: addDays(base, 30) }, first(c.name) + '’s plan now runs to ' + fmtShort(addDays(base, 30))); return; }
  if (t.dataset.detox) { t.disabled = true; S.sb.rpc('coach_mark_detox', { p_client: t.dataset.detox }).then(({ error }) => { if (error) { toast(friendly(error)); t.disabled = false; } else { toast('Detox day recorded'); refreshStaff(); } }); return; }
  if (t.dataset.editPlan) { S.sel = t.dataset.editPlan; S.dietFor = null; closeDrawer(); setTab('diet'); renderDiet(); window.scrollTo({ top: 0, behavior: 'smooth' }); $('#dc-m0').focus({ preventScroll: true }); return; }
  if (t.dataset.rm) { S.rmConfirm = t.dataset.rm; renderDrawer(); return; }
  if (t.dataset.rmNo) { S.rmConfirm = null; renderDrawer(); return; }
  if (t.dataset.rmYes) { const id = t.dataset.rmYes; t.disabled = true; t.innerHTML = '<span class="spin"></span> Deleting…'; deleteClient(id).then((err) => { if (err) { toast(err); t.disabled = false; t.textContent = 'Delete for good'; } else { closeDrawer(); toast('Client deleted'); refreshStaff(); } }); return; }
});
$('#stabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const ids = staffTabs().map((t) => t[0]), i = ids.indexOf(S.tab), n = ids[(i + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
  setTab(n); const b = $('#t-' + n); if (b) b.focus();
});
$('#ctabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const n = CTABS[(CTABS.indexOf(S.ctab) + (e.key === 'ArrowRight' ? 1 : CTABS.length - 1)) % CTABS.length];
  setCTab(n); const b = document.querySelector('#ctabs [data-ctab="' + n + '"]'); if (b) b.focus();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || document.querySelector('.celebrate')) return;
  if (S.zoom) closeZoom(); else if (!$('#pw-modal').hidden) closeModal(); else if (S.drawer) closeDrawer();
});
function syncSound() { const b = $('#snd'); b.textContent = SOUND ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', String(SOUND)); }
function syncMbar() { const on = !$('#app').hidden && S.role === 'client' && !!S.me; $('#mbar').hidden = !on; $('#ctabs').hidden = !on; document.body.classList.toggle('has-mbar', on); $('#snd-row').hidden = S.role !== 'client'; const st = !$('#app').hidden && isStaff(); $('#sbar').hidden = !st; $('#stabs').hidden = !st; document.body.classList.toggle('has-sbar', st); if (st) document.body.classList.add('has-mbar'); }
let rz = null;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (S.role === 'client' && S.me && !$('#app').hidden) renderChart(S.me.goal_kg ? num(S.me.goal_kg) : null, S.weights, $('#chart-box'), num(S.me.start_kg)); }, 150); });
function refreshVisible() {
  if (!S.session || $('#app').hidden) return;
  if (syncToday()) { S.day = null; clearSteps(); }
  if (S.role === 'client') refreshClient(); else if (!S.drawer && !(document.activeElement && document.activeElement.closest('#add-form, #grp-form, #dc-form, #bc-form'))) refreshStaff();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshVisible(); });
function syncOnline() { $('#offline').hidden = navigator.onLine !== false; }
window.addEventListener('online', () => { syncOnline(); trFresh(); TR_SERVICES.forEach((x) => { delete trOff[x[0]]; }); refreshVisible(); });   // back online: translating is tried again at once
window.addEventListener('offline', syncOnline);
setInterval(() => { if (document.visibilityState === 'visible' && isStaff()) refreshVisible(); }, 120000);

/* card icons */
const ICONS = { scale: 'M4 20h16M6 20l2-12h8l2 12M12 8V4M9 4h6', plate: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', drop: G.drop, run: 'M13 4a2 2 0 1 0 0 .1M7 21l3-6 3 2v4M10 15l1-5 3 2 3 1M8 11l3-1', leaf: G.leaf, target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', medal: 'M8 3l4 6 4-6M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12z', trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8', users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21c0-4 3-6 6-6s6 2 6 6M16 3.5a4 4 0 0 1 0 7.5M21 21c0-3-1.5-5-4-5.7', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', pulse: 'M3 12h4l2-5 4 10 2-5h6', chat: 'M4 5h16v11H9l-5 4z', check: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9' };
const CARD_ICONS = { 'wt-h': ['scale', 'forest'], 'cal-h': ['plate', 'ember'], 'wa-h': ['drop', 'water'], 'ex-h': ['run', 'gold'], 'pl-h': ['leaf', 'lime'], 'td-h': ['check', 'forest'], 'ch-h': ['target', 'ember'], 'ac-h': ['medal', 'gold'], 'lb-h': ['trophy', 'gold'], 'cl-h': ['users', 'forest'], 'dc-h': ['leaf', 'lime'], 'rn-h': ['clock', 'ember'], 'dx-h': ['leaf', 'slate'], 'bt-h': ['pulse', 'danger'], 'ms-h': ['chat', 'slate'], 'ib-h': ['chat', 'slate'], 'tk-h': ['check', 'ember'], 'ph-h': ['plate', 'ember'], 'wk-h': ['trophy', 'gold'], 'ac2-h': ['pulse', 'slate'], 'w7-h': ['scale', 'forest'], 'dl-h': ['leaf', 'lime'], 'ci-h': ['scale', 'forest'] };
Object.entries(CARD_ICONS).forEach(([hid, [ic, col]]) => {
  const h = document.getElementById(hid); if (!h) return; const head = h.closest('.card-h > div'); if (!head) return;
  const w = document.createElement('div'); w.className = 'head'; head.parentNode.insertBefore(w, head);
  const tile = document.createElement('span'); tile.className = 'ictile t-' + col; tile.setAttribute('aria-hidden', 'true');
  tile.innerHTML = '<svg viewBox="0 0 24 24"><path class="ic" style="stroke-width:2" d="' + ICONS[ic] + '"/></svg>';
  w.appendChild(tile); w.appendChild(head);
});

syncSound(); syncOnline();
boot().catch((e) => { $('#loading-text').textContent = friendly(e); show('gate-loading'); });
// steps and a typed workout: the client types today's; the team can type them for any day in the last 14
// a box the person has typed in is left alone until it is saved, even if the screen refreshes underneath
function showSteps(d) {
  [['#sw-steps', d && d.steps != null ? d.steps : ''], ['#sw-workout', (d && d.workout_note) || '']].forEach(([q, v]) => { const el = $(q); if (el && !el.dataset.dirty && document.activeElement !== el) el.value = v; });
}
function clearSteps() { ['#sw-steps', '#sw-workout'].forEach((q) => { const el = $(q); el.value = ''; delete el.dataset.dirty; }); }
function stepsLine(d) { return [d && d.steps != null ? (+d.steps).toLocaleString('en-IN') + ' steps' : '', esc((d && d.workout_note) || '')].filter(Boolean).join(' · '); }
let stepsBusy = false;
// `was` is the day as it was shown in the boxes. Only what changed is sent, so a box left blank never wipes what is already saved.
async function saveSteps(cid, day, stepsRaw, workoutRaw, errEl, after, was) {
  const fail = (m) => { errEl.textContent = m; errEl.hidden = false; };
  const raw = String(stepsRaw == null ? '' : stepsRaw).trim(), steps = raw === '' ? null : Number(raw), note = String(workoutRaw || '').trim() || null;
  if (steps !== null && !(Number.isInteger(steps) && steps >= 0 && steps <= 200000)) return fail('Enter the steps as a whole number, like 6500.');
  const hadSteps = was && was.steps != null ? +was.steps : null, hadNote = String((was && was.workout_note) || '').trim() || null;
  errEl.hidden = true;
  if (steps === hadSteps && note === hadNote) { toast('Nothing new to save'); return; }
  if (stepsBusy) return; stepsBusy = true;
  try {
    if (steps !== hadSteps) { const a = await S.sb.rpc('set_steps', { p_client: cid, p_d: day, p_steps: steps }); if (a.error) return fail(friendly(a.error)); }
    if (note !== hadNote) { const b = await S.sb.rpc('set_workout', { p_client: cid, p_d: day, p_text: note }); if (b.error) return fail(friendly(b.error)); }
    toast('Saved'); await after();
  } finally { stepsBusy = false; }
}
$('#sw-form').addEventListener('input', (e) => { e.target.dataset.dirty = '1'; });
$('#sw-form').addEventListener('submit', (e) => {
  e.preventDefault(); if (!S.me) return;
  saveSteps(S.me.id, TODAY, $('#sw-steps').value, $('#sw-workout').value, $('#sw-err'), () => { delete $('#sw-steps').dataset.dirty; delete $('#sw-workout').dataset.dirty; return refreshClient(); }, S.day);
});
// the team's box in a client's profile: it opens on today with what is saved, and picking another day loads that day
function swStaffHtml(d) {
  return '<form class="card" id="dsw-form" style="padding:18px;gap:10px;animation:none" novalidate><span class="eyebrow">Steps and workout</span><span class="small muted">Optional, and the client can type these too. The boxes show what is saved for the day you pick.</span>'
    + '<div class="row" style="align-items:flex-end"><div class="field"><label class="lbl" for="dsw-date">Day</label><input class="input" id="dsw-date" type="date" value="' + TODAY + '" min="' + addDays(TODAY, -14) + '" max="' + TODAY + '"></div>'
    + '<div class="field" style="width:150px"><label class="lbl" for="dsw-steps">Steps</label><input class="input num" id="dsw-steps" type="number" min="0" max="200000" inputmode="numeric" placeholder="e.g. 6500" value="' + (d && d.steps != null ? esc(d.steps) : '') + '"></div>'
    + '<div class="field" style="flex:1;min-width:200px"><label class="lbl" for="dsw-workout">Workout</label><input class="input" id="dsw-workout" type="text" maxlength="200" placeholder="e.g. 30 min yoga" value="' + esc((d && d.workout_note) || '') + '"></div></div>'
    + '<div class="err" id="dsw-err" role="alert" hidden></div><div class="row"><button class="ghost" type="submit" id="dsw-go">Save steps and workout</button></div></form>';
}
function wireStaffSteps(c) {
  const f = $('#dsw-form'); if (!f) return;
  let was = S.days[c.id] || null;   // the chosen day as it is shown in the boxes
  $('#dsw-date').addEventListener('change', async () => {
    const day = $('#dsw-date').value, go = $('#dsw-go'), er = $('#dsw-err');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    go.disabled = true; er.hidden = true;
    const r = await S.sb.from('day_logs').select('steps,workout_note').eq('client_id', c.id).eq('d', day).maybeSingle();
    if (!f.isConnected || $('#dsw-date').value !== day) return;   // the profile was closed, or another day was picked meanwhile
    if (r.error) { er.textContent = 'Couldn’t load that day. Pick the day again.'; er.hidden = false; return; }
    was = r.data || null; $('#dsw-steps').value = was && was.steps != null ? was.steps : ''; $('#dsw-workout').value = (was && was.workout_note) || ''; go.disabled = false;
  });
  f.addEventListener('submit', (e) => {
    e.preventDefault(); if ($('#dsw-go').disabled) return;
    const day = $('#dsw-date').value, er = $('#dsw-err');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) { er.textContent = 'Pick the day these are for.'; er.hidden = false; return; }
    saveSteps(c.id, day, $('#dsw-steps').value, $('#dsw-workout').value, er, refreshStaff, was);
  });
}

// recipes: kept by the team only (table `recipes`, staff-only RLS)
async function loadRecipes() {
  if (!isStaff() || !$('#rc-list')) return;
  const r = await S.sb.from('recipes').select('id,title,body,created_at').order('created_at', { ascending: false });
  if (r.error) { $('#rc-list').textContent = friendly(r.error); return; }
  $('#rc-list').innerHTML = (r.data || []).length
    ? r.data.map((x) => '<details style="padding:10px 0;border-top:1px solid var(--line)"><summary><strong>' + esc(x.title) + '</strong></summary><pre class="small" style="white-space:pre-wrap;font:inherit;margin:8px 0">' + esc(x.body) + '</pre><button class="ghost" type="button" data-rc-del="' + esc(x.id) + '">Delete recipe</button></details>').join('')
    : '<span class="small muted">No recipes yet.</span>';
}
$('#rc-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-rc-del]'); if (!b || !isStaff() || !confirm('Delete this recipe? This cannot be undone.')) return;
  const r = await S.sb.from('recipes').delete().eq('id', b.dataset.rcDel);
  if (r.error) return toast(friendly(r.error));
  toast('Recipe deleted'); loadRecipes();
});
$('#rc-form').addEventListener('submit', async (e) => {
  e.preventDefault(); if (!isStaff()) return;
  const t = $('#rc-title').value.trim(), b = $('#rc-body').value.trim(), err = $('#rc-err');
  if (!t) { err.textContent = 'Give the recipe a name.'; err.hidden = false; return; }
  err.hidden = true;
  const r = await S.sb.from('recipes').insert({ title: t, body: b, created_by: S.session.user.id });
  if (r.error) { err.textContent = friendly(r.error); err.hidden = false; return; }
  $('#rc-title').value = ''; $('#rc-body').value = ''; toast('Recipe saved'); loadRecipes();
});

})();
