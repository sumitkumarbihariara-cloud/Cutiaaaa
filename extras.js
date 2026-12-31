'use strict';
/* ====== apne messages yahan likho ====== */
const NOTES = [
  "Your smile is my favourite flower 🌸",
  "Even the butterflies stop to look at you 🦋",
  "You make ordinary days feel like a garden 🌷",
  "That little laugh of yours… I'd keep it forever ✨",
  "Last one. Now read what I couldn't say 💌"
];
const LETTER = "For Rashi,\n\nI could not bring you every flower in the world,\nso I made you a garden that never fades.\n\nEvery petal here found its way to one face.\nYours.\n\n— with love ❤";
/* ======================================= */

const el = (tag, id, html = '') => { const e = document.createElement(tag); if (id) e.id = id; e.innerHTML = html; stage.appendChild(e); return e; };
const trail = el('canvas', 'trail'), count_ = el('div', 'count'), note = el('div', 'note'), replay = el('button', 'replay', '↻ Replay');
const letter = el('div', 'letter', '<div><p></p><button type="button">Close</button></div>');
replay.type = 'button'; replay.hidden = count_.hidden = letter.hidden = true;
const ctx = trail.getContext('2d'), bits = [];
const ICONS = ['🌸', '🌼', '🌺', '💗', '✨', '🌷'];
function burst(x, y, n, speed) {
  for (let i = 0; i < n && bits.length < 160; i++) {
    const a = Math.random() * 6.28, v = speed * (.3 + Math.random());
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * .5, r: Math.random() * 6, life: 1, s: 12 + Math.random() * 14, i: ICONS[Math.random() * ICONS.length | 0] });
  }
}

/* touch: tap = bloom, drag = petals scatter from your finger, hold = see the real video */
let down = null, hold = 0;
const at = e => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
const push = (x, y) => { TOUCH[0] = x / stage.clientWidth; TOUCH[1] = y / stage.clientWidth; TOUCH[2] = 1; };
stage.addEventListener('pointerdown', e => {
  if (GARDEN || e.target.closest('button,input,#letter,#editor,.sheet')) return;
  down = at(e); push(...down); burst(...down, 14, 4);
  hold = setTimeout(() => clearTap = true, 450);
});
stage.addEventListener('pointermove', e => {
  if (!down) return; const p = at(e); push(...p); burst(...p, 1, 1.5);
  if (Math.hypot(p[0] - down[0], p[1] - down[1]) > 14) clearTimeout(hold);
});
const up = () => { down = null; clearTimeout(hold); clearTap = false; };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
stage.addEventListener('contextmenu', e => e.preventDefault());

/* golden butterflies */
let caught = 0, fly = null, nextAt = 13.5, noteTimer = 0;
function say(text, ms = 3200) { note.textContent = text; note.classList.add('on'); clearTimeout(noteTimer); noteTimer = setTimeout(() => note.classList.remove('on'), ms); }
function spawn() {
  fly = el('button', '', '🦋'); fly.type = 'button'; fly.className = 'gold'; fly.setAttribute('aria-label', 'Catch the golden butterfly');
  fly.born = T; fly.phase = Math.random() * 6;
  fly.onclick = () => {
    const x = fly.offsetLeft + 28, y = fly.offsetTop + 28; burst(x, y, 30, 6); fly.remove(); fly = null;
    count_.textContent = `🦋 ${++caught}/${NOTES.length}`; count_.hidden = false;
    say(NOTES[caught - 1]); nextAt = T + 2.5;
    if (caught === NOTES.length) setTimeout(openLetter, 2600);
  };
  if (!caught) say('Catch the golden butterfly ✨', 2800);
}
let typing = 0;
function openLetter() {
  const p = letter.querySelector('p'); letter.hidden = false; p.textContent = ''; const chars = [...LETTER]; let i = 0;
  clearInterval(typing); typing = setInterval(() => { p.textContent += chars[i++]; if (i >= chars.length) clearInterval(typing); }, 35);
}
letter.querySelector('button').onclick = () => { letter.hidden = true; window.askQuestion?.(); };
count_.onclick = () => { if (caught === NOTES.length) openLetter(); };
replay.onclick = () => {
  T = 0; videoStarted = false; video.pause(); face = null; typed = -1; replay.hidden = true;
  if (fly) fly.remove(); fly = null; caught = 0; nextAt = 13.5; count_.hidden = letter.hidden = true; note.classList.remove('on');
};

(function tick() {
  requestAnimationFrame(tick);
  const w = stage.clientWidth, h = stage.clientHeight;
  if (trail.width !== w || trail.height !== h) { trail.width = w; trail.height = h; }
  if (!down) TOUCH[2] *= .93;
  ctx.clearRect(0, 0, w, h);
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]; b.x += b.vx; b.y += b.vy; b.vy += .08; b.vx *= .97; b.r += .05; b.life -= .016;
    if (b.life <= 0) { bits.splice(i, 1); continue; }
    ctx.save(); ctx.globalAlpha = b.life; ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.font = b.s + 'px serif'; ctx.textAlign = 'center'; ctx.fillText(b.i, 0, 0); ctx.restore();
  }
  if (!fly && !GARDEN && caught < NOTES.length && T > nextAt) spawn();
  if (fly) {
    const a = (T - fly.born) * .8 + fly.phase;
    fly.style.left = (.5 + .34 * Math.sin(a)) * w - 28 + 'px';
    fly.style.top = (.27 + .17 * Math.sin(a * 1.7)) * h - 28 + 'px';
  }
  replay.hidden = T < 19 || !!GARDEN;
  if (fly) fly.style.display = GARDEN ? 'none' : '';
})();
