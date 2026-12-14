'use strict';
/* V2 self-test: compact window, GIF player, layout switch, remembered page and sizes. */
const fs = require('fs');
const path = require('path');

module.exports = (h) => {
  const out = process.env.DH_OUT || '/tmp/dh-test2';
  const phase = process.env.DH_PHASE || 'main';
  fs.mkdirSync(out, { recursive: true });
  const log = [];
  const L = (...a) => log.push(a);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = (code) => h.win.webContents.executeJavaScript(code, true);
  const shot = async (name) => { await wait(120); const img = await h.win.webContents.capturePage(); fs.writeFileSync(path.join(out, name + '.png'), img.toPNG()); };
  const key = async (k, mods) => {
    h.win.webContents.sendInputEvent({ type: 'keyDown', keyCode: k, modifiers: mods || [] });
    if (k.length === 1) h.win.webContents.sendInputEvent({ type: 'char', keyCode: k, modifiers: mods || [] });
    h.win.webContents.sendInputEvent({ type: 'keyUp', keyCode: k, modifiers: mods || [] });
    await wait(350);
  };
  const pl = () => js('(()=>{const p=__dh.players[0]; return p ? {i:p.i,count:p.count,playing:p.playing,speed:p.speed,ready:p.el.classList.contains("ready"),fallback:p.el.classList.contains("fallback"),mid:p.mid} : null})()');
  const errors = [];
  h.win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message); });

  h.win.webContents.once('did-finish-load', async () => {
    try {
      await wait(900);
      if (phase === 'migrate') {
        L('layout', h.cfg().layout, 'bounds', h.win.getBounds(), 'onTop', h.win.isAlwaysOnTop(), 'pinGrand', h.cfg().pinGrand, 'boundsGrand', h.cfg().boundsGrand);
        const lib = JSON.parse(fs.readFileSync(h.LIB_FILE(), 'utf8'));
        L('builtinVersion', lib.builtinVersion, 'summaries', lib.dungeons[0].bosses.flatMap((b) => b.mechanics.map((m) => !!m.summary)));
        await shot('m1-migrated');
        throw 'done';
      }
      L('start layout', h.cfg().layout, 'bounds', h.win.getBounds(), 'onTop', h.win.isAlwaysOnTop(), 'min', h.win.getMinimumSize());
      L('view', await js('__dh.S.view'), 'rows', await js('[...document.querySelectorAll(".c-row-title")].map(e=>e.textContent)'));
      await shot('01-c-home');
      await key('1');
      L('after 1', await js('__dh.S.view+" "+__dh.S.d'));
      await shot('02-c-dungeon');
      await key('1');
      L('after 1 again', await js('__dh.S.view+" "+__dh.S.b'), 'mechs', await js('document.querySelectorAll(".c-mech").length'));
      await shot('03-c-boss');
      await js('document.querySelector(".c-mech .c-play").click()');
      await wait(1500);
      const a = await pl();
      L('opened', await js('__dh.S.open'), 'player', a);
      await shot('04-c-open-playing');
      await wait(1000);
      const b = await pl();
      L('frames advanced', b.i !== a.i, a.i, '->', b.i);
      await key('Space');
      const c1 = await pl(); await wait(700); const c2 = await pl();
      L('paused', c1.playing, 'frame held', c1.i === c2.i, c2.i);
      await js('document.querySelector(\'.player [data-p="speed"]\').click()');
      await js('(()=>{const b=document.querySelector(".p-bar"),r=b.getBoundingClientRect();b.dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:r.left+r.width*0.5,clientY:r.top+3}))})()');
      await wait(600);
      L('after seek 50% + speed', await pl(), 'speed label', await js('document.querySelector(\'.player [data-p="speed"]\').textContent'));
      await shot('05-c-paused-seek');
      await key('Space'); await wait(800);
      L('resumed at 0.5x', await pl());
      await key('2');
      await wait(800);
      L('after key 2: open', await js('__dh.S.open'), 'open count', await js('document.querySelectorAll(".c-mech.open").length'), 'players', await js('__dh.players.length'));
      await js('document.getElementById("view").scrollTop=0'); await wait(200);
      await shot('06-c-second-open');
      // zoom from player → lightbox
      await js('document.querySelector(\'.player [data-p="zoom"]\').click()'); await wait(800);
      L('lightbox', await js('document.getElementById("lightbox").open'), await js('document.querySelector(".lb-title").textContent'));
      await shot('07-c-lightbox');
      await js('document.getElementById("lightbox").close()'); await wait(200);
      // next boss
      await key('Right'); await wait(500);
      L('after Right', await js('__dh.S.b'), 'open reset', await js('__dh.S.open'));
      await shot('08-c-veltiras');
      await key('3'); await wait(400);
      L('meteores (no gif) open', await js('__dh.S.open'), 'has player', await js('!!document.querySelector(".c-mech.open .player")'), 'steps', await js('document.querySelectorAll(".c-mech.open .c-steps li").length'));
      await shot('09-c-meteores');
      // Normal mode on Bakarma
      await key('Left');
      await js('document.querySelector(\'#bar [data-mode="normal"]\').click()'); await wait(400);
      L('normal bakarma mechs', await js('document.querySelectorAll(".c-mech").length'), await js('(document.querySelector(".c-hidden")||{}).textContent'));
      await shot('10-c-normal');
      await js('document.querySelector(\'#bar [data-mode="hard"]\').click()'); await wait(300);
      // back navigation
      await key('Escape');
      L('esc → ', await js('__dh.S.view'));
      await shot('11-c-dungeon-rules');
      await js('document.querySelector(\'.c-row[data-id="valkan"]\').click()'); await wait(300);
      await js('document.querySelector(".c-mech .c-play").click()'); await wait(1500);
      await shot('12-c-valkan-open');
      // settings in compact
      await js('document.querySelector(\'#bar [data-act="settings"]\').click()'); await wait(400);
      await shot('13-c-settings');
      await js('document.getElementById("settings").close()');
      // → grand
      const cb = h.win.getBounds();
      await js('document.querySelector(\'#bar [data-act="layout"]\').click()'); await wait(1200);
      L('grand', h.cfg().layout, h.win.getBounds(), 'onTop', h.win.isAlwaysOnTop(), 'min', h.win.getMinimumSize(), 'view', await js('__dh.S.view+" "+__dh.S.b'), 'players', await js('__dh.players.length'));
      await shot('14-g-boss');
      h.win.setBounds({ x: 100, y: 60, width: 1000, height: 700 }); await wait(700);
      await js('document.querySelector(\'#bar [data-act="layout"]\').click()'); await wait(900);
      L('back to compact', h.win.getBounds(), 'same as before', JSON.stringify(h.win.getBounds()) === JSON.stringify(cb), 'onTop', h.win.isAlwaysOnTop());
      await js('document.querySelector(\'#bar [data-act="layout"]\').click()'); await wait(900);
      L('grand again', h.win.getBounds());
      await shot('15-g-boss-1000');
      await js('document.querySelector(\'#bar [data-act="layout"]\').click()'); await wait(900);
      // remembered page after reload
      await js('__dh.go("boss","berceau-nihility","veltiras")'); await wait(800);
      h.win.webContents.reload(); await wait(1600);
      L('after reload', await js('__dh.S.view+" "+__dh.S.d+" "+__dh.S.b'), h.cfg().layout);
      // grand edit: summary field present
      await js('document.querySelector(\'#bar [data-act="layout"]\').click()'); await wait(900);
      await js('document.querySelector(\'#bar [data-act="toggle-edit"]\').click()'); await wait(300);
      await js('document.querySelector(\'[data-act="edit-m"]\').click()'); await wait(400);
      L('form summary', await js('document.querySelector("#form input[name=summary]").value'));
      await shot('16-g-form');
      await js('document.querySelector("#form [data-close]").click()');
      await js('document.querySelector(\'#bar [data-act="layout"]\').click()'); await wait(900);
      L('edit off in compact', await js('__dh.S.edit'));
      const cfgFile = JSON.parse(fs.readFileSync(path.join(h.app.getPath('userData'), 'config.json'), 'utf8'));
      L('config.json', cfgFile);
      L('console errors', errors);
    } catch (e) { if (e !== 'done') L('ERROR', String(e && e.stack || e)); }
    fs.writeFileSync(path.join(out, `log-${phase}.json`), JSON.stringify(log, null, 1));
    h.app.quit();
  });
};
