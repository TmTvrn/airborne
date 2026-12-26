// What the page may do: show itself. Nothing comes in from outside and nothing goes out.
import { readFile } from 'node:fs/promises';

export const SCHEME = 'airborne', ORIGIN = `${SCHEME}://game`;
// The whole game is one page with its code and styles inside. Pictures and sounds are made by that code.
const RULES = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'";
const WITHIN = [`${ORIGIN}/`, 'data:', 'blob:', 'devtools:'];

/** Answers the one address there is with the one page there is. */
export function serve(protocol, page) {
  protocol.handle(SCHEME, async ({ url }) => {
    if (url.split('?')[0] !== `${ORIGIN}/`) return new Response('', { status: 404 });
    return new Response(await readFile(page), { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': RULES } });
  });
}
export const allowed = (url) => WITHIN.some((start) => url.startsWith(start));

export function fence(session) {
  session.webRequest.onBeforeRequest(({ url }, answer) => answer({ cancel: !allowed(url) }));
  session.setPermissionRequestHandler((_, what, answer) => answer(false));
  session.setPermissionCheckHandler(() => false);
  session.on('will-download', (e) => e.preventDefault());
}
/** For every page that is ever made: no new windows and no way to anywhere else. */
export function lock(contents) {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (e, url) => { if (!allowed(url)) e.preventDefault(); });
  contents.on('will-attach-webview', (e) => e.preventDefault());
}
