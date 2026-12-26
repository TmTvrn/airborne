// Small pieces every screen is sewn together from.
export const button = (action, label, more = '') => `<button type="button" class="main" data-do="${action}" ${more}><span>${label}</span></button>`;
export const minor = (action, label, more = '') => `<button type="button" class="minor" data-do="${action}" ${more}><span>${label}</span></button>`;
/** What a key does. With an action the mouse may press it too. */
export const hint = (glyph, label, action = '') => (action ? `<button type="button" class="hint-key" tabindex="-1" data-do="${action}"><kbd data-g="${glyph}"></kbd>${label}</button>` : `<span class="hint-key"><kbd data-g="${glyph}"></kbd>${label}</span>`);
export const footer = (...hints) => `<footer>${hints.join('')}</footer>`;
/** A leaf that is earned, or the hole where it goes. */
export const leaf = (on) => `<svg class="leaf${on ? ' on' : ''}" viewBox="0 0 40 44"><path class="face" d="M20 42C3 35 -1 15 19 2C40 15 38 34 20 42Z"/><path class="vein" d="M20 42V10M20 33L10 24M20 33L30 23M20 23L13 16M20 23L28 15"/></svg>`;
export const leafRow = (list) => `<span class="leaves">${list.map(leaf).join('')}</span>`;
export const crumb = '<svg class="crumb" viewBox="0 0 32 28"><path d="M4 17Q1 8 10 5Q17 0 24 6Q33 11 28 20Q23 29 13 25Q6 25 4 17Z" fill="#f0b25c" stroke="#5b2c26" stroke-width="2.4"/><path d="M8 13q5 -6 11 -4" stroke="#fff0c4" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="13" cy="18" r="1.8" fill="#8f4a2a"/><circle cx="21" cy="15" r="2.2" fill="#8f4a2a"/><circle cx="20" cy="21" r="1.4" fill="#8f4a2a"/></svg>';
export const crown = '<svg class="crown" viewBox="0 0 36 28"><path d="M4 24L2 7L11 14L18 2L25 14L34 7L32 24Z" fill="#f7cf94" stroke="#5b2c26" stroke-width="2.6" stroke-linejoin="round"/></svg>';
/** Brown paper, a string, no sender. */
export const parcel = '<svg class="parcel" viewBox="0 0 56 50"><g stroke="#4a2418" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M5 19L8 45Q28 50 49 45L51 19Q28 25 5 19Z" fill="#c98a55"/><path d="M3 12Q28 5 53 12L52 21Q28 28 4 21Z" fill="#e2ab74"/><path d="M24 9L25 47M31 9L31 47" stroke="#b8322f" stroke-width="3" fill="none"/><path d="M28 11Q8 5 13 -1Q22 -3 28 10Q36 -5 43 1Q46 7 28 11" fill="#e2564a"/></g><path d="M12 32l7 -2M13 37l5 -1" stroke="#7a4a2c" stroke-width="2"/></svg>';
export const thousands = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');

/** Sets text only when it changed. Screens are drawn sixty times a second, the page does not have to know. */
export const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
