// The trophies: round patches of felt with one stitched picture each. Drawn around 0,0 within 26 units.
import { COAT } from './critters.js';

const INK = '#2a1526', eye = (x, y, r = 2.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#150c18" stroke="none"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.36}" fill="#fffbe6" stroke="none"/>`;
const small = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-7 -5Q-12 -14 -4 -11Q0 -20 4 -11Q12 -14 7 -5" fill="${COAT[c][2]}"/><circle r="8.5" fill="${COAT[c][1]}"/>${eye(-3, 0)}${eye(3.6, 0)}<path d="M-2 4.6Q0 3 2 4.6" fill="none"/></g>`;
const drop = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -11Q9 2 6 7Q0 13 -6 7Q-9 2 0 -11" fill="#b8f23c"/>`;
const nose = '<path d="M-20 16Q-14 -8 2 -7L10 -13Q17 -4 12 5L4 1Q-6 2 -8 20Z" fill="#d48a4a"/>';

const ART = {
  shoes: ['#6a4a9a', '<path d="M-17 -2Q-10 -8 -6 -2L4 4Q9 7 6 12H-17ZM1 -14Q7 -19 11 -13L19 -6Q23 -2 19 2H1Z" fill="#c67946"/><path d="M-11 -2L-9 3M5 -13L7 -8" fill="none"/>'],
  ship: ['#3f6d9a', '<path d="M-18 6H18L11 16H-11Z" fill="#a8713f"/><path d="M0 6V-2" fill="none"/><circle cx="-9" cy="-8" r="7" fill="#f0479c"/><circle cx="9" cy="-8" r="7" fill="#f5c338"/><circle cy="-12" r="7" fill="#74dfb2"/><path d="M-9 -1L-5 6M9 -1L5 6" fill="none"/>'],
  tower: ['#8a4a72', small(0, 13, 'yellow', 0.9) + small(-2, 0, 'orange', 0.75) + small(1, -11, 'blue', 0.62)],
  kite: ['#4f5f86', '<path d="M-2 -18L12 -4L-2 12L-14 -4Z" fill="#2fcfc0"/><path d="M-2 -18V12M-14 -4H12" fill="none"/><path d="M-2 12Q8 16 4 22" fill="none"/><path d="M3 15l6 -3l0 6zM5 21l-6 1l3 -5z" fill="#f0479c"/>'],
  double: ['#7a3552', `<g transform="translate(-4 0) scale(.8)">${nose}</g><g transform="translate(6 1) scale(-.8 .8)"><path d="M-20 16Q-14 -8 2 -7L10 -13Q17 -4 12 5L4 1Q-6 2 -8 20Z" fill="#b98a5a" stroke-dasharray="3 2"/></g>`],
  receipt: ['#3f7a62', '<path d="M-10 -17H10V15L6 11L2 15L-2 11L-6 15L-10 11Z" fill="#fff6dc"/><path d="M-6 -11H6M-6 -6H6M-6 -1H2" fill="none"/><path d="M-13 13L13 -13" stroke="#e2574d" stroke-width="4"/>'],
  bulk: ['#5a7a2c', '<circle r="15" fill="#b8f23c"/>' + small(-6, -4, 'green', 0.62) + small(6, -5, 'pink', 0.62) + small(0, 7, 'green', 0.62)],
  buffet: ['#9a5a2c', '<ellipse cy="10" rx="19" ry="6" fill="#fff6dc"/>' + small(-8, 2, 'green', 0.7) + small(8, 2, 'green', 0.7) + small(0, -5, 'pink', 0.7)],
  variety: ['#47206e', ['#b8f23c', '#ffd23c', '#ff7a33', '#ff4fa8', '#4a86ff'].map((c, i) => `<path transform="rotate(${i * 72})" d="M0 -3Q-8 -10 0 -19Q8 -10 0 -3" fill="${c}"/>`).join('') + '<circle r="4" fill="#fff0c4"/>'],
  legend: ['#a23c55', '<path d="M0 -18L5 -6L18 -6L8 3L12 16L0 8L-12 16L-8 3L-18 -6L-5 -6Z" fill="#f7cf94"/>' + eye(-3, 0) + eye(4, 0)],
  untouched: ['#5f8aa6', '<path d="M-13 -13Q0 -7 13 -13Q15 9 0 18Q-15 9 -13 -13" fill="#fff6dc"/><path d="M-6 1L-1 7L8 -5" fill="none" stroke="#5a7a2c" stroke-width="3.4"/>'],
  whisker: ['#7a2440', '<path d="M0 16C-24 1 -12 -18 0 -7C12 -18 24 1 0 16" fill="#f3ead6"/><path d="M-3 -9L3 -1L-3 4L3 13" fill="none" stroke-width="2.6"/>'],
  diet: ['#4d7a3a', '<path d="M-17 2H17Q15 17 0 17Q-15 17 -17 2" fill="#eccd94"/><path d="M-12 2Q-16 -10 -4 -8Q0 -19 5 -8Q17 -10 12 2" fill="#8fae3c"/>'],
  outside: ['#56406e', '<path d="M-11 17V-16H11V17Z" fill="#a8713f"/><circle cx="6" cy="2" r="1.8" fill="#f7cf94"/><path d="M-16 17H18" fill="none"/>' + small(0, -5, 'silver', 0.5)],
  post: ['#8a6a3f', '<path d="M-17 -10H17V12H-17Z" fill="#fff0c4"/><path d="M-17 -10L0 4L17 -10" fill="none"/><path d="M4 9L-4 15L4 21M-4 15H14" stroke="#e2574d" stroke-width="3" fill="none"/>'],
  leaves: ['#6f7a3a', '<path d="M-14 14Q-20 -12 14 -16Q16 12 -14 14" fill="#e9e2c0"/><path d="M-14 14Q-2 0 14 -16M-5 5L-8 -5M1 -2L8 0" fill="none"/>'],
  critic: ['#4d7ea6', '<path d="M4 -16V8" fill="none" stroke-width="3"/><path d="M4 -16Q15 -12 11 -2" fill="none" stroke-width="3"/><ellipse cx="-1" cy="9" rx="6" ry="4.6" fill="#a9d8f2"/><path d="M-15 -14L15 15" stroke="#e2574d" stroke-width="4"/>'],
  bless: ['#28785e', nose + drop(15, -13, 0.5) + drop(20, -3, 0.4) + '<path d="M13 8L22 14M10 11L14 20" fill="none"/>'],
  manners: ['#8a2f4a', '<path d="M-18 -16H18Q17 -8 12 -8Q9 -14 0 -13Q-9 -14 -12 -8Q-17 -8 -18 -16M-18 -14Q-9 4 -17 16H-19ZM18 -14Q9 4 17 16H19Z" fill="#c4506a"/>' + small(0, 6, 'yellow', 0.85)],
  pantry: ['#a2607a', '<path d="M-10 -8Q-13 -5 -13 0V13Q-13 17 -8 17H8Q13 17 13 13V0Q13 -5 10 -8Z" fill="#d5e6ff" fill-opacity=".55"/><path d="M-12 -8Q-10 -17 0 -17Q10 -17 12 -8Z" fill="#f0722f"/><path d="M-6 10h2M3 12h2M0 8h1" fill="none"/>'],
  night: ['#24305e', '<path d="M6 -17A16 16 0 1 0 15 8A13 13 0 0 1 6 -17" fill="#ffe9b8"/><path d="M8 -8V2M11 -8V2M14 -8V2M8 2Q11 5 14 2M11 4V16" fill="none" stroke="#fff6dc"/>'],
  daily: ['#c4703a', '<path d="M-15 -11H15V15H-15Z" fill="#fff6dc"/><path d="M-15 -11H15V-4H-15Z" fill="#e2574d"/><path d="M-8 -15V-9M8 -15V-9" fill="none" stroke-width="3"/><path d="M-6 5L-1 10L8 0" fill="none" stroke="#5a7a2c" stroke-width="3.4"/>'],
  crowns: ['#7a4aa0', '<path d="M-17 13L-19 -9L-8 -1L0 -16L8 -1L19 -9L17 13Z" fill="#f7cf94"/><circle cx="-8" cy="7" r="2.4" fill="#e2574d"/><circle cy="6" r="2.8" fill="#4a86ff"/><circle cx="8" cy="7" r="2.4" fill="#5fbf6a"/>'],
  tree: ['#b98a2c', '<path d="M-4 18Q-1 4 -3 -2H3Q1 6 4 18Z" fill="#8a4a36"/><circle cx="-8" cy="-3" r="8" fill="#8fae3c"/><circle cx="8" cy="-3" r="8" fill="#a7c24a"/><circle cy="-10" r="9" fill="#b8d45a"/>'],
};
/** A patch, or the bare cloth where it will be sewn on. */
export function badge(id, on) {
  const [felt, art] = ART[id];
  return `<svg class="badge${on ? ' on' : ''}" viewBox="-32 -32 64 64" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <circle r="29" fill="${on ? felt : '#1c0b1f'}" ${on ? '' : 'fill-opacity=".55" stroke="#c7935f" stroke-opacity=".5"'}/><circle r="25.4" fill="none" stroke="${on ? '#ffdea1' : '#c7935f'}" stroke-opacity="${on ? 0.9 : 0.4}" stroke-width="1.5" stroke-dasharray="3.4 3"/>
    <g${on ? '' : ' opacity=".62" style="filter:grayscale(1) brightness(1.05)"'}>${art}</g></svg>`;
}
