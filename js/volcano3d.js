// Volcano 3D: a crater cut into the map with lava fountains erupting from its vents at real heights, lava spreading
// over the crater floor, a gas-and-tephra plume drifting downwind and tephra falling on the ground. Episode timing
// (fountain grows, holds, stops abruptly) or a steady eruption. Crater shape is schematic; heights are in metres.
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const rnd = (i) => { const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
const UI = '"Inter", "Segoe UI", system-ui, sans-serif';

export const VO_KINDS = {
  volcano3d: { name: 'Volcano 3D (lava fountains)', icon: '🌋', geom: 'point', desc: 'A crater with lava fountains erupting from its vents at real heights, lava spreading over the floor, a gas plume drifting downwind and tephra falling. Click the centre of the crater, list the vents, then tilt the map' },
};
export const VO_ANIMS = { volcano3d: { episode: 'Episode: fountain builds, holds, stops abruptly', steady: 'Steady eruption' } };
export const VO_DEFAULTS = {
  volcano3d: {
    craterM: 1500, depthM: 180, vents: 'Southwest vent | -420 | -260 | 200 | wide\nNorth vent | -300 | 60 | 0 | narrow',
    plumeKm: 3, windTo: 225, tephraKm: 6, lavaFloor: true, sound: true, soundVol: 0.8, labelSize: 1, heightScale: true,
  },
};
export const VO_DUR = { volcano3d: 16 };
export const VO_FORMS = {
  volcano3d: [
    ['', 'Click the centre of the crater, then tilt the map (right-drag or Ctrl-drag). Each vent is one line: name | metres east | metres north (from the crater centre) | fountain height in m (0 = not erupting) | wide or narrow.', 'note'],
    ['style.vents', 'Vents', 'textarea'],
    ['style.craterM', 'Crater width (m)', 'range', [100, 6000, 10]], ['style.depthM', 'Crater depth (m)', 'range', [0, 1000, 5]],
    ['style.plumeKm', 'Plume height above the vent (km)', 'range', [0, 20, 0.1]], ['style.windTo', 'Wind blows towards (°)', 'range', [0, 359, 1]],
    ['style.tephraKm', 'Tephra falls up to (km downwind)', 'range', [0, 40, 0.5]], ['style.lavaFloor', 'Lava spreading on the crater floor', 'switch'],
    ['style.heightScale', 'Height scale next to the fountain', 'switch'], ['style.labelSize', 'Label size', 'range', [0.5, 2, 0.05]],
    ['style.sound', 'Sound (roar of the fountain)', 'switch'], ['style.soundVol', 'Sound volume', 'range', [0, 1.5, 0.05], (L) => L.style.sound !== false],
  ],
};
export const VO_SET = new Set(Object.keys(VO_KINDS));

export function voSoundEvents(L) {
  const s = { ...VO_DEFAULTS.volcano3d, ...(L.style || {}) }; if (s.sound === false) return [];
  const D = Math.max(1, +L.duration || 16), t0 = (+L.start || 0) + (L.anim === 'steady' ? 0.2 : 0.12 * D), v = s.soundVol ?? 0.8;
  return [{ t: t0, type: 'sub', p: { vol: v * 0.8 } }, { t: t0 + 0.4, type: 'thunder', p: { vol: v * 0.5 } }];
}
function vents(txt) {
  return String(txt || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p.length >= 3 && p[0])
    .map((p) => ({ name: p[0], dx: +p[1] || 0, dy: +p[2] || 0, h: Math.max(0, +p[3] || 0), wide: /wide/i.test(p[4] || '') }));
}

export function drawVO(ctx, L, tm, o, phase) {
  if (L.kind !== 'volcano3d' || phase !== 'above' || L.geom?.type !== 'Point') return;
  const s = { ...VO_DEFAULTS.volcano3d, ...(L.style || {}) }, A = tm.alpha ?? 1; if (A <= 0) return;
  const c0 = L.geom.coordinates, kx = 111320 * Math.cos(c0[1] * D2R), ky = 110540;
  const [cx, cy] = o.proj(c0); if (!Number.isFinite(cx)) return;
  const q = o.proj([c0[0], c0[1] + 100 / ky]), r = o.proj([c0[0] + 100 / kx, c0[1]]);
  const ppm = Math.max(Math.hypot(q[0] - cx, q[1] - cy), Math.hypot(r[0] - cx, r[1] - cy)) / 100; if (!(ppm > 0)) return;
  const pitch = clamp(o.map?.getPitch?.() ?? 0, 0, 85), up = ppm * Math.max(0.15, Math.sin(pitch * D2R));
  const S = (e, n, h) => { const g = o.proj([c0[0] + e / kx, c0[1] + n / ky]); return [g[0], g[1] - h * up]; };
  const fr = o.frame || { w: ctx.canvas.width }, uu = clamp(fr.w / 1280, 0.5, 3) * clamp(+s.labelSize || 1, 0.5, 2);
  const D = Math.max(1, +L.duration || 16), tau = o.time == null ? D * 0.5 : o.time - (+L.start || 0), T = o.time || 0;
  const ep = L.anim !== 'steady';
  // eruption strength 0..1: builds 8–35 %, holds, stops abruptly at 88 %
  const power = ep ? (tau < 0.88 * D ? ease(seg(tau / D, 0.08, 0.35)) : Math.max(0, 1 - (tau - 0.88 * D) / 0.35)) : 1;
  const Rr = clamp(+s.craterM || 1500, 50, 8000) / 2, depth = clamp(+s.depthM || 0, 0, 2000), Rf = Rr * 0.62;
  const V = vents(s.vents);
  ctx.save(); ctx.globalAlpha *= A;
  // ---- crater: dark hole, far inner wall, floor
  const ring = (R, h, n = 72) => { const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push(S(Math.cos(a) * R * (1 + 0.06 * Math.sin(a * 3 + 1)), Math.sin(a) * R * 0.82 * (1 + 0.05 * Math.cos(a * 2)), h)); } return p; };
  const rim = ring(Rr, 0), flo = ring(Rf, -depth);
  const fill = (pts, f) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fillStyle = f; ctx.fill(); };
  fill(rim, 'rgba(25,20,18,0.92)');
  // everything inside the crater is clipped to the rim, so the near rim hides the floor like a real pit
  ctx.save(); ctx.beginPath(); rim.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.clip();
  // inner wall as strips between rim and floor; the far half (higher on screen) is the lit face
  const n = rim.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = rim[i], b = rim[j], c = flo[j], d = flo[i];
    const far = (a[1] + b[1]) / 2 < cy; if (!far) continue;
    const shadeV = 60 + Math.round(40 * Math.abs(Math.cos((i / n) * Math.PI * 2 - 0.8)));
    fill([a, b, c, d], `rgb(${shadeV},${shadeV - 10},${shadeV - 18})`);
  }
  fill(flo, '#1b1512');
  // lava on the floor: glowing pools spreading from the active vents
  if (s.lavaFloor !== false) {
    const spread = ep ? seg(tau / D, 0.1, 0.8) : 1, cool = ep ? Math.max(0, (tau / D - 0.88) / 0.12) : 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const v of V) {
      const rad = Rf * (0.25 + 0.6 * spread);
      for (let k2 = 0; k2 < 26; k2++) {
        const a = rnd(k2 + v.dx) * Math.PI * 2, rr = Math.sqrt(rnd(k2 * 3 + 1)) * rad, e = clamp(v.dx + Math.cos(a) * rr, -Rf, Rf), nn = clamp(v.dy + Math.sin(a) * rr * 0.8, -Rf * 0.8, Rf * 0.8);
        const p = S(e, nn, -depth), pr = (10 + rnd(k2 + 7) * 22) * uu * Math.sqrt(spread + 0.1);
        const flick = 0.75 + 0.25 * Math.sin(T * 3 + k2), al = (v.h > 0 ? 0.5 : 0.25) * flick * (1 - 0.7 * cool);
        const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], pr); g.addColorStop(0, `rgba(255,170,60,${al})`); g.addColorStop(1, 'rgba(255,60,20,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], pr, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1 * uu; ctx.beginPath(); rim.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.stroke();
  // ---- tephra on the ground downwind
  const wd = (+s.windTo || 0) * D2R, we = Math.sin(wd), wn = Math.cos(wd), tk = clamp(+s.tephraKm || 0, 0, 60) * 1000;
  if (tk > 0) {
    const grow = ep ? seg(tau / D, 0.15, 0.9) : 1;
    for (let k2 = 0; k2 < 220; k2++) {
      const d = rnd(k2 + 11) ** 0.7 * tk * grow, side = (rnd(k2 + 5) - 0.5) * (0.15 + d / tk * 0.5) * tk * 0.5;
      const p = S(we * d + wn * side, wn * d - we * side, 0);
      ctx.fillStyle = `rgba(30,24,20,${0.5 * (1 - d / tk)})`; ctx.fillRect(p[0], p[1], 1.6 * uu, 1.6 * uu);
    }
  }
  // ---- fountains and plume
  let tallest = null;
  for (const [vi, v] of V.entries()) {
    const H = v.h * power; if (H <= 1) { const p = S(v.dx, v.dy, -depth); ctx.fillStyle = 'rgba(255,120,40,0.7)'; ctx.beginPath(); ctx.arc(p[0], p[1], 3 * uu, 0, 7); ctx.fill(); continue; }
    if (!tallest || H > tallest.H) tallest = { v, H };
    const base = S(v.dx, v.dy, -depth), N = 1400, spreadK = v.wide ? 0.5 : 0.18, g = 9.81, v0 = Math.sqrt(2 * g * H), tf = (2 * v0) / g;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // core glow
    const top = S(v.dx, v.dy, -depth + H * 0.9), cg = ctx.createLinearGradient(base[0], base[1], top[0], top[1]);
    cg.addColorStop(0, 'rgba(255,240,180,0.9)'); cg.addColorStop(0.6, 'rgba(255,150,50,0.55)'); cg.addColorStop(1, 'rgba(255,80,20,0)');
    const wpx = Math.max(7 * uu, H * spreadK * 0.5 * ppm);
    { const hg = ctx.createRadialGradient(base[0], base[1], 0, base[0], base[1], Math.max(30 * uu, H * 0.6 * up)); hg.addColorStop(0, 'rgba(255,170,70,0.55)'); hg.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(base[0], base[1], Math.max(30 * uu, H * 0.6 * up), 0, 7); ctx.fill(); }
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(base[0] - wpx * 0.35, base[1]); ctx.quadraticCurveTo(base[0] - wpx, (base[1] + top[1]) / 2, top[0], top[1]); ctx.quadraticCurveTo(base[0] + wpx, (base[1] + top[1]) / 2, base[0] + wpx * 0.35, base[1]); ctx.fill();
    for (let k2 = 0; k2 < N; k2++) {
      const ph = (rnd(k2 + vi * 977) + T / tf) % 1, t = ph * tf, ang = rnd(k2 * 7 + 3) * Math.PI * 2, tilt = (rnd(k2 * 13 + 5) ** 1.5) * spreadK;
      const vz = v0 * Math.cos(tilt) * (0.75 + 0.25 * rnd(k2 + 17)), vh = v0 * Math.sin(tilt);
      const z = vz * t - 0.5 * g * t * t; if (z < -2) continue;
      const e = v.dx + Math.cos(ang) * vh * t + we * t * 3, nn = v.dy + Math.sin(ang) * vh * t + wn * t * 3, p = S(e, nn, -depth + z);
      const heat = 1 - ph, col = heat > 0.66 ? '255,235,150' : heat > 0.33 ? '255,150,50' : '230,70,30';
      ctx.fillStyle = `rgba(${col},${0.55 + 0.4 * heat})`; const sz = (1.6 + 2.4 * heat) * uu; ctx.fillRect(p[0] - sz / 2, p[1] - sz / 2, sz, sz);
    }
    ctx.restore();
    // plume: drifts downwind as it rises
    const pk = clamp(+s.plumeKm || 0, 0, 30) * 1000 * power;
    if (pk > 50) {
      for (let k2 = 0; k2 < 34; k2++) {
        const f = k2 / 33, h = H * 0.8 + f * pk, drift = f * f * pk * 0.9, wob = Math.sin(T * 0.6 + k2) * 30;
        const p = S(v.dx + we * drift + wob, v.dy + wn * drift, -depth + h), rad = Math.max(6 * uu, (40 + f * pk * 0.3 + H * 0.4) * ppm);
        const gg = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], rad); const al = 0.16 * (1 - f * 0.6);
        gg.addColorStop(0, `rgba(${170 - f * 40},${160 - f * 40},${150 - f * 40},${al})`); gg.addColorStop(1, 'rgba(120,110,100,0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 7); ctx.fill();
      }
    }
  }
  // ---- labels: vents and height scale
  ctx.font = `700 ${10.5 * uu}px ${UI}`; ctx.textBaseline = 'middle'; ctx.lineWidth = 3 * uu;
  for (const v of V) { const p = S(v.dx, v.dy, -depth); ctx.textAlign = 'center'; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(v.name, p[0], p[1] + 14 * uu); ctx.fillStyle = v.h > 0 ? '#ffcf70' : '#dddddd'; ctx.fillText(v.name, p[0], p[1] + 14 * uu); }
  if (s.heightScale !== false && tallest) {
    const { v, H } = tallest, b0 = S(v.dx + Rr * 0.5, v.dy, -depth), t0 = S(v.dx + Rr * 0.5, v.dy, -depth + H);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6 * uu; ctx.beginPath(); ctx.moveTo(...b0); ctx.lineTo(...t0); ctx.stroke();
    for (const t of [b0, t0]) { ctx.beginPath(); ctx.moveTo(t[0] - 6 * uu, t[1]); ctx.lineTo(t[0] + 6 * uu, t[1]); ctx.stroke(); }
    const txt = `${Math.round(H)} m (${Math.round(H * 3.281)} ft)`; ctx.textAlign = 'left'; ctx.lineWidth = 3 * uu; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(txt, t0[0] + 10 * uu, t0[1]); ctx.fillStyle = '#fff'; ctx.fillText(txt, t0[0] + 10 * uu, t0[1]);
  }
  ctx.restore();
}
