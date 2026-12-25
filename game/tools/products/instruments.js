// The instruments for the pictures on the tray. Same units as shapes.js: centimetres, lying on y = 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createMaterials } from '../../src/tools/materials.js';
import { createModels } from '../../src/tools/models.js';

const steel = new THREE.MeshStandardMaterial({ color: '#e3e6e8', metalness: 1, roughness: 0.2 }), dark = new THREE.MeshPhysicalMaterial({ color: '#23292c', roughness: 0.4, clearcoat: 0.4 });
const part = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const along = (profile, sides = 64) => new THREE.LatheGeometry(profile.map(([s, r]) => new THREE.Vector2(Math.max(r, 1e-3), s)), sides).rotateZ(-Math.PI / 2);
const turnedBy = (deg, ...parts) => { const g = new THREE.Group(); g.add(...parts); g.rotation.y = (deg * Math.PI) / 180; const all = new THREE.Group(); all.add(g); return all; };
const wire = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 80, r, 20);
// The tool of the game itself, laid down on the table.
function fromGame(kind, id, deg, tip) {
  const { group } = createModels(createMaterials()).get(kind, id), holder = new THREE.Group(); group.rotation.x = -Math.PI / 2; group.rotation.order = 'ZYX'; holder.add(group); holder.rotation.z = tip;
  holder.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(holder); holder.position.y = -b.min.y; return turnedBy(deg, holder);
}
export const instruments = {
  // An empty glove lying flat: the outline is a soft union of the fingers and the palm, puffed up from its edge.
  hands() {
    const bones = [[-1.9, 1.2, -2.35, 5.9, 0.78], [-0.45, 1.4, -0.5, 7.1, 0.82], [1.0, 1.3, 1.3, 6.5, 0.8], [2.3, 0.8, 3.0, 4.9, 0.72], [-2.0, -1.6, -4.7, 1.5, 0.86], [-1.0, -1.0, 1.3, -1.2, 2.05], [-0.7, -3.0, 0.8, -3.0, 1.9], [-0.9, -5.6, 0.9, -5.6, 1.75]];
    const far = (x, y) => { let sum = 0; for (const [ax, ay, bx, by, r] of bones) { const px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy))); sum += Math.exp(-7 * (Math.hypot(px - dx * t, py - dy * t) - r)); } return -Math.log(sum) / 7; };
    const n = 420, W = 12, H = 15.4, g = new THREE.PlaneGeometry(W, H, n, n), p = g.attributes.position, keep = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - 0.8, y = p.getY(i) + 0.6, d = Math.max(far(x, y), -6.4 - y), t = 0.95, h = d < 0 ? t * Math.sqrt(1 - Math.max(0, 1 + d / t) ** 2) * 0.62 : 0;
      const fold = 0.06 * Math.sin(y * 2.3 + x * 1.1) * Math.sin(x * 1.7 - y * 0.5) + 0.035 * Math.sin(x * 5 + y * 3) + (y < -5.95 && y > -6.35 ? 0.16 : 0); p.setZ(i, d < 0 ? h + fold * Math.min(1, -d * 2) : 0); keep.push(d < 0.02);
    }
    const old = g.index.array, index = []; for (let i = 0; i < old.length; i += 3) if (keep[old[i]] && keep[old[i + 1]] && keep[old[i + 2]]) index.push(old[i], old[i + 1], old[i + 2]);
    g.setIndex(index); g.rotateX(-Math.PI / 2); g.computeVertexNormals();
    return turnedBy(-22, part(g, new THREE.MeshPhysicalMaterial({ color: '#3f74b8', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, side: THREE.DoubleSide })));
  },
  cup: () => fromGame('squeeze', 'suction', 38, 0),
  handpiece() {
    const white = new THREE.MeshPhysicalMaterial({ color: '#f1f3f3', roughness: 0.28, clearcoat: 0.7 }), lens = new THREE.MeshStandardMaterial({ color: '#ff2d1c', emissive: '#ff2413', emissiveIntensity: 2.2 });
    const body = [part(along([[-3.4, 0.62], [-3.2, 0.78], [-2.2, 0.86], [-1.9, 0.98], [0.4, 0.95], [2.6, 0.8], [4.2, 0.72], [4.5, 0.5]]), white, 0, 1, 0), part(along([[-0.9, 0.99], [-0.85, 1.02], [2.2, 0.88], [2.25, 0.8]]), dark, 0, 1, 0), part(along([[-3.75, 0.66], [-3.4, 0.7], [-3.1, 0.83]]), steel, 0, 1, 0), part(along([[-3.8, 0], [-3.72, 0.55], [-3.6, 0.58]]), lens, 0, 1, 0)];
    const guide = wire([[-3.3, 0.35, 0.3], [-4.6, 0.3, 0.3], [-5.5, 0.32, 0.12], [-5.6, 0.32, -0.12], [-4.7, 0.3, -0.3], [-3.3, 0.35, -0.3]], 0.07);
    return turnedBy(38, ...body, part(guide, steel), part(wire([[4.3, 1, 0], [5.4, 0.9, 0.1], [6.5, 0.5, 0.7], [7, 0.32, 1.9], [6.2, 0.32, 3], [4.6, 0.32, 3.2]], 0.3), dark));
  },
  loop() {
    const grip = [[-3.1, 0.12], [-2.6, 0.2], [-2.2, 0.34]]; for (let s = -2; s < 2; s += 0.22) grip.push([s, 0.36], [s + 0.09, 0.36], [s + 0.12, 0.31], [s + 0.2, 0.31]); grip.push([2.2, 0.34], [2.6, 0.2], [3.1, 0.12]);
    const ring = (x, r, s) => { const g = new THREE.TorusGeometry(r, 0.12, 24, 80); g.scale(1.35, 1, 1); g.rotateX(-Math.PI / 2 + 0.25 * s); return part(g, steel, x, 0.36, 0); };
    return turnedBy(38, part(along(grip), steel, 0, 0.36, 0), ring(-3.95, 0.66, 1), ring(3.75, 0.45, -1));
  },
  lancet() {
    const hub = new THREE.MeshPhysicalMaterial({ color: '#e39a1f', roughness: 0.3, clearcoat: 0.6, transparent: true, opacity: 0.95 });
    return turnedBy(38, part(along([[-5.2, 0], [-4.4, 0.085], [-1.2, 0.1]]), steel, 0, 0.5, 0), part(along([[-1.3, 0], [-1.25, 0.2], [-0.4, 0.26], [0.1, 0.46], [1.1, 0.5], [1.15, 0.6], [1.35, 0.6], [1.4, 0.44]]), hub, 0, 0.5, 0),
      part(along([[1.35, 0.4], [1.5, 0.52], [4.2, 0.52], [4.35, 0.46], [4.4, 0]]), steel, 0, 0.5, 0));
  },
  towel({ cool }) {
    const cloth = new THREE.MeshPhysicalMaterial({ color: cool ? '#84cce9' : '#f4f0e6', roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: '#ffffff' });
    // Terry cloth: small loops that catch the light. The end shows how it is rolled up.
    const roll = (x, y, z) => {
      const g = new THREE.CylinderGeometry(1.5, 1.5, 7, 260, 220, true).rotateZ(Math.PI / 2), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getZ(i)), s = p.getX(i), h = Math.sin(i * 127.1) * 43758.5453, r = 1.5 + 0.035 * (h - Math.floor(h)) + 0.03 * Math.sin(s * 2.1 + a * 2) - (Math.abs(a - 0.35) < 0.05 ? 0.1 : 0) - 0.35 * Math.max(0, Math.abs(s) - 3.1) ** 1.5; p.setY(i, Math.sin(a) * r); p.setZ(i, Math.cos(a) * r); }
      g.computeVertexNormals(); const out = new THREE.Group(); out.add(part(g, cloth));
      const curl = []; for (let i = 0; i <= 160; i++) { const a = (i / 160) * Math.PI * 7, r = 0.12 + (1.22 * i) / 160; curl.push([0, Math.sin(a) * r, Math.cos(a) * r]); }
      for (const s of [-3.42, 3.42]) { out.add(part(new THREE.CylinderGeometry(1.38, 1.38, 0.06, 80).rotateZ(Math.PI / 2), cloth, s * 0.985), part(wire(curl, 0.095), cloth, s)); }
      out.position.set(x, y, z); return out;
    };
    const all = new THREE.Group(); all.add(roll(0, 1.5, 1.55), roll(0, 1.5, -1.55), roll(0, 4.1, 0)); all.rotation.y = 0.55; const g = new THREE.Group(); g.add(all); return g;
  },
  lamp() {
    const white = new THREE.MeshPhysicalMaterial({ color: '#f2f3f1', roughness: 0.35, clearcoat: 0.4 }), glow = new THREE.MeshStandardMaterial({ color: '#ff2a18', emissive: '#ff2413', emissiveIntensity: 2.4 }), core = new THREE.MeshStandardMaterial({ color: '#ffd9cf', emissive: '#ffb7a4', emissiveIntensity: 2.6 });
    const head = new THREE.Group(); head.add(part(new RoundedBoxGeometry(11, 7.4, 1.2, 5, 0.5), white), part(new RoundedBoxGeometry(9.8, 6.2, 0.1, 3, 0.05), dark, 0, 0, 0.6));
    const bulb = new THREE.SphereGeometry(0.3, 24, 16), dot = new THREE.SphereGeometry(0.13, 16, 12); for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 1.17, y = (j - 2) * 1.15; head.add(part(bulb, glow, x, y, 0.62), part(dot, core, x, y, 0.87)); }
    head.position.set(0, 8.2, 0.4); head.rotation.set(-0.12, 0, 0);
    const all = new THREE.Group(); all.add(head, part(new THREE.CylinderGeometry(0.32, 0.32, 5.2, 40), steel, 0, 2.6, -0.3), part(new THREE.LatheGeometry([[0, 0], [3.1, 0], [3.2, 0.12], [3.1, 0.4], [0.7, 0.7], [0, 0.72]].map(([x, y]) => new THREE.Vector2(x, y)), 96), white, 0, 0, -0.3)); all.rotation.y = 0.42;
    const g = new THREE.Group(); g.add(all); return g;
  },
};
