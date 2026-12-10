// Router between the home page (#/) and the editor (#/p/<project id>).
import { defaultBrand } from './branding.js';
import { defaultSound } from './sfx.js';
import { createEditor, toast } from './editor.js';
import { startRangeValues } from './rangevals.js';
import { createHome } from './home.js';
import { getProject, newProject, saveProject } from './store.js';
import { openAutoVideo } from './autostory.js';
import { openNewsDesk, initDailyCard } from './newsdesk.js';
import { cloudOpen, cloudFlush } from './cloud.js';

const $ = (s) => document.querySelector(s);
let pendingOpts = {};

const editor = createEditor();
try { startRangeValues(); } catch (e) { console.warn(e); }
const home = createHome({
  open(id, opts = {}) {
    pendingOpts = opts;
    location.hash = `#/p/${id}`;
  },
});

async function route() {
  const m = location.hash.match(/^#\/p\/([\w-]+)/);
  if (m) {
    let p = await getProject(m[1]);
    // not in this browser: try the cloud copies (the last 5 projects of this account)
    if (!p) { try { await cloudOpen(m[1]); p = await getProject(m[1]); } catch { /* not in the cloud either */ } }
    if (!p) { toast('That project is not in this browser or in your cloud copies'); location.hash = '#/'; return; }
    home.hide();
    $('#editor').hidden = false;
    document.title = `${p.name} — GIS One Map Animator`;
    const opts = pendingOpts;
    pendingOpts = {};
    await editor.open(p, opts);
  } else {
    if (!$('#editor').hidden) { editor.close(); setTimeout(cloudFlush, 300); }
    $('#editor').hidden = true;
    home.show();
  }
}
window.addEventListener('hashchange', route);
route();

// Generic modal open/close
document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-modal]');
  if (opener) document.getElementById(opener.dataset.modal)?.showModal();
  if (e.target.closest('[data-close]')) e.target.closest('dialog')?.close();
  if (e.target.tagName === 'DIALOG' && e.target.id !== 'render-modal') e.target.close();
});

// Auto video: build a whole project from one sentence
function autoVideo() {
  openAutoVideo({
    aspect: 16 / 9,
    onCreate: async (story) => {
      const p = newProject(story.name);
      p.scenes = story.scenes;
      if (story.brand) p.brand = { ...defaultBrand(), ...story.brand };
      if (story.sound) p.sound = { ...defaultSound(), ...story.sound };
      await saveProject(p);
      pendingOpts = { step: 'export' };
      location.hash = `#/p/${p.id}`;
      setTimeout(() => toast('Your video is ready — press ▶ to preview, then Render video. Every scene and layer can be edited.', 6000), 1200);
    },
  });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-autovideo]')) autoVideo(); });

// News desk: today's disasters and incidents → a whole news video
async function storyToProject(story, note) {
  const p = newProject(story.name);
  p.scenes = story.scenes;
  if (story.brand) p.brand = { ...defaultBrand(), ...story.brand };
  if (story.sound) p.sound = { ...defaultSound(), ...story.sound };
  await saveProject(p);
  pendingOpts = { step: 'export' };
  location.hash = `#/p/${p.id}`;
  setTimeout(() => toast(note, 7000), 1200);
}
// Site watch: a port / air base from orbit — monthly passes, counts, video
async function siteWatch() {
  const [{ openSiteWatch }, briefing, autostory, scene] = await Promise.all([import('./sitewatch.js'), import('./briefing.js'), import('./autostory.js'), import('./scene.js')]);
  openSiteWatch({ helpers: { briefing, autostory, scene }, onCreate: (story) => storyToProject(story, 'Site watch video ready — press ▶ to preview. Edit the headline, event marker and counts in the Site watch layers.') });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-sitewatch]')) siteWatch(); });
function newsDesk(preset = null, auto = null) {
  openNewsDesk({ aspect: 16 / 9, preset, auto, onCreate: (story) => storyToProject(story, 'News video ready — press ▶ to preview. Check the facts against the sources, then Render video.') });
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-newsdesk]')) newsDesk(); const a = e.target.closest('[data-autonews]'); if (a) newsDesk(null, a.dataset.autonews); });
initDailyCard(document.getElementById('nd-daily'), (id) => newsDesk(id));

window.mapAnimator = { editor, autoVideo, newsDesk };
