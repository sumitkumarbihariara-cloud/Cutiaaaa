'use strict';
/* ============ APNI DETAILS YAHAN BHARO ============ */
const ME = {
  name: 'Rashi',                         // shown on the envelope and written by the fireflies
  since: '2026-04-13',                           // your special date, 'YYYY-MM-DD' ('' = she/you can pick it in the menu)
  song: 'assets/audio/song.mp3',         // '' = soft built-in music box
  photos: [                              // replace src with e.g. 'assets/photos/1.jpg'
    { src: STILLS[0], caption: 'That smile.' },
    { src: STILLS[1], caption: 'My favourite view.' },
    { src: STILLS[2], caption: 'Where it all blooms.' }
  ],
  question: 'Will you stay in my garden forever?',
  secret: 'You are my favourite flower.',        // under the scratch card
  starMessage: 'The stars agree: it was always you ✨',
  compliments: ['Your eyes could light this whole garden.', 'You are softer than any petal.', 'The moon is a little jealous of you.',
    'Your laugh is my favourite song.', 'Even spring waits for your smile.', 'You make red look like it was made for you.']
};
/* ================================================== */

const q = (s, p = document) => p.querySelector(s);
const sheet = (id, html) => {
  const s = el('div', id, `<div class="card">${html}<button type="button" class="x" aria-label="Close">✕</button></div>`);
  s.className = 'sheet'; s.hidden = true; q('.x', s).onclick = () => s.hidden = true; return s;
};
const btn = (id, html, label) => { const b = el('button', id, html); b.type = 'button'; b.setAttribute('aria-label', label || html); b.hidden = true; return b; };
const flowers = (x, y, n = 40, v = 7) => burst(x, y, n, v);
const centre = () => flowers(stage.clientWidth / 2, stage.clientHeight * .4, 110, 9);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

/* ---------- music + beat ---------- */
let ac = null, analyser, master, songEl = null, musicOn = false, musicTimer = 0, nextNote = 0, step = 0, lastKick = 0;
function audioSetup() {
  if (ac) return ac.resume();
  ac = new AudioContext(); analyser = ac.createAnalyser(); analyser.fftSize = 256; master = ac.createGain(); master.gain.value = .5;
  master.connect(analyser); analyser.connect(ac.destination);
}
function tone(freq, when, len, vol) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(vol, when + .02); g.gain.exponentialRampToValueAtTime(.001, when + len);
  o.connect(g); g.connect(master); o.start(when); o.stop(when + len);
}
const CHORDS = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 261.6, 349.2, 440], [196, 293.7, 392, 493.9]];
function musicBox() {
  while (nextNote < ac.currentTime + .3) {
    const c = CHORDS[(step >> 3) % 4];
    tone(c[[0, 2, 1, 3, 2, 3, 1, 2][step % 8]] * 2, nextNote, 1.2, .12);
    if (step % 8 === 0) tone(c[0] / 2, nextNote, 2.4, .22);
    nextNote += .34; step++;
  }
}
function useSong(src) {
  songEl?.pause(); songEl = new Audio(src); songEl.loop = true;
  // analysing a file:// song would mute it, so only hosted or picked files drive the pulse from the real sound
  if (location.protocol !== 'file:' || /^(blob|data):/.test(src)) ac.createMediaElementSource(songEl).connect(master);
}
function setMusic(on) {
  audioSetup(); musicOn = on; clearInterval(musicTimer);
  if (ME.song && !songEl) useSong(window.SONG_DATA || ME.song);
  if (!on) { songEl?.pause(); master.gain.value = 0; soundIcon(false); return; }
  master.gain.value = .5; soundIcon(true);
  if (songEl) songEl.play().catch(() => say('Tap the speaker to start the song'));
  else { nextNote = ac.currentTime + .05; musicTimer = setInterval(musicBox, 100); }
}
// the speaker button now controls the song; the video itself stays silent so the two never clash
function soundIcon(on) { muteBtn.textContent = on ? '🔊' : '🔇'; muteBtn.setAttribute('aria-label', on ? 'Mute song' : 'Play song'); }
muteBtn.onclick = () => { setMusic(!musicOn); if (videoStarted && !GARDEN) play(); };
document.addEventListener('visibilitychange', () => {
  if (!musicOn) return;
  if (document.hidden) { songEl?.pause(); ac.suspend(); } else { ac.resume(); songEl?.play().catch(() => {}); }
});
const songPick = el('input', 'songpick'); songPick.type = 'file'; songPick.accept = 'audio/*'; songPick.hidden = true;
songPick.onchange = () => { const f = songPick.files[0]; if (!f) return; audioSetup(); useSong(URL.createObjectURL(f)); setMusic(true); };

/* ---------- sealed envelope opening ---------- */
const seal = el('button', 'seal', '<span class="env">💌</span><span class="to"></span><small>tap to open</small>'); seal.type = 'button';
q('.to', seal).textContent = 'For ' + ME.name;
let sealed = true;
T = 0; window.__seek = 0;                    // hold the story until the envelope is opened
seal.onclick = () => {
  window.__seek = null; T = 0; sealed = false; seal.classList.add('open'); setTimeout(() => seal.remove(), 900);
  setMusic(true); askSensors();
};

/* ---------- tilt + shake ---------- */
let shaken = 0;
function askSensors() {
  for (const E of [window.DeviceOrientationEvent, window.DeviceMotionEvent]) E?.requestPermission?.().catch(() => {});
}
addEventListener('deviceorientation', e => {
  if (e.gamma == null) return;
  TILT[0] += (clamp(e.gamma / 30, -1, 1) - TILT[0]) * .1; TILT[1] += (clamp((e.beta - 50) / 30, -1, 1) - TILT[1]) * .1;
  if (!GARDEN) canvas.style.transform = T > 11 ? `perspective(900px) rotateY(${TILT[0] * 4}deg) rotateX(${-TILT[1] * 3}deg) scale(1.03)` : '';
});
addEventListener('devicemotion', e => {
  const a = e.acceleration; if (!a || sealed) return;
  if (Math.hypot(a.x || 0, a.y || 0, a.z || 0) > 16 && Date.now() - shaken > 2500) { shaken = Date.now(); fortune(); }
});

/* ---------- kismat ka phool ---------- */
const luck = sheet('luck', '<div class="bloom">🌸</div><p></p>');
let lastLuck = -1;
function fortune() {
  let i; do i = Math.random() * ME.compliments.length | 0; while (i === lastLuck && ME.compliments.length > 1); lastLuck = i;
  q('p', luck).textContent = ME.compliments[i]; q('.bloom', luck).textContent = ['🌸', '🌺', '🌷', '🌻', '🌹'][i % 5];
  luck.hidden = false; luck.style.animation = 'none'; luck.offsetWidth; luck.style.animation = ''; centre();
}

/* ---------- name in the stars ---------- */
let stars = null, starsShown = false;
function writeName() {
  const w = stage.clientWidth, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = 90;
  let size = 54; do g.font = `700 ${size--}px PopG, sans-serif`; while (g.measureText(ME.name).width > w * .86 && size > 16);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ME.name, w / 2, 45);
  const d = g.getImageData(0, 0, w, 90).data, pts = [];
  for (let y = 0; y < 90; y += 2) for (let x = 0; x < w; x += 3) if (d[(y * w + x) * 4 + 3] > 128)
    pts.push({ tx: x, ty: y + stage.clientHeight * .5, x: Math.random() * w, y: Math.random() * stage.clientHeight, p: Math.random() * 6 });
  stars = { pts, t: performance.now() };
}
const sky = el('canvas', 'fireflies'), sg = sky.getContext('2d');

/* ---------- memory flowers ---------- */
const mem = sheet('memory', '<img alt="Memory"><p></p>');
const memBtns = ME.photos.map((m, i) => {
  const b = btn('', ['🌼', '🌺', '🌷', '🌻', '🌹'][i % 5], 'Open memory ' + (i + 1)); b.className = 'mem';
  b.style.left = [4, 83, 6, 82, 45][i % 5] + '%'; b.style.top = [20, 30, 45, 16, 8][i % 5] + '%';
  b.onclick = () => { q('img', mem).src = m.src; q('p', mem).textContent = m.caption; mem.hidden = false; };
  return b;
});

/* ---------- bouquet ---------- */
const bq = sheet('bouquet', '<h3>Make a bouquet</h3><canvas width="600" height="700"></canvas><div class="row" id="picks"></div><div class="row"><button type="button" id="clearb">Clear</button><button type="button" id="saveb">Save picture</button></div>');
const bc = q('canvas', bq), bg = bc.getContext('2d'); let bunch = [];
function drawBouquet() {
  const gr = bg.createLinearGradient(0, 0, 0, 700); gr.addColorStop(0, '#1a0b2e'); gr.addColorStop(1, '#3a1233'); bg.fillStyle = gr; bg.fillRect(0, 0, 600, 700);
  const pos = bunch.map((f, i) => { const a = i * 2.4, r = Math.sqrt(i) * 44; return [300 + Math.cos(a) * r, 240 + Math.sin(a) * r * .75, f]; });
  bg.strokeStyle = '#3f8f55'; bg.lineWidth = 7;
  for (const [x, y] of pos) { bg.beginPath(); bg.moveTo(300, 610); bg.quadraticCurveTo(300, 450, x, y); bg.stroke(); }
  bg.fillStyle = '#f3c9d8'; bg.beginPath(); bg.moveTo(200, 430); bg.lineTo(400, 430); bg.lineTo(318, 630); bg.lineTo(282, 630); bg.fill();
  bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.font = '96px serif';
  for (const [x, y, f] of pos.sort((a, b) => a[1] - b[1])) bg.fillText(f, x, y);
  bg.fillStyle = '#fff'; bg.font = 'italic 34px ScriptG, serif'; bg.fillText(bunch.length ? 'For ' + ME.name : 'Tap the flowers below', 300, 668);
}
for (const f of ['🌹', '🌷', '🌸', '🌺', '🌻', '🌼']) { const b = document.createElement('button'); b.type = 'button'; b.textContent = f; b.onclick = () => { if (bunch.length < 18) bunch.push(f); drawBouquet(); }; q('#picks', bq).appendChild(b); }
q('#clearb', bq).onclick = () => { bunch = []; drawBouquet(); };
q('#saveb', bq).onclick = () => { const a = document.createElement('a'); a.download = 'bouquet.png'; a.href = bc.toDataURL(); a.click(); };

/* ---------- days counter ---------- */
const days = sheet('days', '<h3>Days of us</h3><p class="big"></p><input type="date">');
const dIn = q('input', days);
function showDays() {
  const d = dIn.value, n = d ? Math.floor((Date.now() - new Date(d + 'T00:00')) / 864e5) : NaN;
  q('.big', days).textContent = n >= 0 ? `${n} days of you 💗` : 'Pick our special date';
}
dIn.value = ME.since || store.get('since') || ''; dIn.onchange = () => { store.set('since', dIn.value); showDays(); };

/* ---------- wish on the moon ---------- */
const wish = sheet('wish', '<h3>🌙 Make a wish</h3><input type="text" maxlength="60" placeholder="Type your wish…"><div class="row"><button type="button">Send it up</button></div><small>Your wish stays on this phone.</small>');
const moon = btn('moon', '', 'Make a wish on the moon');
moon.onclick = () => wish.hidden = false;
q('.row button', wish).onclick = () => {
  const i = q('input', wish), l = el('div', '', '<i>🏮</i><span></span>'); l.className = 'lantern'; q('span', l).textContent = i.value || 'a secret wish';
  i.value = ''; wish.hidden = true; setTimeout(() => l.remove(), 9000);
};

/* ---------- final question ---------- */
const ask = sheet('ask', '<h3></h3><div class="row"><button type="button">Yes 💗</button><button type="button">YES!! 💞</button></div>');
q('h3', ask).textContent = ME.question;
window.askQuestion = () => ask.hidden = false;
ask.querySelectorAll('.row button').forEach(b => b.onclick = () => {
  q('h3', ask).textContent = 'I knew it. Forever it is 💗'; q('.row', ask).hidden = true;
  let n = 0; const id = setInterval(() => { flowers(Math.random() * stage.clientWidth, Math.random() * stage.clientHeight * .7, 24, 6); if (++n > 12) clearInterval(id); }, 220);
});

/* ---------- scratch card ---------- */
const scratch = sheet('scratch', '<h3>Scratch the petals</h3><div class="pad"><img alt="Surprise"><p></p><canvas width="600" height="600"></canvas></div>');
const sc = q('canvas', scratch), sx = sc.getContext('2d');
q('img', scratch).src = ME.photos[0].src; q('p', scratch).textContent = ME.secret;
function cover() {
  sx.globalCompositeOperation = 'source-over'; sx.fillStyle = '#7a2455'; sx.fillRect(0, 0, 600, 600);
  sx.font = '52px serif'; sx.textAlign = 'center';
  for (let i = 0; i < 420; i++) sx.fillText(['🌸', '🌺', '🌷', '💮'][i % 4], Math.random() * 600, Math.random() * 640);
}
function rub(e) {
  if (!e.buttons && e.type !== 'pointerdown') return;
  const b = sc.getBoundingClientRect(); sx.globalCompositeOperation = 'destination-out';
  sx.beginPath(); sx.arc((e.clientX - b.left) * 600 / b.width, (e.clientY - b.top) * 600 / b.height, 48, 0, 7); sx.fill();
}
sc.addEventListener('pointerdown', rub); sc.addEventListener('pointermove', rub);

/* ---------- explore the garden: drag, pinch, plant, day/night, constellation ---------- */
const back = btn('back', '← Story', 'Back to the story'), sun = el('input', 'sun');
sun.type = 'range'; sun.min = 0; sun.max = 2; sun.step = .02; sun.hidden = true; sun.setAttribute('aria-label', 'Time of day: morning, evening, night');
const sunLabel = el('div', 'sunlabel', '☀️ morning — evening — night 🌙'); sunLabel.hidden = true;
const cons = el('div', 'cons'); cons.hidden = true;
const PTS = [[50, 62], [20, 38], [25, 14], [50, 28], [75, 14], [80, 38]];
let joined = 0;
function buildStars() {
  joined = 0; cons.innerHTML = '<svg viewBox="0 0 100 70" preserveAspectRatio="none"><polyline/></svg>';
  PTS.forEach(([x, y], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = '✦'; b.setAttribute('aria-label', 'Star ' + (i + 1));
    b.style.left = x + '%'; b.style.top = y / .7 + '%'; if (!i) b.className = 'next';
    b.onclick = () => {
      if (i !== joined) return;
      b.className = 'lit'; joined++; cons.querySelectorAll('button')[joined]?.classList.add('next');
      const p = PTS.slice(0, joined); if (joined === PTS.length) { p.push(PTS[0]); say(ME.starMessage, 5000); centre(); }
      q('polyline', cons).setAttribute('points', p.join(' '));
    };
    cons.appendChild(b);
  });
}
const exploreUI = [back, moon, sun, sunLabel];
function explore(on) {
  GARDEN = on ? { yaw: 0, pitch: .42, dist: 17 } : null;
  DAY = 2; sun.value = 2; BOOM = 0; canvas.style.transform = ''; TOUCH[2] = 0;
  exploreUI.forEach(e => e.hidden = !on); cons.hidden = !on; if (on) buildStars();
  stage.classList.toggle('garden', on);
  if (on) { video.pause(); say('Drag to look around · pinch to zoom · tap ground to plant · draw a heart', 6000); }
  else if (videoStarted) play();
}
back.onclick = () => explore(false);
sun.oninput = () => { DAY = +sun.value; cons.hidden = moon.hidden = DAY < 1.6; };

/* gestures */
const fingers = new Map(); let path = [], pinch = 0, multi = false;
function plantAt(x, y) {
  const m = LAST_VP, nx = x / stage.clientWidth * 2 - 1, ny = 1 - y / stage.clientHeight * 2;
  // intersect the finger ray with the ground plane y = 0.45
  const a = [m[0] - nx * m[3], m[8] - nx * m[11], m[12] + m[4] * .45 - nx * (m[15] + m[7] * .45)];
  const b = [m[1] - ny * m[3], m[9] - ny * m[11], m[13] + m[5] * .45 - ny * (m[15] + m[7] * .45)];
  const det = a[0] * b[1] - a[1] * b[0]; if (Math.abs(det) < 1e-6) return false;
  const X = (a[1] * b[2] - a[2] * b[1]) / det, Z = (a[2] * b[0] - a[0] * b[2]) / det;
  if (m[3] * X + m[7] * .45 + m[11] * Z + m[15] <= 0 || Math.hypot(X, Z) > 40) return false;
  if (planted.length >= 300 * 7) planted.splice(0, 7);
  planted.push(X, .9, Z, .75, [0, 1, 3, 4, 5, 6][Math.random() * 6 | 0], Math.random(), 0); plantedN = 0; return true;
}
function isHeart(p) {
  if (p.length < 12) return false;
  const xs = p.map(a => a[0]), ys = p.map(a => a[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, h = y1 - y0;
  if (w < 90 || h < 80) return false;
  if (Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) > w * .35) return false;     // closed loop
  const bottom = p[ys.indexOf(y1)];
  const topIn = (a, b) => Math.min(y1, ...p.filter(v => v[0] >= x0 + w * a && v[0] <= x0 + w * b).map(v => v[1]));
  const dip = topIn(.44, .56), left = topIn(.1, .4), right = topIn(.6, .9);
  return Math.abs(bottom[0] - (x0 + w / 2)) < w * .25 && dip - left > h * .08 && dip - right > h * .08;
}
function bigBloom() { say('You drew my heart 💗'); BOOM = 1; let n = 0; const id = setInterval(() => { centre(); if (++n > 3) clearInterval(id); }, 180); }
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('button,input,.sheet,#editor') || sealed) return;
  fingers.set(e.pointerId, at(e)); path = [at(e)]; multi = fingers.size > 1; pinch = 0;
});
stage.addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId)) return;
  const prev = fingers.get(e.pointerId), p = at(e); fingers.set(e.pointerId, p);
  if (fingers.size > 1) {
    multi = true; clearTimeout(hold); const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch && GARDEN) GARDEN.dist = clamp(GARDEN.dist * pinch / d, 3.5, 40);
    else if (pinch) canvas.style.transform = `scale(${clamp(d / pinch, 1, 2.5)})`;
    if (GARDEN || !pinch) pinch = d;
    return;
  }
  path.push(p);
  if (GARDEN && !stage.classList.contains('drawing')) { GARDEN.yaw -= (p[0] - prev[0]) * .007; GARDEN.pitch = clamp(GARDEN.pitch + (p[1] - prev[1]) * .004, .08, 1.45); }
  if (GARDEN) burst(...p, 1, 1.2);
});
function lift_(e) {
  if (!fingers.delete(e.pointerId) || fingers.size) return;
  if (!GARDEN) canvas.style.transform = '';
  if (multi) return;
  if (isHeart(path)) bigBloom();
  else if (GARDEN && path.length < 3) { const [x, y] = path[0]; if (plantAt(x, y)) flowers(x, y, 10, 3); }
}
addEventListener('pointerup', lift_); addEventListener('pointercancel', lift_);
const pen = btn('pen', '✍️ Draw', 'Switch between looking around and drawing'); exploreUI.push(pen);
pen.onclick = () => { const d = stage.classList.toggle('drawing'); pen.textContent = d ? '👀 Look' : '✍️ Draw'; say(d ? 'Draw a heart with your finger' : 'Drag to look around'); };

/* ---------- menu ---------- */
const menuBtn = btn('menubtn', '✿', 'Open menu');
const menu = sheet('menu', '<h3>Explore</h3><div class="grid"></div>');
const item = (icon, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i>${icon}</i>${label}`; b.onclick = () => { menu.hidden = true; fn(); }; q('.grid', menu).appendChild(b); };
item('🌷', 'Enter the garden', () => explore(true));
item('🌌', 'Name in stars', () => { explore(false); writeName(); });
item('💐', 'Make a bouquet', () => { drawBouquet(); bq.hidden = false; });
item('🎀', 'Scratch card', () => { cover(); scratch.hidden = false; });
item('🔮', 'Lucky flower', () => fortune());
item('📅', 'Days of us', () => { showDays(); days.hidden = false; });
item('💌', 'One question', () => { q('h3', ask).textContent = ME.question; q('.row', ask).hidden = false; ask.hidden = false; });
item('🎵', 'Music on/off', () => setMusic(!musicOn));
item('📂', 'Pick a song', () => songPick.click());
menuBtn.onclick = () => menu.hidden = false;

replay.addEventListener('click', () => { starsShown = false; stars = null; if (songEl && musicOn) songEl.currentTime = 0; });

(function loop(now) {
  requestAnimationFrame(loop);
  // beat: from the real sound when we can hear it, else from the music-box tempo
  let level = 0;
  if (musicOn && ac) {
    const d = new Uint8Array(16); analyser.getByteFrequencyData(d); level = d[1] / 255;
    if (!songEl) level *= .9; else if (!level) level = Math.pow(1 - (now / 500) % 1, 3) * .6;
  }
  BEAT += (level * level - BEAT) * .25;
  const ready = !sealed && (T > 15 || GARDEN);
  menuBtn.hidden = !ready;
  memBtns.forEach(b => b.hidden = sealed || T < 15.5 || !!GARDEN);
  if (!sealed && !GARDEN && !starsShown && T > 18.5) { starsShown = true; writeName(); }
  const w = stage.clientWidth, h = stage.clientHeight;
  if (sky.width !== w || sky.height !== h) { sky.width = w; sky.height = h; }
  sg.clearRect(0, 0, w, h);
  if (stars) {
    const age = (performance.now() - stars.t) / 1000, k = smooth(0, 2.5, age), fade = 1 - smooth(7, 9, age);
    sg.fillStyle = '#ffe9a8'; sg.shadowColor = '#ffc94d'; sg.shadowBlur = 3; sg.globalAlpha = fade;
    for (const p of stars.pts) sg.fillRect(mix(p.x, p.tx, k) + Math.sin(age * 3 + p.p) * .5, mix(p.y, p.ty, k) + Math.cos(age * 2 + p.p) * .4, 2, 1.6);
    sg.globalAlpha = 1; if (age > 9) stars = null;
  }
})(0);
