// The hourglass: app icon, weekly goal and rest timer. Drawn on a 64 by 84 grid.
const SHAPE = 'M12 11C12 29 28.500 33 28.500 42C28.500 51 12 55 12 73H52C52 55 35.500 51 35.500 42C35.500 33 52 29 52 11Z';
const INSIDE = 'M15.500 11C15.500 27 31 32 31 42C31 52 15.500 57 15.500 73H48.500C48.500 57 33 52 33 42C33 32 48.500 27 48.500 11Z';
let n = 0;
/** How far the sand levels have moved when a share k has fallen. The bulbs are wide at the ends, so it isn't linear. */
export const level = k => 1 - (1 - Math.min(1, Math.max(0, k))) ** .7;
/** SVG markup. k is how much sand has fallen, from 0 to 1. To change it later, set --k to level(k). */
export function glassSvg(k = 0, { cls = '', caps = 'currentColor', line = 'currentColor', back = 'var(--glass)', sand = 'var(--sand)' } = {}) {
  const id = `gl${++n}`, v = level(k);
  return `<svg class="glass ${v > 0 && v < 1 ? 'run' : ''} ${cls}" viewBox="0 0 64 84" style="--k:${v.toFixed(3)}" aria-hidden="true"><defs><clipPath id="${id}"><path d="${INSIDE}"/></clipPath><clipPath id="${id}t"><path d="M0 0H64V42H0Z"/></clipPath></defs>`
    + `<path d="${SHAPE}" fill="${back}"/><g clip-path="url(#${id})" fill="${sand}"><g clip-path="url(#${id}t)"><path class="up" d="M8 17Q32 22 56 17V80H8Z"/></g><rect class="fall" x="31" y="40" width="2" height="33"/><path class="down" d="M8 73V53Q32 39 56 53V73Z"/></g>`
    + `<path d="${SHAPE}" fill="none" stroke="${line}" stroke-width="3.500" stroke-linejoin="round"/><rect x="5" y="2.500" width="54" height="9.500" rx="4.750" fill="${caps}"/><rect x="5" y="72" width="54" height="9.500" rx="4.750" fill="${caps}"/></svg>`;
}
