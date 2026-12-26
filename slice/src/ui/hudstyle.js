// How the play screen is sewn. The words are in hud.js.
import { bonusStyle } from './bonus.js';
import { bossStyle } from './bossbar.js';
import { chainStyle } from './chain.js';
import { headingStyle } from './heading.js';
import { houseStyle } from './house.js';
import { sightStyle } from './sight.js';

export const hudStyle = `${sightStyle}${chainStyle}${bossStyle}${headingStyle}${bonusStyle}${houseStyle}
#hud { font:800 max(.95em,14px)/1.1 var(--text); text-shadow:0 .1em .12em #16051b }
#hud.held { visibility:hidden }
#hud.held * { animation-play-state:paused!important }
#hud .patch { position:absolute }
#hud .vitals { top:1.25em; left:1.25em; min-width:12.6em }
#hud .vitals .gift { position:absolute; right:-1.3em; bottom:-1em; width:2.5em; transform:rotate(9deg); line-height:0; filter:drop-shadow(0 .1em .1em #12061a) }
#hud .charge { bottom:1.25em; right:1.25em }
#hud .tally { position:absolute; top:1em; right:1.4em; text-align:right }
#hud .tally::before { content:''; position:absolute; z-index:-1; inset:-3.5em -4em -2.5em -6em; background:radial-gradient(closest-side at 62% 44%,#1b0822b0,#1b082266 55%,#1b082200) }
#hud .score { font:900 1.9em/1 var(--head); color:#ffe9c0; font-variant-numeric:tabular-nums; text-shadow:0 .06em 0 #4a1c2c,0 0 .5em #1b0822 }
#hud .wave:empty { display:none }
#hud .wave { margin-top:.35em; font-size:.92em; color:#f3dcee }
/* One sentence at a time, on cloth that nothing shines through. */
#hud .notice { left:46%; bottom:1.25em; translate:-50% 0; width:max-content; max-width:28em; text-align:center; text-wrap:balance; line-height:1.3; padding:.5em 1.3em; font-size:1.12em; background:var(--weave),linear-gradient(165deg,#593154,#351932 62%,#241525); --line:#c7935f; border-color:var(--line); box-shadow:0 .12em 0 #1c0923,0 .3em .9em #12061a }
#hud .notice.in { animation:rise .22s cubic-bezier(.3,1.6,.5,1) }
#hud .notice[data-kind=flavor] { font-family:var(--head); font-style:italic; font-weight:600; color:#f7e3ef }
#hud .notice[data-kind=care] { color:var(--amber); --line:var(--amber) }
#hud .notice[data-kind=danger] { font-size:1.3em; color:#fff3dc; --line:var(--red); background:var(--weave),linear-gradient(#94304a,#54162f) }
#hud .notice[data-kind=danger].in { animation:alarm .32s ease-out }
#hud .notice[data-kind=lesson] { font-size:1.22em; --line:var(--thread); box-shadow:0 .12em 0 #1c0923,0 .3em .9em #12061a,0 0 0 .22em #f7cf9440 }
#hud .notice kbd { font-size:.94em; margin:0 .16em; padding:.26em .5em; background:linear-gradient(#ffedb8,#efb36c); color:#231329; box-shadow:0 .16em #6d3a24,inset 0 .06em .06em #fffbe3; animation:press 1.1s ease-in-out infinite }
#hud .notice small { margin-right:.9em; font-size:.74em; color:var(--thread) }
#hud .notice.done { color:var(--lime); --line:var(--lime) }
@keyframes rise { from { transform:translateY(.8em) scale(.96) } }
@keyframes alarm { 0% { transform:scale(.9) } 45% { transform:scale(1.07) rotate(-.7deg) } }
@keyframes press { 0%,55%,100% { transform:none } 70%,85% { transform:translateY(.13em); box-shadow:0 .03em #6d3a24 } }
#hud .gust { top:1.25em; left:16.4em; display:flex; gap:.5em; align-items:center }
/* A boss needs the top of the picture for its name. */
#hud:has(.boss:not([hidden])) .gust { top:8.9em; left:1.25em }
#hud .return { display:none; margin:0 0 .55em; align-items:center; justify-content:space-between; gap:.7em; white-space:nowrap }
#hud .return kbd { font-size:.8em }
#hud .return b { color:var(--lime); font:900 1.08em/1 var(--head) }
#hud .ready .return { display:flex }
#hud .bar { display:flex; align-items:center; justify-content:space-between; gap:.6em }
#hud .track { position:relative; display:block; background:#1c0b1f; height:.82em; width:7em; border-radius:1em; overflow:hidden; border:.08em solid #e1b679 }
#hud .vitals .track { flex:1 }
#hud .first { display:none }
#hud .bar kbd { margin-right:.6em; font-size:.8em }
#hud.green .bar kbd.first { display:inline-block }
#hud.green div.first { display:flex; margin-top:.5em }
#hud .first b { display:flex; align-items:center; gap:.55em; font-weight:800; color:var(--thread) }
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
#hud .ready.patch { border-color:var(--lime); box-shadow:0 .12em 0 #1c0923,0 0 1.1em #b8f23c88 }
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
/* On the left are only spectators. */
#hud .course { position:absolute; left:1em; top:9.2em; font-size:.84em; width:15.5em; padding:.8em 1em .9em; display:grid; gap:.35em; text-align:center; color:#3b1a28; text-shadow:none; background:var(--weave),linear-gradient(#fff6dc,#f0d6ab); border-radius:.4em .6em .5em .7em; box-shadow:0 0 0 .14em #2a1526,0 .5em 1em #12061a99,inset 0 0 0 .28em #fff6dc,inset 0 0 0 .34em #b9763f }
#hud .course.in { animation:serve 3.6s both }
#hud .course small { font-size:.8em; letter-spacing:.06em; color:#9a4a3a }
#hud .course b { font:900 1.55em/1.05 var(--head) }
#hud .course em { font:italic 600 .95em/1.3 var(--head) }
@keyframes serve { 0% { transform:translateX(-22em) rotate(-9deg) } 9% { transform:rotate(1deg) } 13%,88% { transform:rotate(-2deg) } 100% { transform:translateX(-24em) rotate(-12deg) } }
#hud .track.dry i { background:#977484 }
#hud .track.full { box-shadow:0 0 .48em var(--lime); border-color:var(--bone) }
#hud .patch::before { content:""; position:absolute; inset:.22em; border:.07em dashed var(--thread); opacity:.58; border-radius:inherit; pointer-events:none }
#hud .charge::after, #hud .vitals::after { content:""; position:absolute; top:0; left:-.26em; width:.6em; height:.9em; border-radius:100% 0; transform:rotate(-60deg); background:linear-gradient(59deg,#703d51,#eaac71 49%,#ffdfb3 51%,#a15054); box-shadow:.15em .52em 0 -.06em #c76b6a,-.45em .12em 0 -.09em #936393 }
#hud .vitals::after { left:auto; right:-.3em; transform:scaleX(-1) rotate(-60deg) }`;
