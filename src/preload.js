'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dh', {
  init: () => ipcRenderer.invoke('init'),
  saveLibrary: (lib) => ipcRenderer.invoke('lib:save', lib),
  resetBuiltins: () => ipcRenderer.invoke('lib:reset-builtins'),
  setCfg: (patch) => ipcRenderer.invoke('cfg:set', patch),
  pauseHotkey: (paused) => ipcRenderer.invoke('hotkey:pause', paused),
  pickMedia: () => ipcRenderer.invoke('media:pick'),
  showMedia: (name) => ipcRenderer.invoke('media:show', name),
  mediaExists: (name) => ipcRenderer.invoke('media:exists', name),
  dragMedia: (name) => ipcRenderer.send('media:drag', name),
  copy: (text) => ipcRenderer.invoke('clipboard:write', text),
  exportPack: (dungeons, suggested) => ipcRenderer.invoke('pack:export', { dungeons, suggested }),
  importPack: (file) => ipcRenderer.invoke('pack:import', file),
  openData: () => ipcRenderer.invoke('app:open-data'),
  setLayout: (layout) => ipcRenderer.invoke('win:layout', layout),
  minimize: () => ipcRenderer.invoke('win:minimize'),
  maximize: () => ipcRenderer.invoke('win:maximize'),
  close: () => ipcRenderer.invoke('win:close'),
  onWinState: (fn) => ipcRenderer.on('win-state', (_e, s) => fn(s)),
  onUpdateReady: (fn) => ipcRenderer.on('update-ready', (_e, s) => fn(s)),
  onContentUpdated: (fn) => ipcRenderer.on('content-updated', (_e, s) => fn(s)),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  checkUpdates: () => ipcRenderer.invoke('update:check'),
});
