// Geometric guard-dog mascot + paw-shield icon. Ears perk up when risk rises.
export function dog({ alert = false, size = 72, label = 'Scamdog' } = {}) {
  return `<svg class="dog${alert ? ' is-alert' : ''}" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${label}${alert ? ', ears up' : ''}">
    <path class="ear ear-l" d="M13 27 L17 5 L29 17 Z" fill="#B8681A"/>
    <path class="ear ear-r" d="M51 27 L47 5 L35 17 Z" fill="#B8681A"/>
    <rect x="11" y="15" width="42" height="40" rx="15" fill="#F2A541"/>
    <rect x="21" y="33" width="22" height="18" rx="9" fill="#FBF7EF"/>
    <circle cx="23.5" cy="28" r="3.2" fill="#13294B"/>
    <circle cx="40.5" cy="28" r="3.2" fill="#13294B"/>
    <circle cx="24.6" cy="27" r="1" fill="#FBF7EF"/>
    <circle cx="41.6" cy="27" r="1" fill="#FBF7EF"/>
    <ellipse cx="32" cy="37.5" rx="4.2" ry="3" fill="#13294B"/>
    <path d="M27.5 43.5 q4.5 3.2 9 0" stroke="#13294B" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  </svg>`;
}

export function pawShield(size = 32) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <path d="M16 2 L28 6.5 V15 C28 23 22.5 28 16 30.5 C9.5 28 4 23 4 15 V6.5 Z" fill="#F2A541"/>
    <g fill="#13294B"><ellipse cx="16" cy="19.5" rx="4.8" ry="3.9"/><circle cx="10.6" cy="13.8" r="2"/><circle cx="14" cy="10.6" r="2"/><circle cx="18" cy="10.6" r="2"/><circle cx="21.4" cy="13.8" r="2"/></g>
  </svg>`;
}
