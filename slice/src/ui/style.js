import { AMBER, BONE, RED, YOU } from '../core/config.js';

export const style = `
#ui {
  --bone:${BONE}; --lime:${YOU}; --red:${RED}; --amber:${AMBER};
  --shade:#1b0e20;
  --thread:#f7cf94;
  --weave:repeating-linear-gradient(35deg,#ffc97609 0 1px,#1f0a2308 1px 3px),
          repeating-linear-gradient(-54deg,#17081c12 0 1px,transparent 1px 3px);
  --felt:var(--weave),linear-gradient(165deg,#593154,#351932 62%,#241525);
  position:fixed; inset:0; pointer-events:none; color:var(--bone);
  font:bold min(2.6vh,1.73vw)/1.2 var(--text);
}
#ui * { box-sizing:border-box }
#ui h1, #ui p, #ui h2 { margin:0 }
#ui [hidden] { display:none!important }
#ui section, #hud { position:absolute; inset:0; width:100%; height:100% }
#ui .stage { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:39% 42% }
#ui section { display:grid; place-items:center; pointer-events:auto; background:#210e29ae }
#ui .menu { position:relative; display:grid; justify-items:center; gap:1.6em }
#ui .title .menu { position:absolute; left:3%; width:42%; gap:1.5em }
#ui h1 { width:100%; filter:drop-shadow(0 .25em .35em #130617); transform:rotate(-4deg) }
#ui h1 canvas { position:static; width:100%; height:auto }
#ui h2 { font:900 2.45em/1.1 var(--head); letter-spacing:-.022em; text-shadow:0 .07em #34111c }
#ui section:not(.title) .menu {
  padding:2.25em 3em; background:var(--felt); border-radius:2em 2.6em 2em 2.3em;
  box-shadow:0 .3em 0 #29101f,0 .8em 2em #100411bb,inset 0 0 0 3px #b17254;
}
#ui .actions { display:grid; gap:1em; justify-items:center }
#ui button {
  position:relative; cursor:pointer; border:none; border-radius:1.6em 1.4em 1.7em 1.3em;
  padding:.64em 1.4em; min-width:10em;
  font:900 1.52em/1.14 var(--head); color:#231329;
  background:var(--weave),linear-gradient(#ffedb8,#ffce82 30%,#efb36c 77%,#cb7341);
  box-shadow:0 .17em #553526,0 .22em var(--shade),0 .4em .55em #1b07187a,inset 0 .05em .09em #fffbe3;
  text-shadow:0 .05em #fff6c376; transition:transform 120ms;
}
#ui button.minor, #ui button.chip {
  font-size:1.03em; color:var(--bone); background:var(--felt);
  box-shadow:0 .2em var(--shade),0 .38em .55em #1b07187a,inset 0 .08em .18em #b07784;
  text-shadow:0 .09em var(--shade);
}
#ui button::before, #ui section:not(.title) .menu::before, #ui section .patch::before {
  content:""; position:absolute; inset:.22em; border:.07em dashed currentColor; opacity:.65;
  border-radius:inherit; pointer-events:none;
}
#ui section:not(.title) .menu::before { inset:.47em; color:var(--thread) }
#ui button.main::after {
  content:""; position:absolute; height:.73em; width:.46em; top:.25em; left:.68em;
  border-radius:100% 0; transform:rotate(20deg);
  background:linear-gradient(60deg,#683544,#c67946 49%,#f2ca85 51%,#954f40);
  box-shadow:.13em .64em 0 -.04em #984738,.34em .37em 0 -.1em #5a3940;
}
#ui button:hover { filter:brightness(1.08) }
/* The one you are on is lifted off the page. Mouse, keys and controller all move the same focus. */
#ui button:focus { outline:.1em solid var(--bone); outline-offset:.24em; transform:translateY(-.07em) rotate(-.8deg) }
#ui button.chip.on { color:#231329; text-shadow:none; background:var(--weave),linear-gradient(#ffedb8,#efb36c) }
#ui button.shut { opacity:.6 }
#ui kbd { display:inline-block; font:700 .92em/1 var(--text); padding:.34em .55em; border-radius:.45em; color:#f7e6c4; background:linear-gradient(#6d4a6f,#3a1f43); box-shadow:0 .16em #160a1c,inset 0 .06em .06em #c193b8; text-shadow:none; white-space:nowrap }
#ui .sign, #hud .sign { width:.95em; height:.95em; vertical-align:-.12em; fill:none; stroke:currentColor; stroke-width:2.3; stroke-linecap:round; stroke-linejoin:round }
#ui .sign .full, #hud .sign .full { fill:currentColor; stroke-width:.8 }
#ui kbd.round { border-radius:50%; min-width:1.75em; text-align:center; padding-inline:.3em }
#ui footer { position:absolute; left:2.4em; bottom:1.25em; display:flex; gap:1.5em; font-size:.84em; color:#f0d9ea; text-shadow:0 .1em .3em #1a0826 }
#ui footer .hint-key { display:flex; align-items:center; gap:.5em; font:inherit; color:inherit; padding:0; min-width:0; background:none; box-shadow:none; text-shadow:inherit; border-radius:.4em }
#ui footer .hint-key::before { display:none }
#ui .map footer, #ui .card footer { left:auto; right:2.9em }
#ui .pantry footer { left:3.4em }
#ui .leaf { width:1.5em; display:block; overflow:visible }
#ui .leaf path { fill:#1c0b1f88; stroke:#c7935f99; stroke-width:2.4; stroke-linecap:round; stroke-linejoin:round }
#ui .leaf .vein { fill:none; stroke-width:1.8; opacity:.5 }
#ui .leaf.on path { fill:url(#gold); stroke:#5b2c26 }
#ui .leaf.on .vein { fill:none; opacity:1 }
#ui .leaves { display:inline-flex; gap:4px }
#ui .goals:empty { display:none }
#ui section.under { pointer-events:none }
#ui button:active { transform:translateY(.12em) }
#ui .controls { display:grid; gap:.62em; width:100%; text-align:left }
#ui .controls p { display:grid; grid-template-columns:7em 1fr; gap:.9em; align-items:center }
#ui .controls b { color:var(--thread) }
#ui .controls kbd { justify-self:start }
#ui .controls .rule { display:block; line-height:1.36; color:#e5c5dd; border-top:.07em dashed #c7935f88; padding-top:.7em; font-size:.95em }
#ui .controls .rule b { color:var(--lime) }
#ui .controls p.active kbd { background:var(--lime); color:#231329 }
#ui .controls p.active { text-shadow:0 0 .4em #d9fa94 }
#ui .hint { font-size:.92em; color:#e5c5dd }
#ui .hurt { position:absolute; inset:0; box-shadow:inset 0 0 12vh 2vh var(--red) }

@media(max-aspect-ratio: 3/2) {
  #ui .stage { object-position:33% 50% }
  #ui .title .menu { left:2%; width:39% }
}
`;
