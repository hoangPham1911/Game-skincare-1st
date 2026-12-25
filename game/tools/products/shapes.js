// Builds the packages. Units are centimetres, everything stands on y = 0 and faces +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvas, face, sideText, barcode, mixHex } from './labels.js';
import { instruments } from './instruments.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
const plastic = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.25, clearcoatRoughness: 0.3, sheen: 0, ...o });
const metal = (color = '#d5d8db', roughness = 0.32) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness });
const glass = (o = {}) => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, ior: 1.5, depthWrite: false, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; if (m.transparent && m.opacity < 0.9) o.castShadow = false; return o; };
const group = (...a) => { const g = new THREE.Group(); if (a.length) g.add(...a); return g; };
const lathe = (pts, seg = 128) => new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), seg);
const round = (r, h, e = 0.12, n = 6) => { const p = [[0, 0]]; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI / 2; p.push([r - e + e * Math.cos(a), e + e * Math.sin(a)]); } for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push([r - e + e * Math.cos(a), h - e + e * Math.sin(a)]); } p.push([0, h]); return p; };
function ribbed(r, h, n = 60, depth = 0.05) { const g = lathe(round(r, h, Math.min(0.12, h * 0.2)), n * 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), q = Math.hypot(x, z); if (q > r * 0.93 && y > h * 0.06 && y < h * 0.9) { const k = 1 - (depth / r) * (0.5 + 0.5 * Math.cos(Math.atan2(z, x) * n)); p.setX(i, x * k); p.setZ(i, z * k); } } g.computeVertexNormals(); return g; }

function carton(d, w, h, dep) {
  const P = 110, front = tex(canvas(w * P, h * P, (c, W, H) => face(c, d, 0, 0, W, H))), side = tex(canvas(dep * P, h * P, (c, W, H) => { sideText(c, d, 0, 0, W, H); if (dep > 1.4) barcode(c, W * 0.12, H * 0.03, W * 0.76, H * 0.12); }));
  const top = tex(canvas(w * P, dep * P, (c, W, H) => { c.fillStyle = d.style === 'lux' ? d.c2 : d.c2; c.fillRect(0, 0, W, H); c.fillStyle = d.c1; c.font = `700 ${Math.min(H * 0.42, W * 0.16)}px "Segoe UI"`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.brand, W / 2, H * 0.52); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, H * 0.97); c.lineTo(W, H * 0.97); c.stroke(); }));
  const card = (map) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.35 }), g = new RoundedBoxGeometry(w, h, dep, 3, 0.045); g.translate(0, h / 2, 0);
  const s = card(side), t = card(top), f = card(front); return mesh(g, [s, s, t, t, f, f]);
}
// A tube lofted from a round shoulder to a flat sealed end, standing on its cap.
function tube(d, { L, R, capH, capR, crimped, face: draw }) {
  const nu = 160, nv = 90, pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) { const t = j / nv, s = Math.pow(t, 1.35), hw = R + (Math.PI * R * 0.5 - R) * s, th = Math.max(R * (1 - s), 0.045);
    for (let i = 0; i <= nu; i++) { const a = (i / nu) * Math.PI * 2, e = 2 - 0.0 * s, cx = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / e), cz = Math.sin(a); let x = hw * cx, z = th * cz;
      if (crimped) { const w = Math.sin(t * 9 + Math.cos(a) * 3.1) * Math.sin(a * 2 + t * 5) * 0.045 * R * t * (1 - t) * 4 + Math.sin(t * 21 + a * 3) * 0.012 * R * t; z += w * Math.sign(cz || 1); }
      pos.push(x, capH * 0.92 + 0.32 + t * L, z); uv.push(1 - i / nu, t); } }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const P = 120, W = Math.round(2 * Math.PI * R * P), H = Math.round(L * P);
  const art = tex(canvas(W, H, (c) => { c.fillStyle = d.c2; c.fillRect(0, 0, W, H); const fw = W * 0.4, fx = W * 0.25 - fw / 2; for (const x of [fx, fx + W * 0.5]) face(c, d, x, H * 0.04, fw, H * 0.88, { tall: true });
    if (d.style === 'band') { c.fillStyle = d.c1; for (const x of [0, fx + fw, fx + W * 0.5 + fw]) c.fillRect(x, H * 0.04 + H * 0.88 * 0.2, W * 0.3, H * 0.88 * 0.24); for (const x of [fx, fx + W * 0.5]) face(c, d, x, H * 0.04, fw, H * 0.88, { tall: true }); }
    if (d.style === 'split') { c.fillStyle = d.c1; c.fillRect(0, H * 0.04 + H * 0.88 * 0.66, W, H * 0.88 * 0.34); for (const x of [fx, fx + W * 0.5]) face(c, d, x, H * 0.04, fw, H * 0.88, { tall: true }); }
    if (crimped) { const gr = c.createLinearGradient(0, 0, 0, H * 0.05); c.fillStyle = '#c9cdd1'; c.fillRect(0, 0, W, H * 0.045); } }));
  const m = new THREE.MeshPhysicalMaterial(crimped ? { map: art, metalness: 0.28, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25, side: THREE.DoubleSide } : { map: art, roughness: 0.36, clearcoat: 0.3, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
  const out = group(mesh(g, m)); const hw = Math.PI * R * 0.5, topY = capH * 0.92 + 0.32 + L;
  if (crimped) { const f = mesh(new RoundedBoxGeometry(hw * 2.01, 0.42, 0.16, 2, 0.05), metal('#eef0f2', 0.42), 0, topY - 0.02, 0.02); out.add(f, mesh(new THREE.BoxGeometry(hw * 2.02, 0.02, 0.175), metal('#8f9498', 0.5), 0, topY - 0.09, 0.02)); }
  else { const teeth = canvas(512, 32, (c) => { for (let i = 0; i < 128; i++) { c.fillStyle = i % 2 ? '#909090' : '#707070'; c.fillRect(i * 4, 0, 4, 32); } }); out.add(mesh(new RoundedBoxGeometry(hw * 2, 0.5, 0.09, 2, 0.04), plastic(d.style === 'sun' ? '#fff2d6' : d.c2, { bumpMap: new THREE.CanvasTexture(teeth), bumpScale: 2 }), 0, topY + 0.18, 0)); }
  out.add(mesh(lathe([[capR * 0.6, capH * 0.86], [R * 0.99, capH * 0.92 + 0.3], [R, capH * 0.92 + 0.34]]), crimped ? metal('#c3c7ca') : plastic(d.c2)));
  out.add(mesh(crimped || d.shape === 'tubeBox' ? ribbed(capR, capH, 36, 0.06) : lathe(round(capR, capH, 0.18)), plastic(d.cap))); return out;
}
function wrap(d, r, h, y, span = 0.62) { // paper label around a cylinder
  const P = 130, a = Math.PI * 2 * span, W = Math.round(r * a * P), H = Math.round(h * P), c = canvas(W, H, (q) => { q.fillStyle = d.c2; q.fillRect(0, 0, W, H); if (d.style === 'band') { q.fillStyle = d.c1; q.fillRect(0, H * 0.2, W, H * (H > W * 0.55 ? 0.24 : 0.36)); q.fillStyle = mixHex(d.c1, '#ffffff', 0.45); q.fillRect(0, H * (H > W * 0.55 ? 0.44 : 0.56), W, H * 0.022); } const w = Math.min(W * 0.62, r * 2.05 * P); face(q, d, (W - w) / 2, 0, w, H, { tall: H > W * 0.55 }); if (span > 0.5) barcode(q, W * 0.02, H * 0.6, W * 0.15, H * 0.28); });
  const g = new THREE.CylinderGeometry(r, r, h, 128, 1, true, -a / 2, a); return mesh(g, new THREE.MeshPhysicalMaterial({ map: tex(c), roughness: 0.42, clearcoat: 0.3, side: THREE.DoubleSide }), 0, y + h / 2, 0);
}
const shapes = {
  softTube: (d) => tube(d, { L: d.h - 2, R: d.r, capH: 1.9, capR: d.r * 0.98, crimped: false }),
  tubeBox(d) { const k = d.scale ?? 1, t = tube(d, { L: 8.2 * k, R: 1.25 * k, capH: 1.35 * k, capR: 0.85 * k, crimped: !!d.metal }), b = carton(d, 4.1 * k, 12.2 * k, 3 * k); b.position.set(-2.1 * k, 0, -1.2); b.rotation.y = 0.36; t.position.set(2.75 * k, 0, 1.3); t.rotation.y = -0.12; return group(b, t); },
  bottle(d) {
    const { r, h } = d, body = d.clear ? plastic(d.body, { roughness: 0.2, transmission: 0, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.93 }) : plastic(d.body);
    const g = lathe([[0, 0], [r - 0.35, 0], [r - 0.08, 0.08], [r, 0.35], [r, h * 0.72], [r - 0.06, h * 0.76], [r * 0.8, h * 0.82], [r * 0.5, h * 0.855], [r * 0.46, h * 0.88], [r * 0.46, h * 0.92]]); return group(mesh(g, body), wrap(d, r + 0.012, h * 0.52, h * 0.12, d.clear ? 0.7 : 0.8), mesh(ribbed(r * 0.56, h * 0.17, 44, 0.05), plastic(d.cap), 0, h * 0.87, 0), mesh(lathe(round(r * 0.6, 0.12, 0.05)), plastic(d.cap), 0, h * 0.862, 0));
  },
  jar(d) {
    const { r, h } = d, out = group(mesh(lathe(round(r, h * 0.62, 0.35)), plastic(d.open ? '#f6f1ec' : '#fbf9f3', { roughness: 0.3 }))), lid = mesh(ribbed(r * 1.03, h * 0.38, 90, 0.05), plastic(d.cap, { roughness: 0.34 }));
    if (!d.open) { out.add(wrap(d, r + 0.012, h * 0.4, h * 0.12, 0.9)); lid.position.y = h * 0.62; const top = tex(canvas(700, 700, (c) => { c.fillStyle = d.cap; c.fillRect(0, 0, 700, 700); c.fillStyle = d.c1; c.textAlign = 'center'; c.font = '300 120px "Segoe UI"'; c.fillText(d.brand, 350, 385); })); const disc = mesh(new THREE.CircleGeometry(r * 0.9, 96), plastic('#ffffff', { map: top }), 0, h * 1.001, 0); disc.rotation.x = -Math.PI / 2; out.add(lid, disc); return out; }
    const g = new THREE.CircleGeometry(r * 0.9, 160, 0), cr = new THREE.RingGeometry(0, r * 0.88, 180, 60), p = cr.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), q = Math.hypot(x, y) / r, a = Math.atan2(y, x); p.setZ(i, 0.1 * Math.sin(a * 1.0 + q * 9) * (1 - q) + 0.05 * Math.sin(q * 16 + a * 2) - 0.25 * Math.exp(-((x - 0.7) ** 2 + (y + 0.5) ** 2) * 1.6)); } cr.computeVertexNormals();
    const cream = mesh(cr, plastic('#f3dfae', { roughness: 0.22, clearcoat: 0.7 }), 0, h * 0.63, 0); cream.rotation.x = -Math.PI / 2; const rim = mesh(new THREE.TorusGeometry(r * 0.92, 0.13, 20, 128), plastic('#f6f1ec'), 0, h * 0.64, 0); rim.rotation.x = Math.PI / 2;
    const st = tex(canvas(500, 260, (c) => { c.fillStyle = '#f3efe3'; c.fillRect(0, 0, 500, 260); c.strokeStyle = 'rgba(60,70,120,.35)'; for (const y of [90, 150, 210]) { c.beginPath(); c.moveTo(30, y); c.lineTo(470, y); c.stroke(); } })), sg = new THREE.CylinderGeometry(r + 0.012, r + 0.012, h * 0.36, 48, 1, true, -0.55, 1.1);
    lid.position.set(r * 1.25, 0.35, r * 0.75); lid.rotation.set(-0.12, 0, 0.42); lid.position.y = 0.6; const o = group(out, cream, rim, mesh(sg, new THREE.MeshStandardMaterial({ map: st, roughness: 0.85, side: THREE.DoubleSide }), 0, h * 0.32, 0)); const l = group(lid); l.position.set(0.55, 0, 0.35); o.add(l); return o;
  },
  blisterBox(d) {
    const b = carton(d, 9.2, 6.9, 2.2); b.position.set(-0.4, 0, -1.7); b.rotation.y = 0.2; const W = 8.4, H = 4.2, cols = 5, rows = 2, s = group();
    const foil = canvas(900, 450, (c) => { c.fillStyle = '#c4c9ce'; c.fillRect(0, 0, 900, 450); }), bump = canvas(1024, 512, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 1024, 512); for (let y = 0; y < 512; y += 9) for (let x = 0; x < 1024; x += 9) { c.fillStyle = (x + y) / 9 % 2 ? '#8c8c8c' : '#727272'; c.fillRect(x, y, 5, 5); } });
    s.add(mesh(new RoundedBoxGeometry(W, H, 0.05, 2, 0.024), new THREE.MeshStandardMaterial({ map: tex(foil), metalness: 0.9, roughness: 0.3, bumpMap: new THREE.CanvasTexture(bump), bumpScale: 1.2 })), mesh(new RoundedBoxGeometry(W * 0.998, H * 0.998, 0.03, 2, 0.014), glass({ opacity: 0.12 }), 0, 0, 0.045));
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = (i - (cols - 1) / 2) * W / cols, y = (j - 0.5) * H / rows * 0.98; const o = pill(d); o.position.set(x, y, 0.3); s.add(o); const dome = d.pill === 'tablet' ? new THREE.SphereGeometry(1, 48, 24) : new THREE.CapsuleGeometry(0.43, 1.0, 16, 48); const m = mesh(dome, glass({ opacity: 0.2 }), x, y, 0.06); if (d.pill === 'tablet') m.scale.set(0.58, 0.58, 0.46); else { m.scale.set(1.04, 1, 1.1); } s.add(m); }
    s.rotation.set(-0.8, -0.1, 0.03); s.position.set(1.2, 1.5, 2.3); return group(b, s);
  },
  vialBox(d) {
    const b = carton(d, 4.2, 6.2, 4.2); b.position.set(-1.9, 0, -1.1); b.rotation.y = 0.45; const r = 1.05, h = 4.2, v = group();
    v.add(mesh(lathe(round(r - 0.1, h * 0.5, 0.15)), new THREE.MeshPhysicalMaterial({ color: '#fbf8f2', roughness: 0.4 }), 0, 0.08, 0), mesh(lathe([[0, 0], [r - 0.15, 0], [r, 0.15], [r, h * 0.66], [r * 0.9, h * 0.75], [r * 0.52, h * 0.81], [r * 0.5, h * 0.86], [r * 0.62, h * 0.87]]), glass({ opacity: 0.24 })), wrap(d, r + 0.012, h * 0.42, h * 0.13, 0.78), mesh(lathe([[r * 0.5, h * 0.855], [r * 0.66, h * 0.86], [r * 0.67, h * 0.99], [r * 0.6, h]]), metal('#dfe2e4', 0.28)), mesh(lathe(round(r * 0.7, 0.24, 0.07)), plastic(d.cap, { roughness: 0.3 }), 0, h * 0.995, 0)); v.position.set(2.1, 0, 1.5); v.rotation.y = -0.1; v.scale.setScalar(1.12); return group(b, v);
  },
  syringeBox(d) {
    const b = carton(d, 11, 4.2, 2.6); b.position.set(-0.3, 0, -1.7); b.rotation.y = 0.16; const s = group(), r = 0.42, L = 5.4;
    s.add(mesh(new THREE.CylinderGeometry(r * 0.86, r * 0.86, L * 0.62, 48), new THREE.MeshPhysicalMaterial({ color: '#eaf4f6', roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1 }), 0, L * 0.18, 0), mesh(new THREE.CylinderGeometry(r, r, L, 64, 1, true), glass({ opacity: 0.3, side: THREE.DoubleSide })), mesh(new THREE.CylinderGeometry(r * 0.85, r * 0.85, 0.42, 48), plastic('#3a3d42', { roughness: 0.6 }), 0, -L * 0.15, 0), mesh(new THREE.CylinderGeometry(0.13, 0.13, L * 0.62, 24), plastic('#f4f5f6'), 0, -L * 0.48, 0), mesh(lathe(round(0.5, 0.14, 0.05)), plastic('#f4f5f6'), 0, -L * 0.82, 0), mesh(new RoundedBoxGeometry(2.3, 0.16, 0.95, 3, 0.07), plastic('#f4f5f6'), 0, -L * 0.5, 0), mesh(lathe([[r, 0], [r * 0.95, 0.12], [0.2, 0.32], [0.17, 0.5]]), glass({ opacity: 0.4 }), 0, L * 0.5, 0), mesh(ribbed(0.27, 0.95, 20, 0.04), plastic('#c9ced3'), 0, L * 0.5 + 0.38, 0));
    const lab = tex(canvas(900, 330, (c) => { c.fillStyle = '#f7f5f0'; c.fillRect(0, 0, 900, 330); c.fillStyle = d.c1; c.fillRect(0, 0, 900, 26); c.fillStyle = '#20252b'; c.textAlign = 'center'; c.font = '120px "Georgia"'; c.fillText(d.brand, 450, 190); c.font = '52px "Segoe UI"'; c.fillText(d.sub, 450, 270); })); const lg = new THREE.CylinderGeometry(r + 0.008, r + 0.008, 2.3, 48, 1, true, -1.35, 2.7), uv = lg.attributes.uv; for (let i = 0; i < uv.count; i++) { const x = uv.getX(i), y = uv.getY(i); uv.setXY(i, y, 1 - x); } s.add(mesh(lg, new THREE.MeshStandardMaterial({ map: lab, roughness: 0.5, side: THREE.DoubleSide }), 0, L * 0.12, 0));
    s.rotation.set(0, 0, -Math.PI / 2); const o = group(s); s.scale.setScalar(1.28); o.position.set(0.1, 0.62, 2.1); o.rotation.set(-0.45, 0.1, 0); return group(b, o);
  },
  dropper(d) {
    const r = 1.75, h = 6.2, body = lathe([[0, 0], [r - 0.25, 0], [r, 0.22], [r, h * 0.66], [r * 0.93, h * 0.74], [r * 0.55, h * 0.86], [r * 0.5, h * 0.9], [r * 0.5, h]]);
    return group(mesh(body, new THREE.MeshPhysicalMaterial({ color: d.glass, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.95 })), wrap(d, r + 0.012, h * 0.5, h * 0.09, 0.82), mesh(ribbed(r * 0.6, 1.5, 40, 0.05), plastic('#17181a', { roughness: 0.42 }), 0, h * 0.93, 0), mesh(lathe([[r * 0.42, 0], [r * 0.44, 0.15], [r * 0.4, 0.9], [r * 0.36, 1.9], [r * 0.25, 2.25], [0, 2.36]]), plastic('#202225', { roughness: 0.75, clearcoat: 0 }), 0, h * 0.93 + 1.48, 0));
  },
};
function pill(d) {
  if (d.pill === 'tablet') { const o = mesh(lathe([[0, -0.17], [0.3, -0.15], [0.43, -0.09], [0.45, 0], [0.43, 0.09], [0.3, 0.15], [0, 0.17]]), plastic(d.p1, { roughness: 0.55, clearcoat: 0.1 })); o.rotation.x = Math.PI / 2; const l = mesh(new THREE.BoxGeometry(0.62, 0.02, 0.02), plastic(mixHex('#888888', '#ffffff', 0.3)), 0, 0.168, 0); return group(o, group(l)); }
  if (d.pill === 'softgel') { const o = mesh(new THREE.SphereGeometry(0.36, 48, 32), new THREE.MeshPhysicalMaterial({ color: d.p1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 })); o.scale.set(1, 1.75, 1); return group(o); }
  const half = (c, s, r) => { const g = new THREE.CapsuleGeometry(r, 1, 16, 48), m = plastic(c, { roughness: 0.18, clearcoat: 0.8, clippingPlanes: null }); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) * s; if (y < -0.02) p.setY(i, -0.02 * s); } g.computeVertexNormals(); return mesh(g, m); };
  return group(half(d.p1, 1, 0.345), half(d.p2, -1, 0.33));
}
export const build = (d) => (shapes[d.shape] ?? instruments[d.shape])(d);
