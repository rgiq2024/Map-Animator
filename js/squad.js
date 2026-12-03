// Team squad cards: a team header (your logo, or a round badge with the short name in the team colours)
// and up to 6 glossy player cards with photo, name and role that deal in one by one — for any sport.
import { imageFor } from './geoimage.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
const ease = (t) => 1 - (1 - t) ** 3;
const back = (t) => { const c = 1.5; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

export const SQ_KINDS = { squadcards: { name: 'Team squad cards', icon: '🏏', geom: null, desc: 'A team header with logo (or a badge in the team colours) and up to 6 player cards with photo, name and role that deal in one by one — IPL, football, any team sport' } };
export const SQ_ANIMS = { squadcards: { deal: 'Cards deal in one by one', flip: 'Cards flip over', rise: 'Cards rise up', none: 'Already there' } };
export const SQ_DEFAULTS = {
  squadcards: {
    team: 'Chennai Super Kings', code: 'CSK', tagline: 'Captain: Ruturaj Gaikwad · Home: M. A. Chidambaram Stadium, Chennai',
    kicker: 'IPL 2027 · SQUAD', color1: '#f9cd05', color2: '#1b4fa0', logo: '',
    players: 'Ruturaj Gaikwad | Captain · batter\nSanju Samson | Wicket-keeper batter\nShivam Dube | All-rounder\nNoor Ahmad | Spin bowler',
    m1: '', m2: '', m3: '', m4: '', m5: '', m6: '', look: 'glass', note: '', size: 1, posY: 0.55,
  },
};
export const SQ_DUR = { squadcards: 7 };
export const SQ_FORMS = {
  squadcards: [
    ['', 'Players: one per line, “Name | role”. Then pick a photo for each player below (same order). Use only pictures you have the right to use.', 'note'],
    ['style.kicker', 'Small heading', 'text'], ['style.team', 'Team name', 'text'], ['style.code', 'Short name for the badge (e.g. CSK)', 'text'],
    ['style.tagline', 'Line under the team name', 'text'], ['style.logo', 'Team logo (optional — else a badge)', 'image'],
    ['style.color1', 'Team colour 1', 'color'], ['style.color2', 'Team colour 2', 'color'],
    ['style.players', 'Players (Name | role, one per line)', 'textarea'],
    ['style.m1', 'Photo · player 1', 'image'], ['style.m2', 'Photo · player 2', 'image'], ['style.m3', 'Photo · player 3', 'image'],
    ['style.m4', 'Photo · player 4', 'image'], ['style.m5', 'Photo · player 5', 'image'], ['style.m6', 'Photo · player 6', 'image'],
    ['style.look', 'Look', 'select', { glass: 'Glossy glass', solid: 'Solid team colour', light: 'Light card' }],
    ['style.size', 'Size', 'range', [0.5, 1.3, 0.01]], ['style.posY', 'Height on screen', 'range', [0.3, 0.75, 0.01]],
    ['style.note', 'Footnote (photo credits / source)', 'text'],
  ],
};
export const SQ_SET = new Set(Object.keys(SQ_KINDS));

const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
const ready = (id, o) => { const im = id ? imageFor(id) : null; if (im && !im.ready) im.p?.then?.(() => o.map?.triggerRepaint?.()); return im?.ready ? im : null; };
function cover(ctx, im, x, y, w, h, fy = 0.22) {
  const k = Math.max(w / im.w, h / im.h), dw = im.w * k, dh = im.h * k;
  ctx.drawImage(im.bmp, x + (w - dw) / 2, y + (h - dh) * fy, dw, dh);   // keep faces (upper part) in view
}
function lum(hex) { const n = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }

export function drawSQ(ctx, L, tm, o, phase) {
  if (L.kind !== 'squadcards' || phase !== 'captions') return;
  const s = L.style || {}, fr = o.frame; if (!fr) return;
  const A = tm.alpha ?? 1; if (A <= 0) return;
  const D = Math.max(0.5, +L.duration || 7), an = L.anim || 'deal';
  const tau = o.time == null || tm.edit ? D : o.time - (+L.start || 0), k = an === 'none' ? 1 : clamp(tau / Math.min(D, 4.5), 0, 1);
  const u = (fr.w / 1920) * clamp(+s.size || 1, 0.5, 1.3);
  const c1 = s.color1 || '#f9cd05', c2 = s.color2 || '#1b4fa0', look = s.look || 'glass';
  const rows = String(s.players || '').split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((r) => r[0]).slice(0, 6);
  const n = Math.max(1, rows.length);
  const cw = Math.min(250 * u, (fr.w * 0.9 - (n - 1) * 22 * u) / n), ch = cw * 1.38, gap = 22 * u;
  const totalW = n * cw + (n - 1) * gap, headH = 120 * u;
  const H = headH + ch + (s.note ? 34 * u : 0);
  const x0 = fr.x + (fr.w - Math.max(totalW, 760 * u)) / 2, y0 = fr.y + fr.h * clamp(+s.posY || 0.55, 0.3, 0.75) - H / 2;
  const ink = look === 'light' ? '#0f172a' : '#ffffff';
  ctx.save(); ctx.globalAlpha *= A;
  // ---- header: badge / logo + name
  const hk = an === 'none' ? 1 : ease(seg(k, 0, 0.25));
  ctx.save(); ctx.globalAlpha *= hk; ctx.translate(-(1 - hk) * 40 * u, 0);
  const bx = x0 + 46 * u, by = y0 + 50 * u, br = 46 * u;
  const logo = ready(s.logo, o);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 20 * u;
  if (logo) { const k2 = Math.min((br * 2.1) / logo.w, (br * 2.1) / logo.h); ctx.drawImage(logo.bmp, bx - (logo.w * k2) / 2, by - (logo.h * k2) / 2, logo.w * k2, logo.h * k2); }
  else {
    const g = ctx.createLinearGradient(bx - br, by - br, bx + br, by + br); g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(bx, by - br * 0.25, br * 0.95, Math.PI * 1.1, Math.PI * 1.9); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2 * u; ctx.stroke();
    const code = String(s.code || '').slice(0, 4).toUpperCase();
    ctx.fillStyle = lum(c1) > 0.6 ? '#111' : '#fff'; ctx.font = `900 ${(code.length > 3 ? 24 : 30) * u}px Inter, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(code, bx, by + 1 * u);
  }
  ctx.restore();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = c1; ctx.font = `800 ${14 * u}px Inter, sans-serif`; ctx.fillText(String(s.kicker || '').toUpperCase(), bx + br + 22 * u, by - 18 * u);
  ctx.fillStyle = ink; ctx.font = `900 ${38 * u}px Inter, sans-serif`; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = look === 'light' ? 0 : 12 * u;
  ctx.fillText(String(s.team || ''), bx + br + 22 * u, by + 20 * u);
  ctx.shadowBlur = 0; ctx.fillStyle = look === 'light' ? 'rgba(15,23,42,.7)' : 'rgba(255,255,255,.78)'; ctx.font = `500 ${16 * u}px Inter, sans-serif`;
  ctx.fillText(String(s.tagline || ''), bx + br + 22 * u, by + 46 * u);
  const lg = ctx.createLinearGradient(bx + br + 22 * u, 0, bx + br + 340 * u, 0); lg.addColorStop(0, c1); lg.addColorStop(1, c2);
  ctx.fillStyle = lg; ctx.fillRect(bx + br + 22 * u, by + 58 * u, 300 * u, 4 * u);
  ctx.restore();
  // ---- player cards
  const cx0 = fr.x + (fr.w - totalW) / 2, cy = y0 + headH;
  rows.forEach((r, i) => {
    const t0 = 0.18 + (i / n) * 0.55, pk = an === 'none' ? 1 : seg(k, t0, t0 + 0.3); if (pk <= 0) return;
    const x = cx0 + i * (cw + gap), y = cy;
    ctx.save();
    const cxm = x + cw / 2, cym = y + ch / 2;
    if (an === 'flip') { const f = ease(pk); ctx.translate(cxm, cym); ctx.scale(Math.max(0.02, Math.abs(Math.cos((1 - f) * Math.PI / 2))) * (f < 0.5 ? 1 : 1), 1); ctx.translate(-cxm, -cym); ctx.globalAlpha *= clamp(f * 2, 0, 1); }
    else if (an === 'rise') { const f = ease(pk); ctx.translate(0, (1 - f) * 120 * u); ctx.globalAlpha *= f; }
    else { const f = back(clamp(pk, 0, 1)); ctx.translate(cxm, cym); ctx.rotate((1 - ease(pk)) * -0.25); ctx.scale(0.6 + 0.4 * f, 0.6 + 0.4 * f); ctx.translate(-cxm, -cym); ctx.translate((1 - ease(pk)) * -260 * u, (1 - ease(pk)) * 80 * u); ctx.globalAlpha *= clamp(pk * 2.5, 0, 1); }
    // card body
    ctx.save(); rr(ctx, x, y, cw, ch, 16 * u); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30 * u; ctx.shadowOffsetY = 12 * u;
    const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
    if (look === 'light') { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#eef2f7'); }
    else if (look === 'solid') { g.addColorStop(0, c1); g.addColorStop(1, c2); }
    else { g.addColorStop(0, 'rgba(30,34,46,.88)'); g.addColorStop(1, 'rgba(10,12,18,.92)'); }
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
    // photo
    const ph = { x: x + 8 * u, y: y + 8 * u, w: cw - 16 * u, h: ch * 0.74 };
    ctx.save(); rr(ctx, ph.x, ph.y, ph.w, ph.h, 11 * u); ctx.clip();
    const pg = ctx.createLinearGradient(0, ph.y, 0, ph.y + ph.h); pg.addColorStop(0, c1); pg.addColorStop(1, c2); ctx.fillStyle = pg; ctx.fillRect(ph.x, ph.y, ph.w, ph.h);
    const im = ready(s['m' + (i + 1)], o);
    if (im) cover(ctx, im, ph.x, ph.y, ph.w, ph.h);
    else { // silhouette
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(ph.x + ph.w / 2, ph.y + ph.h * 0.38, ph.w * 0.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ph.x + ph.w / 2, ph.y + ph.h * 0.95, ph.w * 0.38, ph.h * 0.33, 0, Math.PI, 0); ctx.fill();
    }
    const sh = ctx.createLinearGradient(0, ph.y + ph.h * 0.55, 0, ph.y + ph.h); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = sh; ctx.fillRect(ph.x, ph.y, ph.w, ph.h);
    // gloss sweep
    const sw = ((performance.now?.() ?? 0) * 0 + (o.time || 0) * 0.35 + i * 0.17) % 1.6 - 0.3;
    const gl = ctx.createLinearGradient(ph.x + ph.w * (sw - 0.3), ph.y, ph.x + ph.w * (sw + 0.3), ph.y + ph.h); gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(255,255,255,.16)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(ph.x, ph.y, ph.w, ph.h);
    ctx.restore();
    // colour strip + text
    const st = ctx.createLinearGradient(x, 0, x + cw, 0); st.addColorStop(0, c1); st.addColorStop(1, c2);
    ctx.fillStyle = st; ctx.fillRect(x + 8 * u, ph.y + ph.h + 6 * u, cw - 16 * u, 4 * u);
    const tink = look === 'light' ? '#0f172a' : look === 'solid' && lum(c1) > 0.6 ? '#111' : '#fff';
    ctx.fillStyle = tink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    let fs = 19 * u; ctx.font = `800 ${fs}px Inter, sans-serif`; while (fs > 12 * u && ctx.measureText(r[0]).width > cw - 24 * u) { fs -= 1 * u; ctx.font = `800 ${fs}px Inter, sans-serif`; }
    ctx.fillText(r[0], x + 12 * u, ph.y + ph.h + 34 * u);
    ctx.globalAlpha *= 0.75; ctx.font = `600 ${12.5 * u}px Inter, sans-serif`;
    let role = (r[1] || '').toUpperCase(); while (role.length > 3 && ctx.measureText(role).width > cw - 24 * u) role = role.slice(0, -2);
    ctx.fillText(role, x + 12 * u, ph.y + ph.h + 54 * u);
    ctx.restore();
    ctx.save(); rr(ctx, x + 0.5, y + 0.5, cw - 1, ch - 1, 16 * u); ctx.strokeStyle = look === 'light' ? 'rgba(15,23,42,.1)' : 'rgba(255,255,255,.16)'; ctx.lineWidth = 1.2 * u; ctx.globalAlpha *= clamp(pk * 2, 0, 1); ctx.stroke(); ctx.restore();
  });
  if (s.note) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = `500 ${12 * u}px Inter, sans-serif`; ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 6 * u; ctx.fillText(String(s.note), fr.x + fr.w / 2, cy + ch + 28 * u); }
  ctx.restore();
}
