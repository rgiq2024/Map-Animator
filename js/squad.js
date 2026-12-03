// Team squad cards: a team header (your logo, or a round badge with the short name in the team colours)
// and up to 6 glossy player cards with photo, name and role that deal in one by one — for any sport.
import { imageFor } from './geoimage.js';
import { putMedia } from './store.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const seg = (t, a, b) => clamp((t - a) / Math.max(1e-6, b - a), 0, 1);
const ease = (t) => 1 - (1 - t) ** 3;
const back = (t) => { const c = 1.5; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

export const SQ_KINDS = { squadcards: { name: 'Team squad cards', icon: '🏏', geom: null, desc: 'A team header with logo (or a badge in the team colours) and up to 6 player cards with photo, name and role that deal in one by one — IPL, football, any team sport' } };
export const SQ_ANIMS = { squadcards: { deal: 'Cards deal in one by one', flip: 'Cards flip over', rise: 'Cards rise up', logo: 'Full-screen logo reveal (team intro)', none: 'Already there' } };
export const SQ_DEFAULTS = {
  squadcards: {
    team: 'Chennai Super Kings', code: 'CSK', tagline: 'Captain: Ruturaj Gaikwad · Home: M. A. Chidambaram Stadium, Chennai',
    kicker: 'IPL 2027 · SQUAD', color1: '#f9cd05', color2: '#1b4fa0', logo: '',
    players: 'Ruturaj Gaikwad | Captain · batter\nSanju Samson | Wicket-keeper batter\nShivam Dube | All-rounder\nNoor Ahmad | Spin bowler',
    m1: '', m2: '', m3: '', m4: '', m5: '', m6: '', look: 'glass', note: '', size: 1, posY: 0.55, titles: '',
  },
};
export const SQ_DUR = { squadcards: 7 };
export const SQ_FORMS = {
  squadcards: [
    ['', 'Players: one per line, “Name | role”. Then pick a photo for each player below (same order). Use only pictures you have the right to use.', 'note'],
    ['style.kicker', 'Small heading', 'text'], ['style.team', 'Team name', 'text'], ['style.code', 'Short name for the badge (e.g. CSK)', 'text'],
    ['style.tagline', 'Line under the team name', 'text'], ['style.logo', 'Team logo (optional — else a badge)', 'image'],
    ['style.color1', 'Team colour 1', 'color'], ['style.color2', 'Team colour 2', 'color'],
    ['style.titles', 'Titles line on the logo screen (e.g. Champions 2010 · 2011 · 2018)', 'text', null, (L) => L.anim === 'logo'],
    ['style.players', 'Players (Name | role, one per line)', 'textarea', null, (L) => L.anim !== 'logo'],
    ['', 'Pick several pictures at once: each goes to the player whose name is in the file name (e.g. virat-kohli.jpg).', 'note', null, (L) => L.anim !== 'logo'],
    ['', '📁 Add player photos by file name', 'gvaction', 'sqPhotos', (L) => L.anim !== 'logo'],
    ['style.m1', 'Photo · player 1', 'image'], ['style.m2', 'Photo · player 2', 'image'], ['style.m3', 'Photo · player 3', 'image'],
    ['style.m4', 'Photo · player 4', 'image'], ['style.m5', 'Photo · player 5', 'image'], ['style.m6', 'Photo · player 6', 'image'],
    ['style.look', 'Look', 'select', { glass: 'Glossy glass', solid: 'Solid team colour', light: 'Light card' }],
    ['style.size', 'Size', 'range', [0.5, 1.3, 0.01]], ['style.posY', 'Height on screen', 'range', [0.3, 0.75, 0.01]],
    ['style.note', 'Footnote (photo credits / source)', 'text'],
  ],
};
export const SQ_SET = new Set(Object.keys(SQ_KINDS));
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const SQ_ACTIONS = {
  /** pick many photos; each goes to the player whose name appears in its file name */
  sqPhotos: (L) => new Promise((resolve) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
    let done = false; const fin = (m) => { if (!done) { done = true; resolve(m); } };
    inp.addEventListener('cancel', () => fin(''));
    inp.addEventListener('change', async () => {
      const rows = String(L.style.players || '').split('\n').map((l) => l.split('|')[0].trim()).filter(Boolean).slice(0, 6);
      let n = 0; const miss = [];
      for (const f of inp.files) {
        const fn = norm(f.name); let best = -1, score = 0;
        rows.forEach((name, i) => { const parts = norm(name).split(' ').filter((w) => w.length > 1); const hit = parts.filter((w) => fn.includes(w)).length / Math.max(1, parts.length); if (hit > score) { score = hit; best = i; } });
        if (best >= 0 && score >= 0.5) { const id = 'sq_' + Math.random().toString(36).slice(2, 10); await putMedia(id, f); L.style['m' + (best + 1)] = id; n++; } else miss.push(f.name);
      }
      fin(`${n} photo${n === 1 ? '' : 's'} added${miss.length ? ` · not matched: ${miss.slice(0, 3).join(', ')}${miss.length > 3 ? '…' : ''}` : ''}`);
    });
    inp.click();
  }),
};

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
  if (an === 'logo') return drawLogoIntro(ctx, s, fr, tau, D, A, c1, c2, o);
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

/** full-screen team intro: team-colour background with light rays, the logo (or badge) bursts in, then name and titles */
function drawLogoIntro(ctx, s, fr, tau, D, A, c1, c2, o) {
  const u = fr.w / 1920, t = clamp(tau, 0, D);
  const inA = ease(seg(t, 0, 0.45)), outA = 1;   // stays up to the end: the scene change takes it away
  ctx.save(); ctx.globalAlpha *= A * inA * outA;
  ctx.beginPath(); ctx.rect(fr.x, fr.y, fr.w, fr.h); ctx.clip();
  // background: diagonal team-colour gradient
  const g = ctx.createLinearGradient(fr.x, fr.y, fr.x + fr.w, fr.y + fr.h); g.addColorStop(0, c1); g.addColorStop(0.62, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.fillRect(fr.x, fr.y, fr.w, fr.h);
  const cx = fr.x + fr.w * 0.5, cy = fr.y + fr.h * 0.44;
  // rotating light rays
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.12);
  for (let i = 0; i < 18; i++) { ctx.rotate((Math.PI * 2) / 18); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(fr.w, -60 * u); ctx.lineTo(fr.w, 60 * u); ctx.closePath(); ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.05)'; ctx.fill(); }
  ctx.restore();
  // big diagonal sweeps in colour 2 (like a team banner)
  ctx.save(); ctx.globalAlpha *= 0.9;
  for (let i = 0; i < 4; i++) {
    const p = ease(seg(t, 0.1 + i * 0.08, 0.9 + i * 0.08)), x = fr.x + fr.w * (0.78 + i * 0.07) - (1 - p) * 400 * u;
    ctx.beginPath(); ctx.moveTo(x, fr.y + fr.h); ctx.lineTo(x + 70 * u, fr.y + fr.h); ctx.lineTo(x + 360 * u, fr.y); ctx.lineTo(x + 300 * u, fr.y); ctx.closePath(); ctx.fillStyle = c2; ctx.globalAlpha = A * inA * outA * 0.55 * p; ctx.fill();
  }
  ctx.restore();
  // glow
  const gl = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr.h * 0.5); gl.addColorStop(0, 'rgba(255,255,255,.55)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl; ctx.globalAlpha *= ease(seg(t, 0.3, 1.1)); ctx.fillRect(fr.x, fr.y, fr.w, fr.h); ctx.globalAlpha = A * inA * outA;
  // logo / badge burst
  const pk = seg(t, 0.35, 1.25), sc = pk <= 0 ? 0 : back(pk) * (1 + 0.04 * Math.sin(t * 2));
  if (sc > 0) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.rotate((1 - ease(pk)) * -0.5);
    const R = fr.h * 0.26, logo = ready(s.logo, o);
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 50 * u; ctx.shadowOffsetY = 18 * u;
    if (logo) { const k2 = Math.min((R * 2.3) / logo.w, (R * 2.3) / logo.h); ctx.drawImage(logo.bmp, (-logo.w * k2) / 2, (-logo.h * k2) / 2, logo.w * k2, logo.h * k2); }
    else {
      const bg = ctx.createLinearGradient(-R, -R, R, R); bg.addColorStop(0, c2); bg.addColorStop(1, c1);
      ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = bg; ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.lineWidth = 10 * u; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, R * 0.86, 0, 7); ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke();
      const code = String(s.code || '').slice(0, 4).toUpperCase();
      ctx.fillStyle = lum(c2) > 0.6 ? '#111' : '#fff'; ctx.font = `900 ${(code.length > 3 ? 120 : 150) * u}px Inter, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(code, 0, 6 * u);
    }
    // shine across the logo
    const sh = seg(t, 1.2, 2.0);
    if (sh > 0 && sh < 1) { ctx.globalCompositeOperation = 'source-atop'; const sx = -R * 1.4 + sh * R * 2.8; const lg = ctx.createLinearGradient(sx - 60 * u, 0, sx + 60 * u, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,.7)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = lg; ctx.fillRect(-R * 1.3, -R * 1.3, R * 2.6, R * 2.6); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore();
  }
  // name + titles
  const tk = ease(seg(t, 1.0, 1.6)), dark = lum(c1) > 0.6;
  ctx.globalAlpha *= tk; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = dark ? '#0b1b3a' : '#fff'; ctx.font = `900 ${86 * u}px Inter, sans-serif`; ctx.shadowColor = dark ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.35)'; ctx.shadowBlur = 16 * u;
  ctx.fillText(String(s.team || ''), cx, fr.y + fr.h * 0.83 + (1 - tk) * 40 * u);
  ctx.shadowBlur = 0;
  if (s.kicker) { ctx.font = `800 ${24 * u}px Inter, sans-serif`; ctx.fillStyle = dark ? 'rgba(11,27,58,.75)' : 'rgba(255,255,255,.8)'; ctx.fillText(String(s.kicker).toUpperCase(), cx, fr.y + fr.h * 0.735); }
  if (s.titles) { ctx.font = `700 ${28 * u}px Inter, sans-serif`; ctx.fillStyle = dark ? '#0b1b3a' : '#fff'; ctx.fillText(`🏆  ${s.titles}`, cx, fr.y + fr.h * 0.9 + (1 - tk) * 30 * u); }
  ctx.restore();
}
