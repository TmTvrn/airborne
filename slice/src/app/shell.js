// The desktop shell around the page, if there is one (desktop/preload.cjs puts it there), and what a browser does instead.
const host = globalThis.airborneShell, page = globalThis.document;

export const shell = {
  /** True inside a window of its own, where there is something to quit. */
  here: !!host,
  /** An achievement, by the name Steam knows it. Asking twice for the same one does no harm. */
  deed: (name) => host?.deed(name),
  quit: () => host?.quit(),
  /** Keeps a photograph and answers where, or an empty word. A browser has its own folder for that. */
  async album(blob) {
    if (host?.keepPicture) return (await host.keepPicture(new Uint8Array(await blob.arrayBuffer()))) ? 'your pictures, under Airborne' : '';
    const a = page.createElement('a'), url = URL.createObjectURL(blob), at = new Date(); at.setMinutes(at.getMinutes() - at.getTimezoneOffset());
    a.href = url; a.download = `Airborne ${at.toISOString().slice(0, 19).replace('T', ' ').replaceAll(':', '.')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 9000);
    return 'your downloads';
  },
  /** The save file, looking like the browser's own storage. */
  store: host ? { getItem: host.readSave, setItem: host.writeSave } : null,
};

/**
 * Fullscreen belongs to the window. A browser lets go of it on Escape, which the game needs for its pause, so the shell does it itself.
 * What the shell hands over is a copy, so changes are noted here.
 */
let full = !!host?.fullscreen;
export const screen = {
  get full() { return host ? full : !!page.fullscreenElement; },
  set(on) {
    if (on === this.full) return;
    if (host) host.setFullscreen(on); else (on ? page.documentElement.requestFullscreen?.() : page.exitFullscreen?.())?.catch?.(() => {});
  },
  /** Tells whenever it changed, whoever did it. */
  watch(tell) { if (host) host.onFullscreen((on) => tell(full = on)); else page.addEventListener('fullscreenchange', () => tell(this.full)); },
};
