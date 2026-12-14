'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, clipboard, globalShortcut, protocol, net, nativeImage, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const crypto = require('crypto');

if (process.env.DH_USERDATA) app.setPath('userData', process.env.DH_USERDATA);

protocol.registerSchemesAsPrivileged([
  { scheme: 'dhmedia', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

const ROOT = __dirname;
const USER = () => app.getPath('userData');
const LIB_FILE = () => path.join(USER(), 'library.json');
const CFG_FILE = () => path.join(USER(), 'config.json');
const MEDIA_DIR = () => path.join(USER(), 'media');
const BUILTIN_MEDIA_DIR = () => path.join(USER(), 'media-builtin');
const MEDIA_EXT = ['.gif', '.png', '.jpg', '.jpeg', '.webp', '.mp4', '.webm'];
const DEFAULT_CFG = {
  hotkey: 'Control+Alt+D', layout: 'compact', pinMini: true, pinCompact: true, pinGrand: false, opacity: 1, zoom: 1, mode: 'hard',
  boundsMini: null, boundsCompact: null, boundsGrand: null, last: null,
};
const LAYOUTS = {
  mini: { min: [280, 46], max: [4000, 46], def: [560, 46] },
  compact: { min: [340, 420], def: [380, 640] },
  grand: { min: [560, 420], def: [1100, 780] },
};
const boundsKey = (l) => ({ mini: 'boundsMini', compact: 'boundsCompact', grand: 'boundsGrand' }[l]);
const pinKey = (l) => ({ mini: 'pinMini', compact: 'pinCompact', grand: 'pinGrand' }[l]);

let win = null;
let cfg = { ...DEFAULT_CFG };
let hotkeyOk = false;
let activeContent = null;   // built-in content in use: the bundled one, or a newer one downloaded from GitHub
let updater = null;         // electron-updater (installed app only)
let updateReady = null;     // version downloaded and waiting to be installed

/* Online content: the app reads the latest mechanics and GIFs from the GitHub repo.
   DH_CONTENT_BASE only works in development (tests). */
const CONTENT_BASE = (!app.isPackaged && process.env.DH_CONTENT_BASE) || 'https://raw.githubusercontent.com/AndreyPividori/dungeon-helper/main/src/';
const CONTENT_FILE = () => path.join(USER(), 'content', 'builtin.json');

/* ---------- files ---------- */
function readJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}
function writeJSON(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  fs.renameSync(tmp, file);
}
const clone = (o) => JSON.parse(JSON.stringify(o));
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
function verCmp(a, b) {
  const pa = String(a || '0').split('.').map((x) => parseInt(x, 10) || 0), pb = String(b || '0').split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1;
  return 0;
}
const bundledData = () => readJSON(path.join(ROOT, 'data', 'builtin.json'));
const builtinData = () => activeContent || bundledData();
function validContent(c) {
  if (!c || typeof c.version !== 'number' || !Array.isArray(c.dungeons) || !c.files || typeof c.files !== 'object') return false;
  if (!c.dungeons.every((d) => d && typeof d.id === 'string' && typeof d.name === 'string' && Array.isArray(d.bosses))) return false;
  return Object.entries(c.files).every(([n, h]) => cleanName(n) === n && /^[a-f0-9]{64}$/.test(String(h)));
}
const fileHash = (p) => { try { return sha256(fs.readFileSync(p)); } catch (e) { return null; } };
function contentReady(c) { return Object.entries(c.files || {}).every(([n, h]) => fileHash(path.join(BUILTIN_MEDIA_DIR(), n)) === h); }
function pickContent() {
  const bundled = bundledData();
  const dl = readJSON(CONTENT_FILE());
  if (dl && validContent(dl) && dl.version > bundled.version && verCmp(app.getVersion(), dl.minApp) >= 0 && contentReady(dl)) return dl;
  return bundled;
}

function cleanName(name) {
  const base = path.basename(String(name || ''));
  const ext = path.extname(base).toLowerCase();
  if (!MEDIA_EXT.includes(ext)) return null;
  const stem = base.slice(0, -ext.length).normalize('NFC').replace(/[^\p{L}\p{N}._ -]+/gu, '-').replace(/^[.\s-]+|[.\s]+$/g, '').slice(0, 80);
  return (stem || 'media') + ext;
}
function mediaPath(name) {
  const n = cleanName(name);
  if (!n || n !== path.basename(String(name))) return null;
  for (const dir of [MEDIA_DIR(), BUILTIN_MEDIA_DIR()]) {
    const p = path.join(dir, n);
    if (fs.existsSync(p)) return p;
  }
  return null;
}
function syncBuiltinMedia() {
  const src = path.join(ROOT, 'media');
  fs.mkdirSync(BUILTIN_MEDIA_DIR(), { recursive: true });
  fs.mkdirSync(MEDIA_DIR(), { recursive: true });
  const want = (activeContent && activeContent.files) || {};
  for (const f of fs.readdirSync(src)) {
    const s = path.join(src, f), d = path.join(BUILTIN_MEDIA_DIR(), f);
    try {
      const buf = fs.readFileSync(s), h = sha256(buf);
      if (want[f] && want[f] !== h) continue; // the downloaded content has a newer version of this GIF: keep it
      if (fileHash(d) !== h) fs.writeFileSync(d, buf);
    } catch (e) { /* keep going: a missing GIF only hides that picture */ }
  }
}

/* ---------- updates ---------- */
let contentBusy = false;
async function updateContent() {
  if (contentBusy) return false;
  contentBusy = true;
  try {
    const res = await net.fetch(CONTENT_BASE + 'data/builtin.json', { cache: 'no-store' });
    if (!res.ok) return false;
    const text = await res.text();
    if (text.length > 2e6) return false;
    const remote = JSON.parse(text);
    if (!validContent(remote) || remote.version <= builtinData().version || verCmp(app.getVersion(), remote.minApp) < 0) return false;
    fs.mkdirSync(BUILTIN_MEDIA_DIR(), { recursive: true });
    for (const [name, hash] of Object.entries(remote.files)) {
      const dest = path.join(BUILTIN_MEDIA_DIR(), name);
      if (fileHash(dest) === hash) continue;
      let buf = null;
      try { const b = fs.readFileSync(path.join(ROOT, 'media', name)); if (sha256(b) === hash) buf = b; } catch (e) { /* not bundled */ }
      if (!buf) {
        const r = await net.fetch(CONTENT_BASE + 'media/' + encodeURIComponent(name), { cache: 'no-store' });
        if (!r.ok) return false;
        buf = Buffer.from(await r.arrayBuffer());
        if (buf.length > 30 * 1024 * 1024 || sha256(buf) !== hash) return false;
      }
      fs.writeFileSync(dest + '.part', buf);
      fs.renameSync(dest + '.part', dest);
    }
    writeJSON(CONTENT_FILE(), remote);
    activeContent = remote;
    const library = loadLibrary();
    if (win) win.webContents.send('content-updated', { library, contentVersion: remote.version, builtinIds: remote.dungeons.map((d) => d.id), builtinNames: remote.dungeons.map((d) => d.name) });
    return true;
  } catch (e) {
    return false; // offline or unreadable content: keep what we have
  } finally {
    contentBusy = false;
  }
}
function setupAppUpdates() {
  if (!app.isPackaged || process.env.DH_NO_UPDATE) return;
  try { ({ autoUpdater: updater } = require('electron-updater')); } catch (e) { updater = null; return; }
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.logger = null;
  updater.on('update-downloaded', (info) => {
    updateReady = info.version;
    if (win) win.webContents.send('update-ready', { version: info.version });
  });
  updater.on('error', () => { /* offline: try again later */ });
  const check = () => updater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000);
  setInterval(check, 3 * 3600 * 1000);
}
/* store a media buffer under the user's media folder; reuse an identical file, never overwrite a different one */
function storeMedia(buf, wanted) {
  let name = cleanName(wanted);
  if (!name) return null;
  const ext = path.extname(name), stem = name.slice(0, -ext.length);
  for (let i = 1; i < 500; i++) {
    const cand = i === 1 ? name : `${stem}-${i}${ext}`;
    const existing = mediaPath(cand);
    if (existing) {
      try { if (fs.readFileSync(existing).equals(buf)) return cand; } catch (e) { /* fall through */ }
      continue;
    }
    fs.writeFileSync(path.join(MEDIA_DIR(), cand), buf);
    return cand;
  }
  return null;
}

/* ---------- library ---------- */
function emptyLib() { return { schema: 1, builtinVersion: 0, deletedBuiltins: [], dungeons: [] }; }
function loadLibrary() {
  const b = builtinData();
  let lib = readJSON(LIB_FILE());
  if (!lib || !Array.isArray(lib.dungeons)) lib = emptyLib();
  if (!Array.isArray(lib.deletedBuiltins)) lib.deletedBuiltins = [];
  if (b && (lib.builtinVersion || 0) < b.version) {
    const ids = b.dungeons.map((d) => d.id);
    lib.dungeons = lib.dungeons.filter((d) => !d.builtin || d.modified || ids.includes(d.id));
    b.dungeons.forEach((bd, idx) => {
      const i = lib.dungeons.findIndex((d) => d.id === bd.id);
      if (i >= 0) { if (!lib.dungeons[i].modified) lib.dungeons[i] = clone(bd); }
      else if (!lib.deletedBuiltins.includes(bd.id)) lib.dungeons.splice(Math.min(idx, lib.dungeons.length), 0, clone(bd));
    });
    lib.builtinVersion = b.version;
    writeJSON(LIB_FILE(), lib);
  }
  return lib;
}
function resetBuiltins() {
  const b = builtinData();
  const lib = loadLibrary();
  lib.deletedBuiltins = [];
  b.dungeons.forEach((bd, idx) => {
    const i = lib.dungeons.findIndex((d) => d.id === bd.id);
    if (i >= 0) lib.dungeons[i] = clone(bd);
    else lib.dungeons.splice(Math.min(idx, lib.dungeons.length), 0, clone(bd));
  });
  lib.builtinVersion = b.version;
  writeJSON(LIB_FILE(), lib);
  return lib;
}

/* ---------- config ---------- */
function loadCfg() {
  const raw = readJSON(CFG_FILE()) || {};
  cfg = { ...DEFAULT_CFG, ...raw };
  // V1 settings: one window size and one pin
  if (raw.bounds && !raw.boundsGrand) cfg.boundsGrand = raw.bounds;
  if ('alwaysOnTop' in raw && !('pinGrand' in raw)) cfg.pinGrand = !!raw.alwaysOnTop;
  delete cfg.bounds; delete cfg.alwaysOnTop;
  if (!LAYOUTS[cfg.layout]) cfg.layout = 'compact';
}
const pinned = () => !!cfg[pinKey(cfg.layout)];
const cfgOut = () => ({
  ...cfg, boundsMini: undefined, boundsCompact: undefined, boundsGrand: undefined,
  pinned: pinned(), pins: { mini: !!cfg.pinMini, compact: !!cfg.pinCompact, grand: !!cfg.pinGrand },
});
let cfgTimer = null;
function saveCfg(now) {
  clearTimeout(cfgTimer);
  const go = () => { try { writeJSON(CFG_FILE(), cfg); } catch (e) { /* ignore */ } };
  if (now) go(); else cfgTimer = setTimeout(go, 400);
}
function registerHotkey(acc) {
  globalShortcut.unregisterAll();
  hotkeyOk = false;
  if (!acc) return false;
  try { hotkeyOk = globalShortcut.register(acc, toggleWindow); } catch (e) { hotkeyOk = false; }
  return hotkeyOk;
}
function toggleWindow() {
  if (!win) return;
  if (win.isVisible() && !win.isMinimized() && win.isFocused()) win.hide();
  else showWindow();
}
function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}
function applyWindowCfg() {
  if (!win) return;
  win.setAlwaysOnTop(pinned(), 'screen-saver');
  win.setOpacity(Math.min(1, Math.max(0.35, Number(cfg.opacity) || 1)));
  win.webContents.setZoomFactor(Math.min(1.5, Math.max(0.75, Number(cfg.zoom) || 1)));
}
function boundsOnScreen(b) {
  if (!b) return null;
  const ok = screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return b.x < a.x + a.width - 60 && b.x + b.width > a.x + 60 && b.y >= a.y - 10 && b.y < a.y + a.height - 40;
  });
  return ok ? b : null;
}

/* ---------- window ---------- */
function layoutBounds(layout) {
  const saved = boundsOnScreen(cfg[boundsKey(layout)]);
  if (saved) return layout === 'mini' ? { ...saved, height: LAYOUTS.mini.def[1] } : saved;
  const cur = win && !win.isMinimized() ? win.getBounds() : null;
  const disp = cur ? screen.getDisplayMatching(cur) : screen.getPrimaryDisplay();
  const a = disp.workArea, [w, h] = LAYOUTS[layout].def;
  const W = Math.min(w, a.width), H = Math.min(h, a.height);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  if (layout === 'grand') return { x: Math.round(a.x + (a.width - W) / 2), y: Math.round(a.y + (a.height - H) / 2), width: W, height: H };
  // mini and compact open next to where the window already is, right edges aligned
  if (cur) return { x: clamp(cur.x + cur.width - W, a.x, a.x + a.width - W), y: clamp(cur.y, a.y, a.y + a.height - H), width: W, height: H };
  return { x: a.x + a.width - W - 24, y: a.y + Math.min(90, Math.max(0, a.height - H)), width: W, height: H };
}
function applyConstraints(layout) {
  const L = LAYOUTS[layout];
  win.setMinimumSize(...L.min);
  win.setMaximumSize(...(L.max || [0, 0]));
  win.setMaximizable(layout === 'grand');
}
let switching = false;
function setLayout(layout) {
  if (!win || !LAYOUTS[layout] || layout === cfg.layout) return;
  switching = true;
  if (win.isMaximized()) win.unmaximize();
  if (!win.isMinimized()) cfg[boundsKey(cfg.layout)] = win.getBounds();
  const target = layoutBounds(layout);
  cfg.layout = layout;
  win.setMinimumSize(1, 1);
  win.setMaximumSize(0, 0);
  win.setBounds(target);
  applyConstraints(layout);
  applyWindowCfg();
  saveCfg();
  setTimeout(() => { switching = false; }, 400);
}
function createWindow() {
  const b = layoutBounds(cfg.layout);
  const [minW, minH] = LAYOUTS[cfg.layout].min;
  win = new BrowserWindow({
    width: b.width, height: b.height, x: b.x, y: b.y,
    minWidth: minW, minHeight: minH,
    frame: false, show: false,
    backgroundColor: '#120d16',
    title: 'Dungeon Helper',
    icon: path.join(ROOT, 'icon.png'),
    webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  win.removeMenu();
  applyConstraints(cfg.layout);
  win.loadFile(path.join(ROOT, 'renderer', 'index.html'));
  win.once('ready-to-show', () => { applyWindowCfg(); win.show(); });
  win.webContents.on('did-finish-load', applyWindowCfg);
  const remember = () => { if (win && !switching && !win.isMinimized() && !win.isMaximized()) { cfg[boundsKey(cfg.layout)] = win.getBounds(); saveCfg(); } };
  win.on('resize', remember);
  win.on('move', remember);
  win.on('maximize', () => win.webContents.send('win-state', { maximized: true }));
  win.on('unmaximize', () => win.webContents.send('win-state', { maximized: false }));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
}

/* ---------- IPC ---------- */
function ipc() {
  ipcMain.handle('init', () => ({
    library: loadLibrary(),
    builtinIds: (builtinData()?.dungeons || []).map((d) => d.id),
    builtinNames: (builtinData()?.dungeons || []).map((d) => d.name),
    contentVersion: builtinData()?.version || 0,
    updateReady,
    cfg: cfgOut(),
    hotkeyOk,
    version: app.getVersion(),
  }));
  ipcMain.handle('lib:save', (_e, lib) => {
    if (!lib || !Array.isArray(lib.dungeons)) return false;
    writeJSON(LIB_FILE(), lib);
    return true;
  });
  ipcMain.handle('lib:reset-builtins', () => resetBuiltins());
  ipcMain.handle('cfg:set', (_e, patch) => {
    const p = patch || {};
    for (const k of ['opacity', 'zoom', 'mode', 'last']) if (k in p) cfg[k] = p[k];
    if ('pin' in p) cfg[pinKey(cfg.layout)] = !!p.pin;
    if (p.pinFor && LAYOUTS[p.pinFor.layout]) cfg[pinKey(p.pinFor.layout)] = !!p.pinFor.value;
    if ('hotkey' in p) { cfg.hotkey = p.hotkey; registerHotkey(cfg.hotkey); }
    applyWindowCfg();
    saveCfg();
    return { cfg: cfgOut(), hotkeyOk };
  });
  ipcMain.handle('hotkey:pause', (_e, paused) => {
    if (paused) globalShortcut.unregisterAll(); else registerHotkey(cfg.hotkey);
    return hotkeyOk;
  });
  ipcMain.handle('media:pick', async () => {
    const r = await dialog.showOpenDialog(win, {
      title: 'Choisir un GIF, une image ou une vidéo',
      properties: ['openFile'],
      filters: [{ name: 'GIF, images, vidéos', extensions: MEDIA_EXT.map((e) => e.slice(1)) }],
    });
    if (r.canceled || !r.filePaths[0]) return null;
    const src = r.filePaths[0];
    if (fs.statSync(src).size > 60 * 1024 * 1024) return { error: 'Fichier trop lourd (60 Mo maximum).' };
    const name = storeMedia(fs.readFileSync(src), path.basename(src));
    return name ? { name } : { error: 'Format non pris en charge.' };
  });
  ipcMain.handle('media:show', (_e, name) => { const p = mediaPath(name); if (p) shell.showItemInFolder(p); return !!p; });
  ipcMain.handle('media:exists', (_e, name) => !!mediaPath(name));
  ipcMain.on('media:drag', (e, name) => {
    const p = mediaPath(name);
    if (!p) return;
    try { e.sender.startDrag({ file: p, icon: nativeImage.createFromPath(path.join(ROOT, 'drag.png')) }); } catch (err) { /* ignore */ }
  });
  ipcMain.handle('clipboard:write', (_e, text) => { clipboard.writeText(String(text || '')); return true; });
  ipcMain.handle('pack:export', async (_e, { dungeons, suggested }) => {
    if (!Array.isArray(dungeons) || !dungeons.length) return { error: 'Rien à exporter.' };
    const r = await dialog.showSaveDialog(win, {
      title: 'Exporter',
      defaultPath: path.join(app.getPath('documents'), (cleanName((suggested || 'dungeon-helper') + '.gif') || 'pack.gif').replace(/\.gif$/, '') + '.dhpack'),
      filters: [{ name: 'Pack Dungeon Helper', extensions: ['dhpack'] }],
    });
    if (r.canceled || !r.filePath) return null;
    const media = {};
    for (const d of dungeons) for (const bo of d.bosses || []) for (const m of bo.mechanics || []) {
      if (m.media && !media[m.media]) { const p = mediaPath(m.media); if (p) media[m.media] = fs.readFileSync(p).toString('base64'); }
    }
    const pack = { format: 'dungeon-helper-pack', version: 1, exportedAt: new Date().toISOString(), dungeons, media };
    fs.writeFileSync(r.filePath, JSON.stringify(pack));
    return { file: r.filePath, dungeons: dungeons.length, media: Object.keys(media).length };
  });
  ipcMain.handle('pack:import', async (_e, filePath) => {
    let file = filePath;
    if (!file) {
      const r = await dialog.showOpenDialog(win, { title: 'Importer un pack', properties: ['openFile'], filters: [{ name: 'Pack Dungeon Helper', extensions: ['dhpack', 'json'] }] });
      if (r.canceled || !r.filePaths[0]) return null;
      file = r.filePaths[0];
    }
    let pack;
    try { pack = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { error: 'Ce fichier n’est pas un pack lisible.' }; }
    if (!pack || pack.format !== 'dungeon-helper-pack' || !Array.isArray(pack.dungeons)) return { error: 'Ce fichier n’est pas un pack Dungeon Helper.' };
    const rename = {};
    for (const [name, b64] of Object.entries(pack.media || {})) {
      try { const stored = storeMedia(Buffer.from(String(b64), 'base64'), name); if (stored) rename[name] = stored; } catch (e) { /* skip */ }
    }
    for (const d of pack.dungeons) for (const bo of d.bosses || []) for (const m of bo.mechanics || []) {
      if (m.media) m.media = rename[m.media] || (mediaPath(m.media) ? m.media : '');
    }
    return { dungeons: pack.dungeons };
  });
  ipcMain.handle('app:open-data', () => shell.openPath(USER()));
  ipcMain.handle('update:install', () => {
    if (!updater || !updateReady) return false;
    globalShortcut.unregisterAll();
    setImmediate(() => updater.quitAndInstall(true, true));
    return true;
  });
  ipcMain.handle('update:check', async () => {
    const before = builtinData().version;
    await updateContent();
    let appVersion = null;
    if (updater) {
      try { const r = await updater.checkForUpdates(); if (r && r.updateInfo && verCmp(r.updateInfo.version, app.getVersion()) > 0) appVersion = r.updateInfo.version; } catch (e) { /* offline */ }
    }
    return { content: builtinData().version > before, contentVersion: builtinData().version, app: appVersion, ready: updateReady, packaged: app.isPackaged };
  });
  ipcMain.handle('win:layout', (_e, layout) => { setLayout(layout); return { cfg: cfgOut(), hotkeyOk }; });
  ipcMain.handle('win:minimize', () => win && win.minimize());
  ipcMain.handle('win:maximize', () => { if (!win) return; if (win.isMaximized()) win.unmaximize(); else win.maximize(); });
  ipcMain.handle('win:close', () => app.quit());
}

/* ---------- start ---------- */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWindow);
  app.whenReady().then(() => {
    loadCfg();
    activeContent = pickContent();
    syncBuiltinMedia();
    const TYPES = { '.gif': 'image/gif', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm' };
    protocol.handle('dhmedia', async (req) => {
      const u = new URL(req.url);
      const p = mediaPath(decodeURIComponent(u.pathname.replace(/^\/+/, '')));
      if (!p) return new Response('not found', { status: 404 });
      const r = await net.fetch(pathToFileURL(p).toString(), { headers: req.headers });
      const headers = new Headers(r.headers);
      headers.set('content-type', TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream');
      headers.set('access-control-allow-origin', '*');
      return new Response(r.body, { status: r.status, headers });
    });
    ipc();
    registerHotkey(cfg.hotkey);
    createWindow();
    setupAppUpdates();
    setTimeout(updateContent, 2500);
    setInterval(updateContent, 2 * 3600 * 1000);
    if (process.env.DH_SELFTEST && !app.isPackaged) require(process.env.DH_SELFTEST)({ app, win, cfg: () => cfg, LIB_FILE, MEDIA_DIR, ipcMain });
  });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); saveCfg(true); });
  app.on('window-all-closed', () => app.quit());
}
