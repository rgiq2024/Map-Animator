// Cloud copy of the 5 most recently edited projects, kept in the signed-in user's Firebase account (Cloud Firestore),
// so they can be opened from any browser or computer after signing in.
// Layout: users/{uid}/recent/{projectId}            → { name, updatedAt, scenes, aspect, thumb, parts, bytes, savedAt }
//         users/{uid}/recent/{projectId}/parts/{i}  → { d: <piece of the gzipped, base64 project file> }
// A project file (with its pictures and sounds) is gzipped and split into pieces under Firestore's 1 MB document limit.
import { firebaseApp, firebaseUser } from './auth.js';
import { getProject, putProjectRaw, projectFileJSON, importProjectMedia, listProjects } from './store.js';

export const CLOUD_KEEP = 5;
const PART = 700000; // characters per piece (base64 is ASCII, so bytes = characters)
const QUIET_MS = 15000; // upload after this long without further saves
const MIN_GAP_MS = 90000; // and at most this often per project while editing
const MAX_BYTES = 60e6; // larger projects are skipped (Firestore is not a file store)

let dbP = null;
let status = { state: 'off', msg: '' };
const listeners = new Set();
const setStatus = (state, msg = '') => { status = { state, msg }; for (const f of listeners) { try { f(status); } catch { /* */ } } };
export const cloudStatus = () => status;
export const onCloudStatus = (f) => { listeners.add(f); return () => listeners.delete(f); };

async function cloud() {
  const app = await firebaseApp();
  const user = firebaseUser();
  if (!app || !user) return null;
  if (!dbP) {
    dbP = (async () => {
      if (!app.firestore) {
        await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'; s.onload = res; s.onerror = () => rej(new Error('Could not load the cloud library')); document.head.appendChild(s); });
      }
      const db = app.firestore();
      // long polling instead of the streaming channel: works behind proxies, antivirus and ad blockers that cut streams
      try { db.settings({ experimentalForceLongPolling: true, merge: true }); } catch { /* settings already applied */ }
      return db;
    })();
    dbP.catch(() => { dbP = null; });
  }
  const db = await dbP;
  return { db, col: db.collection('users').doc(user.uid).collection('recent') };
}
/** True when cloud saving can work (Firebase sign-in mode with a signed-in user). */
export async function cloudAvailable() { try { return !!(await firebaseApp()) && !!firebaseUser(); } catch { return false; } }

/** A plain-language reason for a cloud error. */
export function cloudError(e) {
  const m = String(e?.message || e);
  if (/permission|insufficient/i.test(m)) return 'Cloud saving is not allowed yet — publish the Firestore rules (see README)';
  if (/offline|unavailable|deadline|could not reach/i.test(m)) return 'Cloud not reachable — check that the Firestore database has been created in the Firebase console, and that your network or ad blocker allows firestore.googleapis.com';
  if (/not.?found|does not exist/i.test(m)) return 'The Firestore database has not been created yet (Firebase console → Firestore Database → Create database)';
  return m;
}

// ---------------------------------------------------------------- packing
async function gzipB64(text) {
  const cs = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = new Uint8Array(await new Response(cs).arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
async function gunzipB64(b64) {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const ds = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(ds).text();
}
const smallThumb = (t) => (typeof t === 'string' && t.length < 120000 ? t : '');

// ---------------------------------------------------------------- upload
const lastPushed = new Map(); // id → updatedAt pushed
const lastPushAt = new Map(); // id → time of the last upload
const timers = new Map();
let busy = Promise.resolve();

/** Upload one project now (and keep only the newest five in the cloud). */
export async function cloudPush(id, { force = false } = {}) {
  const job = busy.then(() => pushNow(id, force));
  busy = job.catch(() => {});
  return job;
}
async function pushNow(id, force) {
  const c = await cloud().catch((e) => { setStatus('error', e.message); return null; });
  if (!c) return false;
  const p = await getProject(id);
  if (!p) return false;
  if (!force && lastPushed.get(id) === p.updatedAt) return true;
  // only the newest five go up: skip a project that is older than all five already in the cloud
  const top = (await listProjects()).slice(0, CLOUD_KEEP).map((x) => x.id);
  if (!force && !top.includes(id)) return false;
  setStatus('saving', p.name);
  try {
    const data = await gzipB64(await projectFileJSON(p));
    if (data.length > MAX_BYTES) { setStatus('error', `“${p.name}” is too large for the cloud copy (${(data.length / 1e6).toFixed(0)} MB)`); return false; }
    const n = Math.ceil(data.length / PART);
    const doc = c.col.doc(id);
    const old = await doc.get();
    const oldParts = old.exists ? +old.data().parts || 0 : 0;
    // pieces first, then the summary (so a half-finished upload is never listed as complete)
    for (let i = 0; i < n; i++) await doc.collection('parts').doc(String(i)).set({ d: data.slice(i * PART, (i + 1) * PART) });
    for (let i = n; i < oldParts; i++) await doc.collection('parts').doc(String(i)).delete().catch(() => {});
    await doc.set({ name: p.name || 'Untitled', updatedAt: +p.updatedAt || Date.now(), savedAt: Date.now(), scenes: (p.scenes || []).length, aspect: p.aspect || '16:9', thumb: smallThumb(p.thumb), parts: n, bytes: data.length });
    lastPushed.set(id, p.updatedAt);
    lastPushAt.set(id, Date.now());
    await trim(c);
    setStatus('saved', p.name);
    return true;
  } catch (e) {
    console.warn('cloud save', e);
    setStatus('error', cloudError(e));
    if (/offline|unavailable|network|deadline/i.test(e.message)) setTimeout(() => cloudSchedule(id), 60000); // try again in a minute
    return false;
  }
}
async function trim(c) {
  const snap = await c.col.orderBy('updatedAt', 'desc').get();
  const extra = snap.docs.slice(CLOUD_KEEP);
  for (const d of extra) await removeDoc(d.ref);
}
async function removeDoc(ref) {
  const parts = await ref.collection('parts').get();
  for (const x of parts.docs) await x.ref.delete().catch(() => {});
  await ref.delete();
}
/** Called after every local save: upload once editing pauses (and at most every 90 s). */
export function cloudSchedule(id) {
  if (!id || status.state === 'off-user') return;
  clearTimeout(timers.get(id));
  const since = Date.now() - (lastPushAt.get(id) || 0);
  const wait = Math.max(QUIET_MS, MIN_GAP_MS - since);
  timers.set(id, setTimeout(() => { timers.delete(id); cloudPush(id).catch(() => {}); }, Math.min(wait, MIN_GAP_MS)));
}
/** Upload everything waiting now (leaving the editor, hiding the tab). */
export function cloudFlush() {
  for (const [id, t] of timers) { clearTimeout(t); timers.delete(id); cloudPush(id).catch(() => {}); }
}

// ---------------------------------------------------------------- list / download
export async function cloudList() {
  const c = await cloud();
  if (!c) return null;
  const snap = await c.col.orderBy('updatedAt', 'desc').limit(CLOUD_KEEP).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
/** Bring a cloud project into this browser (replacing an older local copy) and return its id. */
export async function cloudOpen(id) {
  const c = await cloud();
  if (!c) throw new Error('Sign in to open cloud projects');
  const doc = await c.col.doc(id).get();
  if (!doc.exists) throw new Error('That project is not in your cloud copies');
  const meta = doc.data();
  const local = await getProject(id);
  if (local && +local.updatedAt >= +meta.updatedAt) return id; // this browser already has it, same or newer
  let data = '';
  for (let i = 0; i < meta.parts; i++) {
    const part = await c.col.doc(id).collection('parts').doc(String(i)).get();
    if (!part.exists) throw new Error('The cloud copy is incomplete — save it again from the other computer');
    data += part.data().d;
  }
  const p = JSON.parse(await gunzipB64(data));
  await importProjectMedia(p);
  p.id = id;
  p.updatedAt = +meta.updatedAt; // keep the cloud time, so opening it doesn't count as an edit
  await putProjectRaw(p);
  lastPushed.set(id, p.updatedAt);
  return id;
}
export async function cloudDelete(id) {
  const c = await cloud();
  if (!c) return;
  await removeDoc(c.col.doc(id));
}

// ---------------------------------------------------------------- wiring
window.addEventListener('ma:saved', (e) => cloudSchedule(e.detail));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') cloudFlush(); });
window.addEventListener('pagehide', () => cloudFlush());
