// Draws the printed artwork for boxes, tubes and bottles onto a canvas.
const mixHex = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
function fit(ctx, text, max, px, font) { let s = px; do { ctx.font = font(s); s *= 0.96; } while (ctx.measureText(text).width > max && s > 6); return s / 0.96; }
function spaced(ctx, text, x, y, gap) { ctx.save(); ctx.letterSpacing = `${gap}px`; ctx.fillText(text, x, y); ctx.restore(); }
export function barcode(ctx, x, y, w, h) { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#111'; let i = x + w * 0.06, k = 7; while (i < x + w * 0.93) { k = (k * 73 + 41) % 97; const b = w * (0.006 + 0.006 * (k % 3)); ctx.fillRect(i, y + h * 0.08, b, h * 0.7); i += b + w * (0.007 + 0.006 * ((k >> 2) % 3)); } ctx.font = `${h * 0.16}px "Consolas"`; ctx.textAlign = 'center'; ctx.fillText('8 936041 270' + (10 + (k % 89)), x + w / 2, y + h * 0.95); }

// One printed face. `x,y,w,h` is the area that faces the viewer.
export function face(ctx, d, x, y, w, h, { tall = h > w } = {}) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y);
  ctx.fillStyle = d.c2; ctx.fillRect(0, 0, w, h);
  const dark = d.style === 'lux', pad = w * 0.09, sans = (s) => `700 ${s}px "Segoe UI"`, light = (s) => `400 ${s}px "Segoe UI"`; let ink = dark ? d.c1 : d.c1, by = h * 0.36, brandInk = d.c1, brandFont = sans;
  if (d.style === 'band') {
    ctx.fillStyle = d.c1; ctx.fillRect(0, h * 0.2, w, h * (tall ? 0.24 : 0.36)); ctx.fillStyle = mixHex(d.c1, '#ffffff', 0.45); ctx.fillRect(0, h * (tall ? 0.44 : 0.56), w, h * 0.022); brandInk = '#ffffff'; by = h * (tall ? 0.345 : 0.43);
  } else if (d.style === 'split') {
    const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, mixHex(d.c1, '#000000', 0.12)); g.addColorStop(1, d.c1); ctx.fillStyle = g; ctx.fillRect(0, h * 0.66, w, h * 0.34); ctx.fillStyle = mixHex(d.c1, '#ffffff', 0.55); ctx.fillRect(0, h * 0.645, w, h * 0.015); by = h * 0.33;
  } else if (d.style === 'swoosh') {
    ctx.fillStyle = d.c1; ctx.beginPath(); ctx.moveTo(0, h * 0.74); ctx.bezierCurveTo(w * 0.35, h * 0.58, w * 0.6, h * 0.98, w, h * 0.7); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
    ctx.fillStyle = mixHex(d.c1, '#ffffff', 0.6); ctx.beginPath(); ctx.moveTo(0, h * 0.7); ctx.bezierCurveTo(w * 0.35, h * 0.54, w * 0.6, h * 0.94, w, h * 0.66); ctx.lineTo(w, h * 0.7); ctx.bezierCurveTo(w * 0.6, h * 0.98, w * 0.35, h * 0.58, 0, h * 0.74); ctx.fill(); by = h * 0.32;
  } else if (d.style === 'sun') {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.86, 0, w * 0.5, h * 0.86, w * 0.85); g.addColorStop(0, '#ffc94d'); g.addColorStop(0.55, '#ffd98a'); g.addColorStop(1, 'rgba(255,240,210,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); by = h * 0.3;
  } else if (d.style === 'soft') { brandFont = (s) => `300 ${s}px "Segoe UI"`; by = h * 0.4;
  } else if (d.style === 'lab') { brandFont = (s) => `600 ${s}px "Bahnschrift"`; ctx.strokeStyle = d.c1; ctx.lineWidth = Math.max(1, w * 0.006); ctx.strokeRect(w * 0.06, h * 0.08, w * 0.88, h * 0.84); by = h * 0.36;
  } else if (d.style === 'lux') { brandFont = (s) => `400 ${s}px "Georgia"`; ctx.strokeStyle = d.c1; ctx.lineWidth = Math.max(1, w * 0.004); ctx.beginPath(); ctx.moveTo(w * 0.3, h * 0.57); ctx.lineTo(w * 0.7, h * 0.57); ctx.stroke(); by = h * 0.47; }
  const centre = ['soft', 'sun', 'lab', 'lux'].includes(d.style), tx = centre ? w / 2 : pad; ctx.textAlign = centre ? 'center' : 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = brandInk; const s = fit(ctx, d.brand, w - pad * 2, Math.min(h * 0.24, w * 0.3), brandFont); ctx.font = brandFont(s); ctx.fillText(d.brand, tx, by);
  const lower = d.style === 'band' ? h * (tall ? 0.53 : 0.7) : d.style === 'lux' ? h * 0.71 : by + s * 0.62; ctx.fillStyle = dark ? '#d9d2c4' : mixHex(d.c1, '#1a1a1a', 0.65);
  if (d.sub) { const q = fit(ctx, d.sub, w - pad * 2, Math.min(s * 0.5, h * 0.1), light); ctx.font = light(q); ctx.fillText(d.sub, tx, lower); if (d.form) { ctx.font = `italic ${light(q * 0.82)}`; ctx.fillText(d.form, tx, lower + q * 1.15); } }
  if (d.corrosive) { const c = w * 0.13, cx = w * 0.5, cy = h * 0.79; ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#d3202a'; ctx.lineWidth = c * 0.16; ctx.fillRect(-c * 0.7, -c * 0.7, c * 1.4, c * 1.4); ctx.strokeRect(-c * 0.7, -c * 0.7, c * 1.4, c * 1.4); ctx.restore(); ctx.fillStyle = '#111'; ctx.font = `700 ${c}px "Segoe UI"`; ctx.textAlign = 'center'; ctx.fillText('!', cx, cy + c * 0.36); }
  ctx.fillStyle = d.style === 'split' || d.style === 'swoosh' ? 'rgba(255,255,255,.92)' : mixHex(d.c1, '#444444', 0.5); ctx.textAlign = 'right'; ctx.font = light(Math.max(7, h * 0.032)); if (!centre) ctx.fillText(`LOT ${d.brand.length}${d.brand.charCodeAt(1)}K`, w - pad, h * 0.93);
  ctx.restore();
}
export function sideText(ctx, d, x, y, w, h) { // the narrow side of a carton: brand turned upwards, code and batch
  ctx.save(); ctx.fillStyle = d.style === 'split' ? d.c1 : d.c2; ctx.fillRect(x, y, w, h); if (d.style === 'band') { ctx.fillStyle = d.c1; ctx.fillRect(x, y + h * 0.2, w, h * 0.24); }
  ctx.translate(x + w * 0.5, y + h * (d.style === 'band' ? 0.72 : 0.6)); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = d.style === 'split' ? '#fff' : d.style === 'lux' ? d.c1 : mixHex(d.c1, '#111111', 0.25); const s = fit(ctx, d.brand, h * (d.style === 'band' ? 0.48 : 0.56), Math.min(w * 0.42, h * 0.11), (q) => `700 ${q}px "Segoe UI"`); ctx.font = `700 ${s}px "Segoe UI"`; ctx.fillText(d.brand, 0, 0); ctx.restore();
}
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export { mixHex };
