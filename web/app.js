/* Najva — web edition. Supplications with Arabic text that follows the reciter, the Persian meaning,
   prayer times, qibla and a tasbih. Works offline once opened. */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('najva.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('najva.' + k, JSON.stringify(v)); } catch {} }
};

// ---------- Library ----------
const DUAS = [
  { id: 'kumayl',  title: 'دعای کمیل',      reciter: 'فرهمند · موسوی' },
  { id: 'tawassul',title: 'دعای توسل',      reciter: 'علی فانی' },
  { id: 'ashura',  title: 'زیارت عاشورا',   reciter: 'علی فانی' },
  { id: 'zarrab',  title: 'صلوات ضرّاب',    reciter: 'مهدی نجفی' },
  { id: 'names',   title: 'نام‌های خدا',     reciter: 'گروه محمد رسول‌الله' },
];
const PACK = id => 'packs/' + id + '.aramesh';
const cover = id => 'web/img/cover_' + id + '.jpg';

// ---------- Prayer times (Tehran Institute of Geophysics: fajr 17.7°, maghrib 4.5°, isha 14°) ----------
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const sin = d => Math.sin(rad(d)), cos = d => Math.cos(rad(d)), tan = d => Math.tan(rad(d));
const asin = x => deg(Math.asin(x)), acos = x => deg(Math.acos(x)), atan2 = (y, x) => deg(Math.atan2(y, x));
const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };
function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}
function sunPos(jd) {
  const D = jd - 2451545.0, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
  const RA = atan2(cos(e) * sin(L), cos(L)) / 15;
  return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - fix(RA, 24) };
}
function prayerDay(date, lat, lng) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  const tz = -new Date(y, m - 1, d, 12).getTimezoneOffset() / 60;
  const jd = julian(y, m, d) - lng / (15 * 24);
  const mid = t => fix(12 - sunPos(jd + t).eqt, 24);
  const angleTime = (angle, t, ccw) => {
    const decl = sunPos(jd + t).decl, noon = mid(t);
    const v = acos((-sin(angle) - sin(decl) * sin(lat)) / (cos(decl) * cos(lat))) / 15;
    return noon + (ccw ? -v : v);
  };
  const asrT = t => { const decl = sunPos(jd + t).decl; return angleTime(-deg(Math.atan(1 / (1 + tan(Math.abs(lat - decl))))), t); };
  let h = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, maghrib: 18, isha: 18 };
  for (let i = 0; i < 2; i++) {
    const p = k => h[k] / 24;
    h = { fajr: angleTime(17.7, p('fajr'), true), sunrise: angleTime(0.833, p('sunrise'), true), dhuhr: mid(p('dhuhr')),
          asr: asrT(p('asr')), sunset: angleTime(0.833, p('sunset')), maghrib: angleTime(4.5, p('maghrib')), isha: angleTime(14, p('isha')) };
  }
  const base = new Date(y, m - 1, d).getTime(), out = {};
  for (const k in h) out[k] = new Date(base + (h[k] + tz - lng / 15) * 3600e3);
  out.midnight = new Date((out.sunset.getTime() + out.fajr.getTime() + 86400e3) / 2);
  return out;
}
const NAMES = { fajr: 'اذان صبح', sunrise: 'طلوع آفتاب', dhuhr: 'اذان ظهر', asr: 'اذان عصر', sunset: 'غروب آفتاب', maghrib: 'اذان مغرب', isha: 'اذان عشا', midnight: 'نیمه‌شب شرعی' };
const SHORT = { fajr: 'صبح', dhuhr: 'ظهر', asr: 'عصر', maghrib: 'مغرب', isha: 'عشا' };
const AZANS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
let place = store.get('place', { lat: 35.6892, lng: 51.3890, name: 'تهران' });
const hm = d => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
function nextAzan(now) {
  for (let off = 0; off < 2; off++) {
    const day = prayerDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + off), place.lat, place.lng);
    for (const k of AZANS) if (day[k] > now) return { k, t: day[k] };
  }
}
const countdown = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const persian = d => {
  const p = {}; new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(d).forEach(x => p[x.type] = x.value);
  return `${p.weekday} ${p.day} ${p.month} ${p.year}`;
};
const hijri = d => new Intl.DateTimeFormat('fa-IR-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);

// Painted sky for this hour, cross-fading to the next.
function skyFor(now, day) {
  const m = (k, min) => new Date(day[k].getTime() + min * 60e3);
  const a = [[m('fajr', -40), 'night'], [m('fajr', 10), 'dawn'], [m('sunrise', 45), 'morning'], [m('dhuhr', 0), 'noon'], [m('asr', 30), 'afternoon'], [m('sunset', 0), 'sunset'], [m('isha', 10), 'night']];
  if (now <= a[0][0] || now >= a[a.length - 1][0]) return ['night', 'night', 0];
  for (let i = 0; i < a.length - 1; i++) if (now >= a[i][0] && now < a[i + 1][0]) {
    const raw = (now - a[i][0]) / (a[i + 1][0] - a[i][0]);
    return [a[i][1], a[i + 1][1], Math.max(0, Math.min(1, (raw - .55) / .45))];
  }
  return ['night', 'night', 0];
}
function paintSky(imgA, imgB, now, day) {
  const [x, y, f] = skyFor(now, day);
  const src = n => 'web/img/sky_' + n + '.jpg';
  if (!imgA.src.endsWith(src(x))) imgA.src = src(x);
  if (imgB) { if (!imgB.src.endsWith(src(y))) imgB.src = src(y); imgB.style.opacity = f; }
}

// ---------- Home ----------
function renderHome() {
  const now = new Date(), day = prayerDay(now, place.lat, place.lng), n = nextAzan(now);
  paintSky($('.hero .sky.a'), $('.hero .sky.b'), now, day);
  $('#dates').innerHTML = `${persian(now)} · ${hijri(now)}`;
  $('#nextLabel').textContent = 'تا ' + NAMES[n.k];
  $('#count').textContent = countdown(n.t - now);
  $('#place').textContent = '📍 ' + place.name;
  $('#times').classList.toggle('urgent', n.t - now < 600e3);
  $('#times').innerHTML = AZANS.map(k => `<div class="${k === n.k ? 'on' : ''}">${SHORT[k]}<b>${hm(day[k])}</b></div>`).join('');
}
function renderShelf() {
  const cached = store.get('cached', {});
  $('#shelf').innerHTML = DUAS.map(d => `<button class="cover" data-dua="${d.id}"><img src="${cover(d.id)}" alt="">
    ${cached[d.id] ? '<span class="ok">✓ بدون اینترنت</span>' : ''}
    <div class="cap"><div class="t">${d.title}</div><div class="r">${d.reciter}</div></div></button>`).join('');
  const last = store.get('last'), d = DUAS.find(x => x.id === last);
  $('#continue').innerHTML = d && store.get('pos.' + d.id, 0) > 20 ? `<button class="card" data-dua="${d.id}"><img src="${cover(d.id)}" alt=""><div><small>ادامهٔ خواندن</small><div style="font:22px Sche,serif">${d.title}</div></div></button>` : '';
}

// ---------- Tilted covers ----------
function tiltAt(card, x, y) {
  const r = card.getBoundingClientRect(), px = (x - r.left) / r.width - .5, py = (y - r.top) / r.height - .5;
  card.style.transform = `perspective(600px) rotateY(${px * 16}deg) rotateX(${-py * 12}deg) scale(1.03)`;
  card.style.setProperty('--gx', `${50 - px * 90}%`);
}
const untilt = card => { card.style.transform = ''; card.style.setProperty('--gx', '50%'); };
document.addEventListener('pointermove', e => { const c = e.target.closest('.cover'); if (c && e.pointerType === 'mouse') tiltAt(c, e.clientX, e.clientY); });
document.addEventListener('pointerout', e => { const c = e.target.closest('.cover'); if (c) untilt(c); });
document.addEventListener('touchstart', e => { const c = e.target.closest('.cover'); if (c) tiltAt(c, e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
document.addEventListener('touchend', e => { const c = e.target.closest('.cover'); if (c) setTimeout(() => untilt(c), 120); }, { passive: true });

// ---------- Router ----------
function go(view, push = true) {
  $$('.view').forEach(v => v.hidden = v.id !== view);
  if (push) history.pushState({ view }, '', '#' + view);
  window.scrollTo(0, 0);
  if (view === 'prayers') renderPrayers();
  if (view === 'tasbih') renderTasbih();
}
window.addEventListener('popstate', e => {
  const v = (e.state && e.state.view) || 'home';
  if (v === 'reader' && !current) return go('home', false);
  go(v, false);
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-back]'); if (b) { history.length > 1 ? history.back() : go('home'); return; }
  const t = e.target.closest('[data-go]'); if (t) return go(t.dataset.go);
  const d = e.target.closest('[data-dua]'); if (d) return openDua(d.dataset.dua);
});

// ---------- Packs (downloaded once, kept for offline) ----------
async function loadPack(id, onProgress) {
  const res = await fetch(PACK(id));
  if (!res.ok) throw new Error('net');
  const total = +res.headers.get('content-length') || 0;
  let blob;
  if (res.body && total && onProgress) {
    const reader = res.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onProgress(got / total); }
    blob = new Blob(parts);
  } else blob = await res.blob();
  const head = new Uint8Array(await blob.slice(0, 10).arrayBuffer());
  const len = (head[6] << 24) | (head[7] << 16) | (head[8] << 8) | head[9];
  const json = JSON.parse(await blob.slice(10, 10 + len).text());
  const mime = (json.manifest.audio || '').endsWith('.mp3') ? 'audio/mpeg' : 'audio/mp4';
  const audio = blob.slice(10 + len, blob.size, mime);
  const c = store.get('cached', {}); c[id] = 1; store.set('cached', c);
  return { meta: json.manifest, text: json.text, audio };
}

// ---------- Reader ----------
const audio = new Audio(); audio.preload = 'auto';
let current = null, lines = [], curLine = -1, userScrolled = 0, objURL = null;
let trMode = store.get('tr', 1);
async function openDua(id) {
  const d = DUAS.find(x => x.id === id); if (!d) return;
  go('reader');
  $('#rTitle').textContent = d.title;
  $('#rCover').src = cover(id);
  $('#lines').innerHTML = '';
  applyTr();
  if (current && current.id === id) { buildLines(current.text); return; }
  $('#rStatus').textContent = 'در حال آماده‌سازی…';
  try {
    const pack = await loadPack(id, p => { $('#rStatus').textContent = `در حال دریافت · ${Math.round(p * 100)}٪ (فقط یک بار)`; });
    audio.pause();
    if (objURL) URL.revokeObjectURL(objURL);
    objURL = URL.createObjectURL(pack.audio);
    current = { id, title: d.title, reciter: d.reciter, text: pack.text };
    audio.src = objURL;
    const pos = store.get('pos.' + id, 0);
    audio.addEventListener('loadedmetadata', () => { if (pos > 5 && pos < audio.duration - 5) audio.currentTime = pos; $('#dur').textContent = clock(audio.duration); }, { once: true });
    buildLines(pack.text);
    $('#rStatus').textContent = 'ذخیره شد · بدون اینترنت هم پخش می‌شود';
    store.set('last', id);
    renderShelf();
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: d.title, artist: d.reciter, album: 'Najva',
        artwork: [{ src: new URL(cover(id), location.href).href, sizes: '660x876', type: 'image/jpeg' }] });
      navigator.mediaSession.setActionHandler('seekbackward', () => skip(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => skip(10));
    }
  } catch {
    $('#rStatus').textContent = 'دریافت انجام نشد. اینترنت را بررسی کنید و دوباره بزنید.';
  }
}
function buildLines(text) {
  lines = [];
  for (const g of text.groups) for (const l of g.lines) lines.push({ t: l.t, e: l.e, ar: l.ar, fa: l.fa || '' });
  lines.forEach((l, i) => { l.end = l.e || (lines[i + 1] ? lines[i + 1].t : l.t + 8); });
  $('#lines').innerHTML = lines.map((l, i) => `<div class="ln" data-i="${i}"><div class="ar">${l.ar.split(' ').map(w => `<span>${w}</span>`).join(' ')}</div><div class="fa">${l.fa}</div></div>`).join('');
  curLine = -1;
}
$('#lines').addEventListener('click', e => {
  const ln = e.target.closest('.ln'); if (!ln) return;
  audio.currentTime = lines[+ln.dataset.i].t; audio.play();
});
window.addEventListener('scroll', () => {
  if ($('#reader').hidden) return;
  const p = Math.min(1, window.scrollY / 220);
  $('.banner').style.transform = `scale(${1 + p * 0.08})`;
  $('.banner').style.opacity = 1 - p * 0.5;
}, { passive: true });
['touchmove', 'wheel'].forEach(ev => window.addEventListener(ev, () => { userScrolled = Date.now(); }, { passive: true }));
function follow() {
  const t = audio.currentTime;
  let i = -1; for (let k = 0; k < lines.length; k++) { if (lines[k].t <= t + 0.05) i = k; else break; }
  const els = $('#lines').children;
  if (i !== curLine) {
    if (els[curLine]) els[curLine].classList.remove('cur');
    curLine = i;
    if (els[i]) {
      els[i].classList.add('cur');
      if (Date.now() - userScrolled > 4000 && !$('#reader').hidden) els[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }
  if (els[i]) {
    const l = lines[i], words = els[i].querySelectorAll('.ar span');
    const weights = [...words].map(w => Math.max(1, w.textContent.replace(/[\u064B-\u065F\u0670]/g, '').length));
    const total = weights.reduce((a, b) => a + b, 0), f = Math.min(1, (t - l.t) / Math.max(0.5, l.end - l.t));
    let acc = 0; words.forEach((w, k) => { acc += weights[k]; w.classList.toggle('lit', acc / total <= f + 0.02); });
  }
}
const clock = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
audio.addEventListener('timeupdate', () => {
  if (!current) return;
  if (!seeking) $('#seek').value = audio.duration ? audio.currentTime / audio.duration * 1000 : 0;
  $('#cur').textContent = clock(audio.currentTime);
  store.set('pos.' + current.id, audio.currentTime);
});
let raf; const loop = () => { follow(); raf = requestAnimationFrame(loop); };
audio.addEventListener('play', () => { $('#play').textContent = '❚❚'; cancelAnimationFrame(raf); loop(); });
audio.addEventListener('pause', () => { $('#play').textContent = '▶'; cancelAnimationFrame(raf); follow(); });
audio.addEventListener('ended', () => { store.set('pos.' + current.id, 0); });
let seeking = false;
$('#seek').addEventListener('input', () => { seeking = true; $('#cur').textContent = clock($('#seek').value / 1000 * audio.duration); });
$('#seek').addEventListener('change', () => { audio.currentTime = $('#seek').value / 1000 * audio.duration; seeking = false; follow(); });
const skip = d => { audio.currentTime = Math.max(0, audio.currentTime + d); follow(); };
$('#play').onclick = () => audio.paused ? audio.play() : audio.pause();
$('#back10').onclick = () => skip(-10);
$('#fwd10').onclick = () => skip(10);
const speeds = [1, 1.25, 1.5, 0.75]; let sp = 0;
$('#speed').onclick = () => { sp = (sp + 1) % speeds.length; audio.playbackRate = speeds[sp]; $('#speed').textContent = speeds[sp] + '×'; };
function applyTr() { const r = $('#reader'); r.classList.remove('tr0', 'tr1', 'tr2'); r.classList.add('tr' + trMode); $('#trBtn').style.opacity = trMode ? 1 : .5; }
$('#trBtn').onclick = () => { trMode = (trMode + 1) % 3; store.set('tr', trMode); applyTr(); flash(['ترجمه خاموش', 'ترجمهٔ خطی که خوانده می‌شود', 'ترجمهٔ همهٔ خط‌ها'][trMode]); };
function flash(msg) { $('#rStatus').textContent = msg; }

// ---------- Prayers ----------
let dayOff = 0;
function renderPrayers() {
  const now = new Date(), day = prayerDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOff), place.lat, place.lng);
  const today = prayerDay(now, place.lat, place.lng), n = nextAzan(now);
  paintSky($('#pSky'), null, now, today);
  $('#pNext').textContent = 'تا ' + NAMES[n.k];
  $('#pCount').textContent = countdown(n.t - now);
  $('#pPlace').textContent = 'به افق ' + place.name;
  const shown = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOff);
  $('#dLabel').innerHTML = (dayOff === 0 ? 'امروز · ' : '') + persian(shown) + `<div style="font-size:12px;opacity:.7;font-weight:400">${hijri(shown)}</div>`;
  $('#plist').innerHTML = ['fajr', 'sunrise', 'dhuhr', 'asr', 'sunset', 'maghrib', 'isha', 'midnight'].map(k =>
    `<div class="prow ${dayOff === 0 && k === n.k ? 'on' : ''} ${dayOff === 0 && day[k] < now && k !== n.k ? 'past' : ''}"><span>${NAMES[k]}</span><b>${hm(day[k])}</b></div>`).join('');
}
$('#dPrev').onclick = () => { dayOff--; renderPrayers(); };
$('#dNext').onclick = () => { dayOff++; renderPrayers(); };
$('#nextBtn').onclick = () => go('prayers');
function locate(quiet) {
  if (!navigator.geolocation) return;
  if (!quiet) $('#locBtn').textContent = '… در حال پیدا کردن';
  navigator.geolocation.getCurrentPosition(async p => {
    place = { lat: p.coords.latitude, lng: p.coords.longitude, name: 'موقعیت شما' };
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&accept-language=fa&zoom=10&lat=${place.lat}&lon=${place.lng}`);
      const j = await r.json(); const a = j.address || {};
      place.name = (a.city || a.town || a.county || a.state || place.name).replace(/ي/g, 'ی').replace(/ك/g, 'ک');
    } catch {}
    store.set('place', place);
    $('#locBtn').textContent = '📍 ' + place.name;
    renderPrayers(); renderHome();
  }, () => { if (!quiet) $('#locBtn').textContent = 'اجازهٔ موقعیت داده نشد'; }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600e3 });
}
$('#locBtn').onclick = () => locate(false);

// ---------- Tasbih ----------
const MODES = [
  { k: 'zahra', name: 'تسبیحات حضرت زهرا', steps: [['اللّٰهُ أَكْبَر', 34], ['الْحَمْدُ لِلّٰه', 33], ['سُبْحَانَ اللّٰه', 33]] },
  { k: 'salawat', name: 'صلوات', steps: [['اللّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَآلِ مُحَمَّد', 100]] },
  { k: 'istighfar', name: 'استغفار', steps: [['أَسْتَغْفِرُ اللّٰه', 70]] },
  { k: 'free', name: 'آزاد', steps: [['', 33]] },
];
let tMode = store.get('tmode', 0), tCount = 0, tStep = 0;
function renderTasbih() {
  $('#tModes').innerHTML = MODES.map((m, i) => `<button class="${i === tMode ? 'on' : ''}" data-m="${i}">${m.name}</button>`).join('');
  const m = MODES[tMode], [ar, target] = m.steps[tStep] || m.steps[0];
  $('#tAr').textContent = ar; $('#tNum').textContent = tCount;
  $('#tOf').textContent = m.k === 'free' ? '' : 'از ' + target;
  const n = Math.min(target, 34), passed = tCount % n || (tCount ? n : 0);
  const beads = $('#beads');
  if (beads.childElementCount !== n) beads.innerHTML = Array.from({ length: n }, (_, i) => `<img alt="" style="transform:rotate(${i * 360 / n}deg) translateY(146px) rotate(${-i * 360 / n}deg)">`).join('');
  [...beads.children].forEach((b, i) => b.src = 'web/img/bead_' + (i < passed ? 'turquoise' : 'wood') + '.png');
  beads.style.transform = `rotate(${-tCount * 360 / n}deg)`;
}
$('#tModes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; tMode = +b.dataset.m; store.set('tmode', tMode); tCount = 0; tStep = 0; renderTasbih(); });
function sparks(x, y, big) {
  const ring = $('#ring'), n = big ? 16 : 8, reach = big ? 70 : 32;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('div'), a = i / n * 360;
    s.className = 'spark'; s.style.left = x + 'px'; s.style.top = y + 'px'; s.style.height = (big ? 18 : 11) + 'px';
    ring.appendChild(s);
    s.animate([{ transform: `rotate(${a}deg) translateY(0)`, opacity: 1 }, { transform: `rotate(${a}deg) translateY(${reach}px) scaleY(.2)`, opacity: 0 }],
      { duration: big ? 900 : 500, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => s.remove();
  }
}
$('#ring').onclick = () => {
  const m = MODES[tMode], target = (m.steps[tStep] || m.steps[0])[1];
  tCount++;
  const done = m.k !== 'free' && tCount >= target;
  sparks(165, done ? 165 : 311, done);
  if (navigator.vibrate) navigator.vibrate(12);
  if (m.k !== 'free' && tCount >= target) {
    if (tStep < m.steps.length - 1) { tStep++; tCount = 0; } else { $('#tAr').textContent = 'تقبّل الله'; tCount = target; }
  }
  renderTasbih();
};
$('#tReset').onclick = () => { tCount = 0; tStep = 0; renderTasbih(); };

// ---------- Qibla ----------
const KAABA = { lat: 21.422487, lng: 39.826206 };
const qiblaBearing = () => fix(atan2(sin(KAABA.lng - place.lng), cos(place.lat) * tan(KAABA.lat) - sin(place.lat) * cos(KAABA.lng - place.lng)), 360);
function onHeading(e) {
  const h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.alpha != null ? 360 - e.alpha : null);
  if (h == null) return;
  const q = qiblaBearing();
  $('#dial').style.transform = `rotate(${-h}deg)`;
  $('#kaaba').style.transform = `rotate(${q - h}deg)`;
  const diff = ((q - h + 540) % 360) - 180;
  const on = Math.abs(diff) < 4;
  $('#beam').classList.toggle('on', on);
  $('#qInfo').textContent = on ? 'رو به قبله هستید' : (diff > 0 ? `${Math.round(diff)}° به راست بچرخید` : `${Math.round(-diff)}° به چپ بچرخید`);
}
$('#qStart').onclick = async () => {
  try { if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) { if (await DeviceOrientationEvent.requestPermission() !== 'granted') throw 0; } }
  catch { $('#qInfo').textContent = 'اجازهٔ قطب‌نما داده نشد'; return; }
  window.addEventListener('deviceorientation', onHeading);
  $('#qStart').hidden = true;
  $('#qInfo').textContent = 'گوشی را صاف نگه دارید';
};

// ---------- Start ----------
renderHome(); renderShelf();
// Find where she is by itself: ask once on first open, then refresh quietly on every open.
(async () => {
  let state = 'prompt';
  try { state = (await navigator.permissions.query({ name: 'geolocation' })).state; } catch {}
  if (state === 'granted' || !store.get('place')) locate(true);
})();
setInterval(() => { if (!$('#home').hidden) renderHome(); if (!$('#prayers').hidden) renderPrayers(); }, 1000);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (!standalone && /iPhone|iPad/.test(navigator.userAgent)) $('#installTip').hidden = false;
const start = (location.hash || '').slice(1);
history.replaceState({ view: 'home' }, '', '#home');
if (['prayers', 'tasbih', 'qibla'].includes(start)) go(start);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
