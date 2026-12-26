// How the play screen is sewn. The words are in hud.js.
import { sightStyle } from './sight.js';

export const hudStyle = `${sightStyle}
#hud { font:700 max(.95em,14px)/1.1 Georgia,serif; text-shadow:0 .1em .12em #16051b }
#hud .patch { position:absolute }
#hud .vitals { top:1.25em; left:1.25em; min-width:12.6em }
#hud .charge { bottom:1.25em; right:1.25em }
#hud .tally { position:absolute; top:1em; right:1.4em; text-align:right }
#hud .tally::before { content:''; position:absolute; z-index:-1; inset:-3.5em -4em -4.5em -6em; background:radial-gradient(closest-side at 62% 44%,#1b0822b0,#1b082266 55%,#1b082200) }
#hud .score { font:900 1.9em/1 Georgia,serif; color:#ffe9c0; font-variant-numeric:tabular-nums; text-shadow:0 .06em 0 #4a1c2c,0 0 .5em #1b0822 }
#hud .wave { margin-top:.35em; font-size:.92em; color:#f3dcee }
#hud .scene { position:absolute; right:0; top:100%; margin-top:.25em; white-space:nowrap }
#hud .scene b { display:block; font:900 1.3em/1.1 Georgia,serif; color:#ffe9c0; text-shadow:0 .06em 0 #4a1c2c,0 0 .5em #1b0822,0 0 .2em #1b0822 }
#hud .scene small { font-size:.88em; color:var(--thread); text-shadow:0 0 .4em #1b0822,0 .1em .1em #1b0822 }
#hud .scene.in { animation:slip .35s ease-out }
#hud .chain { position:absolute; top:7.2em; right:1.4em; text-align:right; transform-origin:100% 0 }
#hud .chain b { font:900 2.1em/1 Georgia,serif; color:var(--thread); display:inline-block; transform-origin:100% 60% }
#hud .chain span { font-size:.9em; margin-left:.4em; text-shadow:0 0 .3em #1c0b1f,0 0 .5em #1c0b1f,0 .1em .2em #1c0b1f }
#hud .chain > i { display:block; height:.34em; width:7em; margin:.3em 0 0 auto; background:#1c0b1f99; border-radius:1em; overflow:hidden }
#hud .chain > i i { display:block; height:100%; background:var(--thread); transform-origin:right }
#hud .chain.up b { animation:thump .22s ease-out }
#hud .chain.leap b { animation:leap .34s ease-out }
@keyframes thump { 30% { transform:scale(1.25) rotate(-3deg) } }
@keyframes leap { 30% { transform:scale(1.7) rotate(-7deg); color:#fff } }
#hud .foot { position:absolute; left:50%; bottom:1.25em; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:.5em; white-space:nowrap }
#hud .foot .patch { position:relative }
#hud .alarm { color:var(--amber) }
#hud .alarm::after { content:'!'; display:inline-block; margin-left:.6em; padding:0 .38em; color:#231329; background:var(--amber); text-shadow:none; border-radius:50% }
#hud .notice.in { animation:unfold .2s ease-out }
#hud .lesson { font-size:1.24em; padding:.55em 1.1em; border-color:var(--thread); box-shadow:0 .12em 0 #1c0923,0 .3em .9em #12061acc,0 0 0 .22em #f7cf9430 }
#hud .lesson.in { animation:nudge .5s cubic-bezier(.3,1.7,.5,1) }
#hud .lesson kbd { font-size:.94em; margin:0 .16em; padding:.26em .5em; background:linear-gradient(#ffedb8,#efb36c); color:#231329; box-shadow:0 .16em #6d3a24,inset 0 .06em .06em #fffbe3; animation:press 1.1s ease-in-out infinite }
#hud .lesson.done { color:var(--lime); border-color:var(--lime) }
@keyframes press { 0%,55%,100% { transform:none } 70%,85% { transform:translateY(.13em); box-shadow:0 .03em #6d3a24 } }
@keyframes nudge { from { transform:translateY(1.6em) scale(.9); opacity:0 } }
#hud .bar { display:flex; align-items:center; justify-content:space-between; gap:.6em }
#hud .track { position:relative; display:block; background:#1c0b1f; height:.82em; width:7em; border-radius:1em; overflow:hidden; border:.08em solid #e1b679 }
#hud .vitals .track { flex:1 }
#hud .track i { display:block; height:100%; background:linear-gradient(#fafed0,var(--lime) 45%,#6f9c21); transform-origin:left }
#hp { display:flex; gap:.28em; margin-bottom:.4em }
#hp i { width:1.42em; line-height:0 }
#hp svg { width:100%; overflow:visible }
#hp path { fill:var(--bone); stroke:#2a1526; stroke-width:2; transition:fill .2s }
#hp .out path { fill:#1c0b1f99; stroke:#c7935f88 }
#hp .gone svg { animation:crack .5s ease-out }
#hp .back svg { animation:thump .4s ease-out }
#hp.last i:first-child svg { animation:beat .8s ease-in-out infinite }
@keyframes crack { 0% { transform:scale(1.7) rotate(-14deg) } 40% { transform:scale(1.4) rotate(10deg) } }
@keyframes beat { 20% { transform:scale(1.28) } 40% { transform:none } 55% { transform:scale(1.18) } }
#hud .belly { display:flex; gap:.2em; margin-bottom:.4em; justify-content:flex-end }
#hud .belly i { width:1.62em; height:1.62em; border-radius:50%; background:#1c0b1f; box-shadow:inset 0 0 0 .08em #c7935f77; line-height:0 }
#hud .belly i.in { animation:plop .3s cubic-bezier(.3,1.8,.5,1); box-shadow:inset 0 0 0 .08em #e1b679 }
#hud .belly svg { width:120%; margin:-14% -10%; overflow:visible }
#hud .ready .belly svg { animation:fidget .34s steps(2) infinite alternate }
#hud .ready .belly i:nth-child(2n) svg { animation-delay:-.17s }
#hud .ready .mouth { transform:scale(1.35,2) translateY(-1.4px) }
@keyframes plop { from { transform:translateY(-1.6em) scale(1.5,.6) } }
@keyframes fidget { from { transform:rotate(-9deg) } to { transform:rotate(9deg) translateY(-.08em) } }
#hud .return { display:none; position:absolute; right:0; bottom:100%; margin-bottom:.5em; white-space:nowrap; align-items:center; gap:.5em }
#hud .return b { color:var(--lime); font:900 1.55em/1 Georgia,serif; text-shadow:0 .07em 0 #1c0923,0 0 .4em #1c0923 }
#hud .ready .return { display:flex; animation:nudge .4s cubic-bezier(.3,1.7,.5,1) }
#hud .ready.patch { border-color:var(--lime); box-shadow:0 .12em 0 #1c0923,0 0 1.1em #b8f23c88 }
#hud .boss { width:27em; text-align:center }
#hud .boss .name { display:block; font:900 1.32em/1 Georgia,serif; margin-bottom:.34em; color:#ffe9c0; text-shadow:0 .07em 0 #4a1c2c,0 0 .5em #1b0822,0 0 .25em #1b0822 }
#hud .boss .track { width:100%; height:1.05em; border-width:.13em; box-shadow:0 .2em .5em #12061a }
#hud .boss .track > i { position:relative; background:linear-gradient(#ffe9c9,#e88a7a 45%,#a23c55) }
#hud .boss u { position:absolute; inset:0; background:#fff0c4; transform-origin:left; opacity:.75 }
#hud .boss.in .name { animation:grand 1.5s cubic-bezier(.3,1.2,.5,1) }
#hud .boss.in .track > i { animation:fill 1.2s ease-out }
@keyframes grand { 0% { transform:translateY(-1.2em) scale(.4); opacity:0 } 30%,70% { transform:translateY(-.7em) scale(1.9) } }
@keyframes fill { from { clip-path:inset(0 100% 0 0) } to { clip-path:inset(0) } }
#hud .pips { position:absolute; inset:0; display:flex; justify-content:space-evenly }
#hud .pips i { width:.18em; background:#2a1526 }
#hud .gust { display:flex; gap:.5em; align-items:center }
#hud .gust svg { width:2.4em; animation:blow .7s linear infinite }
#hud .gust.left svg { scale:-1 1 }
@keyframes blow { from { transform:translateX(-.3em) } to { transform:translateX(.3em); opacity:.5 } }
#hud .dot { position:absolute; width:0; height:0 }
#hud .dot i { position:absolute; width:.5em; height:.5em; margin:-.25em; border-radius:50%; background:var(--bone); box-shadow:0 0 0 .13em #1c0923cc }
#hud .dot.on i { background:var(--lime); transform:scale(1.35) }
#hud .dot svg { position:absolute; width:3em; height:3em; left:-1.5em; top:-1.5em; display:none }
#hud .dot:not([data-mode=""]) svg { display:block }
#hud .dot .rail { stroke:#1c0923aa; stroke-width:5.4 }
#hud .dot .arc { stroke:var(--lime); stroke-width:3 }
#hud .dot[data-mode=low] svg { opacity:.8 }
#hud .dot[data-mode=dry] .arc { stroke:#c9a9b8 }
#hud .dot[data-mode=plugged] .arc { stroke:#7ff0c0 }
#hud .dot[data-mode=full] svg { animation:thump .3s ease-out; filter:drop-shadow(0 0 .3em var(--lime)) }
#hud .dot[data-mode=full] .arc { stroke:#f4ffd0; stroke-width:4 }
#hud .dot.sending[data-mode=full] svg { width:4em; height:4em; left:-2em; top:-2em }
#hud .earned { position:absolute; right:1.4em; top:38%; display:flex; align-items:center; gap:.6em; font-size:1.02em; max-width:17em; text-align:right; animation:slip .3s ease-out; text-shadow:0 0 .4em #1b0822,0 .1em .1em #1b0822 }
#hud .earned .leaf { width:2em; flex:none }
/* On the left are only spectators. */
#hud .course { position:absolute; left:1em; top:9.2em; font-size:.84em; width:15.5em; padding:.8em 1em .9em; display:grid; gap:.35em; text-align:center; color:#3b1a28; text-shadow:none; background:var(--weave),linear-gradient(#fff6dc,#f0d6ab); border-radius:.4em .6em .5em .7em; box-shadow:0 0 0 .14em #2a1526,0 .5em 1em #12061a99,inset 0 0 0 .28em #fff6dc,inset 0 0 0 .34em #b9763f }
#hud .course.in { animation:serve 3.6s both }
#hud .course small { font-size:.8em; letter-spacing:.06em; color:#9a4a3a }
#hud .course b { font:900 1.55em/1.05 Georgia,serif }
#hud .course em { font:italic 600 .95em/1.3 Georgia,serif }
@keyframes serve { 0% { transform:translateX(-22em) rotate(-9deg) } 9% { transform:rotate(1deg) } 13%,88% { transform:rotate(-2deg) } 100% { transform:translateX(-24em) rotate(-12deg) } }
@keyframes slip { from { transform:translateX(8em); opacity:0 } }
#hud .alarm:is([data-threat=dive],[data-threat=line])::after { content:""; vertical-align:middle; width:1.82em; height:.88em; padding:0; border-radius:0; clip-path:polygon(0 0,37% 23%,50% 56%,63% 23%,100% 0,80% 53%,62% 66%,50% 100%,38% 66%,20% 53%) }
#hud .alarm.hurts { color:var(--bone); border-color:var(--red); background:var(--weave),linear-gradient(#882b45,#4d142e) }
#hud .alarm.hurts::after { background:var(--red) }
#hud .alarm.calm { color:var(--bone) }
#hud .alarm.calm::after { display:none }
#hud .track.dry i { background:#977484 }
#hud .track.full { box-shadow:0 0 .48em var(--lime); border-color:var(--bone) }
#hud .patch::before { content:""; position:absolute; inset:.22em; border:.07em dashed var(--thread); opacity:.58; border-radius:inherit; pointer-events:none }
#hud .notice::after, #hud .lesson::after, #hud .charge::after, #hud .vitals::after { content:""; position:absolute; top:0; left:-.26em; width:.6em; height:.9em; border-radius:100% 0; transform:rotate(-60deg); background:linear-gradient(59deg,#703d51,#eaac71 49%,#ffdfb3 51%,#a15054); box-shadow:.15em .52em 0 -.06em #c76b6a,-.45em .12em 0 -.09em #936393 }
#hud .vitals::after { left:auto; right:-.3em; transform:scaleX(-1) rotate(-60deg) }
@keyframes unfold { from { opacity:0; transform:translateY(.55em) } }`;
