'use strict';
/* End-to-end self-test: drives the real window, logs results and takes screenshots. */
const fs = require('fs');
const path = require('path');
const { dialog, globalShortcut } = require('electron');

module.exports = (h) => {
  const out = process.env.DH_OUT || '/tmp/dh-test';
  fs.mkdirSync(out, { recursive: true });
  const log = [];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = (code) => h.win.webContents.executeJavaScript(code, true);
  const shot = async (name) => { const img = await h.win.webContents.capturePage(); fs.writeFileSync(path.join(out, name + '.png'), img.toPNG()); };
  const L = (...a) => log.push(a);
  const lib = () => JSON.parse(fs.readFileSync(h.LIB_FILE(), 'utf8'));

  h.win.webContents.once('did-finish-load', async () => {
    try {
      h.win.setSize(1100, 780);
      await wait(900);
      L('title', await js('document.title'));
      L('home cards', await js('[...document.querySelectorAll(".dcard-name")].map(e=>e.textContent)'));
      L('hotkey registered', globalShortcut.isRegistered('Control+Alt+D'));
      await shot('01-home');

      await js('document.querySelector(\'[data-act="open-d"][data-id="berceau-nihility"]\').click()');
      await wait(400);
      await shot('02-dungeon-hard');
      L('intro (hard)', await js('__dh.discordIntro(__dh.lib.dungeons[0])'));

      await js('document.querySelector(\'[data-act="open-b"][data-id="bakarma"]\').click()');
      await wait(1800);
      await shot('03-bakarma-hard');
      L('bakarma imgs loaded', await js('[...document.querySelectorAll(".media-box img")].map(i=>i.naturalWidth+"x"+i.naturalHeight)'));
      L('bakarma count line', await js('document.querySelector(".count").textContent'));
      await js('document.getElementById("view").scrollTop = 99999'); await wait(500);
      await shot('04-bakarma-hard-bottom');

      for (const b of ['bakarma', 'veltiras', 'valkan']) L('discord ' + b, await js(`(()=>{const d=__dh.lib.dungeons[0];return __dh.discordBoss(d,d.bosses.find(x=>x.id==="${b}"))})()`));

      // Normal mode hides HM-only mechanics
      await js('document.querySelector(\'#bar [data-mode="normal"]\').click()'); await wait(500);
      L('bakarma normal: mechanics shown', await js('document.querySelectorAll(".mech").length'), await js('(document.querySelector(".hidden-note")||{}).textContent'));
      await shot('05-bakarma-normal');
      await js('document.querySelector(\'#bar [data-mode="hard"]\').click()'); await wait(300);

      // keyboard: right arrow → next boss
      h.win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Right' }); h.win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Right' });
      await wait(300); h.win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Right' }); h.win.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Right' });
      await wait(1800);
      L('after 2x Right', await js('__dh.S.b'));
      await shot('06-valkan');
      await js('document.getElementById("view").scrollTop = 99999'); await wait(500);
      await shot('07-valkan-bottom');

      // lightbox
      await js('document.querySelector(".mech .media-box").click()'); await wait(900);
      L('lightbox open', await js('document.getElementById("lightbox").open'), await js('document.querySelector(".lb-title").textContent'));
      await shot('08-lightbox');
      h.win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Right' }); await wait(500);
      L('lightbox after Right', await js('document.querySelector(".lb-title").textContent'));
      await js('document.getElementById("lightbox").close()'); await wait(200);

      // Escape goes up
      h.win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' }); await wait(300);
      L('after Esc view', await js('__dh.S.view'));
      h.win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' }); await wait(300);
      L('after 2nd Esc view', await js('__dh.S.view'));

      // --- edit mode: add a mechanic to Dramata (new boss) ---
      await js('document.querySelector(\'[data-act="open-d"][data-id="nid-dramata"]\').click()'); await wait(300);
      await js('document.querySelector(\'#editBtn\').click()'); await wait(300);
      await shot('09-dramata-edit');
      await js('document.querySelector(\'[data-act="add-b"]\').click()'); await wait(400);
      await shot('10-form-boss');
      await js(`(()=>{const f=document.querySelector('#form form');f.elements.name.value='Durvati';f.elements.icon.value='🐍';f.elements.tip.value='Attirer la pluie de poison sur les **œufs**';f.requestSubmit();})()`);
      await wait(500);
      L('dramata bosses', lib().dungeons.find((d) => d.id === 'nid-dramata').bosses.map((b) => b.name), 'modified', lib().dungeons.find((d) => d.id === 'nid-dramata').modified);
      await js('document.querySelector(\'.brow[data-act="open-b"]\').click()'); await wait(300);
      await js('document.querySelector(\'[data-act="add-m"]\').click()'); await wait(400);
      await js(`(()=>{const f=document.querySelector('#form form');f.elements.title.value='Pluie de poison';f.querySelector('input[name=severity][value=commune]').checked=true;f.elements.when.value='~50 %';f.elements.hm.checked=true;f.elements.steps.value='Une zone verte suit un joueur\\n· il la pose sur un **œuf**\\nLes œufs détruits = moins d\\'adds';})()`);
      await shot('11-form-mech');
      await js('document.querySelector("#form form").requestSubmit()'); await wait(600);
      await shot('12-durvati-edit');
      L('durvati mech', JSON.stringify(lib().dungeons.find((d) => d.id === 'nid-dramata').bosses[0].mechanics[0]));
      // required field check: submit empty title → form stays open
      await js('document.querySelector(\'[data-act="add-m"]\').click()'); await wait(300);
      await js('document.querySelector("#form form").requestSubmit()'); await wait(300);
      L('empty title keeps form open', await js('document.getElementById("form").open'));
      await js('document.querySelector("#form [data-close]").click()'); await wait(200);
      await js('document.querySelector(\'#editBtn\').click()'); await wait(300);
      await shot('13-durvati-view');

      // --- export (stub save dialog) then re-import → conflict dialog ---
      const packFile = path.join(out, 'test.dhpack');
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: packFile });
      await js('__dh.go("dungeon","berceau-nihility")'); await wait(200);
      await js('document.querySelector(\'[data-act="export-d"]\').click()'); await wait(1200);
      const pack = JSON.parse(fs.readFileSync(packFile, 'utf8'));
      L('pack', pack.format, pack.dungeons.length, Object.keys(pack.media), fs.statSync(packFile).size);
      js(`__dh.importPack(${JSON.stringify(packFile)})`); await wait(700);
      L('conflict dialog open', await js('document.getElementById("ask").open'), await js('document.querySelector("#ask h2").textContent'));
      await shot('14-import-conflict');
      await js('[...document.querySelectorAll("#ask .btn")].find(b=>b.textContent==="Garder les deux").click()'); await wait(700);
      L('after keep both', lib().dungeons.map((d) => d.name));
      L('media dir', fs.readdirSync(h.MEDIA_DIR()));

      // settings
      await js('__dh.go("home")'); await wait(200);
      await js('document.querySelector("#bar [data-act=settings]").click()'); await wait(400);
      await shot('15-settings');
      // hotkey capture: Ctrl+Alt+K
      await js('document.querySelector(\'[data-s="hk"]\').click()'); await wait(300);
      h.win.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'K', modifiers: ['control', 'alt'] }); await wait(600);
      L('hotkey now', h.cfg().hotkey, 'registered', globalShortcut.isRegistered('Control+Alt+K'), 'old gone', !globalShortcut.isRegistered('Control+Alt+D'));
      await shot('16-settings-hotkey');
      // pin + opacity
      await js('document.querySelector(\'[data-s="top"]\').click()'); await wait(300);
      L('alwaysOnTop', h.win.isAlwaysOnTop(), h.cfg().alwaysOnTop);
      await js('document.querySelector(\'[data-s="close"]\').click()'); await wait(200);

      // delete a builtin (Ludra) → should stay deleted after reload
      await js('__dh.S.edit=true; __dh.render()'); await wait(200);
      await js('document.querySelector(\'[data-act="del"][data-kind="d"][data-id="ludra"]\').click()'); await wait(400);
      await shot('17-delete-confirm');
      await js('[...document.querySelectorAll("#ask .btn")].find(b=>b.textContent==="Supprimer").click()'); await wait(500);
      L('deletedBuiltins', lib().deletedBuiltins, lib().dungeons.map((d) => d.id));
      await js('__dh.S.edit=false; __dh.render()');
      h.win.webContents.reload(); await wait(1500);
      L('after reload cards', await js('[...document.querySelectorAll(".dcard-name")].map(e=>e.textContent)'));
      L('after reload hotkey', h.cfg().hotkey, globalShortcut.isRegistered('Control+Alt+K'));

      // reset builtins
      await js('__dh.openSettings()'); await wait(300);
      await js('document.querySelector(\'[data-s="reset"]\').click()'); await wait(400);
      await js('[...document.querySelectorAll("#ask .btn")].find(b=>b.textContent==="Restaurer").click()'); await wait(600);
      L('after reset', lib().dungeons.map((d) => d.id + (d.modified ? '*' : '')), 'dramata bosses', lib().dungeons.find((d) => d.id === 'nid-dramata').bosses.length);
      await js('document.getElementById("settings").close()');

      // small window layout
      h.win.setSize(700, 760); await js('__dh.go("boss","berceau-nihility","veltiras")'); await wait(1500);
      await shot('18-narrow-veltiras');
      h.win.setSize(1100, 780);
      L('console errors', errors);
    } catch (e) { L('ERROR', String(e && e.stack || e)); }
    fs.writeFileSync(path.join(out, 'log.json'), JSON.stringify(log, null, 1));
    h.app.quit();
  });
  const errors = [];
  h.win.webContents.on('console-message', (e) => { const lv = e.level; if (lv === 'error' || lv === 'warning' || lv === 3 || lv === 2) errors.push(e.message); });
};
