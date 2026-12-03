// Fixtures calendar: month grids with match / event chips and a dated list — for sports seasons, elections,
// festivals, project timelines. Events are plain lines: "2027-03-14 | Season opens | #f9cd05 | 2027-03-20".
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
const ease = (t) => 1 - (1 - t) ** 3;
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CAL_KINDS = { fixtures: { name: 'Fixtures calendar', icon: '📅', geom: null, desc: 'Month calendars with coloured match / event days and a dated list — season schedules, auctions, finals, elections, festivals. Type one event per line' } };
export const CAL_ANIMS = { fixtures: { build: 'Builds day by day, events pop in', fade: 'Fades in', none: 'Already there' } };
export const CAL_DEFAULTS = {
  fixtures: {
    kicker: 'IPL 2027 · KEY DATES', title: 'Season calendar', sub: 'Dates marked ? are planned, not confirmed',
    months: '', events: '2027-03-14 | Season opens (planned) ? | #f9cd05\n2027-05-30 | Final (planned) ? | #ff5a1f',
    layout: 'calendar', weekStart: 'mon', accent: '#f9cd05', theme: 'dark', listOn: true, note: '', size: 1, posY: 0.52,
  },
};
export const CAL_DUR = { fixtures: 8 };
export const CAL_FORMS = {
  fixtures: [
    ['', 'One event per line: date | text | colour | end date (colour and end date are optional). End the text with ? to mark it as planned (dashed). Example: 2027-03-14 | CSK vs MI · Chennai | #f9cd05', 'note'],
    ['style.kicker', 'Small heading', 'text'], ['style.title', 'Title', 'text'], ['style.sub', 'Subtitle', 'text'],
    ['style.events', 'Events (one per line)', 'textarea'],
    ['style.months', 'Months to show (e.g. 2027-03, 2027-04 — empty = from the events)', 'text'],
    ['style.layout', 'Layout', 'select', { calendar: 'Month calendars + list', calendaronly: 'Month calendars only', list: 'List (timeline) only' }],
    ['style.weekStart', 'Week starts on', 'select', { mon: 'Monday', sun: 'Sunday' }],
    ['style.theme', 'Look', 'select', { dark: 'Dark glass', light: 'Light card', solid: 'Solid dark' }],
    ['style.accent', 'Accent colour', 'color'], ['style.size', 'Size', 'range', [0.5, 1.4, 0.01]], ['style.posY', 'Height on screen', 'range', [0.3, 0.7, 0.01]],
    ['style.note', 'Footnote (source)', 'text'],
  ],
};
export const CAL_SET = new Set(Object.keys(CAL_KINDS));

function parseEvents(txt, accent) {
  const out = [];
  for (const line of String(txt || '').split(/\n/)) {
    const p = line.split('|').map((x) => x.trim()); if (!p[0]) continue;
    const d = new Date(p[0] + 'T12:00:00Z'); if (Number.isNaN(+d)) continue;
    let text = p[1] || '', tent = false; if (/\?\s*$/.test(text)) { tent = true; text = text.replace(/\s*\?\s*$/, ''); }
    const col = /^#[0-9a-f]{3,8}$/i.test(p[2] || '') ? p[2] : accent;
    const e2 = p[3] ? new Date(p[3] + 'T12:00:00Z') : null;
    out.push({ d, end: e2 && !Number.isNaN(+e2) && e2 > d ? e2 : null, text, col, tent });
  }
  return out.sort((a, b) => a.d - b.d);
}
const key = (d) => d.toISOString().slice(0, 10);
const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
const fmt = (d) => `${d.getUTCDate()} ${MON[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;

export function drawCAL(ctx, L, tm, o, phase) {
  if (L.kind !== 'fixtures' || phase !== 'captions') return;
  const s = L.style || {}, fr = o.frame; if (!fr) return;
  const A = tm.alpha ?? 1; if (A <= 0) return;
  const D = Math.max(0.5, +L.duration || 8), an = L.anim || 'build';
  const tau = o.time == null || tm.edit ? D : o.time - (+L.start || 0), k = an === 'none' ? 1 : clamp(tau / Math.min(D, 6), 0, 1);
  let u = (fr.w / 1920) * clamp(+s.size || 1, 0.5, 1.4); const acc = s.accent || '#f9cd05';
  const ev = parseEvents(s.events, acc);
  // months to draw
  let months = String(s.months || '').split(/[,\s]+/).map((m) => m.trim()).filter((m) => /^\d{4}-\d{1,2}$/.test(m)).map((m) => [+m.split('-')[0], +m.split('-')[1] - 1]);
  if (!months.length && ev.length) { const a = ev[0].d, b = ev.reduce((m, e) => Math.max(m, +(e.end || e.d)), 0); let y = a.getUTCFullYear(), m = a.getUTCMonth(); const bd = new Date(b); while ((y < bd.getUTCFullYear() || (y === bd.getUTCFullYear() && m <= bd.getUTCMonth())) && months.length < 4) { months.push([y, m]); m++; if (m > 11) { m = 0; y++; } } }
  if (!months.length) months = [[new Date().getUTCFullYear(), new Date().getUTCMonth()]];
  months = months.slice(0, 4);
  const lay = s.layout || 'calendar', showCal = lay !== 'list', showList = lay === 'list' || (lay === 'calendar' && s.listOn !== false);
  const theme = s.theme || 'dark', light = theme === 'light';
  const ink = light ? '#111827' : '#ffffff', ink2 = light ? 'rgba(17,24,39,.62)' : 'rgba(255,255,255,.62)', line = light ? 'rgba(17,24,39,.1)' : 'rgba(255,255,255,.09)';
  // layout box (shrinks to fit the frame)
  const natW = ((showCal ? months.length * 380 + (showList ? 470 : 0) : 900) + 80) * u;
  if (natW > fr.w * 0.94) u *= (fr.w * 0.94) / natW;
  const W = ((showCal ? months.length * 380 + (showList ? 470 : 0) : 900) + 80) * u;
  const cellH = 46 * u, gridH = 7 * cellH + 40 * u, headH = 120 * u;
  const H = headH + (showCal ? gridH : Math.min(ev.length, 9) * 58 * u + 20 * u) + (s.note ? 40 * u : 16 * u) + 30 * u;
  const x0 = fr.x + (fr.w - W) / 2, y0 = fr.y + fr.h * clamp(+s.posY || 0.52, 0.3, 0.7) - H / 2;
  const ap = an === 'none' ? 1 : ease(seg(k, 0, 0.18));
  ctx.save(); ctx.globalAlpha *= A * ap;
  ctx.translate(0, (1 - ap) * 30 * u);
  // card
  ctx.save(); rr(ctx, x0, y0, W, H, 22 * u);
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 40 * u; ctx.shadowOffsetY = 14 * u;
  ctx.fillStyle = light ? 'rgba(255,255,255,.95)' : theme === 'solid' ? 'rgba(14,16,22,.97)' : 'rgba(14,16,24,.72)'; ctx.fill(); ctx.restore();
  if (!light && theme !== 'solid') { rr(ctx, x0, y0, W, H, 22 * u); const g = ctx.createLinearGradient(0, y0, 0, y0 + H); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(0.4, 'rgba(255,255,255,.02)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fill(); }
  rr(ctx, x0 + 0.5, y0 + 0.5, W - 1, H - 1, 22 * u); ctx.strokeStyle = light ? 'rgba(17,24,39,.08)' : 'rgba(255,255,255,.14)'; ctx.lineWidth = 1.2 * u; ctx.stroke();
  ctx.fillStyle = acc; rr(ctx, x0 + 36 * u, y0 + 30 * u, 54 * u, 5 * u, 2.5 * u); ctx.fill();
  // heading
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = acc; ctx.font = `800 ${15 * u}px Inter, sans-serif`; ctx.fillText(String(s.kicker || '').toUpperCase(), x0 + 36 * u, y0 + 60 * u);
  ctx.fillStyle = ink; ctx.font = `800 ${34 * u}px Inter, sans-serif`; ctx.fillText(String(s.title || ''), x0 + 36 * u, y0 + 98 * u);
  if (s.sub) { ctx.fillStyle = ink2; ctx.font = `500 ${15 * u}px Inter, sans-serif`; ctx.textAlign = 'right'; ctx.fillText(String(s.sub), x0 + W - 36 * u, y0 + 98 * u); ctx.textAlign = 'left'; }
  const evByDay = new Map(), inRange = new Map();
  ev.forEach((e, i) => { const k1 = key(e.d); if (!evByDay.has(k1)) evByDay.set(k1, []); evByDay.get(k1).push({ ...e, i }); if (e.end) for (let t = +e.d + 864e5; t <= +e.end; t += 864e5) inRange.set(key(new Date(t)), e); });
  const popAt = (i) => (an === 'build' ? ease(seg(k, 0.35 + (i / Math.max(1, ev.length)) * 0.5, 0.42 + (i / Math.max(1, ev.length)) * 0.5)) : 1);
  let cx = x0 + 36 * u; const top = y0 + headH;
  if (showCal) {
    const mw = 350 * u, cw = mw / 7, sun = s.weekStart === 'sun';
    months.forEach(([yy, mm], mi) => {
      const mk = an === 'build' ? ease(seg(k, 0.08 + mi * 0.06, 0.3 + mi * 0.06)) : 1; if (mk <= 0) { cx += mw + 30 * u; return; }
      ctx.save(); ctx.globalAlpha *= mk;
      ctx.fillStyle = ink; ctx.font = `800 ${17 * u}px Inter, sans-serif`; ctx.fillText(`${MON[mm]} ${yy}`.toUpperCase(), cx, top + 4 * u);
      const wd = sun ? ['Sun', ...WD.slice(0, 6)] : WD;
      ctx.font = `700 ${11.5 * u}px Inter, sans-serif`; ctx.fillStyle = ink2; ctx.textAlign = 'center';
      wd.forEach((w, i) => ctx.fillText(w.toUpperCase(), cx + cw * (i + 0.5), top + 30 * u));
      const first = new Date(Date.UTC(yy, mm, 1)), dim = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
      let off = first.getUTCDay(); off = sun ? off : (off + 6) % 7;
      for (let d = 1; d <= dim; d++) {
        const idx = off + d - 1, r = Math.floor(idx / 7), c = idx % 7, x = cx + c * cw, y = top + 42 * u + r * cellH;
        const dk = key(new Date(Date.UTC(yy, mm, d))), evs = evByDay.get(dk), rg = inRange.get(dk);
        if (rg) { ctx.fillStyle = rg.col + '33'; ctx.fillRect(x + 1 * u, y + 4 * u, cw - 2 * u, cellH - 8 * u); }
        if (evs) {
          const e = evs[0], pk = popAt(e.i);
          if (pk > 0) {
            ctx.save(); const sc = 0.6 + 0.4 * pk; ctx.translate(x + cw / 2, y + cellH / 2); ctx.scale(sc, sc); ctx.globalAlpha *= pk;
            rr(ctx, -cw / 2 + 4 * u, -cellH / 2 + 5 * u, cw - 8 * u, cellH - 10 * u, 9 * u);
            if (e.tent) { ctx.setLineDash([4 * u, 3 * u]); ctx.strokeStyle = e.col; ctx.lineWidth = 2 * u; ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = e.col + '2a'; ctx.fill(); }
            else { ctx.fillStyle = e.col; ctx.shadowColor = e.col; ctx.shadowBlur = 14 * u; ctx.fill(); }
            ctx.restore();
          }
        }
        ctx.fillStyle = evs && !evs[0].tent && popAt(evs[0].i) > 0.5 ? '#111' : (c >= 5 && !sun) || (sun && c === 0) ? ink2 : ink;
        ctx.font = `${evs ? 800 : 500} ${15 * u}px Inter, sans-serif`; ctx.fillText(String(d), x + cw / 2, y + cellH / 2 + 5 * u);
        if (evs && evs.length > 1) { ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(x + cw - 9 * u, y + 10 * u, 3 * u, 0, 7); ctx.fill(); }
      }
      ctx.strokeStyle = line; ctx.lineWidth = 1 * u; ctx.beginPath(); ctx.moveTo(cx, top + 38 * u); ctx.lineTo(cx + mw, top + 38 * u); ctx.stroke();
      ctx.textAlign = 'left'; ctx.restore();
      cx += mw + 30 * u;
    });
  }
  if (showList) {
    const lx = showCal ? cx + 4 * u : x0 + 36 * u, lw = x0 + W - 36 * u - lx;
    if (showCal) { ctx.strokeStyle = line; ctx.lineWidth = 1 * u; ctx.beginPath(); ctx.moveTo(lx - 18 * u, top - 10 * u); ctx.lineTo(lx - 18 * u, top + gridH - 20 * u); ctx.stroke(); }
    const rowH = showCal ? Math.min(52 * u, (gridH - 20 * u) / Math.max(1, ev.length)) : 58 * u;
    ev.slice(0, showCal ? 12 : 9).forEach((e, i) => {
      const pk = popAt(i); if (pk <= 0) return;
      const y = top + i * rowH;
      ctx.save(); ctx.globalAlpha *= pk; ctx.translate((1 - pk) * 24 * u, 0);
      ctx.fillStyle = e.col; ctx.beginPath(); ctx.arc(lx + 7 * u, y + 9 * u, 6 * u, 0, 7);
      if (e.tent) { ctx.setLineDash([3 * u, 2 * u]); ctx.strokeStyle = e.col; ctx.lineWidth = 2 * u; ctx.stroke(); ctx.setLineDash([]); } else ctx.fill();
      ctx.fillStyle = ink2; ctx.font = `700 ${12.5 * u}px Inter, sans-serif`;
      ctx.fillText((fmt(e.d) + (e.end ? ` – ${fmt(e.end)}` : '')).toUpperCase() + (e.tent ? ' · PLANNED' : ''), lx + 22 * u, y + 13 * u);
      ctx.fillStyle = ink; ctx.font = `700 ${Math.max(13, 17 - Math.max(0, e.text.length - 34) * 0.15) * u}px Inter, sans-serif`;
      let t = e.text; while (t.length > 4 && ctx.measureText(t).width > lw - 24 * u) t = t.slice(0, -2);
      ctx.fillText(t === e.text ? t : t + '…', lx + 22 * u, y + 34 * u);
      ctx.restore();
    });
  }
  if (s.note) { ctx.fillStyle = ink2; ctx.font = `500 ${12.5 * u}px Inter, sans-serif`; ctx.fillText(String(s.note), x0 + 36 * u, y0 + H - 22 * u); }
  ctx.restore();
}
