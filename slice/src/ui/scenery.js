export function scenery() {
  return `<svg class="stage" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs><radialGradient id="sky" cx=".65" cy=".3"><stop stop-color="#ddd"/><stop offset="1" stop-color="#363636"/></radialGradient></defs>
    <path fill="url(#sky)" d="M0 0h1600v900H0z"/>
    <path d="M0 0Q400 250 980 0 M400 900Q800 600 1600 640" stroke="#333" fill="none" stroke-width="76"/>
    <g stroke="#333" fill="#bbb" stroke-width="8">
      <circle cx="1510" cy="650" r="330"/><circle cx="1340" cy="371" r="205"/>
      <path d="M1400 326Q1600 228 1550 542Q1440 584 1400 326Z" fill="#777"/>
      <circle cx="1248" cy="306" r="42" fill="#eee"/><circle cx="1230" cy="323" r="18" fill="#111"/>
      <path d="M1156 420Q1260 540 1340 420Q1310 615 1156 420Z" fill="#333"/>
      <path d="M1196 388C1010 371 1033 636 812 574" stroke="#666" stroke-width="112" stroke-linecap="round" fill="none"/>
      <circle cx="1090" cy="430" r="38"/><circle cx="1004" cy="534" r="36"/><circle cx="897" cy="580" r="32"/>
      <ellipse cx="814" cy="572" rx="42" ry="62" fill="#333"/>
      <path d="M753 184L829 356L914 184Z" fill="none" stroke-width="3"/>
      <ellipse cx="833" cy="184" rx="96" ry="26"/>
      <ellipse cx="830" cy="358" rx="38" ry="54" fill="#555"/>
      <circle cx="845" cy="333" r="10" fill="white"/>
    </g></svg>`;
}
export function logo() { return '<h1>AIRBORNE</h1>'; }
