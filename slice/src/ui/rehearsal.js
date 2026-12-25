// A little puppet theatre for practising the inputs. No live scene or projectile state is used.
import { FOCUS_TIME } from '../sim/longshot.js';
import { KIND, YOU } from '../core/config.js';

export const theatre = `<svg class="theatre" viewBox="0 0 470 84" fill="none">
  <defs>
    <linearGradient id="belt" x2="0" y2="1">
      <stop stop-color="#d08044"/><stop offset=".33" stop-color="#804543"/><stop offset="1" stop-color="#411932"/>
    </linearGradient>
    <radialGradient id="sap" cx=".3" cy=".2" r=".85">
      <stop stop-color="#fffce3"/><stop offset=".5" stop-color="${YOU}"/><stop offset="1" stop-color="#678c18"/>
    </radialGradient>
  </defs>
  <path d="M0 64Q90 85 230 66T470 60V84H0Z" fill="#593455"/>
  <g stroke="#170e24" stroke-width="3">
    <path d="M-5 16Q20 43 99 27V62Q12 75 -5 53" fill="url(#belt)"/>
    <ellipse cx="98" cy="44" rx="11" ry="22" fill="#381029" stroke="#e29856" stroke-width="5"/>
    ${[22, 48, 74].map((x) => `<circle cx="${x}" cy="46" r="10" fill="url(#sap)" stroke="#ffcb76"/>`).join('')}
    <g transform="translate(0 9)"><g class="target">
      <path fill="${KIND.runner.color}" d="M308 60l6 -14 -11 -9 11 2 -1 -10 9 7 5 -10 4 10 12 -3 -6 10 8 17Z"/>
      <circle cx="316" cy="44" r="3" fill="white"/><circle cx="326" cy="44" r="3" fill="white"/>
      <path d="M318 57l-7 11m20 -11 9 10"/>
    </g>
    </g><g transform="translate(1 6)"><g class="flyer">
      <path fill="${KIND.glider.color}" d="M360 23Q339 21 330 3Q368 3 381 20Q397 3 429 5Q418 20 395 24Q374 34 360 23Z"/>
      <circle cx="370" cy="21" r="4" fill="#fff3dd"/>
    </g>
  </g>
  </g>
  <g class="spray" fill="url(#sap)">
    ${Array.from({ length: 10 }, (_, i) => `<ellipse cx="${115 + 24 * i}" cy="${44 - i * 1.72}" rx="11" ry="4"/>`).join('')}
  </g>
  <circle class="lump" cx="107" cy="44" r="13" fill="url(#sap)"/>
  <path class="draft" stroke="#faedce" stroke-width="2" stroke-dasharray="15 9" d="M124 39L289 19M135 48L265 50M114 55L300 72"/>
  <circle class="bead" stroke="${YOU}" stroke-width="3" r="21" cx="378" cy="27" pathLength="1" stroke-dasharray="1"/>
</svg>`;

export const demonstration = `
#ui .theatre { width:100%; height:5.25em; background:linear-gradient(125deg,#281025,#8a6597); border-radius:1em; box-shadow:inset 0 .13em .15em #0e0929 }
#ui .help .menu { gap:1em; padding-block:1.5em }
.theatre .bead,.theatre .draft,.theatre .spray,.theatre .lump { opacity:0 }
.help[data-mode=focus] .bead {opacity:1;animation:focus-in ${FOCUS_TIME}s linear both}
@keyframes focus-in {from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.help[data-mode=acid] .spray { opacity:1; animation:spray .13s linear infinite }
.help[data-mode=acid] .flyer { animation:flinch .3s steps(3) infinite }
.help[data-mode=goop] .lump { opacity:1; animation:load .95s ease-out both; transform-origin:107px 44px }
.help[data-mode=lob] .lump { animation:lob .63s ease-in-out both; transform-origin:107px 44px }
.help[data-mode=suck] .draft { opacity:1; animation:breeze .14s linear infinite }
.help[data-mode=suck] .target { transform-origin:324px 48px; animation:gulp .9s ease-in infinite }
@keyframes spray { to { transform:translate(24px,-1.72px) } }
@keyframes flinch { 50% { transform:translate(6px,-4px) } }
@keyframes load { from { transform:scale(.3) } to { transform:scale(1.26) } }
@keyframes lob {
  0% { opacity:1; transform:scale(1.26) }
  45% { opacity:1; transform:translate(95px,-26px) }
  84% { opacity:1; transform:translate(211px,21px) }
  100% { opacity:0; transform:translate(211px,25px) scale(3,.4) }
}
@keyframes breeze { to { stroke-dashoffset:24 } }
@keyframes gulp { to { transform:translate(-224px,-2px) rotate(-350deg) scale(.17) } }
`;
