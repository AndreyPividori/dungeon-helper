'use strict';
/* Dungeon Helper — renderer. Accueil → donjon → boss → mécaniques (+ GIF). */

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const clone = (o) => JSON.parse(JSON.stringify(o));
const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const ICONS = {
  chev: '<path d="M9 6l6 6-6 6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  pin: '<path d="M12 17v5"/><path d="M5 17h14v-1.8a2 2 0 0 0-1.1-1.8l-1.8-.9A2 2 0 0 1 15 10.8V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.8a2 2 0 0 1-1.1 1.7l-1.8.9A2 2 0 0 0 5 15.2Z"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  pencil: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  export: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  import: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  min: '<path d="M6 12h12"/>',
  max: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
  restore: '<rect x="8" y="8" width="11" height="11" rx="1"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  grip: '<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke-width="3.2"/>',
  alert: '<path d="M12 3.5 22 20.5H2Z"/><path d="M12 10v4.5M12 17.5h.01"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
  pause: '<rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor" stroke="none"/>',
  chevdown: '<path d="M6 9l6 6 6-6"/>',
  chevup: '<path d="M6 15l6-6 6 6"/>',
  shrink: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
  target: '<path d="M5 12h12M13 7l5 5-5 5"/>',
  'lay-mini': '<rect x="3" y="9" width="18" height="6" rx="2"/>',
  'lay-compact': '<rect x="7" y="3" width="10" height="18" rx="2"/>',
  update: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/><path d="M12 8v5l3 2"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const DAYS_S = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const dd = (n) => String(n).padStart(2, '0');
function parseDate(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
function today() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
function opensInfo(dg) {
  const d = parseDate(dg.opens);
  if (!d) return null;
  const dm = `${dd(d.getDate())}/${dd(d.getMonth() + 1)}`;
  return d > today()
    ? { future: true, short: `Ouvre ${DAYS_S[d.getDay()]} ${dm}`, long: `${DAYS[d.getDay()]} ${dm}` }
    : { future: false, short: `Ouvert depuis le ${dm}`, long: `${DAYS[d.getDay()]} ${dm}` };
}

/* ---------- state ---------- */
let lib = { dungeons: [] };
let cfg = { mode: 'hard', layout: 'compact', pinned: true, opacity: 1, zoom: 1, hotkey: '' };
let maximized = false;
let builtinIds = [];
let hotkeyOk = false;
let appVersion = '';
const S = { view: 'home', d: null, b: null, edit: false, open: null, mini: 0, autoOpen: false };
const isCompact = () => cfg.layout === 'compact';
const isMini = () => cfg.layout === 'mini';
let builtinNames = [];
let updateReady = null;
let contentVersion = 0;

const dungeon = () => lib.dungeons.find((d) => d.id === S.d) || null;
const boss = () => dungeon()?.bosses.find((b) => b.id === S.b) || null;
const hasHard = (d) => !!(d.cpHard || (d.hardRules || []).length || d.bosses.some((b) => b.mechanics.some((m) => m.hm)));
const modeFor = (d) => (hasHard(d) ? cfg.mode : 'normal');
const visibleMechs = (d, b) => b.mechanics.filter((m) => modeFor(d) === 'hard' || !m.hm);

let saveChain = Promise.resolve();
function persist() {
  const snap = clone(lib);
  saveChain = saveChain.then(() => window.dh.saveLibrary(snap)).then((ok) => { if (!ok) toast('Impossible d’enregistrer', true); })
    .catch(() => toast('Impossible d’enregistrer', true));
  return saveChain;
}
function touch(d) { if (d && d.builtin) d.modified = true; return persist(); }

/* ---------- Discord text ---------- */
function stepLine(s) {
  const t = String(s).trimEnd();
  return /^\s*·/.test(t) ? `  · ${t.replace(/^\s*·\s*/, '')}` : `- ${t.trim()}`;
}
function mechHeading(m) {
  const when = (m.when || '').trim();
  let title = m.title;
  if (when) title = /%|^\d|^~/.test(when) ? `${when} : ${title}` : `${title} (${when})`;
  return `${m.severity === 'critique' ? '🔴' : '🟡'} **${m.hm ? '[HM] ' : ''}${title}**`;
}
function discordBoss(d, b) {
  const out = [`## ${b.icon ? b.icon + ' ' : ''}${b.name.toUpperCase()}`];
  for (const m of visibleMechs(d, b)) {
    out.push(mechHeading(m));
    for (const s of m.steps || []) if (String(s).trim()) out.push(stepLine(s));
    out.push('');
  }
  return out.join('\n').trim();
}
function discordIntro(d) {
  const mode = modeFor(d), hh = hasHard(d);
  const out = [`# ⚔️ ${d.name.toUpperCase()}${hh && mode === 'hard' ? ' — MODE HARD' : ''}`];
  const o = opensInfo(d);
  if (o) out.push(`📅 Ouverture : **${o.long}**`);
  if (mode === 'hard' && d.cpHard) out.push(`💪 Accès : **${d.cpHard} CP** en Hard${d.cpNormal ? ` (${d.cpNormal} en Normal)` : ''}`);
  else if (d.cpNormal) out.push(`💪 Accès : **${d.cpNormal} CP**${hh ? ' en Normal' : ''}`);
  if (mode === 'hard') for (const r of d.hardRules || []) out.push(`⚠️ ${r}`);
  if (d.notes) out.push(d.notes);
  const all = d.bosses.flatMap((b) => visibleMechs(d, b));
  if (all.length) {
    out.push('', '**Légende**', '🔴 Critique : one-shot ou wipe si raté', '🟡 Commune : dégâts ou placement, ça pardonne');
    if (all.some((m) => m.hm)) out.push('**[HM]** : Hard uniquement');
  }
  if (d.bosses.length) out.push('', `Boss : ${d.bosses.map((b) => b.name).join(' · ')}`);
  return out.join('\n').trim();
}

/* ---------- views ---------- */
function tools(kind, id, i, n) {
  return `<div class="tools">
    <button data-act="move" data-kind="${kind}" data-id="${esc(id)}" data-dir="-1" title="Monter" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
    <button data-act="move" data-kind="${kind}" data-id="${esc(id)}" data-dir="1" title="Descendre" ${i === n - 1 ? 'disabled' : ''}>${icon('down')}</button>
    <button data-act="edit-${kind}" data-id="${esc(id)}" title="Modifier">${icon('pencil')}</button>
    <button class="danger" data-act="del" data-kind="${kind}" data-id="${esc(id)}" title="Supprimer">${icon('trash')}</button>
  </div>`;
}
const editBanner = () => (S.edit ? `<div class="edit-banner">${icon('pencil')}<span><b>Mode Modifier</b> : ajoute, modifie, réordonne ou supprime. Tout est enregistré tout de suite.</span><button class="btn small" data-act="toggle-edit">Terminer</button></div>` : '');

function homeHTML() {
  const cards = lib.dungeons.map((d, i) => {
    const o = opensInfo(d);
    const cp = [d.cpNormal && `Normal <b>${esc(d.cpNormal)}</b>`, d.cpHard && `Hard <b>${esc(d.cpHard)}</b>`].filter(Boolean).join('<span class="dot">·</span>');
    const names = d.bosses.map((b) => esc(b.name)).join(' · ');
    return `<div class="dcard-wrap">
      <button class="dcard ${d.kind === 'raid' ? 'raid' : 'donjon'}" data-act="open-d" data-id="${esc(d.id)}">
        <span class="dcard-top"><span class="kind">${d.kind === 'raid' ? 'Raid' : 'Donjon'}</span>${o && o.future ? `<span class="soon">${icon('cal')}${esc(o.short)}</span>` : ''}${i < 9 ? `<span class="num">${i + 1}</span>` : ''}</span>
        <span class="dcard-name">${esc(d.name)}</span>
        ${d.subtitle ? `<span class="dcard-sub">${esc(d.subtitle)}</span>` : ''}
        <span class="dcard-foot">
          ${cp ? `<span class="cp">${cp}</span>` : ''}
          <span class="bosses ${d.bosses.length ? '' : 'none'}">${d.bosses.length ? `${d.bosses.length} boss · ${names}` : 'Mécaniques à ajouter'}</span>
        </span>
      </button>
      ${S.edit ? tools('d', d.id, i, lib.dungeons.length) : ''}
    </div>`;
  }).join('');
  const add = S.edit ? `<button class="dcard add" data-act="add-d">${icon('plus')}<span>Ajouter un donjon ou un raid</span></button>` : '';
  const empty = !lib.dungeons.length && !S.edit
    ? '<div class="empty">Rien ici pour l’instant. Clique sur « Modifier » en haut pour ajouter un donjon, ou importe un pack dans les réglages.</div>' : '';
  return `<section class="page home">${editBanner()}
    <div class="page-head"><h1>Donjons &amp; raids</h1><p class="sub">Choisis un donjon ou un raid, puis le boss.</p></div>
    <div class="grid">${cards}${add}</div>${empty}
  </section>`;
}

function modeCard(id, label, cp, mode) {
  return `<button class="mode ${id} ${mode === id ? 'on' : ''}" data-act="mode" data-mode="${id}">
    <span class="mode-name">${label}</span><span class="mode-cp">${cp ? `${esc(cp)} <small>CP</small>` : '—'}</span></button>`;
}
function dungeonHTML() {
  const d = dungeon(), hh = hasHard(d), mode = modeFor(d), o = opensInfo(d);
  const modes = hh
    ? `<div class="modes">${modeCard('normal', 'Normal', d.cpNormal, mode)}${modeCard('hard', 'Hard', d.cpHard, mode)}</div>`
    : d.cpNormal ? `<div class="modes"><div class="mode static on normal"><span class="mode-name">Accès</span><span class="mode-cp">${esc(d.cpNormal)} <small>CP</small></span></div></div>` : '';
  const rules = mode === 'hard' && (d.hardRules || []).length
    ? `<ul class="rules">${d.hardRules.map((r) => `<li>${icon('alert')}<span>${md(r)}</span></li>`).join('')}</ul>` : '';
  const bosses = d.bosses.map((b, i) => {
    const ms = visibleMechs(d, b);
    const crit = ms.filter((m) => m.severity === 'critique').length, com = ms.length - crit;
    return `<div class="brow-wrap">
      <button class="brow" data-act="open-b" data-id="${esc(b.id)}">
        <span class="bnum">${i + 1}</span><span class="bicon">${esc(b.icon || '⚔️')}</span>
        <span class="btext"><span class="bname">${esc(b.name)}</span>${b.tip ? `<span class="btip">${md(b.tip)}</span>` : ''}</span>
        <span class="bcount">${crit ? `<span class="pill crit">${crit} critique${crit > 1 ? 's' : ''}</span>` : ''}${com ? `<span class="pill com">${com} commune${com > 1 ? 's' : ''}</span>` : ''}${ms.length ? '' : '<span class="pill none">aucune méca</span>'}</span>
        <span class="chev">${icon('chev')}</span>
      </button>${S.edit ? tools('b', b.id, i, d.bosses.length) : ''}</div>`;
  }).join('');
  const editActs = S.edit ? `<button class="btn" data-act="edit-d" data-id="${esc(d.id)}">${icon('pencil')}Modifier les infos</button>` : '';
  return `<section class="page">${editBanner()}
    <div class="hero">
      <div class="chips"><span class="kind ${d.kind === 'raid' ? 'raid' : ''}">${d.kind === 'raid' ? 'Raid' : 'Donjon'}</span>${d.subtitle ? `<span class="chip">${esc(d.subtitle)}</span>` : ''}${o ? `<span class="chip ${o.future ? 'soon' : ''}">${icon('cal')}${esc(o.short)}</span>` : ''}</div>
      <h1>${esc(d.name)}</h1>
      ${modes}${rules}
      ${d.notes ? `<p class="notes">${md(d.notes)}</p>` : ''}
      <div class="actions">
        <button class="btn" data-act="copy-intro">${icon('copy')}Copier l’intro pour Discord</button>
        <button class="btn ghost" data-act="export-d" data-id="${esc(d.id)}">${icon('export')}Exporter</button>
        ${editActs}
      </div>
    </div>
    <h2 class="section-title">Boss</h2>
    <div class="blist">${bosses}${S.edit ? `<button class="brow add" data-act="add-b">${icon('plus')}<span>Ajouter un boss</span></button>` : ''}</div>
    ${!d.bosses.length && !S.edit ? '<div class="empty">Pas encore de boss ici. Clique sur « Modifier » en haut pour les ajouter avec leurs mécaniques et leurs GIF.</div>' : ''}
  </section>`;
}

const mediaSrc = (name) => `dhmedia://m/${encodeURIComponent(name)}`;
const isVideo = (name) => /\.(mp4|webm)$/i.test(name || '');
function mediaTag(name) {
  return isVideo(name) ? `<video src="${mediaSrc(name)}" autoplay loop muted playsinline></video>` : `<img src="${mediaSrc(name)}" alt="" draggable="false">`;
}
function stepsHTML(steps) {
  return (steps || []).filter((s) => String(s).trim()).map((s) => {
    const sub = /^\s*·/.test(s);
    return `<li class="${sub ? 'sub' : ''}">${md(String(s).replace(/^\s*·\s*/, '').trim())}</li>`;
  }).join('');
}
function mechHTML(m, i, n, dim) {
  const media = m.media ? `<figure class="media">
      ${playerHTML(m)}
      <figcaption><span>${icon('grip')}Glisse-le dans Discord</span><button class="linklike" data-act="show-media" data-media="${esc(m.media)}" title="Afficher le fichier">${icon('folder')}</button></figcaption>
    </figure>` : '';
  return `<article class="mech ${m.severity === 'critique' ? 'crit' : 'com'} ${dim ? 'dim' : ''}" id="m-${esc(m.id)}">
    <div class="mech-body">
      <div class="mech-tags"><span class="sev">${m.severity === 'critique' ? 'Critique' : 'Commune'}</span>${m.hm ? '<span class="tag hm">Hard</span>' : ''}${m.when ? `<span class="tag when">${esc(m.when)}</span>` : ''}${dim ? '<span class="tag">masquée en Normal</span>' : ''}</div>
      <h3>${esc(m.title)}</h3>
      ${m.summary ? `<p class="sum">${icon('target')}<span>${md(m.summary)}</span></p>` : ''}
      <ul class="steps">${stepsHTML(m.steps)}</ul>
      ${S.edit ? tools('m', m.id, i, n) : ''}
    </div>${media}
  </article>`;
}
function bossHTML() {
  const d = dungeon(), b = boss(), idx = d.bosses.indexOf(b);
  const ms = visibleMechs(d, b), hidden = b.mechanics.length - ms.length;
  const list = S.edit ? b.mechanics : ms;
  const text = discordBoss(d, b), n = text.length;
  const gifs = new Set(ms.map((m) => m.media).filter(Boolean)).size;
  return `<section class="page boss">${editBanner()}
    <div class="boss-head">
      <span class="bicon big">${esc(b.icon || '⚔️')}</span>
      <div class="boss-title">
        <div class="eyebrow">${esc(d.name)} · Boss ${idx + 1}/${d.bosses.length}${hasHard(d) ? ` · <span class="m-${modeFor(d)}">${modeFor(d) === 'hard' ? 'Hard' : 'Normal'}</span>` : ''}</div>
        <h1>${esc(b.name)}</h1>
        ${b.tip ? `<p class="tip">${md(b.tip)}</p>` : ''}
      </div>
      <div class="boss-nav">
        <button data-act="nav-b" data-dir="-1" title="Boss précédent (←)" ${idx === 0 ? 'disabled' : ''}>${icon('back')}</button>
        <button data-act="nav-b" data-dir="1" title="Boss suivant (→)" ${idx === d.bosses.length - 1 ? 'disabled' : ''}>${icon('chev')}</button>
      </div>
    </div>
    <div class="boss-actions">
      <button class="btn primary" data-act="copy-boss" ${ms.length ? '' : 'disabled'}>${icon('copy')}Copier pour Discord</button>
      <span class="count ${n > 2000 ? 'over' : ''}">${ms.length ? `${n} / 2000 caractères${n > 2000 ? ' : trop long pour un seul message' : ''}${gifs ? ` · ${gifs} GIF à joindre` : ''}` : ''}</span>
      ${S.edit ? `<button class="btn" data-act="edit-b" data-id="${esc(b.id)}">${icon('pencil')}Modifier le boss</button>` : ''}
      <span class="legend"><span><i class="lg-crit"></i>Critique : one-shot ou wipe</span><span><i class="lg-com"></i>Commune</span></span>
    </div>
    <div class="mechs">${list.map((m, i) => mechHTML(m, i, list.length, S.edit && !ms.includes(m))).join('')}
      ${S.edit ? `<button class="mech add" data-act="add-m">${icon('plus')}<span>Ajouter une mécanique</span></button>` : ''}
    </div>
    ${!b.mechanics.length && !S.edit ? '<div class="empty">Pas encore de mécanique pour ce boss. Clique sur « Modifier » en haut pour en ajouter.</div>' : ''}
    ${hidden && !S.edit ? `<div class="hidden-note">${hidden} mécanique${hidden > 1 ? 's' : ''} du mode Hard masquée${hidden > 1 ? 's' : ''} en Normal. <button class="btn small" data-act="mode" data-mode="hard">Voir en Hard</button></div>` : ''}
  </section>`;
}

function renderBar() {
  const C = isCompact();
  const d = S.view !== 'home' ? dungeon() : null, b = S.view === 'boss' ? boss() : null;
  const seg = d && hasHard(d)
    ? `<div class="seg ${C ? 'tiny' : ''}" title="Mode (touches N / H)">${['normal', 'hard'].map((m) => `<button data-act="mode" data-mode="${m}" class="${cfg.mode === m ? 'on' : ''}">${m === 'hard' ? 'Hard' : 'Normal'}</button>`).join('')}</div>` : '';
  const pin = `<button class="tb icon ${cfg.pinned ? 'on' : ''}" data-act="pin" title="${cfg.pinned ? 'Au premier plan : activé' : 'Garder au premier plan'}">${icon('pin')}</button>`;
  const lay = C
    ? `<button class="tb icon" data-act="layout" data-to="mini" title="Réduire sur une ligne">${icon('lay-mini')}</button><button class="tb icon" data-act="layout" data-to="grand" title="Ouvrir en grand">${icon('expand')}</button>`
    : `<button class="tb icon" data-act="layout" data-to="compact" title="Revenir au pense-bête">${icon('lay-compact')}</button><button class="tb icon" data-act="layout" data-to="mini" title="Réduire sur une ligne">${icon('lay-mini')}</button>`;
  const set = `<button class="tb icon" data-act="settings" title="Réglages">${icon('sliders')}</button>`;
  const winb = `<div class="winbtns">${C ? '' : `<button data-act="win-min" title="Réduire dans la barre des tâches">${icon('min')}</button><button data-act="win-max" title="Agrandir">${icon(maximized ? 'restore' : 'max')}</button>`}<button class="close" data-act="win-close" title="Fermer">${icon('close')}</button></div>`;
  const upd = updateReady ? `<button class="tb upd ${C || isMini() ? 'icon' : ''}" data-act="install-update" title="Version ${esc(updateReady)} prête : clique pour redémarrer et l’installer (sinon elle s’installe à la fermeture)">${icon('update')}${C || isMini() ? '' : '<span>Mettre à jour</span>'}</button>` : '';
  let html;
  if (isMini()) {
    html = miniHTML().replace('<button class="tb icon" data-act="layout"', `${upd}<button class="tb icon" data-act="layout"`);
  } else if (C) {
    html = `<div class="brand" title="Dungeon Helper"><img src="../icon.png" alt=""></div><div class="spacer"></div>${upd}${seg}${pin}${lay}${set}${winb}`;
  } else {
    const sep = `<span class="sep">${icon('chev')}</span>`;
    let cr = S.view !== 'home' ? `<button class="backbtn" data-act="up" title="Retour (Échap)">${icon('back')}</button>` : '';
    cr += `<button class="crumb ${S.view === 'home' ? 'cur' : ''}" data-act="home">Accueil</button>`;
    if (d) cr += `${sep}<button class="crumb ${S.view === 'dungeon' ? 'cur' : ''}" data-act="open-d" data-id="${esc(d.id)}">${esc(d.name)}</button>`;
    if (b) cr += `${sep}<button class="crumb cur" data-act="noop">${esc(b.name)}</button>`;
    const edit = `<button id="editBtn" class="tb ${S.edit ? 'on' : ''}" data-act="toggle-edit" title="Ajouter ou modifier des donjons, boss et mécaniques (Ctrl+E)">${icon(S.edit ? 'check' : 'pencil')}<span>${S.edit ? 'Terminer' : 'Modifier'}</span></button>`;
    html = `<div class="brand"><img src="../icon.png" alt=""><span>Dungeon Helper</span></div><nav id="crumbs">${cr}</nav><div class="spacer"></div>${upd}${seg}${edit}${pin}${lay}${set}${winb}`;
  }
  $('#bar').innerHTML = html;
  document.title = b ? `${b.name} · Dungeon Helper` : d ? `${d.name} · Dungeon Helper` : 'Dungeon Helper';
}

/* ---------- compact (pense-bête) ---------- */
function cHead(eyebrow, title, extra = '') {
  return `<div class="c-head">${S.view !== 'home' ? `<button class="c-back" data-act="up" title="Retour (Échap)">${icon('back')}</button>` : ''}
    <div class="c-title"><div class="c-eyebrow">${eyebrow}</div><div class="c-name">${title}</div></div>${extra}</div>`;
}
function cHome() {
  const rows = lib.dungeons.map((d, i) => {
    const o = opensInfo(d);
    const meta = [d.cpHard ? `Hard ${esc(d.cpHard)}` : d.cpNormal ? `${esc(d.cpNormal)} CP` : '', d.bosses.length ? `${d.bosses.length} boss` : 'à compléter', o && o.future ? `<span class="soon-t">${esc(o.short)}</span>` : ''].filter(Boolean).join('<span class="dot">·</span>');
    return `<button class="c-row" data-act="open-d" data-id="${esc(d.id)}">
      <span class="c-key">${i < 9 ? i + 1 : ''}</span>
      <span class="c-main"><span class="c-row-title">${esc(d.name)}</span><span class="c-row-sub"><span class="kind sm ${d.kind === 'raid' ? 'raid' : ''}">${d.kind === 'raid' ? 'Raid' : 'Donjon'}</span><span class="c-meta">${meta}</span></span></span>
      <span class="chev">${icon('chev')}</span></button>`;
  }).join('');
  return `<section class="c-page">${cHead('Dungeon Helper', 'Donjons &amp; raids')}
    <div class="c-list">${rows}</div>
    ${lib.dungeons.length ? '' : `<div class="c-empty">Rien ici pour l’instant. Ouvre en grand (${icon('expand')}) pour ajouter un donjon.</div>`}
  </section>`;
}
function cDungeon() {
  const d = dungeon(), hh = hasHard(d), mode = modeFor(d), o = opensInfo(d);
  const chips = [
    mode === 'hard' && d.cpHard ? `<span class="c-chip hard">Hard ${esc(d.cpHard)} CP</span>` : d.cpNormal ? `<span class="c-chip">${hh ? 'Normal ' : ''}${esc(d.cpNormal)} CP</span>` : '',
    o ? `<span class="c-chip ${o.future ? 'soon' : ''}">${esc(o.short)}</span>` : '',
  ].join('');
  const rules = mode === 'hard' && (d.hardRules || []).length ? `<ul class="c-rules">${d.hardRules.map((r) => `<li>${icon('alert')}<span>${md(r)}</span></li>`).join('')}</ul>` : '';
  const rows = d.bosses.map((b, i) => {
    const ms = visibleMechs(d, b);
    const crit = ms.filter((m) => m.severity === 'critique').length, com = ms.length - crit;
    const sub = ms.length ? `${crit ? `<span><i class="dotc crit"></i>${crit} critique${crit > 1 ? 's' : ''}</span>` : ''}${com ? `<span><i class="dotc com"></i>${com} commune${com > 1 ? 's' : ''}</span>` : ''}` : '<span>aucune méca</span>';
    return `<button class="c-row" data-act="open-b" data-id="${esc(b.id)}">
      <span class="c-bicon">${esc(b.icon || '⚔️')}</span>
      <span class="c-main"><span class="c-row-title">${esc(b.name)}</span><span class="c-row-sub">${sub}</span></span>
      <span class="c-key">${i < 9 ? i + 1 : ''}</span><span class="chev">${icon('chev')}</span></button>`;
  }).join('');
  return `<section class="c-page">${cHead(d.kind === 'raid' ? 'Raid' : `Donjon${d.subtitle ? ' · ' + esc(d.subtitle) : ''}`, esc(d.name))}
    ${chips ? `<div class="c-chips">${chips}</div>` : ''}${rules}
    ${d.bosses.length ? `<div class="c-label">Boss</div><div class="c-list">${rows}</div>` : `<div class="c-empty">Pas encore de boss. Ouvre en grand (${icon('expand')}) puis « Modifier » pour les ajouter.</div>`}
    ${d.bosses.length ? `<div class="c-foot"><button class="btn small ghost" data-act="copy-intro">${icon('copy')}Copier l’intro pour Discord</button></div>` : ''}
  </section>`;
}
function cMech(m, i) {
  const open = S.open === m.id;
  const sum = m.summary || String((m.steps || [])[0] || '').replace(/^\s*·\s*/, '');
  return `<div class="c-mech ${m.severity === 'critique' ? 'crit' : 'com'} ${open ? 'open' : ''}" data-mid="${esc(m.id)}">
    <div class="c-mech-head" data-act="mtoggle" data-mid="${esc(m.id)}">
      <span class="c-main">
        <span class="c-mech-title"><span class="c-num">${i + 1}</span><span>${esc(m.title)}</span>${m.hm ? '<span class="tag hm">Hard</span>' : ''}${m.when ? `<span class="tag when">${esc(m.when)}</span>` : ''}</span>
        ${sum ? `<span class="c-sum">${md(sum)}</span>` : ''}
      </span>
      <button class="c-play" data-act="mtoggle" data-mid="${esc(m.id)}" title="${open ? 'Masquer' : m.media ? 'Voir l’animation et les étapes' : 'Voir les étapes'}">${icon(open ? 'chevup' : m.media ? 'play' : 'chevdown')}</button>
    </div>
    <div class="c-detail">${open ? cDetail(m) : ''}</div>
  </div>`;
}
function playerHTML(m, inLightbox) {
  return `<div class="player" data-media="${esc(m.media)}" data-mid="${esc(m.id || '')}" data-from="${Number(m.mediaFrom) || 0}">
    <div class="p-stage" draggable="true" data-drag="${esc(m.media)}" title="Clic : pause / lecture · glisse dans Discord"><canvas></canvas><span class="p-load">Chargement…</span></div>
    <div class="p-ctl">
      <button data-p="toggle" title="Lecture / pause (Espace)">${icon('pause')}</button>
      <div class="p-bar" data-p="seek" title="Aller à un moment"><div class="p-fill"></div></div>
      <span class="p-loop" title="Passage 1 sur 3">1/3</span>
      <button data-p="speed" class="p-speed" title="Vitesse">1×</button>
      <button data-p="restart" title="Recommencer (3 passages)">${icon('reset')}</button>
      ${inLightbox ? '' : `<button data-p="zoom" title="Plein écran">${icon('expand')}</button>`}
    </div>
  </div>`;
}
function cDetail(m) {
  return `${m.media ? playerHTML(m) : ''}<ul class="steps c-steps">${stepsHTML(m.steps)}</ul>`;
}
function cBoss() {
  const d = dungeon(), b = boss(), idx = d.bosses.indexOf(b);
  const ms = visibleMechs(d, b), hidden = b.mechanics.length - ms.length;
  const nav = `<div class="c-nav"><button data-act="nav-b" data-dir="-1" title="Boss précédent (←)" ${idx === 0 ? 'disabled' : ''}>${icon('back')}</button><button data-act="nav-b" data-dir="1" title="Boss suivant (→)" ${idx === d.bosses.length - 1 ? 'disabled' : ''}>${icon('chev')}</button></div>`;
  const n = discordBoss(d, b).length;
  return `<section class="c-page">${cHead(`${esc(d.name)} · ${idx + 1}/${d.bosses.length}`, `${b.icon ? `<span class="c-ico">${esc(b.icon)}</span>` : ''}${esc(b.name)}`, nav)}
    ${b.tip ? `<p class="c-tip">${md(b.tip)}</p>` : ''}
    <div class="c-list">${ms.map((m, i) => cMech(m, i)).join('')}</div>
    ${!b.mechanics.length ? `<div class="c-empty">Pas encore de mécanique. Ouvre en grand (${icon('expand')}) puis « Modifier ».</div>` : ''}
    ${hidden ? `<div class="c-hidden">${hidden} méca${hidden > 1 ? 's' : ''} Hard masquée${hidden > 1 ? 's' : ''} <button class="btn small ghost" data-act="mode" data-mode="hard">Voir en Hard</button></div>` : ''}
    ${ms.length ? `<div class="c-foot"><button class="btn small ghost" data-act="copy-boss">${icon('copy')}Copier pour Discord</button><span class="count ${n > 2000 ? 'over' : ''}">${n} car.</span></div>` : ''}
  </section>`;
}

/* ---------- GIF player (frame by frame: pause, seek, slow motion, 3 plays then stop) ---------- */
const MAX_PLAYS = 3;
const players = new Set();
let io = null;
class Player {
  constructor(el) {
    this.el = el; this.name = el.dataset.media; this.mid = el.dataset.mid;
    this.i = 0; this.count = 0; this.dur = 70; this.speed = 1; this.playing = false; this.dead = false; this.timer = null;
    this.from = Math.min(0.99, Math.max(0, Number(el.dataset.from) || 0)); this.startFrame = 0;
    this.plays = 0; this.ended = false; this.loaded = false; this.visible = true; this.userPaused = false;
    this.canvas = el.querySelector('canvas'); this.ctx = this.canvas.getContext('2d');
    this.fill = el.querySelector('.p-fill'); this.btn = el.querySelector('[data-p="toggle"]'); this.loopEl = el.querySelector('.p-loop');
    el.__player = this;
    el.addEventListener('click', (e) => this.onClick(e));
    players.add(this);
  }
  async load() {
    if (typeof ImageDecoder === 'undefined' || !/\.(gif|webp)$/i.test(this.name)) return this.fallback();
    try {
      const res = await fetch(mediaSrc(this.name));
      if (!res.ok) throw new Error('not found');
      const type = (res.headers.get('content-type') || 'image/gif').split(';')[0].trim();
      const data = await res.arrayBuffer();
      if (this.dead) return;
      if (!(await ImageDecoder.isTypeSupported(type))) return this.fallback();
      this.dec = new ImageDecoder({ data, type });
      await this.dec.tracks.ready;
      await this.dec.completed;
      this.count = this.dec.tracks.selectedTrack.frameCount;
      if (!this.count) throw new Error('no frames');
      this.startFrame = Math.min(this.count - 1, Math.floor(this.from * this.count));
      await this.draw(this.startFrame);
      if (this.dead) return;
      this.loaded = true;
      this.el.classList.add('ready');
      this.ui();
    } catch (e) {
      if (!this.dead) this.fallback();
    }
  }
  fallback() {
    if (this.dead) return;
    this.el.classList.add('fallback');
    const tmp = document.createElement('div');
    tmp.innerHTML = mediaTag(this.name);
    const node = tmp.firstChild;
    if (node.tagName === 'VIDEO') {
      node.loop = false;
      let n = 1;
      node.addEventListener('ended', () => { if (++n <= MAX_PLAYS) node.play(); });
    }
    this.canvas.replaceWith(node);
    this.dec = null;
  }
  async draw(i) {
    const r = await this.dec.decode({ frameIndex: i });
    const img = r.image;
    if (this.dead) { img.close(); return; }
    if (this.canvas.width !== img.displayWidth || this.canvas.height !== img.displayHeight) {
      this.canvas.width = img.displayWidth; this.canvas.height = img.displayHeight;
    }
    this.ctx.drawImage(img, 0, 0);
    this.dur = img.duration ? img.duration / 1000 : 70;
    img.close();
    this.i = i;
    this.fill.style.width = `${((i + 1) / this.count) * 100}%`;
  }
  schedule(spent = 0) { clearTimeout(this.timer); this.timer = setTimeout(() => this.tick(), Math.max(0, this.dur / this.speed - spent)); }
  async tick() {
    if (!this.playing || this.dead || !this.dec) return;
    const t0 = performance.now();
    let next = this.i + 1;
    if (next >= this.count) {
      this.plays += 1;
      if (this.plays >= MAX_PLAYS) { this.ended = true; this.pause(); return; }
      this.ui();
      next = this.startFrame;
    }
    try { await this.draw(next); } catch (e) { this.pause(); return; }
    if (this.playing && !this.dead) this.schedule(performance.now() - t0);
  }
  async play() {
    if (!this.dec || this.playing || this.dead) return;
    if (this.ended) {
      this.ended = false; this.plays = 0;
      try { await this.draw(this.startFrame); } catch (e) { return; }
    }
    this.playing = true; this.userPaused = false; this.ui(); this.schedule();
  }
  pause(byUser) { this.playing = false; if (byUser) this.userPaused = true; clearTimeout(this.timer); this.ui(); }
  toggle() { if (this.playing) this.pause(true); else this.play(); }
  ui() {
    if (this.btn) {
      this.btn.innerHTML = icon(this.playing ? 'pause' : this.ended ? 'reset' : 'play');
      this.btn.title = this.playing ? 'Pause (Espace)' : this.ended ? 'Revoir 3 fois' : 'Lecture (Espace)';
    }
    if (this.loopEl) { this.loopEl.textContent = `${Math.min(this.plays + 1, MAX_PLAYS)}/${MAX_PLAYS}`; this.loopEl.title = `Passage ${Math.min(this.plays + 1, MAX_PLAYS)} sur ${MAX_PLAYS}`; }
    this.el.classList.toggle('ended', this.ended);
  }
  async seek(frac) {
    if (!this.dec) return;
    const f = Math.min(this.count - 1, Math.max(0, Math.floor(frac * this.count)));
    clearTimeout(this.timer);
    if (this.ended) { this.ended = false; this.plays = MAX_PLAYS - 1; this.ui(); }
    try { await this.draw(f); } catch (e) { /* ignore */ }
    if (this.playing) this.schedule();
  }
  async restart() {
    if (!this.dec) return;
    clearTimeout(this.timer);
    this.plays = 0; this.ended = false;
    try { await this.draw(this.startFrame); } catch (e) { return; }
    this.playing = true; this.userPaused = false; this.ui(); this.schedule();
  }
  onClick(e) {
    const b = e.target.closest('[data-p]');
    const act = b ? b.dataset.p : e.target.closest('.p-stage') ? 'toggle' : null;
    if (!act) return;
    e.stopPropagation();
    if (act === 'toggle') this.toggle();
    else if (act === 'restart') this.restart();
    else if (act === 'speed') { this.speed = this.speed === 1 ? 0.5 : this.speed === 0.5 ? 0.25 : 1; b.textContent = `${String(this.speed).replace('.', ',')}×`; if (this.playing) this.schedule(); }
    else if (act === 'seek') { const r = b.getBoundingClientRect(); this.seek((e.clientX - r.left) / r.width); }
    else if (act === 'zoom') openLightbox(this.mid, this.name);
  }
  destroy() {
    this.dead = true; this.playing = false; clearTimeout(this.timer);
    try { if (this.dec) this.dec.close(); } catch (e) { /* ignore */ }
    if (io) io.unobserve(this.el);
    this.el.__player = null;
    players.delete(this);
  }
}
const lbOpen = () => $('#lightbox').open;
function killPlayers(keepLightbox) {
  for (const p of [...players]) if (!(keepLightbox && p.el.closest('#lightbox'))) p.destroy();
}
function onIO(entries) {
  for (const e of entries) {
    const p = e.target.__player;
    if (!p) continue;
    p.visible = e.isIntersecting;
    if (p.visible) { if (p.loaded && !p.playing && !p.ended && !p.userPaused && !lbOpen()) p.play(); }
    else if (p.playing) p.pause();
  }
}
/* how: 'auto' = play now, 'visible' = play when scrolled into view (large view), 'idle' = wait for a click */
function startPlayers(root, how) {
  for (const el of root.querySelectorAll('.player')) {
    const p = new Player(el);
    if (how === 'visible') {
      p.visible = false;
      if (!io) io = new IntersectionObserver(onIO, { root: $('#view'), threshold: 0.35 });
      io.observe(el);
    }
    p.load().then(() => { if (!p.dead && p.loaded && (how === 'auto' || (how === 'visible' && p.visible && !lbOpen()))) p.play(); });
  }
}
function setOpen(id, autoplay = true) {
  killPlayers(true);
  S.open = S.open === id ? null : id;
  const b = boss();
  for (const el of document.querySelectorAll('.c-mech')) {
    const m = b && b.mechanics.find((x) => x.id === el.dataset.mid);
    if (!m) continue;
    const on = el.dataset.mid === S.open;
    el.classList.toggle('open', on);
    el.querySelector('.c-detail').innerHTML = on ? cDetail(m) : '';
    const pb = el.querySelector('.c-play');
    pb.innerHTML = icon(on ? 'chevup' : m.media ? 'play' : 'chevdown');
    pb.title = on ? 'Masquer' : m.media ? 'Voir l’animation et les étapes' : 'Voir les étapes';
  }
  if (S.open) {
    const el = [...document.querySelectorAll('.c-mech')].find((x) => x.dataset.mid === S.open);
    if (el) { startPlayers(el, autoplay ? 'auto' : 'idle'); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
}

/* ---------- one-line bar ---------- */
const plain = (s) => String(s || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*·\s*/, '');
function miniMechs() {
  const d = S.view === 'boss' ? dungeon() : null, b = d ? boss() : null;
  return b ? visibleMechs(d, b) : [];
}
function miniHTML() {
  const d = S.view !== 'home' ? dungeon() : null, b = S.view === 'boss' ? boss() : null;
  const ms = miniMechs(), n = ms.length;
  let body, tip;
  if (b && n) {
    S.mini = Math.min(Math.max(0, S.mini || 0), n - 1);
    const m = ms[S.mini];
    const sum = m.summary || plain((m.steps || [])[0]);
    tip = `${b.name} · ${m.title}${sum ? ' : ' + plain(sum) : ''}\nClic : ouvrir cette méca en pense-bête`;
    body = `<span class="mi-boss">${esc(b.icon || '⚔️')}</span><span class="mi-n">${S.mini + 1}/${n}</span><i class="dotc ${m.severity === 'critique' ? 'crit' : 'com'}"></i><b>${esc(m.title)}</b>${m.hm ? '<span class="tag hm">Hard</span>' : ''}${sum ? `<span class="mi-sum">${md(plain(sum))}</span>` : ''}`;
  } else if (b) {
    tip = 'Agrandir'; body = `<span class="mi-boss">${esc(b.icon || '⚔️')}</span><b>${esc(b.name)}</b><span class="mi-sum">aucune mécanique</span>`;
  } else if (d) {
    tip = 'Agrandir pour choisir un boss'; body = `<b>${esc(d.name)}</b><span class="mi-sum">choisis un boss</span>`;
  } else {
    tip = 'Agrandir pour choisir un donjon'; body = '<b>Dungeon Helper</b><span class="mi-sum">choisis un donjon</span>';
  }
  const arrows = b && n > 1;
  return `<div class="mi-grip" title="Glisser pour déplacer">${icon('grip')}</div>
    ${arrows ? `<button class="mi-arrow" data-act="mini-step" data-dir="-1" title="Méca précédente (←)">${icon('back')}</button>` : ''}
    <button class="mi-text" data-act="mini-open" title="${esc(tip)}">${body}</button>
    ${arrows ? `<button class="mi-arrow" data-act="mini-step" data-dir="1" title="Méca suivante (→)">${icon('chev')}</button>` : ''}
    <button class="tb icon" data-act="layout" data-to="compact" title="Agrandir en pense-bête">${icon('lay-compact')}</button>
    <button class="mi-close" data-act="win-close" title="Fermer">${icon('close')}</button>`;
}
function miniStep(dir) {
  const n = miniMechs().length;
  if (n < 2) return;
  S.mini = ((S.mini || 0) + dir + n) % n;
  $('#bar').innerHTML = miniHTML();
}

document.addEventListener('visibilitychange', () => {
  for (const p of players) {
    if (document.hidden && p.playing) { p.pause(); p.resume = true; }
    else if (!document.hidden && p.resume) { p.resume = false; p.play(); }
  }
});

function render(keepScroll) {
  if (S.view !== 'home' && !dungeon()) S.view = 'home';
  if (S.view === 'boss' && !boss()) S.view = 'dungeon';
  if (!(cfg.layout === 'grand')) S.edit = false;
  killPlayers();
  if (io) { io.disconnect(); io = null; }
  const v = $('#view'), top = v.scrollTop;
  v.innerHTML = isMini() ? ''
    : isCompact() ? (S.view === 'home' ? cHome() : S.view === 'dungeon' ? cDungeon() : cBoss())
      : (S.view === 'home' ? homeHTML() : S.view === 'dungeon' ? dungeonHTML() : bossHTML());
  document.body.classList.toggle('editing', S.edit);
  for (const l of ['mini', 'compact', 'grand']) document.body.classList.toggle(l, cfg.layout === l);
  renderBar();
  v.scrollTop = keepScroll ? top : 0;
  if (isCompact() && S.open) { startPlayers(v, S.autoOpen ? 'auto' : 'idle'); const el = [...v.querySelectorAll('.c-mech')].find((x) => x.dataset.mid === S.open); if (el && S.autoOpen) el.scrollIntoView({ block: 'nearest' }); }
  if (cfg.layout === 'grand' && S.view === 'boss') startPlayers(v, 'visible');
  S.autoOpen = false;
}
let lastT = null;
function go(view, d = null, b = null) {
  S.view = view; S.d = d; S.b = b; S.open = null; S.mini = 0;
  render();
  clearTimeout(lastT);
  lastT = setTimeout(() => window.dh.setCfg({ last: { view: S.view, d: S.d, b: S.b } }), 300);
}
function up() { if (S.view === 'boss') go('dungeon', S.d); else if (S.view === 'dungeon') go('home'); }

/* ---------- toast ---------- */
let toastT = null;
function toast(msg, err) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('err', !!err);
  try { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } catch (e) { /* popover not supported: plain fixed element */ }
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.classList.remove('show'); toastT = setTimeout(() => { try { t.hidePopover(); } catch (e) { /* ignore */ } }, 250); }, 2800);
}

/* ---------- dialogs ---------- */
function ask(title, text, buttons) {
  return new Promise((resolve) => {
    const dlg = $('#ask');
    dlg.innerHTML = `<div class="ask"><h2>${esc(title)}</h2>${text ? `<p>${md(text)}</p>` : ''}<div class="form-actions">${buttons.map((b, i) => `<button class="btn ${b.kind || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div></div>`;
    let done = false;
    const finish = (v) => { if (done) return; done = true; dlg.close(); resolve(v); };
    dlg.querySelectorAll('[data-i]').forEach((el) => { el.onclick = () => finish(buttons[+el.dataset.i].value); });
    dlg.oncancel = (e) => { e.preventDefault(); finish(null); };
    dlg.showModal();
    const def = dlg.querySelector('.btn.primary, .btn.danger') || dlg.querySelector('.btn');
    if (def) def.focus();
  });
}

function fieldHTML(f) {
  const hint = f.hint ? `<span class="hint">${esc(f.hint)}</span>` : '';
  const lbl = `<span class="lbl">${esc(f.label)}</span>`;
  switch (f.type) {
    case 'textarea':
      return `<label class="field"><span class="lbl">${esc(f.label)}</span><textarea name="${f.key}" rows="${f.rows || 4}" placeholder="${esc(f.placeholder || '')}">${esc(f.value || '')}</textarea>${hint}</label>`;
    case 'seg':
      return `<div class="field ${f.half ? 'half' : ''}">${lbl}<div class="seg-input">${f.options.map((o) => `<label><input type="radio" name="${f.key}" value="${esc(o.value)}" ${o.value === f.value ? 'checked' : ''}><span>${esc(o.label)}</span></label>`).join('')}</div>${hint}</div>`;
    case 'check':
      return `<label class="field check ${f.half ? 'half' : ''}"><input type="checkbox" name="${f.key}" ${f.value ? 'checked' : ''}><span>${esc(f.label)}</span></label>`;
    case 'media':
      return `<div class="field">${lbl}<div class="media-field" data-key="${f.key}"></div>${hint}</div>`;
    default:
      return `<label class="field ${f.half ? 'half' : ''}">${lbl}<input type="${f.type || 'text'}" name="${f.key}" value="${esc(f.value || '')}" maxlength="${f.max || 120}" placeholder="${esc(f.placeholder || '')}" ${f.required ? 'required' : ''} spellcheck="false">${hint}</label>`;
  }
}
function openForm({ title, fields, submit = 'Enregistrer' }) {
  return new Promise((resolve) => {
    const dlg = $('#form');
    dlg.innerHTML = `<form class="form" novalidate>
      <h2>${esc(title)}</h2>
      <div class="fields">${fields.map(fieldHTML).join('')}</div>
      <div class="form-actions"><button type="button" class="btn ghost" data-close>Annuler</button><button type="submit" class="btn primary">${esc(submit)}</button></div>
    </form>`;
    const form = dlg.querySelector('form');
    const media = {};
    for (const f of fields.filter((x) => x.type === 'media')) {
      media[f.key] = f.value || '';
      const box = dlg.querySelector(`.media-field[data-key="${f.key}"]`);
      const draw = () => {
        const v = media[f.key];
        box.innerHTML = v
          ? `<div class="mf-prev">${mediaTag(v)}</div><div class="mf-info"><span class="mf-name">${esc(v)}</span><div class="mf-btns"><button type="button" class="btn small" data-mf="pick">Changer</button><button type="button" class="btn small ghost" data-mf="clear">Retirer</button></div></div>`
          : `<button type="button" class="btn small" data-mf="pick">${icon('plus')}Choisir un GIF, une image ou une vidéo</button>`;
      };
      box.onclick = async (e) => {
        const b = e.target.closest('[data-mf]');
        if (!b) return;
        if (b.dataset.mf === 'clear') { media[f.key] = ''; draw(); return; }
        const r = await window.dh.pickMedia();
        if (r && r.error) toast(r.error, true);
        else if (r && r.name) { media[f.key] = r.name; draw(); }
      };
      draw();
    }
    let done = false;
    const finish = (v) => { if (done) return; done = true; dlg.close(); resolve(v); };
    dlg.querySelector('[data-close]').onclick = () => finish(null);
    dlg.oncancel = (e) => { e.preventDefault(); finish(null); };
    form.onsubmit = (e) => {
      e.preventDefault();
      const out = {};
      for (const f of fields) {
        if (f.type === 'media') { out[f.key] = media[f.key]; continue; }
        if (f.type === 'check') { out[f.key] = form.elements[f.key].checked; continue; }
        if (f.type === 'seg') { const c = form.querySelector(`input[name="${f.key}"]:checked`); out[f.key] = c ? c.value : f.value; continue; }
        out[f.key] = form.elements[f.key].value;
        if (f.required && !out[f.key].trim()) {
          const el = form.elements[f.key];
          el.classList.add('bad'); el.focus();
          setTimeout(() => el.classList.remove('bad'), 900);
          return;
        }
      }
      finish(out);
    };
    dlg.showModal();
    const first = form.querySelector('input[type=text], textarea');
    if (first) { first.focus(); if (first.select) first.select(); }
  });
}
const lines = (s) => String(s || '').split(/\r?\n/).map((l) => l.replace(/\s+$/, '')).filter((l) => l.trim());

async function formDungeon(d) {
  const v = await openForm({
    title: d ? `Modifier « ${d.name} »` : 'Nouveau donjon ou raid',
    submit: d ? 'Enregistrer' : 'Créer',
    fields: [
      { key: 'name', label: 'Nom', value: d?.name, required: true, placeholder: 'Ex. : Nid de Dramata mourant' },
      { key: 'kind', label: 'Type', type: 'seg', value: d?.kind || 'donjon', options: [{ value: 'donjon', label: 'Donjon' }, { value: 'raid', label: 'Raid' }], half: true },
      { key: 'subtitle', label: 'Sous-titre', value: d?.subtitle, placeholder: 'Ex. : Saison 2', half: true },
      { key: 'opens', label: 'Date d’ouverture (facultatif)', type: 'date', value: d?.opens, half: true },
      { key: 'cpNormal', label: 'CP Normal', value: d?.cpNormal, placeholder: 'Ex. : 180K', max: 20, half: true },
      { key: 'cpHard', label: 'CP Hard', value: d?.cpHard, placeholder: 'Vide s’il n’y a pas de Hard', max: 20, half: true },
      { key: 'hardRules', label: 'Règles du mode Hard', type: 'textarea', rows: 3, value: (d?.hardRules || []).join('\n'), hint: 'Une règle par ligne. Pour du gras : **Enrage à 240 s**' },
      { key: 'notes', label: 'Notes', type: 'textarea', rows: 2, value: d?.notes },
    ],
  });
  if (!v) return null;
  return { name: v.name.trim(), kind: v.kind, subtitle: v.subtitle.trim(), opens: v.opens, cpNormal: v.cpNormal.trim(), cpHard: v.cpHard.trim(), hardRules: lines(v.hardRules), notes: v.notes.trim() };
}
async function formBoss(b) {
  const v = await openForm({
    title: b ? `Modifier « ${b.name} »` : 'Nouveau boss',
    submit: b ? 'Enregistrer' : 'Ajouter',
    fields: [
      { key: 'name', label: 'Nom', value: b?.name, required: true, half: true },
      { key: 'icon', label: 'Icône (emoji)', value: b?.icon || '⚔️', max: 8, half: true, hint: 'Win + . pour choisir un emoji' },
      { key: 'tip', label: 'Le conseil à retenir', type: 'textarea', rows: 2, value: b?.tip },
    ],
  });
  if (!v) return null;
  return { name: v.name.trim(), icon: v.icon.trim(), tip: v.tip.trim() };
}
async function formMech(m) {
  const v = await openForm({
    title: m ? `Modifier « ${m.title} »` : 'Nouvelle mécanique',
    submit: m ? 'Enregistrer' : 'Ajouter',
    fields: [
      { key: 'title', label: 'Titre', value: m?.title, required: true, placeholder: 'Ex. : Cristaux (3 charges d’affilée)' },
      { key: 'summary', label: 'Synthèse : ce qu’il faut faire, en une ligne', value: m?.summary, max: 160, placeholder: 'Ex. : Corps à corps avant les orbes, rester entre le boss et les orbes', hint: 'C’est la ligne affichée dans le pense-bête. Pour du gras : **corps à corps**' },
      { key: 'severity', label: 'Gravité', type: 'seg', value: m?.severity || 'critique', options: [{ value: 'critique', label: '🔴 Critique' }, { value: 'commune', label: '🟡 Commune' }], half: true },
      { key: 'when', label: 'Moment (facultatif)', value: m?.when, placeholder: 'Ex. : ~66 %, après les cônes', max: 40, half: true },
      { key: 'hm', label: 'Seulement en mode Hard', type: 'check', value: !!m?.hm },
      { key: 'steps', label: 'Étapes', type: 'textarea', rows: 8, value: (m?.steps || []).join('\n'), hint: 'Une étape par ligne. Commence par · pour une sous-étape. Pour du gras : **one-shot**' },
      { key: 'media', label: 'GIF, image ou vidéo', type: 'media', value: m?.media || '', hint: 'Copié dans les données de l’app : le fichier d’origine peut être déplacé.' },
    ],
  });
  if (!v) return null;
  return { title: v.title.trim(), summary: v.summary.trim(), severity: v.severity, when: v.when.trim(), hm: !!v.hm, steps: lines(v.steps), media: v.media || '' };
}

/* ---------- lightbox ---------- */
const LB = { list: [], i: 0 };
function drawLightbox() {
  const dlg = $('#lightbox'), it = LB.list[LB.i];
  if (!it) return;
  for (const p of [...players]) if (p.el.closest('#lightbox')) p.destroy();
  dlg.innerHTML = `<div class="lb">
    <div class="lb-head"><span class="lb-title">${esc(it.title)}</span>${LB.list.length > 1 ? `<span class="lb-count">${LB.i + 1} / ${LB.list.length}</span>` : ''}<button class="lb-close" data-lb="close" title="Fermer (Échap)">${icon('close')}</button></div>
    <div class="lb-stage">
      ${LB.list.length > 1 ? `<button class="lb-nav" data-lb="-1" title="Précédent (←)">${icon('back')}</button>` : ''}
      <div class="lb-player">${playerHTML({ media: it.media, id: it.id, mediaFrom: it.from }, true)}</div>
      ${LB.list.length > 1 ? `<button class="lb-nav" data-lb="1" title="Suivant (→)">${icon('chev')}</button>` : ''}
    </div>
    <div class="lb-foot">${icon('grip')}Glisse le GIF dans Discord · Espace pause · ← → pour changer · Échap pour fermer</div>
  </div>`;
  startPlayers(dlg, 'auto');
}
function openLightbox(mid, media) {
  const d = dungeon(), b = boss();
  const pool = b ? (S.edit ? b.mechanics : visibleMechs(d, b)).filter((m) => m.media) : [];
  LB.list = pool.map((m) => ({ media: m.media, title: m.title, id: m.id, from: m.mediaFrom }));
  LB.i = Math.max(0, LB.list.findIndex((x) => x.id === mid));
  if (!LB.list.length) { LB.list = [{ media, title: '' }]; LB.i = 0; }
  for (const p of players) if (p.playing) { p.pause(); p.lbResume = true; }
  $('#lightbox').showModal();
  drawLightbox();
  $('#lightbox').focus();
}
function lbStep(dir) { if (LB.list.length > 1) { LB.i = (LB.i + dir + LB.list.length) % LB.list.length; drawLightbox(); } }

/* ---------- settings ---------- */
const accLabel = (a) => (a ? a.split('+').map((k) => ({ Control: 'Ctrl', Shift: 'Maj', Super: 'Win', CommandOrControl: 'Ctrl' }[k] || k)).join(' + ') : 'aucun');
function accFromEvent(e) {
  const mods = [];
  if (e.ctrlKey) mods.push('Control');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  if (e.metaKey) mods.push('Super');
  const c = e.code;
  let key = null;
  if (/^Key[A-Z]$/.test(c)) key = e.key && /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : c.slice(3);
  else if (/^Digit\d$/.test(c)) key = c.slice(5);
  else if (/^Numpad\d$/.test(c)) key = `num${c.slice(6)}`;
  else if (/^F([1-9]|1\d|2[0-4])$/.test(c)) key = c;
  else key = ({ Space: 'Space', Tab: 'Tab', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Delete: 'Delete', NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv' })[c] || null;
  if (!key && /^[a-z0-9]$/i.test(e.key || '')) key = e.key.toUpperCase();
  if (!key) return null;
  if (!mods.length && !/^F\d+$/.test(key)) return { error: 'Ajoute Ctrl, Alt ou Maj (sauf pour les touches F1 à F24).' };
  return { acc: mods.concat(key).join('+') };
}
function settingsHTML() {
  const zooms = [0.9, 1, 1.1, 1.25];
  return `<div class="set">
    <div class="set-head"><h2>Réglages</h2><button class="lb-close" data-s="close" title="Fermer">${icon('close')}</button></div>
    <h3>Fenêtre</h3>
    <div class="row"><div class="row-txt"><b>Afficher ou masquer la fenêtre</b><span>Raccourci global, marche même en jeu</span></div>
      <span class="kbd" id="hkLabel">${esc(accLabel(cfg.hotkey))}</span>
      <button class="btn small" data-s="hk">${icon('keyboard')}Changer</button>
      ${cfg.hotkey ? '<button class="btn small ghost" data-s="hk-off">Désactiver</button>' : ''}</div>
    <div class="hk-status ${cfg.hotkey && !hotkeyOk ? 'bad' : ''}" id="hkStatus">${cfg.hotkey && !hotkeyOk ? 'Ce raccourci est déjà pris par une autre application : choisis-en un autre.' : ''}</div>
    <div class="row"><div class="row-txt"><b>Au premier plan</b><span>Reste au-dessus du jeu (jeu en fenêtré sans bordure). Réglé pour chaque taille :</span></div>
      <div class="pins">${[['mini', '1 ligne'], ['compact', 'Pense-bête'], ['grand', 'Grande']].map(([k, l]) => `<button class="pin-chip ${cfg.pins && cfg.pins[k] ? 'on' : ''}" data-s="pin" data-l="${k}" aria-pressed="${!!(cfg.pins && cfg.pins[k])}">${icon(cfg.pins && cfg.pins[k] ? 'check' : 'close')}${l}</button>`).join('')}</div></div>
    <div class="row"><div class="row-txt"><b>Opacité</b><span id="opLabel">${Math.round((cfg.opacity || 1) * 100)} %</span></div>
      <input type="range" min="40" max="100" step="5" value="${Math.round((cfg.opacity || 1) * 100)}" data-s="op"></div>
    <div class="row"><div class="row-txt"><b>Taille du texte</b></div>
      <div class="seg small">${zooms.map((z) => `<button data-s="zoom" data-z="${z}" class="${Math.abs((cfg.zoom || 1) - z) < 0.01 ? 'on' : ''}">${Math.round(z * 100)} %</button>`).join('')}</div></div>
    <h3>Contenu</h3>
    <p class="set-p">Un pack <b>.dhpack</b> contient des donjons avec leurs GIF. Envoie-le à ta team : ils l’importent ici.</p>
    <div class="set-btns">
      <button class="btn" data-s="import">${icon('import')}Importer un pack…</button>
      <button class="btn" data-s="export-all">${icon('export')}Tout exporter…</button>
      <button class="btn" data-s="reset">${icon('reset')}Restaurer le contenu d’origine</button>
      <button class="btn ghost" data-s="data">${icon('folder')}Dossier des données</button>
    </div>
    <h3>Mises à jour</h3>
    <p class="set-p">L’app et le contenu (mécas, GIF) se mettent à jour tout seuls depuis GitHub au lancement, puis toutes les 2 à 3 heures.</p>
    <div class="set-btns">
      ${updateReady ? `<button class="btn primary" data-s="install">${icon('update')}Installer la version ${esc(updateReady)}</button>` : `<button class="btn" data-s="check">${icon('update')}Vérifier maintenant</button>`}
      <span class="hk-status" id="updStatus"></span>
    </div>
    <div class="set-foot">Dungeon Helper ${esc(appVersion)} · contenu v${esc(contentVersion)} · Author : Riu - Unholy</div>
  </div>`;
}
let capturing = false;
function openSettings() {
  const dlg = $('#settings');
  dlg.innerHTML = settingsHTML();
  if (!dlg.open) { dlg.showModal(); dlg.focus(); }
}
async function settingsAction(t) {
  const s = t.dataset.s;
  if (s === 'close') { $('#settings').close(); return; }
  if (s === 'hk') {
    capturing = true;
    await window.dh.pauseHotkey(true);
    $('#hkLabel').textContent = 'Appuie sur la combinaison…';
    $('#hkLabel').classList.add('wait');
    $('#hkStatus').textContent = 'Échap pour annuler';
    $('#hkStatus').classList.remove('bad');
    return;
  }
  if (s === 'hk-off') { const r = await window.dh.setCfg({ hotkey: '' }); cfg = r.cfg; hotkeyOk = r.hotkeyOk; openSettings(); return; }
  if (s === 'pin') { const l = t.dataset.l; const r = await window.dh.setCfg({ pinFor: { layout: l, value: !(cfg.pins && cfg.pins[l]) } }); cfg = r.cfg; openSettings(); renderBar(); return; }
  if (s === 'zoom') { const r = await window.dh.setCfg({ zoom: +t.dataset.z }); cfg = r.cfg; openSettings(); return; }
  if (s === 'import') { await importPack(); return; }
  if (s === 'export-all') { await exportPack(lib.dungeons, 'dungeon-helper'); return; }
  if (s === 'data') { window.dh.openData(); return; }
  if (s === 'install') { window.dh.installUpdate(); return; }
  if (s === 'check') {
    const st = $('#updStatus');
    st.textContent = 'Vérification…';
    const r = await window.dh.checkUpdates();
    if (r.ready) { updateReady = r.ready; openSettings(); renderBar(); return; }
    st.textContent = [r.content ? `Contenu mis à jour (v${r.contentVersion})` : 'Contenu à jour',
      r.app ? `version ${r.app} en téléchargement, elle sera proposée dès qu’elle est prête` : r.packaged ? 'app à jour' : ''].filter(Boolean).join(' · ');
    return;
  }
  if (s === 'reset') {
    const ok = await ask('Restaurer le contenu d’origine ?', `${builtinNames.join(' et ')} reviennent à leur version d’origine : tes modifications sur ${builtinNames.length > 1 ? 'ces donjons' : 'ce donjon'} sont perdues. Tes autres donjons ne bougent pas.`, [
      { label: 'Annuler', value: false, kind: 'ghost' }, { label: 'Restaurer', value: true, kind: 'danger' }]);
    if (!ok) return;
    lib = await window.dh.resetBuiltins();
    render();
    toast('Contenu d’origine restauré');
  }
}
async function finishCapture(e) {
  e.preventDefault();
  e.stopPropagation();
  if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
  if (e.key === 'Escape') { capturing = false; await window.dh.pauseHotkey(false); openSettings(); return; }
  const r = accFromEvent(e);
  if (!r) return;
  if (r.error) { $('#hkStatus').textContent = r.error; $('#hkStatus').classList.add('bad'); return; }
  capturing = false;
  const res = await window.dh.setCfg({ hotkey: r.acc });
  cfg = res.cfg; hotkeyOk = res.hotkeyOk;
  openSettings();
  toast(hotkeyOk ? `Raccourci : ${accLabel(cfg.hotkey)}` : 'Raccourci déjà pris par une autre application', !hotkeyOk);
}

/* ---------- import / export ---------- */
async function exportPack(dungeons, suggested) {
  const r = await window.dh.exportPack(clone(dungeons), suggested);
  if (!r) return;
  if (r.error) toast(r.error, true);
  else toast(`Exporté : ${r.dungeons} donjon${r.dungeons > 1 ? 's' : ''}, ${r.media} GIF`);
}
async function importPack(file) {
  const r = await window.dh.importPack(file);
  if (!r) return 0;
  if (r.error) { toast(r.error, true); return 0; }
  let n = 0;
  for (const nd of r.dungeons) {
    if (!nd || typeof nd.name !== 'string' || !Array.isArray(nd.bosses)) continue;
    const d = sanitizeDungeon(nd);
    const i = lib.dungeons.findIndex((x) => x.id === d.id);
    if (i >= 0) {
      const choice = await ask(`« ${lib.dungeons[i].name} » existe déjà`, 'Que faire avec la version du pack ?', [
        { label: 'Ignorer', value: 'skip', kind: 'ghost' }, { label: 'Garder les deux', value: 'both' }, { label: 'Remplacer', value: 'replace', kind: 'primary' }]);
      if (!choice || choice === 'skip') continue;
      if (choice === 'replace') { d.builtin = lib.dungeons[i].builtin; d.modified = true; lib.dungeons[i] = d; }
      else { d.id = uid('d'); d.builtin = false; d.name += ' (importé)'; lib.dungeons.push(d); }
    } else {
      d.builtin = builtinIds.includes(d.id); d.modified = true;
      lib.deletedBuiltins = (lib.deletedBuiltins || []).filter((x) => x !== d.id);
      lib.dungeons.push(d);
    }
    n++;
  }
  if (n) { await persist(); render(); }
  toast(n ? `${n} donjon${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}` : 'Rien d’importé');
  return n;
}
function sanitizeDungeon(nd) {
  const str = (v, max = 400) => String(v ?? '').slice(0, max);
  return {
    id: str(nd.id || uid('d'), 80), builtin: false,
    name: str(nd.name, 120), kind: nd.kind === 'raid' ? 'raid' : 'donjon', subtitle: str(nd.subtitle, 120),
    opens: /^\d{4}-\d{2}-\d{2}$/.test(nd.opens || '') ? nd.opens : '', cpNormal: str(nd.cpNormal, 20), cpHard: str(nd.cpHard, 20),
    hardRules: (nd.hardRules || []).map((x) => str(x)).slice(0, 20), notes: str(nd.notes, 2000),
    bosses: (nd.bosses || []).map((b) => ({
      id: str(b.id || uid('b'), 80), name: str(b.name, 120), icon: str(b.icon, 8), tip: str(b.tip, 600),
      mechanics: (b.mechanics || []).map((m) => ({
        id: str(m.id || uid('m'), 80), title: str(m.title, 160), summary: str(m.summary, 200), severity: m.severity === 'commune' ? 'commune' : 'critique',
        hm: !!m.hm, when: str(m.when, 40), mediaFrom: Math.min(0.99, Math.max(0, Number(m.mediaFrom) || 0)), steps: (m.steps || []).map((x) => str(x)).slice(0, 40), media: str(m.media, 120),
      })),
    })),
  };
}

/* ---------- editing ---------- */
function findArr(kind) {
  const d = dungeon(), b = boss();
  if (kind === 'd') return lib.dungeons;
  if (kind === 'b') return d.bosses;
  return b.mechanics;
}
async function del(kind, id) {
  const arr = findArr(kind), i = arr.findIndex((x) => x.id === id);
  if (i < 0) return;
  const it = arr[i];
  const name = it.name || it.title;
  const extra = kind === 'd' && it.bosses.length ? ` et ses ${it.bosses.length} boss` : kind === 'b' && it.mechanics.length ? ` et ses ${it.mechanics.length} mécaniques` : '';
  const ok = await ask(`Supprimer « ${name} » ?`, `Tu supprimes « ${name} »${extra}. Ça ne s’annule pas.`, [
    { label: 'Annuler', value: false, kind: 'ghost' }, { label: 'Supprimer', value: true, kind: 'danger' }]);
  if (!ok) return;
  arr.splice(i, 1);
  if (kind === 'd') {
    if (it.builtin) lib.deletedBuiltins = [...new Set([...(lib.deletedBuiltins || []), it.id])];
    persist();
  } else touch(dungeon());
  render(true);
  toast(`« ${name} » supprimé`);
}
function move(kind, id, dir) {
  const arr = findArr(kind), i = arr.findIndex((x) => x.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  if (kind === 'd') persist(); else touch(dungeon());
  render(true);
}

const A = {
  noop() {},
  home: () => go('home'),
  up,
  'open-d': (t) => go('dungeon', t.dataset.id),
  'open-b': (t) => go('boss', S.d, t.dataset.id),
  'nav-b': (t) => {
    const d = dungeon(); if (!d || S.view !== 'boss') return;
    const i = d.bosses.findIndex((b) => b.id === S.b) + Number(t.dataset.dir);
    if (i >= 0 && i < d.bosses.length) go('boss', S.d, d.bosses[i].id);
  },
  async mode(t) { if (cfg.mode === t.dataset.mode) return; cfg.mode = t.dataset.mode; S.open = null; S.mini = 0; render(true); const r = await window.dh.setCfg({ mode: cfg.mode }); cfg = r.cfg; },
  'toggle-edit': () => { if (cfg.layout !== 'grand') return; S.edit = !S.edit; render(true); },
  async pin() { const r = await window.dh.setCfg({ pin: !cfg.pinned }); cfg = r.cfg; renderBar(); toast(cfg.pinned ? 'Reste au premier plan' : 'Premier plan désactivé'); },
  async layout(t) {
    const to = t.dataset.to;
    if (!to || to === cfg.layout) return;
    if (to === 'mini' && S.view === 'boss' && S.open) { const k = miniMechs().findIndex((m) => m.id === S.open); if (k >= 0) S.mini = k; }
    if (lbOpen()) $('#lightbox').close();
    const r = await window.dh.setLayout(to);
    cfg = r.cfg;
    const open = S.open;
    render();
    if (to === 'grand' && open) { const el = document.getElementById(`m-${open}`); if (el) el.scrollIntoView({ block: 'start' }); }
  },
  'mini-step': (t) => miniStep(Number(t.dataset.dir)),
  async 'mini-open'() {
    const ms = miniMechs();
    if (ms.length) { S.open = ms[Math.min(S.mini || 0, ms.length - 1)].id; S.autoOpen = true; }
    A.layout({ dataset: { to: 'compact' } });
  },
  mtoggle: (t) => setOpen(t.dataset.mid),
  settings: openSettings,
  'install-update': () => window.dh.installUpdate(),
  'win-min': () => window.dh.minimize(),
  'win-max': () => window.dh.maximize(),
  'win-close': () => window.dh.close(),
  async 'copy-intro'() { const d = dungeon(); const txt = discordIntro(d); await window.dh.copy(txt); toast(`Intro copiée · ${txt.length} caractères`); },
  async 'copy-boss'() {
    const d = dungeon(), b = boss(), txt = discordBoss(d, b);
    await window.dh.copy(txt);
    const g = new Set(visibleMechs(d, b).map((m) => m.media).filter(Boolean)).size;
    toast(`Copié pour Discord · ${txt.length} caractères${g ? ` · glisse ${g > 1 ? `les ${g} GIF` : 'le GIF'} à côté` : ''}`, txt.length > 2000);
  },
  'export-d': () => { const d = dungeon(); exportPack([d], d.name); },
  zoom: (t) => openLightbox(t.dataset.mid, t.dataset.media),
  'show-media': (t) => window.dh.showMedia(t.dataset.media),
  async 'add-d'() {
    const v = await formDungeon(null); if (!v) return;
    const d = { id: uid('d'), builtin: false, ...v, bosses: [] };
    lib.dungeons.push(d); await persist(); go('dungeon', d.id);
  },
  async 'edit-d'(t) {
    const d = lib.dungeons.find((x) => x.id === t.dataset.id); if (!d) return;
    const v = await formDungeon(d); if (!v) return;
    Object.assign(d, v); await touch(d); render(true);
  },
  async 'add-b'() {
    const d = dungeon(); const v = await formBoss(null); if (!v) return;
    d.bosses.push({ id: uid('b'), ...v, mechanics: [] }); await touch(d); render(true);
  },
  async 'edit-b'(t) {
    const d = dungeon(); const b = d.bosses.find((x) => x.id === t.dataset.id); if (!b) return;
    const v = await formBoss(b); if (!v) return;
    Object.assign(b, v); await touch(d); render(true);
  },
  async 'add-m'() {
    const d = dungeon(), b = boss(); const v = await formMech(null); if (!v) return;
    const m = { id: uid('m'), ...v };
    b.mechanics.push(m); await touch(d); render(true);
    const el = document.getElementById(`m-${m.id}`); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  },
  async 'edit-m'(t) {
    const d = dungeon(), b = boss(); const m = b.mechanics.find((x) => x.id === t.dataset.id); if (!m) return;
    const v = await formMech(m); if (!v) return;
    Object.assign(m, v); await touch(d); render(true);
  },
  del: (t) => del(t.dataset.kind, t.dataset.id),
  move: (t) => move(t.dataset.kind, t.dataset.id, Number(t.dataset.dir)),
};

/* ---------- events ---------- */
function bindEvents() {
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || t.disabled || t.closest('dialog')) return;
    const fn = A[t.dataset.act];
    if (fn) fn(t);
  });
  document.addEventListener('dragstart', (e) => {
    const box = e.target.closest && e.target.closest('[data-drag]');
    if (!box) return;
    e.preventDefault();
    window.dh.dragMedia(box.dataset.drag);
  });
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (el && el.closest && el.closest('.media-box') && (el.tagName === 'IMG' || el.tagName === 'VIDEO')) el.closest('.media-box').classList.add('missing');
  }, true);
  document.addEventListener('keydown', (e) => {
    if (capturing) { finishCapture(e); return; }
    if (document.querySelector('dialog[open]')) {
      if ($('#lightbox').open && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); lbStep(e.key === 'ArrowLeft' ? -1 : 1); }
      if ($('#lightbox').open && e.key === ' ') { e.preventDefault(); const p = [...players].find((x) => x.el.closest('#lightbox')); if (p) p.toggle(); }
      return;
    }
    if (isMini()) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); miniStep(e.key === 'ArrowLeft' ? -1 : 1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); A['mini-open'](); }
      return;
    }
    const tg = e.target;
    if (tg && tg.closest && tg.closest('input, textarea, select')) return;
    if (e.ctrlKey && !e.altKey && (e.key === 'e' || e.key === 'E')) { e.preventDefault(); A['toggle-edit'](); return; }
    if (e.key === ' ') { const p = isCompact() ? [...players][0] : [...players].find((x) => x.visible && (x.playing || x.loaded)); if (p) { e.preventDefault(); p.toggle(); } return; }
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' || e.key === 'Backspace' || (e.altKey && e.key === 'ArrowLeft')) { e.preventDefault(); up(); return; }
    if (e.altKey) return;
    if (S.view === 'boss' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); A['nav-b']({ dataset: { dir: e.key === 'ArrowLeft' ? -1 : 1 } }); return; }
    if (/^[1-9]$/.test(e.key) || /^Digit[1-9]$/.test(e.code)) {
      const n = Number(/^[1-9]$/.test(e.key) ? e.key : e.code.slice(5)) - 1;
      if (S.view === 'home' && lib.dungeons[n]) go('dungeon', lib.dungeons[n].id);
      else if (S.view === 'dungeon' && dungeon().bosses[n]) go('boss', S.d, dungeon().bosses[n].id);
      else if (S.view === 'boss' && isCompact()) { const m = visibleMechs(dungeon(), boss())[n]; if (m) setOpen(m.id); }
    }
    if ((e.key === 'h' || e.key === 'H' || e.key === 'n' || e.key === 'N') && S.view !== 'home' && hasHard(dungeon())) A.mode({ dataset: { mode: /h/i.test(e.key) ? 'hard' : 'normal' } });
  });
  document.addEventListener('mouseup', (e) => { if (e.button === 3 && !document.querySelector('dialog[open]')) up(); });
  const lb = $('#lightbox');
  lb.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lb]');
    if (b) { if (b.dataset.lb === 'close') lb.close(); else lbStep(Number(b.dataset.lb)); return; }
    if (e.target === lb || e.target.classList.contains('lb-stage')) lb.close();
  });
  lb.addEventListener('close', () => {
    for (const p of [...players]) if (p.el.closest('#lightbox')) p.destroy();
    lb.innerHTML = '';
    for (const p of players) if (p.lbResume) { p.lbResume = false; if (p.visible !== false) p.play(); }
  });
  $('#bar').addEventListener('wheel', (e) => { if (isMini() && Math.abs(e.deltaY) > 2) { e.preventDefault(); miniStep(e.deltaY > 0 ? 1 : -1); } }, { passive: false });
  const st = $('#settings');
  st.addEventListener('click', (e) => { const t = e.target.closest('[data-s]'); if (t && t.tagName === 'BUTTON') settingsAction(t); else if (e.target === st) st.close(); });
  st.addEventListener('input', async (e) => {
    if (e.target.dataset.s !== 'op') return;
    const v = Number(e.target.value) / 100;
    $('#opLabel').textContent = `${Math.round(v * 100)} %`;
    const r = await window.dh.setCfg({ opacity: v }); cfg = r.cfg;
  });
  st.addEventListener('close', () => { if (capturing) { capturing = false; window.dh.pauseHotkey(false); } });
  window.dh.onWinState((s) => { maximized = !!s.maximized; renderBar(); });
  window.dh.onUpdateReady((u) => {
    updateReady = u.version;
    renderBar();
    if (!isMini()) toast(`Version ${u.version} prête : clique sur la flèche ronde en haut pour l’installer`);
  });
  let pendingContent = null;
  const applyContent = (c) => {
    if (document.querySelector('dialog[open]')) { pendingContent = c; setTimeout(() => { if (pendingContent === c) applyContent(c); }, 2000); return; }
    pendingContent = null;
    lib = c.library; builtinIds = c.builtinIds || builtinIds; builtinNames = c.builtinNames || builtinNames; contentVersion = c.contentVersion || contentVersion;
    render(true);
    if (!isMini()) toast('Contenu mis à jour : nouvelles mécas disponibles');
  };
  window.dh.onContentUpdated(applyContent);
}

async function boot() {
  const r = await window.dh.init();
  lib = r.library; cfg = { ...cfg, ...r.cfg }; builtinIds = r.builtinIds; builtinNames = r.builtinNames || []; hotkeyOk = r.hotkeyOk; appVersion = r.version;
  updateReady = r.updateReady || null; contentVersion = r.contentVersion || 0;
  const last = cfg.last;
  if (last && lib.dungeons.some((d) => d.id === last.d)) {
    const d = lib.dungeons.find((x) => x.id === last.d);
    S.d = d.id;
    S.view = last.view === 'boss' && d.bosses.some((b) => b.id === last.b) ? 'boss' : 'dungeon';
    S.b = S.view === 'boss' ? last.b : null;
  }
  bindEvents();
  render();
  if (cfg.hotkey && !hotkeyOk) toast(`Le raccourci ${accLabel(cfg.hotkey)} est déjà pris : change-le dans les réglages`, true);
}

/* test hook (read-only helpers for the self-test; harmless in the app) */
window.__dh = { S, get lib() { return lib; }, get cfg() { return cfg; }, get players() { return [...players]; }, discordBoss, discordIntro, go, A, importPack, openSettings, render, setOpen };

boot();
