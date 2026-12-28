// Landslide 3D: a rain-soaked hillside rising behind the site, a slab of the slope breaking away and sliding down,
// and the mud spreading over the houses at the foot of the hill. Schematic, sized in metres, turns to face the camera.
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const rnd = (i) => { const v = Math.sin(i * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };
const UI = '"Inter", "Segoe UI", system-ui, sans-serif';

export const SL_KINDS = {
  slide3d: { name: 'Landslide 3D', icon: '⛰', geom: 'point', desc: 'A rain-soaked hillside behind the site: part of the slope breaks away and slides down, and the mud spreads over the houses at the foot of the hill. Click the foot of the slope, then tilt the map' },
};
export const SL_ANIMS = { slide3d: { slide: 'Rain, then the slope gives way', static: 'After the slide' } };
export const SL_DEFAULTS = {
  slide3d: {
    widthM: 160, lengthM: 140, heightM: 45, vexag: 1.6, houses: 7, housesOnSlope: 3, runoutM: 70, slideAt: 0.3,
    rain: true, facing: 'camera', label: 'Landslide', sub: '', hill: '#4f6b34', mud: '#6b4a2b', labelSize: 1, sound: true, soundVol: 0.8,
  },
};
export const SL_DUR = { slide3d: 12 };
export const SL_FORMS = {
  slide3d: [
    ['', 'Click the foot of the slope where the houses were, then tilt the map (right-drag or Ctrl-drag). The hill rises away from the camera.', 'note'],
    ['style.label', 'Label', 'text'], ['style.sub', 'Second line', 'text'],
    ['style.widthM', 'Width of the hillside (m)', 'range', [20, 2000, 5]], ['style.lengthM', 'Length of the slope (m)', 'range', [20, 2000, 5]],
    ['style.heightM', 'Height of the hill (m)', 'range', [5, 800, 1]], ['style.vexag', 'Height exaggeration (×)', 'range', [1, 5, 0.1]],
    ['style.facing', 'The hill rises towards', 'select', { camera: 'Away from the camera (always)', 0: 'North', 45: 'North-east', 90: 'East', 135: 'South-east', 180: 'South', 225: 'South-west', 270: 'West', 315: 'North-west' }],
    ['style.houses', 'Houses at the foot', 'range', [0, 20, 1]], ['style.housesOnSlope', 'Houses on the slope', 'range', [0, 12, 1]],
    ['style.runoutM', 'Mud spreads beyond the foot (m)', 'range', [0, 1000, 5]], ['style.slideAt', 'Slope gives way at (part of the duration)', 'range', [0, 0.9, 0.01]],
    ['style.rain', 'Rain', 'switch'], ['style.hill', 'Hill colour', 'color'], ['style.mud', 'Mud colour', 'color'],
    ['style.labelSize', 'Label size', 'range', [0.5, 2, 0.05]],
    ['style.sound', 'Sound (rumble of the slide)', 'switch'], ['style.soundVol', 'Sound volume', 'range', [0, 1.5, 0.05], (L) => L.style.sound !== false],
  ],
};
export const SL_SET = new Set(Object.keys(SL_KINDS));

export function slSoundEvents(L) {
  const s = { ...SL_DEFAULTS.slide3d, ...(L.style || {}) }; if (s.sound === false || L.anim === 'static') return [];
  const D = Math.max(1, +L.duration || 12), t0 = (+L.start || 0) + clamp(+s.slideAt, 0, 0.9) * D, v = s.soundVol ?? 0.8;
  return [{ t: t0, type: 'sub', p: { vol: v } }, { t: t0 + 0.3, type: 'thunder', p: { vol: v * 0.5 } }];
}
const shade = (hex, f) => { const n = parseInt((hex || '#777777').slice(1), 16); const c = (x) => clamp(Math.round(x * f), 0, 255); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; };

export function drawSL(ctx, L, tm, o, phase) {
  if (L.kind !== 'slide3d' || phase !== 'above' || L.geom?.type !== 'Point') return;
  const s = { ...SL_DEFAULTS.slide3d, ...(L.style || {}) }, A = tm.alpha ?? 1; if (A <= 0) return;
  const c0 = L.geom.coordinates, kx = 111320 * Math.cos(c0[1] * D2R), ky = 110540;
  const [cx, cy] = o.proj(c0); if (!Number.isFinite(cx)) return;
  const q = o.proj([c0[0], c0[1] + 100 / ky]), r = o.proj([c0[0] + 100 / kx, c0[1]]);
  const ppm = Math.max(Math.hypot(q[0] - cx, q[1] - cy), Math.hypot(r[0] - cx, r[1] - cy)) / 100; if (!(ppm > 0)) return;
  const pitch = clamp(o.map?.getPitch?.() ?? 0, 0, 85), b = (o.map?.getBearing?.() ?? 0) * D2R;
  const up = ppm * Math.max(0.15, Math.sin(pitch * D2R)), ex = clamp(+s.vexag || 1.6, 1, 5);
  // the hill rises towards U: away from the camera, or in a fixed compass direction so a camera turn shows its side
  const az = s.facing === 'camera' || s.facing === '' || s.facing == null || !Number.isFinite(+s.facing) ? b : (+s.facing) * D2R;
  const R = [Math.cos(az), -Math.sin(az)], U = [Math.sin(az), Math.cos(az)];
  const S = (x, u, h) => { const e = x * R[0] + u * U[0], n = x * R[1] + u * U[1]; const g = o.proj([c0[0] + e / kx, c0[1] + n / ky]); return [g[0], g[1] - h * ex * up]; };
  const W = clamp(+s.widthM || 160, 10, 3000) / 2, Lm = clamp(+s.lengthM || 140, 10, 3000), H = clamp(+s.heightM || 45, 2, 1000);
  const hz = (u) => (u <= 0 ? 0 : u >= Lm ? H : H * (u / Lm) ** 0.9); // slope profile
  const fr = o.frame || { w: ctx.canvas.width }, uu = clamp(fr.w / 1280, 0.5, 3) * clamp(+s.labelSize || 1, 0.5, 2);
  const D = Math.max(1, +L.duration || 12), tau = o.time == null ? D : o.time - (+L.start || 0);
  const isS = L.anim !== 'static', k = isS ? clamp(tau / D, 0, 1) : 1, t0 = clamp(+s.slideAt, 0, 0.9);
  const aIn = isS ? ease(seg(k, 0, 0.1)) : 1, slide = isS ? ease(seg(k, t0, Math.min(1, t0 + 0.28))) : 1;
  ctx.save(); ctx.globalAlpha *= A * aIn;
  const poly = (pts, fill, stroke) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1 * uu; ctx.stroke(); } };
  const hill = s.hill || '#4f6b34', mud = s.mud || '#6b4a2b';
  // hill: back face, visible side, slope surface (in strips for a little shading)
  poly([S(-W, Lm, 0), S(W, Lm, 0), S(W, Lm, H), S(-W, Lm, H)], shade(hill, 0.55));
  const side = S(W, 0, 0)[0] - S(W, Lm, 0)[0] > 0 ? W : -W;
  const sidePts = [S(side, 0, 0)]; for (let i = 0; i <= 12; i++) { const u = (i / 12) * Lm; sidePts.push(S(side, u, hz(u))); } sidePts.push(S(side, Lm, 0));
  poly(sidePts, shade(hill, 0.62));
  const N = 14;
  for (let i = 0; i < N; i++) {
    const u0 = (i / N) * Lm, u1 = ((i + 1) / N) * Lm, f = 0.82 + 0.22 * (i / N);
    poly([S(-W, u0, hz(u0)), S(W, u0, hz(u0)), S(W, u1, hz(u1)), S(-W, u1, hz(u1))], shade(hill, f));
  }
  // trees on the slope (little dots)
  for (let j = 0; j < 60; j++) { const x = (rnd(j) * 2 - 1) * W * 0.95, u = (0.08 + rnd(j + 99) * 0.9) * Lm, p = S(x, u, hz(u) + 3); ctx.fillStyle = shade(hill, 0.6 + rnd(j + 7) * 0.3); ctx.beginPath(); ctx.arc(p[0], p[1] - 2 * uu, (2 + rnd(j + 3) * 2.5) * uu, 0, 7); ctx.fill(); }
  // the scar: where the slab breaks away (u 0.35–0.92 L, x ±0.32 W)
  const sx = W * 0.34, su0 = Lm * 0.3, su1 = Lm * 0.92;
  if (slide > 0) {
    const scar = []; for (let i = 0; i <= 10; i++) { const u = su0 + (su1 - su0) * (i / 10); scar.push(S(-sx * (0.75 + 0.25 * Math.sin((i / 10) * Math.PI)), u, hz(u) - 2)); }
    for (let i = 10; i >= 0; i--) { const u = su0 + (su1 - su0) * (i / 10); scar.push(S(sx * (0.75 + 0.25 * Math.sin((i / 10) * Math.PI)), u, hz(u) - 2)); }
    ctx.save(); ctx.globalAlpha *= Math.min(1, slide * 3); poly(scar, shade(mud, 0.75), 'rgba(0,0,0,0.35)'); ctx.restore();
  }
  // houses: some on the slope (inside the scar), the rest along the foot
  const nF = Math.round(clamp(+s.houses || 0, 0, 20)), nS = Math.round(clamp(+s.housesOnSlope || 0, 0, 12));
  const runout = clamp(+s.runoutM || 70, 0, 1000) * slide;
  const house = (x, u, w, d, h, buried, idx) => {
    const hb = hz(u), hh = h * (1 - buried);
    if (hh <= 0.3) return;
    const front = [S(x - w, u - d, hb), S(x + w, u - d, hb), S(x + w, u - d, hb + hh), S(x - w, u - d, hb + hh)];
    poly([S(x - w, u - d, hb + hh), S(x + w, u - d, hb + hh), S(x + w, u + d, hb + hh), S(x - w, u + d, hb + hh)], idx % 2 ? '#c9563b' : '#9aa7b4');
    poly(front, idx % 3 ? '#efe7d8' : '#d9e3ea', 'rgba(0,0,0,0.35)');
  };
  // slope houses ride down with the slab
  for (let j = 0; j < nS; j++) {
    const x = ((j + 0.5) / nS * 2 - 1) * sx * 0.7, u = su0 + (su1 - su0) * (0.3 + 0.5 * rnd(j + 40)) - (su0 + 10) * slide;
    house(x, Math.max(-runout * 0.6, u), 5, 4, 5, slide * 0.9, j + 3);
  }
  // the sliding mass
  if (slide > 0) {
    const top = su1 - (su1 - su0) * 0.55 * slide, toe = -runout, mass = [];
    for (let i = 0; i <= 12; i++) { const u = toe + (top - toe) * (i / 12), spread = 1 + 0.6 * (1 - i / 12) * slide; mass.push(S(-sx * spread * (0.85 + 0.15 * Math.sin(i * 1.3)), u, hz(u) + 2 + 4 * (1 - i / 12) * slide)); }
    for (let i = 12; i >= 0; i--) { const u = toe + (top - toe) * (i / 12), spread = 1 + 0.6 * (1 - i / 12) * slide; mass.push(S(sx * spread * (0.85 + 0.15 * Math.cos(i * 1.1)), u, hz(u) + 2 + 4 * (1 - i / 12) * slide)); }
    // houses at the foot behind the mud's front are drawn first, then the mud, then those in front
    for (let j = 0; j < nF; j++) { const x = ((j + 0.5) / nF * 2 - 1) * W * 0.9, u = -14 - (j % 2) * 16; const inPath = Math.abs(x) < sx * 1.5 && u > toe; if (!inPath) continue; house(x, u, 5.5, 4.5, 5.5, clamp((u - toe) / 30, 0, 1) * slide * 1.1, j); }
    poly(mass, mud, 'rgba(0,0,0,0.4)');
    // texture: clumps and debris
    for (let j = 0; j < 40; j++) { const u = toe + (top - toe) * rnd(j + 5), x = (rnd(j + 9) * 2 - 1) * sx * (1 + 0.5 * (1 - (u - toe) / (top - toe + 1))), p = S(x, u, hz(u) + 4); ctx.fillStyle = j % 4 ? shade(mud, 0.7) : '#8a7a62'; ctx.fillRect(p[0], p[1], 2.5 * uu, 2 * uu); }
    for (let j = 0; j < nF; j++) { const x = ((j + 0.5) / nF * 2 - 1) * W * 0.9, u = -14 - (j % 2) * 16; const inPath = Math.abs(x) < sx * 1.5 && u > toe; if (inPath) continue; house(x, u, 5.5, 4.5, 5.5, 0, j); }
  } else {
    for (let j = 0; j < nF; j++) { const x = ((j + 0.5) / nF * 2 - 1) * W * 0.9, u = -14 - (j % 2) * 16; house(x, u, 5.5, 4.5, 5.5, 0, j); }
  }
  // dust / spray during the slide
  if (isS && slide > 0 && slide < 1) {
    const p = S(0, -runout * 0.5, 6), rr = 60 * uu * (0.4 + slide);
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rr); g.addColorStop(0, `rgba(150,120,90,${0.45 * (1 - slide)})`); g.addColorStop(1, 'rgba(150,120,90,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], rr, 0, 7); ctx.fill();
  }
  // rain
  if (s.rain !== false) {
    const tt = o.time || 0, top = S(0, Lm * 0.5, H * 2.2), bot = S(0, -40, 0), wpx = Math.abs(S(W * 1.3, 0, 0)[0] - S(-W * 1.3, 0, 0)[0]);
    ctx.save(); ctx.strokeStyle = 'rgba(200,220,255,0.45)'; ctx.lineWidth = 1 * uu;
    for (let j = 0; j < 110; j++) {
      const x = top[0] - wpx / 2 + rnd(j) * wpx, span = bot[1] - top[1], y = top[1] + ((rnd(j + 50) * span + tt * 520 * uu) % span);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3 * uu, y + 11 * uu); ctx.stroke();
    }
    ctx.restore();
  }
  // label at the toe
  if (s.label) {
    const p = S(0, -runout - 10, 0); ctx.font = `800 ${12 * uu}px ${UI}`; const w1 = ctx.measureText(s.label).width; ctx.font = `500 ${9.5 * uu}px ${UI}`; const w2 = s.sub ? ctx.measureText(s.sub).width : 0;
    const w = Math.max(w1, w2) + 16 * uu, h = (s.sub ? 34 : 22) * uu, x0 = p[0] - w / 2, y0 = p[1] + 14 * uu;
    ctx.fillStyle = 'rgba(10,12,16,0.85)'; ctx.strokeStyle = '#ff8a3a'; ctx.lineWidth = 1.2 * uu; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, w, h, 5 * uu) : ctx.rect(x0, y0, w, h); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8a3a'; ctx.fillRect(x0, y0, 3 * uu, h);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.font = `800 ${12 * uu}px ${UI}`; ctx.fillText(s.label, x0 + 9 * uu, y0 + 11.5 * uu);
    if (s.sub) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `500 ${9.5 * uu}px ${UI}`; ctx.fillText(s.sub, x0 + 9 * uu, y0 + 25 * uu); }
  }
  ctx.restore();
}
