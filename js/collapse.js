// Building collapse: an under-construction (or finished) building drawn in 3D on the map at its real size,
// which pancakes down into a rubble pile under a rolling dust cloud — then rescue lights over the rubble.
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
const easeIO = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const rnd = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export const BC_KINDS = {
  bcollapse: { name: 'Building collapse (3D)', icon: '🏚', geom: 'point', desc: 'A multi-storey building at its real size in 3D that pancakes into a rubble pile under a rolling dust cloud — then dust settles and rescue lights flash. Tilt the map to see it in 3D' },
};
export const BC_ANIMS = {
  bcollapse: { collapse: 'Stands, then collapses', standing: 'Standing (before)', rubble: 'Rubble and rescue (after)' },
};
export const BC_DEFAULTS = {
  bcollapse: { floors: 7, floorH: 3.2, widthM: 18, depthM: 28, rotation: 0, look: 'construction', color: '#cfc6b4', collapseAt: 0.25, fallSec: 2.6, lean: 0.35, leanDir: 90, rubbleM: 4, dust: 1, dustColor: '#c8b79c', rescue: true, shadow: true, sound: true, soundVol: 0.8 },
};
export const BC_DUR = { bcollapse: 11 };
export const BC_FORMS = {
  bcollapse: [
    ['', 'Tilt the map (right-drag or Ctrl-drag) to see the building in 3D. Sizes are in metres.', 'note'],
    ['style.look', 'Building', 'select', { construction: 'Under construction (open floors, columns)', finished: 'Finished (walls and windows)' }],
    ['style.floors', 'Storeys', 'range', [1, 30, 1]], ['style.floorH', 'Storey height (m)', 'range', [2.5, 5, 0.1]],
    ['style.widthM', 'Width (m)', 'range', [4, 80, 0.5]], ['style.depthM', 'Depth (m)', 'range', [4, 80, 0.5]],
    ['style.rotation', 'Turn the building (°)', 'range', [-90, 90, 1]], ['style.color', 'Concrete colour', 'color'],
    ['style.collapseAt', 'Collapse starts (share of the time)', 'range', [0, 0.9, 0.01], (L) => L.anim === 'collapse' || !L.anim],
    ['style.fallSec', 'Collapse takes (s)', 'range', [0.5, 8, 0.1], (L) => L.anim === 'collapse' || !L.anim],
    ['style.lean', 'Falls sideways (0 = straight down)', 'range', [0, 1, 0.05]], ['style.leanDir', 'Falls towards (compass °)', 'range', [0, 359, 1]],
    ['style.rubbleM', 'Rubble pile height (m)', 'range', [1, 12, 0.5]],
    ['style.dust', 'Dust cloud', 'range', [0, 3, 0.05]], ['style.dustColor', 'Dust colour', 'color'],
    ['style.rescue', 'Rescue lights at the rubble', 'switch'], ['style.shadow', 'Shadow', 'switch'],
    ['style.sound', 'Sound (rumble and crash)', 'switch'], ['style.soundVol', 'Sound volume', 'range', [0, 1.5, 0.05], (L) => L.style.sound !== false],
  ],
};
export const BC_SET = new Set(Object.keys(BC_KINDS));

export function bcSoundEvents(L) {
  const s = L.style || {}; if (s.sound === false || L.kind !== 'bcollapse') return [];
  const an = L.anim || 'collapse'; if (an !== 'collapse') return [];
  const D = Math.max(1, +L.duration || 11), t = (+L.start || 0) + clamp(+(s.collapseAt ?? 0.25), 0, 0.9) * D, v = s.soundVol ?? 0.8, f = clamp(+s.fallSec || 2.6, 0.5, 8);
  return [{ t: t - 0.25, type: 'sub', p: { vol: v * 0.9 } }, { t, type: 'thunder', p: { vol: v } }, { t: t + f * 0.85, type: 'explosion', p: { size: 0.9, vol: v * 0.8 } }];
}

/** the state of the building at this moment */
function collapseState(L, o) {
  const s = L.style || {}, D = Math.max(1, +L.duration || 11), an = L.anim || 'collapse';
  const tau = o.time == null ? (an === 'rubble' ? D : 0) : o.time - (+L.start || 0);
  const at = clamp(+(s.collapseAt ?? 0.25), 0, 0.9) * D, fall = clamp(+s.fallSec || 2.6, 0.5, 8);
  const k = an === 'standing' ? 0 : an === 'rubble' ? 1 : clamp((tau - at) / fall, 0, 1);
  const since = an === 'standing' ? -1 : an === 'rubble' ? 30 + Math.max(0, tau) : tau - at;
  return { k, since, tau, an, shake: an === 'collapse' && tau > at - 0.6 && tau < at + 0.2 ? 1 : 0 };
}

export function drawBC(ctx, L, tm, o, phase) {
  if (L.kind !== 'bcollapse' || phase !== 'above' || L.geom?.type !== 'Point') return;
  const s = L.style || {}, A = tm.alpha ?? 1; if (A <= 0) return;
  const c0 = L.geom.coordinates, lat = c0[1] * D2R;
  const mLon = 1 / (111320 * Math.cos(lat)), mLat = 1 / 110540, rot = (+s.rotation || 0) * D2R;
  const G = (dx, dy) => o.proj([c0[0] + (dx * Math.cos(rot) + dy * Math.sin(rot)) * mLon, c0[1] + (-dx * Math.sin(rot) + dy * Math.cos(rot)) * mLat]);
  const [cx, cy] = o.proj(c0), p10 = G(10, 0), q10 = o.proj([c0[0], c0[1] + 10 * mLat]);
  if (!Number.isFinite(cx) || !p10) return;
  const ppm = Math.max(Math.hypot(p10[0] - cx, p10[1] - cy), Math.hypot(q10[0] - cx, q10[1] - cy)) / 10;
  if (ppm < 0.02) return;
  const pitch = clamp(o.map?.getPitch?.() ?? 0, 0, 85);
  const up = ppm * Math.max(0.12, Math.sin(pitch * D2R));            // screen px per metre of height
  const st = collapseState(L, o), k = st.k;
  const N = Math.round(clamp(+s.floors || 7, 1, 30)), fh = clamp(+s.floorH || 3.2, 2.5, 5), W = clamp(+s.widthM || 18, 4, 80), Dp = clamp(+s.depthM || 28, 4, 80);
  const Hs = N * fh, Hr = clamp(+s.rubbleM || 4, 1, 12);
  // falling sideways: ground offset in metres towards the compass direction (in the building's own frame)
  const ld = ((+s.leanDir || 0) * D2R) - rot, leanM = clamp(+(s.lean ?? 0.35), 0, 1) * Hs * 0.35;
  const lx = Math.sin(ld) * leanM, ly = Math.cos(ld) * leanM;
  const col = s.color || '#cfc6b4';
  const jx = st.shake ? (rnd(Math.floor((o.time || 0) * 60)) - 0.5) * 2.2 : 0;
  const P = (dx, dy, h) => { const g = G(dx, dy); return [g[0] + jx, g[1] - h * up]; };
  ctx.save(); ctx.globalAlpha *= A;
  // ---- shadow of the standing building (light from the south-west)
  const standA = 1 - seg(k, 0.82, 1);
  if (s.shadow !== false && standA > 0) {
    const sh = Hs * (1 - 0.8 * easeIO(k)) * 0.55;
    const cs = [[-W / 2, -Dp / 2], [W / 2, -Dp / 2], [W / 2, Dp / 2], [-W / 2, Dp / 2]];
    ctx.fillStyle = `rgba(0,0,0,${0.28 * standA})`; ctx.beginPath();
    for (let i = 0; i < 4; i++) { const a = cs[i], b = cs[(i + 1) % 4]; const pts = [G(...a), G(...b), G(b[0] + sh * 0.6, b[1] + sh * 0.5), G(a[0] + sh * 0.6, a[1] + sh * 0.5)]; ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.closePath(); }
    ctx.fill('nonzero');
  }
  // ---- rubble pile (grows in as the floors come down)
  const rubA = seg(k, 0.55, 0.95);
  if (rubA > 0) drawRubble(ctx, P, W, Dp, Hr, lx, ly, col, rubA, L.id);
  // ---- the storeys (bottom to top)
  if (standA > 0) {
    ctx.globalAlpha *= standA;
    const z = [], off = [];
    for (let j = 0; j <= N; j++) {
      const kj = clamp((k - (j / N) * 0.22) / 0.78, 0, 1), e = kj * kj;     // lower floors fail first, gravity
      z.push(j * fh * (1 - e) + (Hr * j / N) * e);
      const f = (j / N) * easeIO(k);
      off.push([lx * f, ly * f]);
    }
    for (let j = 0; j < N; j++) storey(ctx, P, W, Dp, z[j], z[j + 1], off[j], off[j + 1], col, s.look, j === N - 1, k, j);
  }
  ctx.restore();
  // ---- dust and rescue lights
  if (st.since > 0 && +(s.dust ?? 1) > 0) drawDust(ctx, P, W, Dp, Hs, lx, ly, st.since, clamp(+s.dust, 0, 3), s.dustColor || '#c8b79c', A, ppm, L.id);
  if (s.rescue !== false && (st.an === 'rubble' || (st.an === 'collapse' && st.since > (+s.fallSec || 2.6) + 2))) drawRescue(ctx, P, W, Dp, lx, ly, o.time || 0, A, up);
}

function shade(hex, f) {
  const n = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgb(${clamp(Math.round(r * f), 0, 255)},${clamp(Math.round(g * f), 0, 255)},${clamp(Math.round(b * f), 0, 255)})`;
}
const quad = (ctx, a, b, c, d) => { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c); ctx.lineTo(...d); ctx.closePath(); };
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** one storey: four walls between two slab heights, drawn far side first */
function storey(ctx, P, W, Dp, z0, z1, o0, o1, col, look, top, k, j) {
  const cs = [[-W / 2, -Dp / 2], [W / 2, -Dp / 2], [W / 2, Dp / 2], [-W / 2, Dp / 2]];
  const B = cs.map(([x, y]) => P(x + o0[0], y + o0[1], z0)), T = cs.map(([x, y]) => P(x + o1[0], y + o1[1], z1));
  const h = Math.max(0.01, z1 - z0);
  const faces = [0, 1, 2, 3].map((i) => { const i2 = (i + 1) % 4; return { i, i2, d: (B[i][1] + B[i2][1]) / 2 }; }).sort((a, b) => a.d - b.d);
  for (const f of faces) {
    const a = B[f.i], b = B[f.i2], c = T[f.i2], d = T[f.i];
    // light from the upper left of the screen
    const ex = b[0] - a[0], ey = b[1] - a[1], L = Math.hypot(ex, ey) || 1, nx = ey / L, ny = -ex / L;
    const lit = 0.62 + 0.3 * clamp(-(nx * -0.6 + ny * -0.8), -1, 1);
    const crushed = h < 1.2;
    if (look === 'finished' || crushed) {
      quad(ctx, a, b, c, d); ctx.fillStyle = shade(col, lit * (crushed ? 0.8 : 1)); ctx.fill();
      if (!crushed) { // windows
        const n = Math.max(2, Math.round(L / 9));
        ctx.fillStyle = 'rgba(40,52,64,0.75)';
        for (let w = 0; w < n; w++) { const u0 = (w + 0.25) / n, u1 = (w + 0.75) / n; const p0 = lerp2(lerp2(a, d, 0.3), lerp2(b, c, 0.3), u0), p1 = lerp2(lerp2(a, d, 0.3), lerp2(b, c, 0.3), u1), p2 = lerp2(lerp2(a, d, 0.75), lerp2(b, c, 0.75), u1), p3 = lerp2(lerp2(a, d, 0.75), lerp2(b, c, 0.75), u0); quad(ctx, p0, p1, p2, p3); ctx.fill(); }
      }
    } else {
      // open floor: dark inside, light slab at the top, columns
      quad(ctx, a, b, c, d); ctx.fillStyle = 'rgba(24,23,22,0.95)'; ctx.fill();
      const sl = clamp(0.6 / h, 0.1, 0.45);
      quad(ctx, lerp2(a, d, 1 - sl), lerp2(b, c, 1 - sl), c, d); ctx.fillStyle = shade(col, lit); ctx.fill();
      const n = Math.max(2, Math.round(Math.hypot(ex, ey) / Math.max(8, Math.hypot(ex, ey) / 5)));
      ctx.fillStyle = shade(col, lit * 0.9);
      for (let w = 0; w <= n; w++) { const u = w / n, du = 0.014; quad(ctx, lerp2(a, b, clamp(u - du, 0, 1)), lerp2(a, b, clamp(u + du, 0, 1)), lerp2(d, c, clamp(u + du, 0, 1)), lerp2(d, c, clamp(u - du, 0, 1))); ctx.fill(); }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.6; quad(ctx, a, b, c, d); ctx.stroke();
  }
  if (top) { quad(ctx, T[0], T[1], T[2], T[3]); ctx.fillStyle = shade(col, 1.02); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.6; ctx.stroke();
    if (look !== 'finished' && k < 0.2) { // rebar stubs on the roof of a building still going up
      ctx.strokeStyle = 'rgba(70,60,50,0.9)'; ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) { const u = (i % 4) / 3, v = i < 4 ? 0.02 : 0.98; const p = lerp2(lerp2(T[0], T[1], u), lerp2(T[3], T[2], u), v); ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(p[0], p[1] - 5); ctx.stroke(); }
    }
  }
  void j;
}

function drawRubble(ctx, P, W, Dp, Hr, lx, ly, col, a, id) {
  const seed = [...String(id || 'b')].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  ctx.save(); ctx.globalAlpha *= a;
  // the mound: a low irregular heap, spread a little past the footprint and towards the fall
  const ring = [], n = 26;
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, r = 0.62 + 0.18 * rnd(seed + i); ring.push([Math.cos(t) * W * r + lx * 0.7, Math.sin(t) * Dp * r + ly * 0.7]); }
  ctx.beginPath(); ring.forEach((q, i) => { const p = P(q[0], q[1], 0); if (i) ctx.lineTo(...p); else ctx.moveTo(...p); }); ctx.closePath();
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
  for (const [f, sh] of [[0.92, 0.55], [0.7, 0.72], [0.45, 0.86], [0.22, 1]]) {
    ctx.beginPath(); ring.forEach((q, i) => { const p = P(q[0] * f + lx * 0.7 * (1 - f), q[1] * f + ly * 0.7 * (1 - f), Hr * (1 - f) * 1.1); if (i) ctx.lineTo(...p); else ctx.moveTo(...p); }); ctx.closePath();
    ctx.fillStyle = shade(col, sh * 0.85); ctx.fill();
  }
  // broken slabs, blocks and bent rebar
  for (let i = 0; i < 70; i++) {
    const u = rnd(seed * 3 + i) * 2 - 1, v = rnd(seed * 5 + i) * 2 - 1; if (u * u + v * v > 1) continue;
    const x = u * W * 0.62 + lx * 0.7, y = v * Dp * 0.62 + ly * 0.7, hz = Hr * (1 - Math.sqrt(u * u + v * v)) * 1.05;
    const sz = 0.8 + rnd(seed + i * 7) * 2.6, ang = rnd(seed + i * 11) * 6.28;
    const pts = [0, 1, 2, 3].map((q) => { const t = ang + q * 1.57 + (rnd(i * 13 + q) - 0.5) * 0.6; return P(x + Math.cos(t) * sz, y + Math.sin(t) * sz * 0.7, hz + (q % 2) * 0.4); });
    quad(ctx, ...pts); ctx.fillStyle = shade(col, 0.6 + rnd(seed + i * 17) * 0.55); ctx.fill();
    if (i % 6 === 0) { const p = P(x, y, hz); ctx.strokeStyle = 'rgba(60,45,35,0.9)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(...p); ctx.quadraticCurveTo(p[0] + 4, p[1] - 6, p[0] + 7 * (rnd(i) - 0.5), p[1] - 9); ctx.stroke(); }
  }
  ctx.restore();
}

function drawDust(ctx, P, W, Dp, Hs, lx, ly, since, amt, color, A, ppm, id) {
  const seed = [...String(id || 'd')].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const n = Math.round(36 * amt), life = 7;
  const fade = Math.exp(-Math.max(0, since - 3.5) / life) * clamp(since / 1.6, 0, 1) ** 1.5;
  if (fade < 0.01) return;
  const c = parseInt(color.replace('#', '').padEnd(6, '0').slice(0, 6), 16), r0 = (c >> 16) & 255, g0 = (c >> 8) & 255, b0 = c & 255;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = rnd(seed + i * 3) * Math.PI * 2, sp = 0.4 + rnd(seed + i * 5) * 0.9;
    const rr = Math.sqrt(rnd(seed + i * 13)), out = rr * (Math.max(W, Dp) * 0.45 + 45 * sp * (1 - Math.exp(-since / 2.2)));
    const x = Math.cos(a) * out + lx * 0.6 + since * 0.8, y = Math.sin(a) * out * 0.9 + ly * 0.6;
    const z = (Hs * 0.25 + 16 * rnd(seed + i * 7)) * (1 - Math.exp(-since / 2.8));
    const p = P(x, y, z); const rad = (7 + 22 * sp * Math.sqrt(Math.min(since, 10) / 3)) * ppm;
    const tone = 0.85 + rnd(seed + i * 9) * 0.3;
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad);
    const al = 0.2 * fade * A * clamp(0.35 + rr, 0, 1);
    g.addColorStop(0, `rgba(${Math.round(r0 * tone)},${Math.round(g0 * tone)},${Math.round(b0 * tone)},${al})`);
    g.addColorStop(0.6, `rgba(${Math.round(r0 * tone)},${Math.round(g0 * tone)},${Math.round(b0 * tone)},${al * 0.55})`);
    g.addColorStop(1, `rgba(${r0},${g0},${b0},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawRescue(ctx, P, W, Dp, lx, ly, t, A, up) {
  const spots = [[-W * 0.75, -Dp * 0.2], [W * 0.78, Dp * 0.1], [-W * 0.2, Dp * 0.8], [W * 0.3, -Dp * 0.78]];
  ctx.save();
  spots.forEach(([x, y], i) => {
    const p = P(x + lx * 0.3, y + ly * 0.3, 1.5);
    const on = Math.sin(t * 9 + i * 1.7) > 0, colr = (i + (on ? 0 : 1)) % 2 ? '255,40,40' : '60,120,255';
    const r = clamp(up * 1.4, 2.5, 7);
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 3);
    g.addColorStop(0, `rgba(${colr},${0.9 * A})`); g.addColorStop(1, `rgba(${colr},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r * 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.9 * A})`; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.5, r * 0.3), 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}
