// Underground mine (3D cutaway): an "x-ray" block of earth hanging under the map along the mine's route, with rock
// layers, the coal seam, the incline from the entrance down to the workings, the blast zone with spreading gas,
// the trapped miners, and the rescuers' progress along the tunnel. Depth can be exaggerated so it reads on screen.
// Geometry: a line on the map from the mine entrance (first point) along the route of the underground workings.
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const smooth = (t) => t * t * (3 - 2 * t);
const rnd = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const UI = '"Inter", "Segoe UI", system-ui, sans-serif';

export const MN_KINDS = {
  mine3d: { name: 'Underground mine (3D cutaway)', icon: '⛏', geom: 'line', desc: 'An x-ray cutaway of the ground under the map: rock layers, the coal seam, the incline from the entrance down to the workings, the blast zone with spreading gas, trapped miners and the rescuers moving along the tunnel. Draw the line from the mine entrance along the route of the workings, then tilt the map' },
};
export const MN_ANIMS = { mine3d: { reveal: 'Cut away, then show the blast and the rescue', static: 'Everything at once' } };
export const MN_DEFAULTS = {
  mine3d: {
    depthM: 340, inclineM: 900, vexag: 3, slabM: 220, strata: true, seamLabel: 'COAL SEAM', earth: '#6b4a2e',
    entranceLabel: 'Mine entrance', depthLabel: '340 m below ground',
    blastAtM: 2600, blastLabel: 'Blast zone', gas: true, gasSpreadM: 700, gasLabel: 'Toxic gas',
    trappedAtM: 2700, trappedN: 24, trappedSpreadM: 260, trappedLabel: 'Missing miners',
    rescue: true, rescueFromM: 0, rescueM: 1800, rescueLabel: 'Rescuers', remainLabel: 'still to go',
    labelSize: 1, sound: true, soundVol: 0.7,
  },
};
export const MN_DUR = { mine3d: 16 };
export const MN_FORMS = {
  mine3d: [
    ['', 'Draw the line from the mine entrance along the route of the tunnels, then tilt the map (right-drag or Ctrl-drag) to look under the ground. Distances are measured along the line from the entrance.', 'note'],
    ['style.depthM', 'Depth of the workings (m)', 'range', [20, 1500, 5]], ['style.inclineM', 'Incline from the entrance (m along the route)', 'range', [0, 4000, 10]],
    ['style.vexag', 'Depth exaggeration (×)', 'range', [1, 8, 0.1]], ['style.slabM', 'Width of the earth block (m each side)', 'range', [40, 1000, 10]],
    ['style.strata', 'Rock layers', 'switch'], ['style.seamLabel', 'Seam name', 'text'], ['style.earth', 'Earth colour', 'color'],
    ['style.entranceLabel', 'Entrance label', 'text'], ['style.depthLabel', 'Depth label', 'text'],
    ['style.blastAtM', 'Blast zone (m from the entrance, 0 = none)', 'range', [0, 10000, 10]], ['style.blastLabel', 'Blast label', 'text'],
    ['style.gas', 'Gas spreading from the blast', 'switch'], ['style.gasSpreadM', 'Gas reach (m)', 'range', [50, 4000, 10], (L) => L.style.gas !== false], ['style.gasLabel', 'Gas label', 'text', null, (L) => L.style.gas !== false],
    ['style.trappedAtM', 'Trapped miners at (m, 0 = none)', 'range', [0, 10000, 10]], ['style.trappedN', 'Number of miners shown', 'range', [1, 80, 1]],
    ['style.trappedSpreadM', 'Spread of the group (m)', 'range', [0, 1500, 10]], ['style.trappedLabel', 'Trapped label', 'text'],
    ['style.rescue', 'Rescuers moving along the tunnel', 'switch'], ['style.rescueFromM', 'Rescuers start at (m)', 'range', [0, 10000, 10], (L) => L.style.rescue !== false],
    ['style.rescueM', 'Rescuers reach (m)', 'range', [0, 10000, 10], (L) => L.style.rescue !== false], ['style.rescueLabel', 'Rescuers label', 'text', null, (L) => L.style.rescue !== false],
    ['style.remainLabel', 'Distance still to go — label after the number', 'text', null, (L) => L.style.rescue !== false],
    ['style.labelSize', 'Label size', 'range', [0.5, 2, 0.05]],
    ['style.sound', 'Sound (deep rumble at the blast)', 'switch'], ['style.soundVol', 'Sound volume', 'range', [0, 1.5, 0.05], (L) => L.style.sound !== false],
  ],
};
export const MN_SET = new Set(Object.keys(MN_KINDS));

const timing = (L, o) => {
  const D = Math.max(1, +L.duration || 16), tau = o.time == null ? D : o.time - (+L.start || 0);
  const k = L.anim === 'static' ? 1 : clamp(tau / D, 0, 1);
  return { D, tau, k };
};
export function mnSoundEvents(L) {
  const s = L.style || {}; if (s.sound === false || L.anim === 'static' || !(+s.blastAtM > 0)) return [];
  const D = Math.max(1, +L.duration || 16), t0 = (+L.start || 0) + 0.3 * D, v = s.soundVol ?? 0.7;
  return [{ t: t0 - 0.2, type: 'sub', p: { vol: v } }, { t: t0, type: 'explosion', p: { size: 0.6, vol: v * 0.7 } }];
}

/** samples along the route: ground position, normal (metres), distance from the entrance */
function route(coords) {
  const c0 = coords[0], lat0 = c0[1] * D2R, kx = 111320 * Math.cos(lat0), ky = 110540;
  const m = coords.map((c) => [(c[0] - c0[0]) * kx, (c[1] - c0[1]) * ky]);
  const out = []; let d = 0;
  for (let i = 0; i < m.length - 1; i++) {
    const a = m[i], b = m[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.01) continue;
    const n = Math.max(1, Math.ceil(len / 25));
    for (let j = 0; j < n; j++) { const f = j / n; out.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, d: d + len * f, tx: (b[0] - a[0]) / len, ty: (b[1] - a[1]) / len }); }
    d += len;
  }
  const z = m[m.length - 1], last = out[out.length - 1];
  if (last) out.push({ x: z[0], y: z[1], d, tx: last.tx, ty: last.ty });
  // smooth the normals at corners
  for (let i = 0; i < out.length; i++) { const p = out[Math.max(0, i - 1)], q = out[Math.min(out.length - 1, i + 1)]; let tx = p.tx + q.tx, ty = p.ty + q.ty; const l = Math.hypot(tx, ty) || 1; out[i].nx = -ty / l; out[i].ny = tx / l; }
  return { pts: out, len: d, toLL: (x, y) => [c0[0] + x / kx, c0[1] + y / ky] };
}

function pill(ctx, x, y, text, col, u, { align = 'center', sub = '', dark = true } = {}) {
  if (!text) return;
  ctx.save(); ctx.font = `700 ${11.5 * u}px ${UI}`; const w1 = ctx.measureText(text).width;
  ctx.font = `500 ${9.5 * u}px ${UI}`; const w2 = sub ? ctx.measureText(sub).width : 0;
  const w = Math.max(w1, w2) + 16 * u, h = (sub ? 34 : 22) * u;
  let x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2; const y0 = y - h - 6 * u;
  ctx.fillStyle = dark ? 'rgba(10,12,16,0.82)' : 'rgba(255,255,255,0.92)'; ctx.strokeStyle = col; ctx.lineWidth = 1.2 * u;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, w, h, 5 * u) : ctx.rect(x0, y0, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.fillRect(x0, y0, 3 * u, h);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = dark ? '#ffffff' : '#111'; ctx.font = `700 ${11.5 * u}px ${UI}`; ctx.fillText(text, x0 + 9 * u, y0 + (sub ? 11.5 : 11) * u);
  if (sub) { ctx.fillStyle = dark ? 'rgba(255,255,255,0.75)' : '#444'; ctx.font = `500 ${9.5 * u}px ${UI}`; ctx.fillText(sub, x0 + 9 * u, y0 + 25 * u); }
  // little stem down to the point
  ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x, y0 + h); ctx.lineTo(x, y); ctx.stroke();
  ctx.restore();
}

export function drawMN(ctx, L, tm, o, phase) {
  if (L.kind !== 'mine3d' || phase !== 'above' || L.geom?.type !== 'LineString' || (L.geom.coordinates || []).length < 2) return;
  const s = { ...MN_DEFAULTS.mine3d, ...(L.style || {}) }, A = tm.alpha ?? 1; if (A <= 0) return;
  const R = route(L.geom.coordinates); if (R.pts.length < 2) return;
  const c0 = L.geom.coordinates[0], [cx, cy] = o.proj(c0), q = o.proj([c0[0], c0[1] + 100 / 110540]), r = o.proj([c0[0] + 100 / (111320 * Math.cos(c0[1] * D2R)), c0[1]]);
  if (!Number.isFinite(cx) || !q || !r) return;
  const ppm = Math.max(Math.hypot(q[0] - cx, q[1] - cy), Math.hypot(r[0] - cx, r[1] - cy)) / 100;
  if (ppm < 0.002) return;
  const pitch = clamp(o.map?.getPitch?.() ?? 0, 0, 85);
  const up = ppm * Math.max(0.15, Math.sin(pitch * D2R));
  const ex = clamp(+s.vexag || 3, 1, 8), depth = clamp(+s.depthM || 340, 5, 3000), incl = Math.max(0, +s.inclineM || 0);
  const H = (d) => -depth * (incl > 0 ? smooth(clamp(d / incl, 0, 1)) : 1);       // metres (negative = below ground)
  const W = clamp(+s.slabM || 220, 20, 3000), bottom = -depth - Math.max(40, depth * 0.25);
  const fr = o.frame || { x: 0, y: 0, w: ctx.canvas.width, h: ctx.canvas.height }, u = clamp(fr.w / 1280, 0.5, 3) * clamp(+s.labelSize || 1, 0.5, 2);
  const S = (p, off, h) => { const ll = R.toLL(p.x + p.nx * off, p.y + p.ny * off), g = o.proj(ll); return [g[0], g[1] - h * ex * up]; };
  const { k, tau } = timing(L, o);
  const isReveal = L.anim !== 'static';
  const aBlock = isReveal ? ease(seg(k, 0, 0.14)) : 1, kTun = isReveal ? ease(seg(k, 0.08, 0.3)) : 1;
  const aBlast = isReveal ? seg(k, 0.28, 0.34) : 1, aTrap = isReveal ? seg(k, 0.36, 0.44) : 1;
  const kRes = isReveal ? ease(seg(k, 0.46, 0.82)) : 1, aRemain = isReveal ? seg(k, 0.8, 0.88) : 1;
  const P = R.pts, N = P.length, lenM = R.len;
  const at = (dm) => { // sample nearest to a distance along the route
    const d = clamp(dm, 0, lenM); let i = 0; while (i < N - 1 && P[i + 1].d < d) i++;
    const a = P[i], b = P[Math.min(N - 1, i + 1)], f = b.d > a.d ? (d - a.d) / (b.d - a.d) : 0;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, nx: a.nx, ny: a.ny, d };
  };
  // which side of the block is at the back (further up the screen)?
  const mid = P[Math.floor(N / 2)], sideA = S(mid, W, 0), sideB = S(mid, -W, 0), back = sideA[1] < sideB[1] ? W : -W, front = -back;
  ctx.save(); ctx.globalAlpha *= A;
  const wall = (off, hTop, hBot, fill) => {
    ctx.beginPath(); for (let i = 0; i < N; i++) { const p = S(P[i], off, hTop); i ? ctx.lineTo(...p) : ctx.moveTo(...p); }
    for (let i = N - 1; i >= 0; i--) ctx.lineTo(...S(P[i], off, hBot)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  const earth = s.earth || '#6b4a2e';
  const layers = s.strata !== false
    ? [[0, -0.06, '#7a5a3a'], [-0.06, -0.3, '#8d7356'], [-0.3, -0.55, '#6f6a62'], [-0.55, -0.9, '#5d5248'], [-0.9, -1.0, '#2a2622'], [-1.0, -1.06, '#0d0d0d'], [-1.06, -1.3, '#3b3530']]
    : [[0, -1.3, earth]];
  const band = (fac) => Math.max(bottom, fac * depth);
  if (aBlock > 0) {
    ctx.save(); ctx.globalAlpha *= aBlock;
    // the ground "lid" lifted away: a dark rim around the cut so it reads as a hole in the map
    ctx.beginPath(); for (let i = 0; i < N; i++) { const p = S(P[i], back, 0); i ? ctx.lineTo(...p) : ctx.moveTo(...p); }
    for (let i = N - 1; i >= 0; i--) ctx.lineTo(...S(P[i], front, 0)); ctx.closePath(); ctx.fillStyle = 'rgba(8,8,10,0.55)'; ctx.fill();
    // back wall (solid), end caps, then the front wall (see-through)
    for (const [a, b, c] of layers) wall(back, band(a), band(b), c);
    const cap = (p) => { for (const [a, b, c] of layers) { ctx.beginPath(); ctx.moveTo(...S(p, back, band(a))); ctx.lineTo(...S(p, front, band(a))); ctx.lineTo(...S(p, front, band(b))); ctx.lineTo(...S(p, back, band(b))); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); } };
    cap(P[0]); cap(P[N - 1]);
    // darker floor
    ctx.beginPath(); for (let i = 0; i < N; i++) { const p = S(P[i], back, bottom); i ? ctx.lineTo(...p) : ctx.moveTo(...p); } for (let i = N - 1; i >= 0; i--) ctx.lineTo(...S(P[i], front, bottom)); ctx.closePath(); ctx.fillStyle = '#1d1a17'; ctx.fill();
    // seam label on the back wall
    ctx.restore();
  }
  // ---- the tunnel (incline + galleries) — drawn up to kTun of its length
  const tunEnd = lenM * kTun;
  const tunnel = (d0, d1, width, color, glow = 0) => {
    if (d1 <= d0) return; ctx.beginPath(); let first = true;
    for (let i = 0; i < N; i++) { if (P[i].d < d0) continue; if (P[i].d > d1) break; const p = S(P[i], 0, H(P[i].d)); first ? ctx.moveTo(...p) : ctx.lineTo(...p); first = false; }
    const e = at(d1); ctx.lineTo(...S(e, 0, H(d1)));
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (glow) { ctx.shadowColor = color; ctx.shadowBlur = glow; }
    ctx.stroke(); ctx.shadowBlur = 0;
  };
  if (aBlock > 0) {
    tunnel(0, tunEnd, 9 * u, 'rgba(0,0,0,0.85)');
    tunnel(0, tunEnd, 4.5 * u, '#e8d9b0');
    // a few side galleries off the main road, near the far end (schematic)
    if (kTun >= 1) {
      ctx.save(); ctx.globalAlpha *= 0.85;
      const g0 = Math.max(incl, lenM * 0.45);
      for (let j = 0; j < 7; j++) {
        const d = g0 + (lenM - g0) * (j + 0.5) / 7, p = at(d), side = j % 2 ? 1 : -1, l = W * 0.75;
        const a = S(p, 0, H(d)), b = S(p, side * l, H(d));
        ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
        ctx.strokeStyle = '#cbbd96'; ctx.lineWidth = 2.6 * u; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      }
      ctx.restore();
    }
  }
  // ---- gas cloud around the blast zone
  const bAt = +s.blastAtM || 0;
  if (bAt > 0 && aBlast > 0 && kTun >= 1) {
    const sinceB = Math.max(0, tau - 0.3 * (+L.duration || 16));
    if (s.gas !== false) {
      const reach = clamp(+s.gasSpreadM || 700, 50, 4000) * (isReveal ? clamp(0.3 + sinceB / 4, 0, 1) : 1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 46; j++) {
        const f = (rnd(j + 3) * 2 - 1), d = bAt + f * reach, p = at(d), w = (rnd(j + 11) * 2 - 1) * W * 0.5;
        const c = S(p, w, H(d) + (rnd(j + 7) - 0.3) * 30), drift = Math.sin((o.time || 0) * 0.7 + j) * 4 * u;
        const rad = (18 + rnd(j + 5) * 30) * u * (1 - Math.abs(f) * 0.5);
        const g = ctx.createRadialGradient(c[0] + drift, c[1], 0, c[0] + drift, c[1], rad);
        g.addColorStop(0, `rgba(190,210,60,${0.16 * aBlast})`); g.addColorStop(1, 'rgba(190,210,60,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c[0] + drift, c[1], rad, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    // the blast: a red pulse at the point
    const p = at(bAt), c = S(p, 0, H(bAt)), pulse = 0.5 + 0.5 * Math.sin((o.time || 0) * 4);
    const flash = isReveal ? Math.max(0, 1 - sinceB / 1.2) : 0;
    const rg = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], (34 + 60 * flash + 8 * pulse) * u);
    rg.addColorStop(0, `rgba(255,${Math.round(200 - 120 * (1 - flash))},80,${0.95 * aBlast})`); rg.addColorStop(0.35, `rgba(255,60,30,${0.55 * aBlast})`); rg.addColorStop(1, 'rgba(255,40,20,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(c[0], c[1], (34 + 60 * flash + 8 * pulse) * u, 0, 7); ctx.fill(); ctx.restore();
  }
  // ---- trapped miners: helmet lamps in a group along the tunnel
  const tAt = +s.trappedAtM || 0;
  if (tAt > 0 && aTrap > 0 && kTun >= 1) {
    const n = Math.round(clamp(+s.trappedN || 24, 1, 80)), spread = clamp(+s.trappedSpreadM || 0, 0, 1500);
    for (let j = 0; j < n; j++) {
      const f = n === 1 ? 0 : (j / (n - 1) - 0.5), d = tAt + f * spread + (rnd(j + 21) - 0.5) * 30, p = at(d);
      const side = (rnd(j + 31) - 0.5) * W * 0.25, c = S(p, side, H(d) + 4 + rnd(j + 41) * 6);
      const tw = 0.6 + 0.4 * Math.sin((o.time || 0) * 2.3 + j * 1.7);
      ctx.save(); ctx.globalAlpha *= aTrap;
      ctx.fillStyle = `rgba(255,170,40,${0.35 * tw})`; ctx.beginPath(); ctx.arc(c[0], c[1], 6.5 * u, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffb53a'; ctx.beginPath(); ctx.arc(c[0], c[1], 2.6 * u, 0, 7); ctx.fill();
      ctx.restore();
    }
  }
  // ---- rescuers: a green line along the tunnel to how far they've got, with a moving lamp at the front
  const rTo = +s.rescueM || 0, rFrom = clamp(+s.rescueFromM || 0, 0, rTo);
  const rNow = rFrom + (rTo - rFrom) * kRes;
  if (s.rescue !== false && rTo > 0 && kTun >= 1 && (isReveal ? k >= 0.44 : true)) {
    tunnel(0, rNow, 6 * u, '#39e07a', 14 * u);
    const p = at(rNow), c = S(p, 0, H(rNow)), pulse = 0.5 + 0.5 * Math.sin((o.time || 0) * 5);
    ctx.fillStyle = `rgba(57,224,122,${0.35 + 0.3 * pulse})`; ctx.beginPath(); ctx.arc(c[0], c[1], (9 + 4 * pulse) * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#eafff1'; ctx.beginPath(); ctx.arc(c[0], c[1], 3.4 * u, 0, 7); ctx.fill();
    // still to go: a dashed bracket from the rescuers to the trapped group
    const goal = tAt > 0 ? tAt - (clamp(+s.trappedSpreadM || 0, 0, 1500) / 2) : bAt;
    if (goal > rNow && aRemain > 0) {
      ctx.save(); ctx.globalAlpha *= aRemain; ctx.setLineDash([6 * u, 5 * u]);
      const a = S(at(rNow), 0, H(rNow) + 45), b = S(at(goal), 0, H(goal) + 45);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.setLineDash([]);
      const km = (goal - rNow) / 1000, txt = `≈ ${km >= 1 ? km.toFixed(1) + ' km' : Math.round((goal - rNow) / 10) * 10 + ' m'} ${s.remainLabel || ''}`.trim();
      ctx.font = `700 ${11 * u}px ${UI}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(txt, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 4 * u);
      ctx.fillStyle = '#ffffff'; ctx.fillText(txt, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 4 * u);
      ctx.restore();
    }
  }
  // ---- the front wall (see-through), drawn over everything below ground
  if (aBlock > 0) {
    ctx.save(); ctx.globalAlpha *= aBlock * 0.3;
    for (const [a, b, c] of layers) wall(front, band(a), band(b), c);
    ctx.restore();
    // edges of the block
    ctx.save(); ctx.globalAlpha *= aBlock; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.1 * u;
    const edge = (off, h) => { ctx.beginPath(); for (let i = 0; i < N; i++) { const p = S(P[i], off, h); i ? ctx.lineTo(...p) : ctx.moveTo(...p); } ctx.stroke(); };
    edge(front, 0); edge(front, bottom); edge(back, 0);
    for (const p of [P[0], P[N - 1]]) { ctx.beginPath(); ctx.moveTo(...S(p, front, 0)); ctx.lineTo(...S(p, front, bottom)); ctx.stroke(); ctx.beginPath(); ctx.moveTo(...S(p, back, 0)); ctx.lineTo(...S(p, front, 0)); ctx.stroke(); }
    // depth scale on whichever end of the block is on the right of the screen (the other end gets the busy labels)
    const pe = S(P[0], front, 0)[0] >= S(P[N - 1], front, 0)[0] ? P[0] : P[N - 1], t0 = S(pe, front, 0), t1 = S(pe, front, -depth);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6 * u; ctx.beginPath(); ctx.moveTo(t0[0] + 14 * u, t0[1]); ctx.lineTo(t1[0] + 14 * u, t1[1]); ctx.stroke();
    for (const t of [t0, t1]) { ctx.beginPath(); ctx.moveTo(t[0] + 8 * u, t[1]); ctx.lineTo(t[0] + 20 * u, t[1]); ctx.stroke(); }
    ctx.font = `700 ${11 * u}px ${UI}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText('Surface', t0[0] + 24 * u, t0[1]); ctx.fillText('Surface', t0[0] + 24 * u, t0[1]);
    ctx.strokeText(s.depthLabel || `${depth} m`, t1[0] + 24 * u, t1[1]); ctx.fillText(s.depthLabel || `${depth} m`, t1[0] + 24 * u, t1[1]);
    if (ex > 1.05) { ctx.font = `500 ${9 * u}px ${UI}`; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillText(`depth shown ×${(+ex).toFixed(ex % 1 ? 1 : 0)}`, t1[0] + 24 * u, t1[1] + 14 * u); }
    // seam name on the back wall near the far end
    if (s.seamLabel) { const ps = at(lenM * 0.93), c = S(ps, back, -depth * 1.03); ctx.font = `800 ${9.5 * u}px ${UI}`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillText(s.seamLabel, c[0], c[1]); }
    ctx.restore();
    // headframe at the entrance
    const e0 = S(P[0], 0, 0), hh = 46 * up * Math.min(ex, 2.5);
    ctx.save(); ctx.globalAlpha *= aBlock; ctx.strokeStyle = '#d8dde6'; ctx.lineWidth = 2.2 * u;
    ctx.beginPath(); ctx.moveTo(e0[0] - 10 * u, e0[1]); ctx.lineTo(e0[0], e0[1] - hh); ctx.lineTo(e0[0] + 10 * u, e0[1]); ctx.moveTo(e0[0] - 6 * u, e0[1] - hh * 0.45); ctx.lineTo(e0[0] + 6 * u, e0[1] - hh * 0.45); ctx.stroke();
    ctx.beginPath(); ctx.arc(e0[0], e0[1] - hh, 5 * u, 0, 7); ctx.stroke(); ctx.restore();
  }
  // ---- labels last, on top
  if (aBlock > 0.6) { const e0 = S(P[0], 0, 0); ctx.save(); ctx.globalAlpha *= aBlock; pill(ctx, e0[0], e0[1] - 50 * up * Math.min(ex, 2.5) - 4 * u, s.entranceLabel, '#d8dde6', u); ctx.restore(); }
  if (bAt > 0 && aBlast > 0 && kTun >= 1) { const c = S(at(bAt), 0, H(bAt)); ctx.save(); ctx.globalAlpha *= aBlast; pill(ctx, c[0], c[1] - 22 * u, s.blastLabel, '#ff4a2b', u, { sub: s.gas !== false ? s.gasLabel : '', align: 'right' }); ctx.restore(); }
  if (tAt > 0 && aTrap > 0 && kTun >= 1) { const c = S(at(tAt + (+s.trappedSpreadM || 0) * 0.5), 0, H(tAt)); ctx.save(); ctx.globalAlpha *= aTrap; pill(ctx, c[0] + 10 * u, c[1] + 46 * u, s.trappedLabel, '#ffb53a', u, { align: 'left' }); ctx.restore(); }
  if (s.rescue !== false && rTo > 0 && kTun >= 1 && kRes > 0) {
    const c = S(at(rNow), 0, H(rNow)), km = rNow >= 1000 ? `${(rNow / 1000).toFixed(1)} km in` : `${Math.round(rNow / 10) * 10} m in`;
    pill(ctx, c[0], c[1] + 52 * u, s.rescueLabel, '#39e07a', u, { sub: km });
  }
  ctx.restore();
}
