'use strict';
/* 2.1 self-test: slower GIFs, 3 plays then stop, one-line bar, layout cycle, Ludra removal, V2 migration. */
const fs = require('fs');
const path = require('path');

module.exports = (h) => {
  const out = process.env.DH_OUT || '/tmp/dh-test4';
  const phase = process.env.DH_PHASE || 'main';
  fs.mkdirSync(out, { recursive: true });
  const log = [];
  const L = (...a) => log.push(a);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = (code) => h.win.webContents.executeJavaScript(code, true);
  const shot = async (name) => { await wait(150); fs.writeFileSync(path.join(out, name + '.png'), (await h.win.webContents.capturePage()).toPNG()); };
  const key = async (k) => { h.win.webContents.sendInputEvent({ type: 'keyDown', keyCode: k }); h.win.webContents.sendInputEvent({ type: 'keyUp', keyCode: k }); await wait(300); };
  const P = (sel = '') => js(`(()=>{const ps=__dh.players${sel};const p=Array.isArray(ps)?ps[0]:ps;return p?{i:p.i,count:p.count,dur:p.dur,playing:p.playing,plays:p.plays,ended:p.ended,start:p.startFrame,loop:(p.loopEl||{}).textContent,btn:(p.btn||{}).title,mid:p.mid}:null})()`);
  const errors = [];
  h.win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });

  h.win.webContents.once('did-finish-load', async () => {
    try {
      await wait(900);
      if (phase === 'migrate') {
        const lib = JSON.parse(fs.readFileSync(h.LIB_FILE(), 'utf8'));
        const tp = lib.dungeons[0].bosses[0].mechanics.find((m) => m.id === 'bakarma-teleport');
        L('migrated lib', lib.builtinVersion, lib.dungeons.map((d) => d.id), 'teleport', tp.mediaFrom, tp.mediaStart);
        const src = path.join(__dirname, '..', 'src', 'media');
        L('media-builtin refreshed', fs.readdirSync(src).map((f) => fs.readFileSync(path.join(src, f)).equals(fs.readFileSync(path.join(h.app.getPath('userData'), 'media-builtin', f)))));
        L('cfg', h.cfg().layout, 'pins', h.cfg().pinMini, h.cfg().pinCompact, h.cfg().pinGrand, 'bounds', h.win.getBounds());
        throw 'done';
      }
      L('start', h.cfg().layout, h.win.getBounds(), 'rows', await js('[...document.querySelectorAll(".c-row-title")].map(e=>e.textContent)'));
      await js('__dh.go("boss","berceau-nihility","bakarma")'); await wait(300);
      await js('__dh.setOpen("bakarma-cones")'); await wait(1300);
      const a = await P(); await wait(1000); const b = await P();
      L('slowed: frame ms', a.dur, 'frames in 1 s', b.i - a.i, 'loop label', b.loop);
      await js('__dh.players[0].speed = 14'); // fast-forward to check the 3-play stop
      let st = null;
      for (let k = 0; k < 60; k++) { await wait(500); st = await P(); if (st.ended) break; }
      L('after 3 plays', st);
      await js('document.querySelector(".c-mech.open").scrollIntoView({block:"start"})');
      await shot('01-c-ended');
      await js('__dh.players[0].speed = 1; document.querySelector(\'.player [data-p="toggle"]\').click()'); await wait(500);
      L('replay', await P());
      await js('__dh.setOpen("bakarma-teleport")'); await wait(1200);
      L('teleport start frame', (await P()).start);
      // → one line
      const cb = h.win.getBounds();
      await js('document.querySelector(\'#bar [data-to="mini"]\').click()'); await wait(900);
      const mb = h.win.getBounds();
      L('mini', h.cfg().layout, mb, 'right edge aligned', mb.x + mb.width === cb.x + cb.width, 'onTop', h.win.isAlwaysOnTop(), 'min/max', h.win.getMinimumSize(), h.win.getMaximumSize(), 'maximizable', h.win.isMaximizable(), 'S.mini', await js('__dh.S.mini'), 'text', await js('document.querySelector(".mi-text").textContent'));
      await shot('02-mini');
      await js('document.querySelector(\'[data-act="mini-step"][data-dir="1"]\').click()'); await wait(200);
      L('next', await js('document.querySelector(".mi-text b").textContent'));
      await key('Right');
      L('key right (wrap)', await js('document.querySelector(".mi-text b").textContent'));
      await js('document.getElementById("bar").dispatchEvent(new WheelEvent("wheel",{deltaY:100,bubbles:true,cancelable:true}))'); await wait(200);
      L('wheel', await js('document.querySelector(".mi-text b").textContent'));
      await shot('03-mini-next');
      h.win.setSize(700, 46); await wait(400);
      await shot('04-mini-wide');
      L('mini resized', h.win.getBounds());
      // click text → pense-bête on that mechanic, playing
      await js('document.querySelector(".mi-text").click()'); await wait(1600);
      L('from mini', h.cfg().layout, h.win.getBounds(), 'open', await js('__dh.S.open'), 'player', await P());
      await shot('05-compact-from-mini');
      // → grand
      await js('document.querySelector(\'#bar [data-to="grand"]\').click()'); await wait(1800);
      L('grand', h.win.getBounds(), 'max', h.win.getMaximumSize(), 'maximizable', h.win.isMaximizable(), 'players', await js('__dh.players.map(p=>p.mid+":"+(p.playing?"play":"stop")+":"+p.visible)'));
      await shot('06-grand');
      await js('document.querySelector(\'.mech .player [data-p="zoom"]\').click()'); await wait(1500);
      L('lightbox', await js('__dh.players.map(p=>(p.el.closest("#lightbox")?"LB:":"")+p.mid+":"+(p.playing?"play":"stop"))'));
      await shot('07-lightbox');
      await js('document.getElementById("lightbox").close()'); await wait(500);
      L('after lightbox', await js('__dh.players.map(p=>p.mid+":"+(p.playing?"play":"stop"))'));
      // grand → one line → pense-bête: sizes remembered
      await js('document.querySelector(\'#bar [data-to="mini"]\').click()'); await wait(900);
      L('mini again', h.win.getBounds());
      await js('document.querySelector(\'#bar [data-to="compact"]\').click()'); await wait(900);
      L('compact again', h.win.getBounds(), 'max', h.win.getMaximumSize());
      await js('__dh.openSettings()'); await wait(400);
      await js('document.querySelector(\'[data-s="pin"][data-l="mini"]\').click()'); await wait(300);
      L('pins', h.cfg().pinMini, h.cfg().pinCompact, h.cfg().pinGrand);
      await shot('08-settings');
      await js('document.querySelector(\'[data-s="pin"][data-l="mini"]\').click()'); await wait(200);
      await js('document.getElementById("settings").close()');
      await js('document.querySelector(\'#bar [data-to="mini"]\').click()'); await wait(800);
      h.win.webContents.reload(); await wait(1500);
      L('reload in mini', h.cfg().layout, await js('document.body.className'), await js('document.querySelector(".mi-text").textContent'));
      const cfgFile = JSON.parse(fs.readFileSync(path.join(h.app.getPath('userData'), 'config.json'), 'utf8'));
      L('config', cfgFile);
      L('console errors', errors);
    } catch (e) { if (e !== 'done') L('ERROR', String(e && e.stack || e)); }
    fs.writeFileSync(path.join(out, `log-${phase}.json`), JSON.stringify(log, null, 1));
    h.app.quit();
  });
};
