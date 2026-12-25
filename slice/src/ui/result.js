// Each round earns a tiny embroidered portrait. The eyes tell the ending.
export function result(won) {
  const eyes = [-1, 1]
    .map(
      (side) => `
    <g transform="translate(${side * 17} -8)">
      ${
        won
          ? '<path d="M-9 0Q0 10 9 0" fill="none" stroke-width="5"/>'
          : '<circle r="11" fill="#ffedbd"/><circle cx="4" cy="-3" r="4"/>'
      }
    </g>`,
    )
    .join('');
  return `<svg class="ribbon" viewBox="-105 -77 210 155" fill="#241228" stroke="#281122" stroke-width="3">
    <path d="M-6 26L-95 52L-82 23L-102 6L-42 -6L41 -6L102 6L82 23L95 52L6 26Z" fill="${won ? '#d48945' : '#8b719c'}"/>
    <circle r="65" fill="#592849" stroke="#a46f57"/>
    <circle r="59" stroke="#eab878" stroke-dasharray="4 5" fill="#33172d"/>
    <g transform="rotate(${won ? -7 : 12})">
      <circle r="38" fill="#db9150"/>
      <path d="M-26 -13Q-46 -46 -51 16Q-26 21 -26 -13M26 -13Q46 -46 51 16Q26 21 26 -13" fill="#457479"/>
      <path d="M0 -34Q-28 -42 -16 -53Q-4 -55 0 -34Q8 -60 19 -52Q24 -41 0 -34" fill="#edbc60"/>
      ${eyes}
      <path d="M-9 6Q0 -7 9 6Q11 34 24 29L29 46Q-12 60 -9 6Z" fill="#784658"/>
      <circle cx="3" cy="15" r="6" fill="#dfb56e"/><circle cx="10" cy="34" r="6" fill="#dfb56e"/>
    </g>
  </svg>
  <h2>${won ? 'Stuffed!' : 'Carried away!'}</h2>
  <div class="sum">${['Swallowed', 'Scattered', 'Longshots', 'Hits taken'].map((label) => `<span><b></b>${label}</span>`).join('')}</div>`;
}
