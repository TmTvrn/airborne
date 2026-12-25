export const style = `
#ui{position:fixed;inset:0;pointer-events:none;color:#fff;font:bold min(2.5vh,1.6vw)/1.2 sans-serif;--unit:min(1vh, .625vw)}
#ui *{box-sizing:border-box}
#ui h1,#ui p,#ui h2{margin:0}
#ui [hidden]{display:none!important}
#ui .stage,#ui section,#hud{position:absolute;inset:0;width:100%;height:100%}
#ui section{display:grid;place-items:center;pointer-events:auto;background:#15151aaa}
#ui .menu{position:relative;display:grid;justify-items:center;gap:2.2em}
#ui .title .menu{position:absolute;left:5%;width:38%}
#ui h1{font-size:7.5vw;letter-spacing:-.045em;text-shadow:0 .05em .1em black}
#ui h2{font-size:2.5em}
#ui button{cursor:pointer;font:inherit;border:none;border-radius:2em;background:#eee;color:#222;min-width:10em;padding:.65em 1.45em;font-size:1.5em}
#ui button+button{font-size:1em;color:white;background:#333}
#ui button:hover,#ui button:focus-visible{outline:3px solid white;outline-offset:4px}
#ui .actions{display:grid;gap:1em;justify-items:center}
#ui .vitals,#ui .wave,#ui .charge,#ui .alarm,#ui .notice{position:absolute;border-radius:1.5em;background:#222d;padding:.55em 1em}
#ui .vitals{top:1.3em;left:1.3em}
#ui .wave{top:1.3em;right:1.3em}
#ui .charge{bottom:1.3em;right:1.3em}
#ui .alarm,#ui .notice{left:50%;transform:translateX(-50%)}
#ui .alarm{bottom:1.3em}#ui .notice{top:1.3em}
#ui .bar{display:flex;align-items:center;gap:.6em}
#ui .track{display:block;background:#555;height:.65em;width:7em;border-radius:1em;overflow:hidden}
#ui .track i{display:block;height:100%;width:100%;background:#ddd;transform-origin:left}
#hp{display:flex;gap:.25em;font-size:1.45em}
#hp .out{opacity:.2}
#ui .controls{display:grid;gap:1em;text-align:left}
#ui .controls b{display:inline-block;width:10em}
#ui .hurt{position:absolute;inset:0;box-shadow:inset 0 0 12vh 2vh #ff2f2f}
`;
