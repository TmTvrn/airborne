// The desktop shell around the page, if there is one. In a browser every wish is simply not granted.
// The shell's preload script puts `airborneShell` on the window: { deed(apiName), quit(), fullscreen(on) }.
const host = globalThis.airborneShell;
export const shell = {
  /** True inside a window of its own, where there is something to quit. */
  here: !!host,
  /** An achievement, by the name Steam knows it. Asking twice for the same one does no harm. */
  deed: (name) => host?.deed?.(name),
  quit: () => host?.quit?.(),
};
