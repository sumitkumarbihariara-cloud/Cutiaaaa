'use strict';
/* ====== cute lines: badal sakte ho ====== */
const BUNNY_LINES = [
  'Hii Rashi! 🐰', 'Aaj bhi itni cute? Kaise? 🥺', 'Ek smile do na 😊', 'Paani piya? Pehle piyo 💧',
  'Koi tumhe bahut yaad karta hai 💗', 'Mujhe gajar nahi, tumhari smile chahiye 🥕', 'Tum gussa bhi cute lagti ho 😤💕'
];
const OPEN_WHEN = [
  ['🥺', 'you are sad', 'Rashi, it is okay to have a heavy day.\nCome back to this garden. Every flower here is on your side.\nAnd call me. I want to hear it all.'],
  ['💭', 'you miss me', 'Close your eyes for ten seconds.\nThere. I was thinking of you too.'],
  ['🌙', "you can't sleep", 'Count flowers, not worries.\nOne for your smile, one for your eyes…\nI will keep counting while you rest.'],
  ['😤', 'you are angry at me', 'Sorry, sorry, sorry 🙇\nYou can stay angry for five minutes.\nAfter that, one hug is compulsory.']
];
/* ======================================== */

const NEW_YEAR = new Date(2027, 0, 1).getTime();   // local midnight on the phone
const buzz = p => navigator.vibrate?.(p);

/* bunny friend */
const bunny = btn('bunny', '🐰', 'Say hi to the bunny'), bubble = el('div', 'bubble');
let line = 0, bubbleTimer = 0;
function chat(text) {
  bubble.textContent = text ?? BUNNY_LINES[line++ % BUNNY_LINES.length]; bubble.classList.add('on');
  clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => bubble.classList.remove('on'), 3000);
}
bunny.onclick = () => { chat(); buzz(30); const r = bunny.getBoundingClientRect(), s = stage.getBoundingClientRect(); burst(r.left - s.left + 28, r.top - s.top + 10, 12, 4); };

/* virtual hug: two arms close in, hearts beat */
function hug() {
  const h = el('div', '', '<i>🤗</i><p>Tight wala hug, Rashi 💞</p>'); h.className = 'hug';
  buzz([90, 80, 90, 500, 90, 80, 90, 500, 90, 80, 90]);
  let n = 0; const id = setInterval(() => { burst(Math.random() * stage.clientWidth, stage.clientHeight * (.3 + Math.random() * .4), 10, 4); if (++n > 14) clearInterval(id); }, 260);
  setTimeout(() => h.remove(), 4500);
}

/* open-when letters */
const ow = sheet('openwhen', '<h3>Open when…</h3><div class="list"></div><p class="msg"></p>');
for (const [icon, when, text] of OPEN_WHEN) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = `${icon} ${when}`;
  b.onclick = () => { q('.msg', ow).textContent = text; q('.msg', ow).scrollIntoView({ block: 'nearest' }); };
  q('.list', ow).appendChild(b);
}

/* love meter */
const lm = sheet('lovemeter', '<h3>Love meter 💘</h3><p class="big">0%</p><div class="bar"><i></i></div><div class="row"><button type="button">Check karo</button></div><p class="msg"></p>');
let meter = 0;
q('.row button', lm).onclick = () => {
  clearInterval(meter); let v = 0; q('.msg', lm).textContent = '';
  meter = setInterval(() => {
    v += 3; q('.big', lm).textContent = v + '%'; q('.bar i', lm).style.width = Math.min(v, 100) + '%';
    if (v >= 150) { clearInterval(meter); q('.big', lm).textContent = '∞ %'; q('.msg', lm).textContent = 'Meter toot gaya. Itna pyaar isme aata hi nahi 🙈'; buzz([60, 60, 200]); centre(); }
  }, 45);
};

/* new year: countdown on 31 Dec, fireworks at midnight */
const pill = btn('newyear', '', 'New Year');
let partied = false;
function firework() {
  const x = stage.clientWidth * (.15 + Math.random() * .7), y = stage.clientHeight * (.12 + Math.random() * .35);
  burst(x, y, 34, 7);
}
function party() {
  if (q('.nywish')) return;
  const w = el('div', '', `<b>Happy New Year<br>${ME.name} 🎆</b><p>2027 mein bhi har phool tum tak hi jaaye 💗</p>`); w.className = 'nywish';
  buzz([100, 60, 100, 60, 300]);
  let n = 0; const id = setInterval(() => { firework(); if (++n > 24) clearInterval(id); }, 300);
  setTimeout(() => w.remove(), 8000);
}
function tickYear() {
  const left = NEW_YEAR - Date.now(), soon = left > 0 && left < 864e5, fresh = left <= 0 && left > -7 * 864e5;
  pill.hidden = sealed || !!GARDEN || !(soon || fresh);
  if (soon) {
    const s = Math.floor(left / 1000), p = v => String(v).padStart(2, '0');
    pill.textContent = `🎆 ${p(s / 3600 | 0)}:${p((s / 60 | 0) % 60)}:${p(s % 60)}`;
  } else if (fresh) {
    pill.textContent = '🎆 2027';
    if (!partied && !sealed && T > 16) { partied = true; party(); }
  }
}
pill.onclick = () => Date.now() >= NEW_YEAR ? party() : chat('12 baje yahin rehna, surprise hai 🤫');
setInterval(tickYear, 500);

/* menu entries */
item('🤗', 'Send a hug', hug);
item('💘', 'Love meter', () => lm.hidden = false);
item('📮', 'Open when…', () => { q('.msg', ow).textContent = ''; ow.hidden = false; });

(function loop() {
  requestAnimationFrame(loop);
  const show = !sealed && !GARDEN && T > 12;
  if (bunny.hidden === show) { bunny.hidden = !show; if (show) setTimeout(() => chat('Tap me 🐰'), 600); }
  if (!show) bubble.classList.remove('on');
})();
