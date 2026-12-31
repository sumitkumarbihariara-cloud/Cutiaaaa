'use strict';
/* ====== settings you can change ====== */
const CONFIG = {
  video: 'assets/video/portrait-packed.mp4', // top half = picture, bottom half = background mask
  videoStart: 15.6,          // second at which the face first appears
  skip: [[2.6, 3.6], [4.3, 10], [11.6, 15.5]], // blurry turns + extreme close-ups; use [] to play the whole video
  povLine: true,
  showCodePanel: true,       // false = hide the code window
  petals: 17000              // lower this for very slow phones
};
/* ===================================== */

const $ = s => document.querySelector(s);
const stage = $('#stage'), canvas = $('#gl'), video = $('#video'), muteBtn = $('#mute'), startBtn = $('#start');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) { stage.innerHTML = '<p style="color:#fff;padding:40px;font-family:sans-serif">This browser has no WebGL2. Please open the page in an up-to-date Chrome.</p>'; throw new Error('no webgl2'); }

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a, b) => a + rnd() * (b - a);
const PHONE = Math.min(innerWidth, innerHeight) < 600;

/* ---------- sprite atlas painted on a 2D canvas (4 x 4 cells) ---------- */
function makeAtlas() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S * 4;
  const g = cv.getContext('2d');
  const cell = (i, fn) => { g.save(); g.translate((i % 4) * S + S / 2, (i / 4 | 0) * S + S / 2); fn(); g.restore(); };
  const petal = (len, wid, inner, outer) => {
    const gr = g.createLinearGradient(0, 0, 0, -len); gr.addColorStop(0, inner); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(wid, -len * .25, wid * .9, -len, 0, -len); g.bezierCurveTo(-wid * .9, -len, -wid, -len * .25, 0, 0); g.fill();
    g.strokeStyle = 'rgba(70,10,50,.22)'; g.lineWidth = 2; g.stroke();
  };
  const ring = (n, len, wid, a, b, off = 0) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * 6.2832 + off); petal(len, wid, a, b); g.restore(); } };
  const heart = (r, a, b) => { const gr = g.createRadialGradient(0, 0, 2, 0, 0, r); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.fillStyle = '#fff3a8'; for (let i = 0; i < 40; i++) { const q = i * 2.4, d = Math.sqrt(i / 40) * r * .85; g.beginPath(); g.arc(Math.cos(q) * d, Math.sin(q) * d, 3, 0, 7); g.fill(); } };
  // 0 daisy, 1 rose, 2 tulip, 3 purple cosmos, 4 pink, 5 blue, 6 orange rose, 7 white cluster
  cell(0, () => { ring(20, 120, 20, '#ffe9b0', '#ffffff'); ring(16, 92, 17, '#ffd97a', '#fff8ee', .2); heart(33, '#ffd21f', '#e88a00'); });
  const rose = (a, b) => { [[9, 122, 72], [8, 100, 62], [7, 78, 52], [6, 57, 40], [5, 38, 30], [3, 22, 20]].forEach((l, i) => ring(l[0], l[1], l[2], a, i % 2 ? b : b, i * .5)); };
  cell(1, () => rose('#8d0233', '#ff4f8b'));
  cell(2, () => { g.translate(0, 70); [-.62, .62, -.3, .3, 0].forEach(a => { g.save(); g.rotate(a); petal(165, 66, '#ffd9a0', a ? '#ff2f7d' : '#ff6aa6'); g.restore(); }); });
  cell(3, () => { ring(9, 120, 48, '#4b0a78', '#d85bff'); ring(9, 70, 28, '#7a1aa8', '#f3a6ff', .35); heart(27, '#ffe14d', '#c96a00'); });
  cell(4, () => { ring(7, 118, 58, '#c01870', '#ffc0e0'); ring(7, 66, 32, '#e0508f', '#ffe4f1', .45); heart(22, '#fff09a', '#e79a20'); });
  cell(5, () => { ring(6, 118, 66, '#14208c', '#69a8ff'); heart(26, '#ffffff', '#ffcc33'); });
  cell(6, () => rose('#c2440a', '#ffd06a'));
  cell(7, () => { for (let i = 0; i < 26; i++) { const q = i * 2.4, d = Math.sqrt(i / 26) * 96; g.save(); g.translate(Math.cos(q) * d, Math.sin(q) * d); ring(5, 30, 18, '#ffe9c4', '#ffffff', q); g.fillStyle = '#ffd35c'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.restore(); } });
  // 8-13 butterflies: glowing wings
  [['#0b2bff', '#7fd4ff', '#ffd45a'], ['#c0005e', '#ff8ac4', '#ffd0ee'], ['#04927c', '#7dffe0', '#d8fff6'], ['#6a14c9', '#d79cff', '#ffc6ff'], ['#d67a00', '#ffe36a', '#fff5c4'], ['#b9b9e8', '#ffffff', '#ffe7f5']].forEach((c, i) => cell(8 + i, () => {
    for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1);
      for (const up of [true, false]) {
        const p = new Path2D();
        if (up) { p.moveTo(4, -6); p.bezierCurveTo(30, -100, 120, -125, 116, -70); p.bezierCurveTo(114, -22, 70, 2, 6, 6); }
        else { p.moveTo(4, 4); p.bezierCurveTo(60, 0, 108, 30, 82, 74); p.bezierCurveTo(56, 114, 12, 62, 3, 14); }
        const gr = g.createRadialGradient(6, 0, 6, 45, -20, 125); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.3, c[1]); gr.addColorStop(1, c[0]);
        g.shadowColor = c[1]; g.shadowBlur = 10; g.fillStyle = gr; g.fill(p); g.shadowBlur = 0; g.strokeStyle = c[2]; g.lineWidth = 5; g.stroke(p);
        g.lineWidth = 1.6; g.globalAlpha = .7; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(5, 0); g.quadraticCurveTo(45, up ? -55 + k * 9 : 20 + k * 6, up ? 108 - k * 8 : 78 - k * 11, up ? -88 + k * 22 : 46 + k * 9); g.stroke(); } g.globalAlpha = 1;
      }
      g.restore();
    }
    g.fillStyle = '#2a1430'; g.beginPath(); g.ellipse(0, 0, 6, 46, 0, 0, 7); g.fill();
  }));
  // 14 soft glow dot, 15 grass tuft
  cell(14, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 126); gr.addColorStop(0, '#fff'); gr.addColorStop(.18, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-128, -128, 256, 256); });
  cell(15, () => { for (let i = 0; i < 17; i++) { const x = -105 + i * 13; g.strokeStyle = i % 2 ? '#1f6b38' : '#124526'; g.lineWidth = 7; g.beginPath(); g.moveTo(x * .5, 126); g.quadraticCurveTo(x * .7, 10, x + (i % 3 - 1) * 28, -60 - (i * 37 % 55)); g.stroke(); } });
  return cv;
}

/* ---------- GL helpers ---------- */
function program(vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}
function buffer(data, attribs, stride, divisor) {
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  let off = 0; attribs.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(i, divisor); off += n; });
  gl.bindVertexArray(null); return vao;
}
function texture(src) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  return t;
}

/* ---------- world: flowers, grass, butterflies ---------- */
// instance = pos(3) size cell seed mode(0 flower,1 grass,2 butterfly,3 star)
const inst = [];
const add = (x, y, z, size, cellId, mode) => inst.push(x, y, z, size, cellId, rnd(), mode);
const heartPt = a => [16 * Math.sin(a) ** 3 * .62, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * .62 - 1.2];
const poly = Array.from({ length: 120 }, (_, i) => heartPt(i / 120 * 6.2832));
const inHeart = (x, z) => { let c = false; for (let i = 0, j = 119; i < 120; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const COLORS = [0, 1, 1, 3, 3, 4, 4, 5, 6, 7, 2];
const pick = () => COLORS[rnd() * COLORS.length | 0];
for (let n = 0; n < 1900;) { const x = R(-10, 10), z = R(-10, 10.5); if (!inHeart(x, z)) continue; const big = rnd() < .07; add(x, R(.15, .75) + (big ? .4 : 0), z, big ? R(.62, .85) : R(.28, .52), pick(), 0); n++; }
for (let i = 0; i < 900; i++) { const [x, z] = heartPt(i / 900 * 6.2832); add(x + R(-.3, .3), R(.5, .95), z + R(-.3, .3), R(.28, .44), rnd() < .55 ? 0 : 7, 0); }
for (let n = 0; n < 1300;) { const x = R(-24, 24), z = R(-28, 24); if (inHeart(x, z)) continue; add(x, R(.05, .45), z, R(.2, .42), pick(), 0); n++; }
for (let i = 0; i < 2000; i++) { const a = R(0, 6.2832), d = R(22, 75); add(Math.cos(a) * d, R(.1, .8), Math.sin(a) * d, R(.35, .65), rnd() < .45 ? (rnd() < .5 ? 0 : 7) : pick(), 0); }
for (let i = 0; i < 1500; i++) add(R(-15, 15), .3, R(-15, 16), R(.35, .6), 15, 1);
for (let i = 0; i < 170; i++) add(R(-10, 10), R(.8, 5), R(-11, 9), i < 140 ? R(.18, .4) : R(.45, .65), 8 + (rnd() * 6 | 0), 2);
for (let i = 0; i < 700; i++) add(R(-22, 22), R(.3, 9), R(-30, 18), R(.025, .08), 14, 3);

const atlas = texture(makeAtlas());
const quad = [-1, -1, 1, -1, -1, 1, 1, 1];
const worldVAO = buffer(inst, [3, 1, 1, 1, 1], 7, 1);
const count = inst.length / 7;

const world = program(`
layout(location=0) in vec3 pos; layout(location=1) in float size; layout(location=2) in float cell; layout(location=3) in float sd; layout(location=4) in float mode;
uniform mat4 vp; uniform vec3 right, up, eye; uniform float t, lift, blast, ripple, beat;
out vec2 uv; out float glow, fog, kind, fade;
void main(){
  vec2 c = vec2(float(gl_VertexID&1), float(gl_VertexID>>1))*2.-1.;
  vec3 p = pos; float s = size; float m = mode; vec2 q = c; vec3 U = up, Rt = right;
  if(m < .5){ p.x += sin(t*1.3+sd*30.)*.06; p.y += sin(t*1.7+sd*50.)*.04 + exp(-pow(length(pos.xz)-ripple,2.))*.45;
    float a = sd*6.28 + sin(t*.6+sd*9.)*.18; q = mat2(cos(a),sin(a),-sin(a),cos(a))*c;
    U = normalize(mix(up, vec3(0,0,-1), .25)); }
  else if(m < 1.5){ U = vec3(0,1,0); p.x += sin(t*1.5+pos.z)*.05*(c.y+1.); }
  else if(m < 2.5){
    float ph = t*(.35+sd*.5)+sd*40.;
    p += vec3(sin(ph)*1.3, sin(ph*2.3)*.45, cos(ph*.8)*1.3);
    float v = lift*lift; float a = ph + v*(5.+sd*5.); float rr = mix(length(p.xz), 1.5+sd*6., lift);
    p.xz = mix(p.xz, vec2(cos(a),sin(a))*rr, lift); p.y += v*(1.+sd*11.);
    float flap = .22 + .78*abs(sin(t*(7.+sd*5.)+sd*9.)); q.x *= flap;
    float tilt = sin(ph)*.5; q = mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*q;
  }
  else { p.y += sin(t*.5+sd*20.)*.5; }
  if(blast > 0. && m != 1.){
    float b = blast*blast*(3.-2.*blast);
    float a = sd*40. + t*(.5+sd) ; float rad = 1.+fract(sd*17.3)*11.;
    vec3 cloud = vec3(cos(a)*rad, 1. + fract(sd*91.7)*15., sin(a)*rad);
    float k = step(.25, fract(sd*5.7)) * clamp(b*1.6 - fract(sd*3.1)*.6, 0., 1.);
    p = mix(p, cloud, k); s *= 1. + k*.25;
  }
  if(m == 1.) s *= 1. - blast;
  if(m < .5) s *= 1. + beat*.22*step(.5, fract(sd*7.));
  float d = distance(p, eye);
  s *= smoothstep(.5, 2.2, d);
  vec3 wp = p + (Rt*q.x + U*q.y)*s;
  gl_Position = vp*vec4(wp,1.);
  uv = (vec2(mod(cell,4.), floor(cell/4.)) + vec2(c.x*.5+.5, .5-c.y*.5))*.25;
  glow = .66 + .36*sin(t*(2.+sd*3.)+sd*60.)*sin(t*1.3+sd*11.) + ((cell == 0. || cell == 7.) ? .45 : 0.);
  fog = smoothstep(20., 85., d); kind = m; fade = 1.;
}`, `
uniform sampler2D atlas; uniform float night; in vec2 uv; in float glow, fog, kind, fade; out vec4 o;
void main(){
  vec4 c = texture(atlas, uv);
  if(c.a < .5) discard;
  vec3 col = c.rgb/max(c.a,.001);
  if(kind < .5){ col *= .5 + .34*glow; col = mix(col, col*vec3(1.05,.5,.95), night*.55); }
  else if(kind < 1.5) col *= .8;
  else if(kind < 2.5) col *= .95;
  else col = vec3(1.,.82,.6)*(1.+glow);
  col = mix(col, vec3(.07,.035,.13), fog*.75);
  o = vec4(col,1.);
}`);

/* ---------- sky: stars + moon ---------- */
const skyProg = program(`
out vec2 v; void main(){ v = vec2(float(gl_VertexID&1), float(gl_VertexID>>1)); gl_Position = vec4(v*2.-1., .999, 1.); }`, `
uniform float t, night, moon, portrait, top, aspect, day; in vec2 v; out vec4 o;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec3 col = mix(vec3(.045,.035,.11), vec3(.015,.02,.075), v.y);
  col = mix(col, vec3(.012,.04,.022), top);
  vec2 g = v*vec2(90., 90./aspect), id = floor(g);
  float s = step(.975, h(id)) * smoothstep(.45, 0., length(fract(g)-.5));
  col += s*(.4+.6*sin(t*2.+h(id+3.)*30.))*(1.-top)*vec3(.9,.85,1.);
  vec2 d = (v-vec2(.82,.83))*vec2(1., 1./aspect);
  col += moon*(1.-portrait)*(vec3(1.,.97,1.)*smoothstep(.056,.048,length(d)) + vec3(.55,.45,.75)*exp(-length(d)*11.));
  col = mix(col, vec3(.035,.03,.12) + s*vec3(.6), portrait);
  float dawn = clamp(1.-day, 0., 1.), dusk = 1.-clamp(abs(day-1.), 0., 1.);
  col = mix(col, mix(vec3(.98,.78,.66), vec3(.36,.62,.93), v.y), dawn);
  col = mix(col, mix(vec3(.96,.42,.34), vec3(.24,.12,.42), v.y), dusk);
  o = vec4(col,1.);
}`);

/* ---------- portrait made of petals, fed live by the video ---------- */
let GARDEN = null;            // {yaw, pitch, dist} while the visitor explores the garden
let DAY = 0, BEAT = 0, BOOM = 0, LAST_VP = null, LAST_EYE = null;
const TILT = [0, 0];
const planted = [];
const TOUCH = new Float32Array(3); // x, y (in stage widths), strength
let petalVAO, petalCount = 0, spacing = 1;
const PW = () => canvas.width, PH = () => canvas.height;
function buildPetals() {
  const bw = 1.0, bh = .66 * PH() / PW();               // region in stage-width units
  const n = PHONE ? Math.min(CONFIG.petals, 15000) : CONFIG.petals;
  const cols = Math.round(Math.sqrt(n * bw / bh)), rows = Math.round(cols * bh / bw), d = [];
  spacing = 1 / cols;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    d.push((x + .5 * (y & 1) + R(-.25, .25)) / cols, (y + R(-.3, .3)) / rows * bh, rnd());
  petalVAO = buffer(d, [2, 1], 3, 0); petalCount = d.length / 3;
}
const videoTex = texture(null);
const COMMON = `
uniform sampler2D vid; uniform vec3 face; uniform float aspect, faceY;
// screen position (x in 0..1 of width, y in width units from top) -> video uv; uniform scale keeps the aspect ratio
vec3 sampleAt(vec2 s){
  float k = face.z/.29;                               // video widths per stage width
  vec2 uv = vec2(face.x + (s.x-.5)*k, face.y + (s.y-faceY)*k*16./9.);
  float inside = step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
  float n = sin(s.x*31.)*sin(s.y*23.)*.012 + sin(s.x*67.+s.y*41.)*.007;
  float edge = smoothstep(0.,.14,uv.x+n)*smoothstep(1.,.86,uv.x+n)*smoothstep(0.,.07,uv.y+n)*smoothstep(1.,.95,uv.y+n);
  edge *= 1. - smoothstep(.72, 1.08, length((s-vec2(.5,faceY+.12))/vec2(.56,.85)) + n*2.);
  return vec3(uv, inside*edge);
}`;
const petals = program(`
layout(location=0) in vec2 s; layout(location=1) in float sd;
${COMMON}
uniform float t, gather, clear, size, H;
uniform vec3 touch;
out vec3 col; out float a, ang;
void main(){
  vec3 m = sampleAt(s);
  vec3 c = textureLod(vid, vec2(m.x, m.y*.5), 0.).rgb;
  float mask = textureLod(vid, vec2(m.x, .5+m.y*.5), 0.).r * m.z;
  mask *= 1. - smoothstep(H*.80, H*.99, s.y + fract(sd*7.)*.12);
  float l = dot(c, vec3(.3,.59,.11));
  // flower palette ordered by brightness
  vec3 pal = l < .2 ? mix(vec3(.22,.05,.38), vec3(.25,.24,.72), fract(sd*13.))
           : l < .4 ? mix(vec3(.55,.08,.52), vec3(.86,.13,.42), fract(sd*13.))
           : l < .68 ? mix(vec3(.95,.36,.48), vec3(.96,.62,.24), step(.55,fract(sd*13.)))
           : mix(vec3(1.,.72,.62), vec3(1.,.9,.74), fract(sd*13.));
  vec3 real = clamp(mix(vec3(l), c, 1.3)*1.08, 0., 1.);
  col = mix(mix(pal, real, .5), real, clear*.35);
  col *= .9 + .2*fract(sd*31.) + .12*sin(t*2.5+sd*80.);
  // flight: petal storm -> face
  float g = clamp(gather*1.7 - fract(sd*5.3)*.7, 0., 1.); g = g*g*(3.-2.*g);
  float an = sd*80. + t*(1.2+fract(sd*9.));
  vec2 storm = vec2(.5,H*.48) + vec2(cos(an), sin(an)*1.5)*(.08+fract(sd*23.)*.75);
  vec2 wave = vec2(sin(t*1.4+s.y*14.), cos(t*1.2+s.x*12.))*.0025;
  vec2 p = mix(storm, s+wave, g);
  float stray = step(.985, fract(sd*47.));
  p += stray*vec2(sin(t+sd*90.), -fract(t*.08+sd*3.)*.3)*.06;
  vec2 away = p - touch.xy; float near = touch.z*exp(-dot(away,away)*60.);
  p += (away/(length(away)+.001))*near*(.08+fract(sd*19.)*.1);
  vec3 flyCol = mix(vec3(1.,.25,.55), vec3(1.,.66,.3), fract(sd*3.7));
  col = mix(flyCol, col, g);
  a = mix(.95, smoothstep(.3,.6,mask), smoothstep(.55,1.,g));
  if(g > .9 && mask < .3) a = 0.;
  ang = sd*6.28 + sin(t+sd*20.)*.4;
  gl_Position = vec4(p.x*2.-1., 1. - p.y/H*2., 0., 1.);
  gl_PointSize = size*(.75+fract(sd*11.)*.6)*mix(1.7+2.6*step(.93,fract(sd*61.)), 1., g);
}`, `
in vec3 col; in float a, ang; out vec4 o;
void main(){
  if(a < .02) discard;
  vec2 p = gl_PointCoord-.5; p = mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*p;
  float r = length(p), f = .39 + .11*cos(atan(p.y,p.x)*5.);
  float al = smoothstep(f, f-.09, r)*a; if(al < .02) discard;
  vec3 c = mix(col*1.22+.04, col*.82, smoothstep(0.,.45,r));
  o = vec4(c, al);
}`);
// soft real-video layer under the petals so the face stays recognisable
const under = program(`
uniform float H; out vec2 s;
void main(){ vec2 v = vec2(float(gl_VertexID&1), float(gl_VertexID>>1)); s = vec2(v.x, v.y*H); gl_Position = vec4(v.x*2.-1., 1.-v.y*2., 0., 1.); }`, `
${COMMON}
uniform float alpha, H; in vec2 s; out vec4 o;
void main(){
  vec3 m = sampleAt(s);
  vec3 c = texture(vid, vec2(m.x, m.y*.5)).rgb;
  float k = texture(vid, vec2(m.x, .5+m.y*.5)).r * m.z * (1.-smoothstep(H*.70, H*.93, s.y));
  o = vec4(c*vec3(1.08,.92,1.02), smoothstep(.25,.75,k)*alpha);
}`);

/* ---------- screen-space sparkles + pink butterflies around the portrait ---------- */
const fx = [];
for (let i = 0; i < 520; i++) fx.push(rnd(), rnd() < .6 ? R(.7, .9) : R(0, .9), R(.0025, .009), 14, rnd(), 0);
for (let i = 0; i < 26; i++) { const side = i & 1; fx.push(side ? R(.82, .98) : R(.02, .18), R(.03, .66), R(.022, .045), i % 7 === 0 ? 12 : 9, rnd(), 1); }
const fxVAO = buffer(fx, [2, 1, 1, 1, 1], 6, 1), fxCount = fx.length / 6;
const overlay = program(`
layout(location=0) in vec2 pos; layout(location=1) in float size; layout(location=2) in float cell; layout(location=3) in float sd; layout(location=4) in float fly;
uniform float t, aspect, amount; out vec2 uv; out float a, k;
void main(){
  vec2 c = vec2(float(gl_VertexID&1), float(gl_VertexID>>1))*2.-1.; vec2 q = c; vec2 p = pos;
  if(fly > .5){ p += vec2(sin(t*.7+sd*30.)*.07, sin(t*.9+sd*17.)*.035); q.x *= .25+.75*abs(sin(t*(7.+sd*4.)+sd*9.)); float r = sin(t+sd*20.)*.5; q = mat2(cos(r),sin(r),-sin(r),cos(r))*q; }
  else { p.x = fract(p.x + sin(t*.3+sd*20.)*.02); p.y += sin(t*.8+sd*40.)*.008; }
  vec2 xy = vec2(p.x*2.-1., 1.-p.y*2.) + q*size*2.*vec2(1., aspect);
  gl_Position = vec4(xy,0,1);
  uv = (vec2(mod(cell,4.), floor(cell/4.)) + vec2(c.x*.5+.5, .5-c.y*.5))*.25;
  a = amount*(fly > .5 ? 1. : .35+.65*abs(sin(t*1.7+sd*50.))); k = fly;
}`, `
uniform sampler2D atlas; in vec2 uv; in float a, k; out vec4 o;
void main(){ vec4 c = texture(atlas, uv); vec3 col = k > .5 ? c.rgb/max(c.a,.001)*1.2 : vec3(1.,.83,.93); o = vec4(col, c.a*a); }`);

/* ---------- bloom ---------- */
const fsq = `out vec2 v; void main(){ v = vec2(float(gl_VertexID&1), float(gl_VertexID>>1)); gl_Position = vec4(v*2.-1.,0,1); }`;
const blur = program(fsq, `uniform sampler2D tex; uniform vec2 d; uniform float cut; in vec2 v; out vec4 o;
void main(){ vec3 s = vec3(0); float w[5] = float[](.227,.195,.122,.054,.016);
  for(int i=-4;i<=4;i++){ vec3 c = texture(tex, v+d*float(i)*1.5).rgb; s += max(c-cut,0.)*w[abs(i)]; } o = vec4(s,1); }`);
const comp = program(fsq, `uniform sampler2D tex, glowTex; uniform float amt, flash; in vec2 v; out vec4 o;
void main(){ vec3 c = texture(tex,v).rgb + texture(glowTex,v).rgb*amt;
  c += flash*vec3(1.,.55,.7)*exp(-length((v-vec2(.5,.62))*vec2(1.6,1.))*4.);
  c *= 1. - .35*pow(length(v-.5)*1.25, 3.);
  c *= mix(.35, 1., smoothstep(.04,.4,v.y));
  o = vec4(c,1); }`);
function target(w, h, depth) {
  const tex = texture(null); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  if (depth) { const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
  return { fb, tex, w, h };
}
let main, b1, b2, quality = 1;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, PHONE ? 1.75 : 2) * quality;
  const w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr);
  if (w === canvas.width && h === canvas.height && main) return;
  canvas.width = w; canvas.height = h;
  main = target(w, h, true); b1 = target(w >> 2, h >> 2); b2 = target(w >> 2, h >> 2);
  buildPetals();
}
addEventListener('resize', resize);

/* ---------- camera ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// keyframes: time, eye x y z, target x y z
const CAM = [
  [0, 0, 44, .3, 0, 0, 0], [.6, 0, 41, .6, 0, 0, 0], [.95, .5, 36, 2, 0, 0, 0],
  [1.5, 9, 21, 12, 0, 0, 0], [2.3, 10, 11, -5, 0, 0, 0], [3.1, -7, 5.5, 2, 0, .5, -4],
  [4.3, -1.5, 3.6, 12, 0, -.6, -2], [5.3, 1, 3.1, 10, 0, -.4, -5], [6.3, 0, 4.2, 13, 0, 2.2, -6],
  [7.4, 0, 5, 15, 0, 4, -4], [9, 0, 10, 17, 0, 7, 0], [11, 0, 8, 18, 0, 8, 0], [999, 0, 8, 18, 0, 8, 0]
];
function camera(t) {
  let i = 0; while (CAM[i + 1][0] <= t) i++;
  const p0 = CAM[Math.max(i - 1, 0)], p1 = CAM[i], p2 = CAM[i + 1], p3 = CAM[Math.min(i + 2, CAM.length - 1)];
  const u = clamp((t - p1[0]) / (p2[0] - p1[0])), u2 = u * u, u3 = u2 * u;
  return [1, 2, 3, 4, 5, 6].map(k => { const m1 = (p2[k] - p0[k]) / 2, m2 = (p3[k] - p1[k]) / 2; return (2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[k] + (u3 - u2) * m2; });
}
function matrices(t) {
  let c = camera(t);
  if (GARDEN) { const { yaw, pitch, dist } = GARDEN; c = [Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist + 1, Math.cos(yaw) * Math.cos(pitch) * dist, 0, 1, 0]; }
  const eye = c.slice(0, 3), at = c.slice(3);
  eye[0] += TILT[0] * 3; eye[1] += TILT[1] * 2;
  const f = norm(sub(at, eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  const aspect = canvas.width / canvas.height, F = 1 / Math.tan(56 * Math.PI / 360), n = .2, far = 160;
  const view = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
  // shift the picture up so the garden sits above the captions
  const shift = GARDEN ? 0 : .2 * (1 - smooth(2.5, 4.5, t));
  const proj = [F / aspect, 0, 0, 0, 0, F, 0, 0, 0, -shift, (far + n) / (n - far), -1, 0, 0, 2 * far * n / (n - far), 0];
  const vp = new Float32Array(16);
  for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) for (let k = 0; k < 4; k++) vp[col * 4 + row] += proj[k * 4 + row] * view[col * 4 + k];
  return { vp, eye, r, u };
}

/* ---------- video + sound ---------- */
let videoReady = false, videoStarted = false;
video.muted = true; video.loop = true;
// opened straight from disk: WebGL may not read file:// video, so use the inlined copy
function loadVideo() {
  if (window.VIDEO_DATA) { video.src = window.VIDEO_DATA; return; }
  if (location.protocol === 'file:') { const s = document.createElement('script'); s.src = 'assets/video/video-data.js'; s.onload = () => video.src = window.VIDEO_DATA; document.body.appendChild(s); }
  else video.src = CONFIG.video;
}
video.addEventListener('loadeddata', () => videoReady = true);
const play = () => video.play().then(() => startBtn.hidden = true).catch(() => startBtn.hidden = false);
startBtn.onclick = () => { play(); };
muteBtn.onclick = () => {
  video.muted = !video.muted; muteBtn.textContent = video.muted ? '🔇' : '🔊';
  muteBtn.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video');
  if (videoStarted) play();
};
let clearTap = false;
loadVideo();

/* ---------- text ---------- */
const finalEl = $('#final'), pov = $('#pov');
for (const ch of 'Every flower led me to you.') { const s = document.createElement('span'); s.textContent = ch; finalEl.appendChild(s); }
if (!CONFIG.povLine) pov.remove();
const CODE = [
  "// spiral down from the sky into her heart garden",
  "const garden = new HeartGarden({ flowers: 8000 });",
  "camera.spiral({ from: 39, to: 2.7, turns: 1 });",
  "// every flower twinkles like a fairy light",
  "flower.glow = 0.66 + 0.36 * flicker(t * seed);",
  "onBeat(b => garden.ripple(b, { speed: 9 }));",
  "sky.set({ night: true, moon: true });",
  "const wings = swarm(170).roam(garden.heart);",
  "onBeat(7.4, () => wings.lift(vortex));",
  "// her face, floating — made of petals",
  "const her = petalSheet(\"her.mp4\");",
  "her.float({ waves: 2 });",
  "her.eyes.open(14.3);",
  "scene.add(garden, wings, her);",
  "renderer.setAnimationLoop(t => render(t));"
];
const hl = s => s.replace(/(\/\/.*)|("[^"]*"?)|\b(const|new|true)\b|\b(\d+(?:\.\d+)?)\b|(\w+)(?=\()|([<>&])/g,
  (m, c, str, k, n, f, x) => c ? `<span class="c">${c}</span>` : str ? `<span class="s">${str}</span>` : k ? `<span class="k">${k}</span>` : n ? `<span class="n">${n}</span>` : f ? `<span class="f">${f}</span>` : x ? `&#${x.charCodeAt(0)};` : m);
const total = CODE.reduce((a, l) => a + l.length + 1, 0);
let typed = -1;
function type(t) {
  const n = Math.min(total - 1, Math.floor(t / 15.8 * total)); if (n === typed) return; typed = n;
  let left = n, i = 0; while (left > CODE[i].length) left -= CODE[i++].length + 1;
  const el = $('#code'), lh = parseFloat(getComputedStyle(el).lineHeight) || 12;
  const fit = Math.max(2, Math.floor((el.clientHeight - 8) / lh)), from = Math.max(0, i + 1 - fit);
  let html = '';
  for (let k = from; k <= i; k++) html += `<div><u>${k + 1}</u>${hl(k < i ? CODE[k] : CODE[k].slice(0, left))}${k === i ? '<b class="cur"></b>' : ''}</div>`;
  el.innerHTML = html; $('#pos').textContent = `Ln ${i + 1}, Col ${left + 1}`;
}
if (!CONFIG.showCodePanel) $('#editor').remove();

/* ---------- flowers planted by the visitor ---------- */
let plantedVAO = null, plantedN = 0;
function drawPlanted() {
  if (plantedN !== planted.length / 7) { plantedVAO = buffer(planted, [3, 1, 1, 1, 1], 7, 1); plantedN = planted.length / 7; }
  gl.bindVertexArray(plantedVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, plantedN);
}

/* ---------- loop ---------- */
let t0 = null, last = 0, slow = 0, face = null, T = 0;
window.__seek = null; // used for testing: window.__seek = seconds
function frame(now) {
  requestAnimationFrame(frame);
  if (t0 === null) t0 = now;
  const dt = Math.min(.1, (now - (last || now)) / 1000); last = now;
  T = window.__seek ?? (T + dt);
  const t = GARDEN ? 5.2 + (now / 1000) % 600 : T;
  BOOM *= .955;
  // drop resolution once or twice if the phone cannot keep up
  if (dt > .034 && window.__seek === null) slow++; else slow = Math.max(0, slow - 1);
  if (slow > 60 && quality > .6) { quality -= .2; slow = 0; main = null; resize(); }

  if (!videoStarted && t > 9.6 && videoReady) { videoStarted = true; video.currentTime = CONFIG.videoStart; play(); }
  for (const [a, b] of CONFIG.skip) if (video.currentTime > a && video.currentTime < b - .1 && !video.seeking) { video.currentTime = b; face = null; }

  if (videoReady && videoStarted && video.readyState >= 2) { gl.bindTexture(gl.TEXTURE_2D, videoTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video); }
  const tr = window.FACE_TRACK || [];
  const i = clamp((video.currentTime || CONFIG.videoStart) * 4, 0, tr.length - 1.001), j = i | 0;
  const goal = tr.length ? [0, 1, 2].map(k => mix(tr[j][k], tr[Math.min(j + 1, tr.length - 1)][k], i - j)) : [.5, .45, .18];
  goal[2] = clamp(goal[2], .14, .24);
  face = face ? face.map((v, k) => mix(v, goal[k], Math.min(1, dt * 5))) : goal;

  const night = GARDEN ? smooth(1, 2, DAY) : smooth(5.4, 7.2, t), lift = GARDEN ? BOOM : smooth(7.4, 9.2, t), blast = GARDEN ? BOOM : smooth(7.9, 9.6, t);
  const gather = GARDEN ? 0 : smooth(10, 12.2, t), portrait = GARDEN ? 0 : smooth(9.9, 11.4, t);
  const day = GARDEN ? DAY : 2;
  const { vp, eye, r, u } = matrices(t); LAST_VP = vp; LAST_EYE = eye;
  const W = canvas.width, H = canvas.height, aspect = W / H, Hs = H / W;

  gl.bindFramebuffer(gl.FRAMEBUFFER, main.fb); gl.viewport(0, 0, W, H);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, videoTex);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlas);
  gl.useProgram(skyProg.p); gl.bindVertexArray(null);
  let U = skyProg.u; gl.uniform1f(U.t, t); gl.uniform1f(U.night, night); gl.uniform1f(U.moon, night); gl.uniform1f(U.portrait, portrait); gl.uniform1f(U.top, 1 - smooth(1, 3, t)); gl.uniform1f(U.aspect, aspect); gl.uniform1f(U.day, day);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  if (GARDEN || t < 11.2) {
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(world.p); U = world.u;
    gl.uniformMatrix4fv(U.vp, false, vp); gl.uniform3fv(U.right, r); gl.uniform3fv(U.up, u); gl.uniform3fv(U.eye, eye);
    gl.uniform1f(U.t, t); gl.uniform1f(U.lift, lift); gl.uniform1f(U.blast, blast); gl.uniform1f(U.ripple, (t % 2.4) * 9); gl.uniform1f(U.night, night); gl.uniform1i(U.atlas, 0); gl.uniform1f(U.beat, BEAT);
    gl.bindVertexArray(worldVAO);
    // during the hand-over the garden thins out, leaving the petals that form the face
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.floor(count * (GARDEN ? 1 : 1 - smooth(10, 11.2, t))));
    if (planted.length) drawPlanted();
    gl.disable(gl.DEPTH_TEST);
  }

  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const open = smooth(14.1, 14.8, t), clear = Math.max(open * .45, clearTap ? 1 : 0);
  const faceY = Math.min(.5, Hs * .27);
  const setCommon = P => { gl.uniform1i(P.u.vid, 1); gl.uniform3fv(P.u.face, face); gl.uniform1f(P.u.faceY, faceY); gl.uniform1f(P.u.H, Hs); };
  if (!GARDEN && videoStarted && t > 11) {
    gl.useProgram(under.p); setCommon(under); gl.uniform1f(under.u.alpha, smooth(11.2, 13, t) * (clearTap ? .95 : mix(.5, .62, open)));
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  if (!GARDEN && t > 9) {
    gl.useProgram(petals.p); setCommon(petals); U = petals.u;
    gl.uniform1f(U.t, t); gl.uniform1f(U.gather, videoStarted ? gather : 0); gl.uniform3fv(U.touch, TOUCH); gl.uniform1f(U.clear, clear); gl.uniform1f(U.size, spacing * W * 1.75 * (clearTap ? .75 : 1) * (1. + BEAT * .12));
    gl.bindVertexArray(petalVAO);
    gl.drawArrays(gl.POINTS, 0, Math.floor(petalCount * smooth(9, 10.1, t)));
  }
  if (portrait > 0) {
    gl.useProgram(overlay.p); U = overlay.u; gl.uniform1f(U.t, t); gl.uniform1f(U.aspect, aspect); gl.uniform1f(U.amount, portrait); gl.uniform1i(U.atlas, 0);
    gl.bindVertexArray(fxVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fxCount);
  }

  gl.disable(gl.BLEND); gl.bindVertexArray(null);
  gl.useProgram(blur.p); gl.uniform1i(blur.u.tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, b1.fb); gl.viewport(0, 0, b1.w, b1.h); gl.bindTexture(gl.TEXTURE_2D, main.tex);
  gl.uniform2f(blur.u.d, 1.5 / b1.w, 0); gl.uniform1f(blur.u.cut, mix(.6, .55, portrait)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, b2.fb); gl.bindTexture(gl.TEXTURE_2D, b1.tex);
  gl.uniform2f(blur.u.d, 0, 1.5 / b1.h); gl.uniform1f(blur.u.cut, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
  gl.useProgram(comp.p); gl.uniform1i(comp.u.tex, 0); gl.uniform1i(comp.u.glowTex, 2);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, b2.tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, main.tex);
  gl.uniform1f(comp.u.amt, mix(.62, .5, portrait) + BEAT * .25); gl.uniform1f(comp.u.flash, (GARDEN ? BOOM : Math.exp(-((t - 10.2) ** 2) * 3)) * .8);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);

  if (CONFIG.showCodePanel) type(t);
  pov.classList.toggle('gone', t > 14.4);
  [...finalEl.children].forEach((s, k) => s.classList.toggle('on', t > 14.9 + k * .085));
}
resize();
requestAnimationFrame(frame);
