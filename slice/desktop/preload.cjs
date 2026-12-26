// The one window in the wall: what the game may ask of the computer. src/app/shell.js is the other side.
const { contextBridge, ipcRenderer } = require('electron');

const start = ipcRenderer.sendSync('hello'), saves = { ...start.saves };
contextBridge.exposeInMainWorld('airborneShell', {
  deck: start.deck,
  fullscreen: start.fullscreen,
  setFullscreen: (on) => ipcRenderer.send('fullscreen', !!on),
  onFullscreen: (tell) => { ipcRenderer.on('fullscreen', (_, on) => tell(on)); },
  deed: (name) => ipcRenderer.send('deed', String(name)),
  quit: () => ipcRenderer.send('quit'),
  /** A finished photograph, as bytes. Answers the name of the file, or null. */
  keepPicture: (bytes) => ipcRenderer.invoke('picture', bytes),
  // Looks like localStorage. It waits for the disk, so nothing is lost when the window closes right after.
  readSave: (slot) => saves[slot] ?? null,
  writeSave(slot, text) { saves[slot] = text; if (!ipcRenderer.sendSync('save', slot, text)) throw new Error('The disk said no'); },
});
