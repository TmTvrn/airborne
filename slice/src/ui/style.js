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
  font:bold min(2.6vh,1.73vw)/1.2 'Trebuchet MS',sans-serif;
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
#ui h2 { font:900 2.45em/1.1 Georgia,serif; letter-spacing:-.04em; text-shadow:0 .07em #34111c }
#ui section:not(.title) .menu {
  padding:2.25em 3em; background:var(--felt); border-radius:2em 2.6em 2em 2.3em;
  box-shadow:0 .3em 0 #29101f,0 .8em 2em #100411bb,inset 0 0 0 3px #b17254;
}
#ui .ribbon { width:10em; margin:-4em 0 -.8em; filter:drop-shadow(0 .18em .15em #190e20aa) }
#ui .sum { display:flex; gap:1.7em; text-align:center; font-size:.9em }
#ui .sum b { display:block; font:bold 2em/1.3 Georgia,serif; color:var(--thread) }
#ui .pause .actions {display:flex; gap:.7em; font-size:.78em}
#ui .actions { display:grid; gap:1em; justify-items:center }
#ui button {
  position:relative; cursor:pointer; border:none; border-radius:1.6em 1.4em 1.7em 1.3em;
  padding:.64em 1.4em; min-width:10em;
  font:900 1.52em/1.14 Georgia,serif; color:#231329;
  background:var(--weave),linear-gradient(#ffedb8,#ffce82 30%,#efb36c 77%,#cb7341);
  box-shadow:0 .17em #553526,0 .22em var(--shade),0 .4em .55em #1b07187a,inset 0 .05em .09em #fffbe3;
  text-shadow:0 .05em #fff6c376; transition:transform 120ms;
}
#ui button+button {
  font-size:1.03em; color:var(--bone); background:var(--felt);
  box-shadow:0 .2em var(--shade),0 .38em .55em #1b07187a,inset 0 .08em .18em #b07784;
  text-shadow:0 .09em var(--shade);
}
#ui button::before, #ui section:not(.title) .menu::before, #hud .patch::before {
  content:""; position:absolute; inset:.22em; border:.07em dashed currentColor; opacity:.65;
  border-radius:inherit; pointer-events:none;
}
#ui section:not(.title) .menu::before { inset:.47em; color:var(--thread) }
#ui button[data-do=start]::after {
  content:""; position:absolute; height:.73em; width:.46em; top:.25em; left:.68em;
  border-radius:100% 0; transform:rotate(20deg);
  background:linear-gradient(60deg,#683544,#c67946 49%,#f2ca85 51%,#954f40);
  box-shadow:.13em .64em 0 -.04em #984738,.34em .37em 0 -.1em #5a3940;
}
#ui button:hover { filter:brightness(1.12); transform:translateY(-.09em) rotate(-1deg) }
#ui button:focus-visible { outline:.09em solid var(--bone); outline-offset:.27em }
#ui button:active { transform:translateY(.12em) }
#ui .controls { display:grid; gap:.8em; text-align:left }
#ui .controls b { display:inline-block; width:10.4em; color:var(--thread) }
#ui .controls p.active b { color:var(--lime) }
#ui .controls p.active { text-shadow:0 0 .4em #d9fa94 }
#ui .hint { font-size:.85em; color:#e5c5dd }
#ui .hurt { position:absolute; inset:0; box-shadow:inset 0 0 12vh 2vh var(--red) }

#hud { font:700 max(.95em,14px)/1.1 Georgia,serif; text-shadow:0 .1em .12em #16051b }
#hud .patch {
  position:absolute; border-radius:1.3em 1.6em 1.2em 1.5em; border:.08em solid #c7935f; background:var(--felt);
  padding:.61em 1.07em; box-shadow:0 .12em 0 #1c0923,0 .25em .35em #1105256b,inset 0 .1em .12em #a16262;
}
#hud .patch::before { color:var(--thread); opacity:.58 }
#hud .vitals { top:1.25em; left:1.25em }
#hud .wave { top:.7em; right:1em }
#hud .charge { bottom:1.25em; right:1.25em }
#hud .alarm,#hud .notice { left:50%; transform:translateX(-50%) }
#hud .alarm { bottom:1.25em; color:var(--amber) }
#hud .alarm::after { content:'!'; display:inline-block; margin-left:.6em; padding:0 .38em; color:#231329; background:var(--amber); text-shadow:none; border-radius:50% }
#hud .notice { top:1.25em }
#hud .notice.lesson { top:auto;bottom:1.25em }
#hud .bar { display:flex; align-items:center; justify-content:space-between; gap:.6em }
#hud .track { display:block; background:#1c0b1f; height:.82em; width:7em; border-radius:1em; overflow:hidden; border:.08em solid #e1b679 }
#hud .track i { display:block; height:100%; background:linear-gradient(#fafed0,var(--lime) 45%,#6f9c21); transform-origin:left }
#hp { display:flex; gap:.2em; justify-content:space-between; margin-bottom:.1em; font:1.53em/1.1 sans-serif }
#hp i { font-style:normal }
#hp .out { opacity:.28 }
#hud .alarm:is([data-threat=dive],[data-threat=line])::after {
  content:""; vertical-align:middle; width:1.82em; height:.88em; padding:0;
  clip-path:polygon(0 0,37% 23%,50% 56%,63% 23%,100% 0,80% 53%,62% 66%,50% 100%,38% 66%,20% 53%);
}
#hud .alarm:is([data-threat=dive],[data-threat=bomb]) {
  color:var(--bone); border-color:var(--red); background:var(--weave),linear-gradient(#882b45,#4d142e);
}
#hud .alarm:is([data-threat=dive],[data-threat=bomb])::after { background:var(--red) }
#hud .alarm[data-threat=dry] { color:var(--bone) }
#hud .alarm[data-threat=dry]::after { display:none }
#hud .track.dry i { background:#977484 }
#hud .track.full { box-shadow:0 0 .48em var(--lime); border-color:var(--bone) }
#hud .notice::after, #hud .wave::after, #hud .charge::after, #hud .vitals::after {
  content:""; position:absolute; top:0; left:-.26em; width:.6em; height:.9em;
  border-radius:100% 0; transform:rotate(-60deg);
  background:linear-gradient(59deg,#703d51,#eaac71 49%,#ffdfb3 51%,#a15054);
  box-shadow:.15em .52em 0 -.06em #c76b6a,-.45em .12em 0 -.09em #936393;
}
#hud .vitals::after { left:auto; right:-.3em; transform:scaleX(-1) rotate(-60deg) }
#hud .notice { animation:unfold .2s ease-out }
@keyframes unfold { from { opacity:0; transform:translate(-50%,-.55em) } }
@media(max-aspect-ratio: 3/2) {
  #ui .stage { object-position:33% 50% }
  #ui .title .menu { left:2%; width:39% }
}
`;
