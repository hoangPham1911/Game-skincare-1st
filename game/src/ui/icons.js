// The small signs of the interface, drawn in code. The things on the tray are photographs, see tray.js.
const wrap = (body, box) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true" focusable="false">${body}</svg>`;
const line = (d) => wrap(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`, 20);
const STAR = 'M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.8L10 14.8l-5.1 2.8L6 11.8l-4.3-4 5.8-.7z';

const INK = '#22302f', p = (d, fill) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/>`, flat = (d, fill) => `<path d="${d}" fill="${fill}"/>`;

export const icon = {
  tray: line('M1.5 11h17l-1.5 5H3zM4 8l8-5M10 9l6-3'),
  room: line('M2 17V6l8-4 8 4v11H2zM7 17v-5h6v5M8 8h4M10 6v4'),
  lens: line('M14 8A6 6 0 1 1 2 8a6 6 0 1 1 12 0M12.5 12.5 18 18M5 8q0-3 3-3'),
  lamp: line('M13.5 4.5a5 5 0 1 1-7 7 5 5 0 1 1 7-7M10 2a6 6 0 1 1-4.2 1.7L3 6.5v11h7M1.5 17.5h12'),
  reset: line('M3 8a7 7 0 1 1 1 6M3 3v5h5'),
  hospital: wrap(`${p('M6 14h28v21H6z', '#f7f6ef')}${p('M13 6h14v29H13z', '#dfe7e7')}${flat('M16.5 10h2v3h3v-3h2v8h-2v-3h-3v3h-2z', '#1f5652')}${p('M17 27h6v8h-6z', '#7d8b8e')}${flat('M8 19h3v3H8zM8 25h3v3H8zM29 19h3v3h-3zM29 25h3v3h-3z', '#8fb0b5')}`, 40),
  next: line('M4 10h11M10.5 5.5L15 10l-4.5 4.5'),
  week: line('M3.5 5.5L8 10l-4.5 4.5M10.5 5.5L15 10l-4.5 4.5'),
  end: line('M3 10h9M8 5.5l4.5 4.5L8 14.5M16.5 4.5v11'),
  back: line('M16 10H5M9.5 5.5L5 10l4.5 4.5'),
  close: line('M5 5l10 10M15 5L5 15'),
  check: line('M4 10.5l4 4 8-9'),
  pen: line('M4 16l.8-3.4L13.5 4l2.6 2.6-8.7 8.6zM11.8 5.8l2.6 2.6'),
  lock: line('M5 9h10v7.5H5zM7 9V6.5a3 3 0 0 1 6 0V9'),
  gear: line('M3 6h7M14 6h3M12 4v4M3 14h3M10 14h7M8 12v4'),
  star: wrap(`<path d="${STAR}" fill="currentColor"/>`, 20),
  starEmpty: wrap(`<path d="${STAR}" fill="none" stroke="currentColor" stroke-width=".9" stroke-linejoin="round"/>`, 20),
  // Flat layers instead of a gradient: gradient ids break when the first copy sits in a hidden part of the page.
  clip: `<svg viewBox="0 0 96 30" aria-hidden="true" focusable="false"><path d="M36 11V7a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v4h26a4 4 0 0 1 4 4l3 11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3l3-11a4 4 0 0 1 4-4z" fill="#8f999c" stroke="#39454a"/>
    <path d="M10.5 12h75c2 0 3 1 3.5 3H7c.5-2 1.5-3 3.5-3z" fill="#dfe5e6"/><path d="M4.6 23h86.8l1 3a2 2 0 0 1-2 2.3H5.6a2 2 0 0 1-2-2.3z" fill="#667175"/><path d="M41.5 2.2h13" stroke="#dfe5e6" stroke-width="1.4" stroke-linecap="round"/><circle cx="48" cy="8" r="3" fill="#1b2427"/></svg>`,};
