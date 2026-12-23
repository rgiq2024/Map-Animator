// Earthquake 3D cutaway: a block of ground cut open under the epicentre, with rock layers, the focus (hypocentre)
// at its real depth, a fault plane that slips, and seismic waves spreading from the focus to the surface and out
// across the map. The block turns with the map so its cut face always faces the camera.
const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const UI = '"Inter", "Segoe UI", system-ui, sans-serif';

export const QK_KINDS = {
  quake3d: { name: 'Earthquake 3D (cutaway)', icon: '📳', geom: 'point', desc: 'A block of ground cut open under the epicentre: rock layers, the focus at its real depth, the fault that slips, and seismic waves rising to the surface and spreading out across the map. Click the epicentre, then tilt the map' },
};
export const QK_ANIMS = { quake3d: { quake: 'Cut away, then the quake and its waves', static: 'Everything at once' } };
export const QK_DEFAULTS = {
  quake3d: {
    depthKm: 10, blockKm: 30, bottomKm: 22, vexag: 1, strata: true,
    magnitude: 'M 5.8', epiLabel: 'Epicentre', hypoLabel: 'Focus', depthLabel: '10 km deep',
    fault: true, faultType: 'thrust', faultDip: 40, faultLabel: 'Thrust fault (schematic)',
    waves: true, waveEvery: 1.4, waveSpeed: 9, surfaceKm: 60, quakeAt: 0.25,
    labelSize: 1, sound: true, soundVol: 0.8,
  },
};
export const QK_DUR = { quake3d: 14 };
export const QK_FORMS = {
  quake3d: [
    ['', 'Click the epicentre on the map, then tilt it (right-drag or Ctrl-drag). The cut face always turns to face the camera.', 'note'],
    ['style.magnitude', 'Magnitude label', 'text'], ['style.depthKm', 'Depth of the focus (km)', 'range', [1, 300, 0.5]],
    ['style.blockKm', 'Size of the block (km from the epicentre)', 'range', [2, 300, 1]], ['style.bottomKm', 'Block goes down to (km)', 'range', [2, 400, 1]],
    ['style.vexag', 'Depth exaggeration (×)', 'range', [1, 6, 0.1]], ['style.strata', 'Rock layers', 'switch'],
    ['style.epiLabel', 'Epicentre label', 'text'], ['style.hypoLabel', 'Focus label', 'text'], ['style.depthLabel', 'Depth label', 'text'],
    ['style.fault', 'Fault plane', 'switch'], ['style.faultType', 'Fault movement', 'select', { thrust: 'Thrust (squeezed, one side rides up)', normal: 'Normal (pulled apart, one side drops)', strike: 'Strike-slip (sides slide past)' }, (L) => L.style.fault !== false],
    ['style.faultDip', 'Fault dip (°)', 'range', [10, 90, 1], (L) => L.style.fault !== false], ['style.faultLabel', 'Fault label', 'text', null, (L) => L.style.fault !== false],
    ['style.waves', 'Seismic waves', 'switch'], ['style.waveEvery', 'A wave every (s)', 'range', [0.4, 5, 0.1], (L) => L.style.waves !== false],
    ['style.waveSpeed', 'Wave speed on screen (km per s)', 'range', [1, 40, 0.5], (L) => L.style.waves !== false], ['style.surfaceKm', 'Waves spread on the map to (km)', 'range', [0, 500, 1], (L) => L.style.waves !== false],
    ['style.quakeAt', 'Quake strikes at (part of the duration)', 'range', [0, 0.9, 0.01]],
    ['style.labelSize', 'Label size', 'range', [0.5, 2, 0.05]],
    ['style.sound', 'Sound (deep rumble)', 'switch'], ['style.soundVol', 'Sound volume', 'range', [0, 1.5, 0.05], (L) => L.style.sound !== false],
  ],
};
export const QK_SET = new Set(Object.keys(QK_KINDS));

export function qkSoundEvents(L) {
  const s = { ...QK_DEFAULTS.quake3d, ...(L.style || {}) }; if (s.sound === false || L.anim === 'static') return [];
  const D = Math.max(1, +L.duration || 14), t0 = (+L.start || 0) + clamp(+s.quakeAt, 0, 0.9) * D, v = s.soundVol ?? 0.8;
  return [{ t: t0 - 0.15, type: 'sub', p: { vol: v } }, { t: t0, type: 'thunder', p: { vol: v * 0.6 } }];
}

function pill(ctx, x, y, text, col, u, sub = '', big = false) {
  if (!text) return;
  ctx.save(); const f1 = (big ? 17 : 11.5) * u; ctx.font = `800 ${f1}px ${UI}`; const w1 = ctx.measureText(text).width;
  ctx.font = `500 ${9.5 * u}px ${UI}`; const w2 = sub ? ctx.measureText(sub).width : 0;
  const w = Math.max(w1, w2) + 16 * u, h = (sub ? f1 + 20 * u : f1 + 11 * u);
  const x0 = x - w / 2, y0 = y - h - 8 * u;
  ctx.fillStyle = 'rgba(10,12,16,0.85)'; ctx.strokeStyle = col; ctx.lineWidth = 1.2 * u;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0, y0, w, h, 5 * u) : ctx.rect(x0, y0, w, h); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.fillRect(x0, y0, 3 * u, h);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.font = `800 ${f1}px ${UI}`; ctx.fillText(text, x0 + 9 * u, y0 + 5.5 * u + f1 / 2);
  if (sub) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = `500 ${9.5 * u}px ${UI}`; ctx.fillText(sub, x0 + 9 * u, y0 + h - 9 * u); }
  ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x, y0 + h); ctx.lineTo(x, y); ctx.stroke();
  ctx.restore();
}

export function drawQK(ctx, L, tm, o, phase) {
  if (L.kind !== 'quake3d' || phase !== 'above' || L.geom?.type !== 'Point') return;
  const s = { ...QK_DEFAULTS.quake3d, ...(L.style || {}) }, A = tm.alpha ?? 1; if (A <= 0) return;
  const c0 = L.geom.coordinates, kx = 111320 * Math.cos(c0[1] * D2R), ky = 110540;
  const [cx, cy] = o.proj(c0); if (!Number.isFinite(cx)) return;
  const q = o.proj([c0[0], c0[1] + 1000 / ky]), r = o.proj([c0[0] + 1000 / kx, c0[1]]);
  const ppm = Math.max(Math.hypot(q[0] - cx, q[1] - cy), Math.hypot(r[0] - cx, r[1] - cy)) / 1000; if (!(ppm > 0)) return;
  const pitch = clamp(o.map?.getPitch?.() ?? 0, 0, 85), bearing = (o.map?.getBearing?.() ?? 0) * D2R;
  const up = ppm * Math.max(0.15, Math.sin(pitch * D2R)), ex = clamp(+s.vexag || 1, 1, 6);
  const W = clamp(+s.blockKm || 30, 1, 400) * 1000, depth = clamp(+s.depthKm || 10, 0.5, 400) * 1000, bottom = -Math.max(depth * 1.3, clamp(+s.bottomKm || 22, 1, 500) * 1000);
  // block axes: R = screen-right on the ground, U = screen-up (away from the camera)
  const R = [Math.cos(bearing), -Math.sin(bearing)], U = [Math.sin(bearing), Math.cos(bearing)];
  const S = (x, u, h) => { const e = x * R[0] + u * U[0], n = x * R[1] + u * U[1]; const g = o.proj([c0[0] + e / kx, c0[1] + n / ky]); return [g[0], g[1] - h * ex * up]; };
  const fr = o.frame || { x: 0, y: 0, w: ctx.canvas.width, h: ctx.canvas.height }, uu = clamp(fr.w / 1280, 0.5, 3) * clamp(+s.labelSize || 1, 0.5, 2);
  const D = Math.max(1, +L.duration || 14), tau = o.time == null ? D : o.time - (+L.start || 0);
  const isQ = L.anim !== 'static', k = isQ ? clamp(tau / D, 0, 1) : 1, tq = clamp(+s.quakeAt, 0, 0.9) * D;
  const aBlock = isQ ? ease(seg(k, 0, 0.12)) : 1, aFault = isQ ? seg(k, 0.1, 0.18) : 1;
  const since = isQ ? tau - tq : 99;
  if (aBlock <= 0) return;
  ctx.save(); ctx.globalAlpha *= A;
  const layers = s.strata !== false
    ? [[0, 0.04, '#8a6a45'], [0.04, 0.18, '#9b8061'], [0.18, 0.42, '#7d7468'], [0.42, 0.7, '#666059'], [0.7, 1, '#4c4640']]
    : [[0, 1, '#6b5a48']];
  const hb = (f) => bottom * f;
  const face = (pts, fill) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
  const quadV = (x0, u0, x1, u1, h0, h1) => [S(x0, u0, h0), S(x1, u1, h0), S(x1, u1, h1), S(x0, u0, h1)];
  ctx.save(); ctx.globalAlpha *= aBlock;
  // hole in the map
  face([S(-W, -W, 0), S(W, -W, 0), S(W, W, 0), S(-W, W, 0)], 'rgba(6,6,8,0.6)');
  // back, sides, floor (solid)
  for (const [a, b, c] of layers) face(quadV(-W, W, W, W, hb(a), hb(b)), c);
  const sideX = S(W, -W, 0)[0] - S(W, W, 0)[0] > 0 ? W : -W; // the side we can see a little of
  for (const [a, b, c] of layers) face(quadV(sideX, -W, sideX, W, hb(a), hb(b)), c);
  face([S(-W, -W, bottom), S(W, -W, bottom), S(W, W, bottom), S(-W, W, bottom)], '#2b2723');
  ctx.restore();
  // fault plane through the focus: strikes away from the camera (along U), dips towards +x
  const dip = clamp(+s.faultDip || 40, 10, 90) * D2R, fx = (h) => (h + depth) / Math.tan(dip); // x offset of the plane at height h (h<0)
  const slip = isQ ? clamp(since / 1.2, 0, 1) : 1, sOff = (s.faultType === 'normal' ? -1 : 1) * 900 * ease(slip);
  if (s.fault !== false && aFault > 0) {
    const h0 = Math.max(bottom, -depth - (depth * 0.9)), h1 = Math.min(0, -depth + depth * 0.9);
    ctx.save(); ctx.globalAlpha *= aFault;
    face([S(fx(h0), -W * 0.85, h0), S(fx(h0), W * 0.85, h0), S(fx(h1), W * 0.85, h1), S(fx(h1), -W * 0.85, h1)], 'rgba(255,70,50,0.22)');
    ctx.strokeStyle = 'rgba(255,90,70,0.9)'; ctx.lineWidth = 2 * uu; ctx.setLineDash([7 * uu, 5 * uu]);
    ctx.beginPath(); ctx.moveTo(...S(fx(h0), 0, h0)); ctx.lineTo(...S(fx(h1), 0, h1)); ctx.stroke(); ctx.setLineDash([]);
    // movement arrows either side of the plane, in the cut face plane (u = 0)
    const arrow = (side, dir) => {
      const len = depth * 0.45, hc = -depth + dir * sOff * 0, dx = Math.cos(dip), dz = Math.sin(dip);
      const ox = side * depth * 0.18, base = [fx(-depth) + ox * Math.sin(dip), -depth - ox * Math.cos(dip)];
      const m = s.faultType === 'strike' ? 0 : dir;
      const a0 = S(base[0] - m * dx * len * 0.5 + m * dx * sOff * 0.3, 0, base[1] - m * dz * len * 0.5 + m * dz * sOff * 0.3);
      const a1 = S(base[0] + m * dx * len * 0.5 + m * dx * sOff * 0.3, 0, base[1] + m * dz * len * 0.5 + m * dz * sOff * 0.3);
      ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff'; ctx.lineWidth = 2.4 * uu;
      ctx.beginPath(); ctx.moveTo(...a0); ctx.lineTo(...a1); ctx.stroke();
      const ang = Math.atan2(a1[1] - a0[1], a1[0] - a0[0]), hs = 8 * uu;
      ctx.beginPath(); ctx.moveTo(...a1); ctx.lineTo(a1[0] - hs * Math.cos(ang - 0.45), a1[1] - hs * Math.sin(ang - 0.45)); ctx.lineTo(a1[0] - hs * Math.cos(ang + 0.45), a1[1] - hs * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill();
    };
    if (s.faultType !== 'strike') { arrow(1, s.faultType === 'normal' ? -1 : 1); arrow(-1, s.faultType === 'normal' ? 1 : -1); }
    ctx.restore();
  }
  // seismic waves: circles around the focus in the cut face, and rings on the ground where they reach the surface
  const focus = S(0, 0, -depth);
  if (s.waves !== false && since > 0) {
    const every = clamp(+s.waveEvery || 1.4, 0.3, 10), speed = clamp(+s.waveSpeed || 9, 0.5, 60) * 1000, maxR = Math.max(W * 1.6, (+s.surfaceKm || 0) * 1000);
    const n = Math.min(40, Math.floor(since / every) + 1);
    for (let j = 0; j < n; j++) {
      const age = since - j * every, rad = age * speed; if (rad <= 0 || rad > maxR) continue;
      const fade = 1 - rad / maxR, al = 0.85 * fade * (j === 0 ? 1 : 0.75);
      // in the cut face (clip to the block)
      ctx.save(); ctx.globalAlpha *= al; ctx.strokeStyle = j === 0 ? '#ffd23f' : '#ffb03a'; ctx.lineWidth = (j === 0 ? 3 : 2) * uu;
      ctx.beginPath(); let pen = false;
      for (let t = 0; t <= 96; t++) {
        const th = (t / 96) * Math.PI * 2, x = rad * Math.cos(th), h = -depth + rad * Math.sin(th);
        if (Math.abs(x) > W || h > 0 || h < bottom) { pen = false; continue; }
        const p = S(x, 0, h); pen ? ctx.lineTo(...p) : ctx.moveTo(...p); pen = true;
      }
      ctx.stroke(); ctx.restore();
      // on the ground
      if (rad > depth) {
        const gr = Math.sqrt(rad * rad - depth * depth);
        ctx.save(); ctx.globalAlpha *= al * 0.9; ctx.strokeStyle = j === 0 ? '#ffd23f' : '#ff9d2e'; ctx.lineWidth = (j === 0 ? 2.6 : 1.6) * uu;
        ctx.beginPath(); for (let t = 0; t <= 120; t++) { const th = (t / 120) * Math.PI * 2, p = S(gr * Math.cos(th), gr * Math.sin(th), 0); t ? ctx.lineTo(...p) : ctx.moveTo(...p); } ctx.stroke(); ctx.restore();
      }
    }
  }
  // the focus
  if (!isQ || since > -0.6) {
    const flash = isQ ? Math.max(0, 1 - Math.max(0, since) / 1.4) : 0, pulse = 0.5 + 0.5 * Math.sin((o.time || 0) * 5);
    const rr = (14 + 40 * flash + 4 * pulse) * uu, g = ctx.createRadialGradient(focus[0], focus[1], 0, focus[0], focus[1], rr);
    g.addColorStop(0, 'rgba(255,240,170,1)'); g.addColorStop(0.35, 'rgba(255,90,40,0.85)'); g.addColorStop(1, 'rgba(255,60,30,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(focus[0], focus[1], rr, 0, 7); ctx.fill(); ctx.restore();
    // dashed line up to the epicentre
    const epi = S(0, 0, 0); ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.4 * uu; ctx.setLineDash([4 * uu, 4 * uu]); ctx.beginPath(); ctx.moveTo(...focus); ctx.lineTo(...epi); ctx.stroke(); ctx.restore();
  }
  // front face (see-through) and edges
  ctx.save(); ctx.globalAlpha *= aBlock * 0.32;
  for (const [a, b, c] of layers) face(quadV(-W, -W, W, -W, hb(a), hb(b)), c);
  ctx.restore();
  ctx.save(); ctx.globalAlpha *= aBlock; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.1 * uu;
  const line = (a, b) => { ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); };
  line(S(-W, -W, 0), S(W, -W, 0)); line(S(-W, -W, bottom), S(W, -W, bottom)); line(S(-W, -W, 0), S(-W, -W, bottom)); line(S(W, -W, 0), S(W, -W, bottom));
  line(S(-W, W, 0), S(W, W, 0)); line(S(-W, -W, 0), S(-W, W, 0)); line(S(W, -W, 0), S(W, W, 0));
  // depth scale on the right edge of the front face
  const rx = S(W, -W, 0)[0] > S(-W, -W, 0)[0] ? W : -W, t0 = S(rx, -W, 0), t1 = S(rx, -W, -depth), t2 = S(rx, -W, bottom);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6 * uu; line([t0[0] + 14 * uu, t0[1]], [t2[0] + 14 * uu, t2[1]]);
  ctx.font = `700 ${11 * uu}px ${UI}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3 * uu;
  const lab = (t, txt, col = '#fff') => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6 * uu; line([t[0] + 8 * uu, t[1]], [t[0] + 20 * uu, t[1]]); ctx.lineWidth = 3 * uu; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(txt, t[0] + 24 * uu, t[1]); ctx.fillStyle = col; ctx.fillText(txt, t[0] + 24 * uu, t[1]); };
  lab(t0, 'Surface'); lab(t1, s.depthLabel || `${s.depthKm} km`, '#ffd23f'); lab(t2, `${Math.round(-bottom / 1000)} km`);
  if (ex > 1.05) { ctx.font = `500 ${9 * uu}px ${UI}`; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillText(`depth shown ×${(+ex).toFixed(1)}`, t2[0] + 24 * uu, t2[1] + 14 * uu); }
  ctx.restore();
  // labels
  const epi = S(0, 0, 0);
  ctx.save(); ctx.globalAlpha *= aBlock;
  ctx.fillStyle = '#ff3b30'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * uu;
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = (i % 2 ? 4 : 9) * uu; i ? ctx.lineTo(epi[0] + rr * Math.cos(a), epi[1] + rr * Math.sin(a)) : ctx.moveTo(epi[0] + rr * Math.cos(a), epi[1] + rr * Math.sin(a)); } ctx.closePath(); ctx.fill(); ctx.stroke();
  pill(ctx, epi[0], epi[1] - 10 * uu, s.magnitude, '#ff3b30', uu, s.epiLabel, true);
  if (!isQ || since > 0) pill(ctx, focus[0] - 70 * uu, focus[1] + 8 * uu, s.hypoLabel, '#ffd23f', uu, s.depthLabel);
  if (s.fault !== false && aFault > 0 && s.faultLabel) { const p = S(fx(Math.max(bottom, -depth * 1.7)), 0, Math.max(bottom, -depth * 1.7)); ctx.globalAlpha *= aFault; pill(ctx, p[0] + 60 * uu, p[1] + 30 * uu, s.faultLabel, '#ff5a46', uu); }
  ctx.restore();
  ctx.restore();
}
