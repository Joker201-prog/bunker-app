// Одна геометрия механизма для браузера и react-native-svg.
// В разметке только константы оформления, без данных партии или пользовательского ввода.
export const HATCH_MS = 1500;
const repeat = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('');

export function shutter(side: 'left' | 'right') {
  const metal = 'steel-' + side;
  const bevel = 'edge-' + side;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 500" width="100%" height="100%" preserveAspectRatio="none">
    <defs>
      <linearGradient id="${metal}" x1="0%" y1="0%" x2="65%" y2="100%">
        <stop stop-color="#101f27"/><stop offset=".45" stop-color="#23363f"/><stop offset="1" stop-color="#0d181e"/>
      </linearGradient>
      <linearGradient id="${bevel}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop stop-color="#040e14"/><stop offset=".78" stop-color="#21323b"/><stop offset="1" stop-color="#4c636f"/>
      </linearGradient>
    </defs>
    <path fill="#070e13" d="M0 0h180v500H0z"/>
    <path fill="url(#${metal})" d="M0 0h164v500H0z"/>
    <path fill="url(#${bevel})" d="M165 0h12v500h-12z"/>
    <path fill="none" stroke="#0a1419" stroke-width="3" d="M-1 42h97l39 37v95l-33 31H-1m0 90h103l33 31v95l-39 37H-1M16 0v500"/>
    <path fill="none" stroke="#3c5059" d="M-1 45h97l36 34v95l-30 28H-1m0 96h103l30 28v95l-36 34H-1"/>
    <path fill="#0a151b" d="M0 221h112v58H0z"/>
    <path fill="#263943" stroke="#3b4d56" d="M0 231h97v38H0z"/>
    <path fill="#16242a" d="M0 238h97v24H0z"/>
    <path fill="#080f12" d="M145 0h13v500h-13z"/>
    <path fill="#d8a34a" opacity=".79" d="${repeat(28, i => `M146 ${18 * i}l11 -8v9l-11 8z`)}"/>
    ${repeat(8, i => `<circle cx="29" cy="${61 + i * 54}" r="3.3" fill="#0d171b" stroke="#3d5059"/>`)}
    ${repeat(4, i => `<path fill="#081318" stroke="#30414a" d="M45 ${92 + i * 9}h56l6 5H45zM45 ${403 - i * 9}h56l6 -5H45z"/>`)}
    <path fill="#ffbf4a" d="M171 124h2v44h-2zM171 332h2v44h-2z"/>
  </svg>`;
}

export const latch = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
  <defs>
    <linearGradient id="rim" x1="10%" y1="0%" x2="60%" y2="100%">
      <stop stop-color="#627883"/><stop offset=".48" stop-color="#293b45"/><stop offset="1" stop-color="#111c21"/>
    </linearGradient>
  </defs>
  <circle cx="100" cy="100" r="98" fill="#071014" stroke="#344650" stroke-width="2"/>
  <circle cx="100" cy="100" r="92" fill="url(#rim)"/>
  <circle cx="100" cy="100" r="85" fill="#0a1319" stroke="#0a1519" stroke-width="2"/>
  <circle cx="100" cy="100" r="80" stroke="#67818d" stroke-width="5" fill="none" stroke-dasharray="1.7 6.15"/>
  ${repeat(8, i => `<g transform="rotate(${i * 45} 100 100)">
    <path fill="url(#rim)" stroke="#121e23" d="M85 16h30l-6 24H91z"/>
    <circle cx="100" cy="26" r="4" fill="#101b21" stroke="#627481"/>
    <path stroke="#3c4b52" d="M97 26h6"/>
  </g>`)}
  <circle cx="100" cy="100" r="63" fill="#24353e" stroke="#425d68"/>
  <circle cx="100" cy="100" r="60" fill="#0b151a" stroke="#f5af3d" stroke-width="3" stroke-dasharray="41 6.12"/>
  <circle cx="100" cy="100" r="52" fill="#15242c" stroke="#364b55" stroke-width="1.5"/>
  <path fill="#ffbf4a" transform="translate(66 64) scale(1.9)" d="M1 27 15.4 3H21L6.5 27ZM10 27l12.5-21L35 27h-6L22.5 16 16 27ZM1 30h34v3H1z"/>
</svg>`;
