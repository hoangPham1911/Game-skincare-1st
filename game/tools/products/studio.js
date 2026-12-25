// A small photo studio: softboxes for reflections, and many shadow-light positions averaged into one soft picture.
import * as THREE from 'three';
import { build } from './shapes.js';
import { catalog } from './catalog.js';
const SIZE = 768, SAVED = 384, renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
renderer.setSize(SIZE, SIZE); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.setClearColor(0, 0);
const env = new THREE.Scene(); env.background = new THREE.Color(0.34, 0.35, 0.36);
const panel = (x, y, z, w, h, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i * 1.02), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
panel(-9, 6, 4, 5, 11, 7); panel(9, 5, 3, 2.4, 11, 5); panel(0, 11, 0, 12, 6, 3.2); panel(0, 4, 13, 14, 7, 1.7); panel(-3, 2, -12, 16, 7, 1.4); panel(0, -9, 0, 30, 30, 0.35);
const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.012).texture; scene.environmentIntensity = 0.62;
const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.42 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const cam = new THREE.PerspectiveCamera(18, 1, 1, 300);
const rt = (type) => new THREE.WebGLRenderTarget(SIZE, SIZE, { type, samples: type === THREE.HalfFloatType ? 4 : 0 }), shot = rt(THREE.HalfFloatType), sum = rt(THREE.FloatType);
const quad = (frag, uniforms, extra) => { const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 q;uniform sampler2D t;uniform float k;${frag}`, ...extra }); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return s; };
const add = quad('void main(){gl_FragColor=texture2D(t,q)*k;}', { t: { value: shot.texture }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
const out = quad(`vec3 tone(vec3 c){float s=.8-.04,d=.15;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<s)return c;float e=1.-s,n=1.-e*e/(p+e-s);c*=n/p;return mix(c,vec3(n),1.-1./(d*(p-n)+1.));}
void main(){vec4 c=texture2D(t,q);vec3 x=c.a>1e-4?c.rgb/c.a:vec3(0.);x=tone(x);x=mix(x*12.92,1.055*pow(max(x,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,x));gl_FragColor=vec4(x*c.a,c.a);}`, { t: { value: sum.texture }, k: { value: 1 } }, { blending: THREE.NoBlending });
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
let model;
window.shoot = async (id, samples = 56) => {
  if (model) { scene.remove(model); model.traverse((o) => { o.geometry?.dispose(); }); }
  model = build(catalog[id]); scene.add(model); model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2; const dir = (catalog[id].from === 'top' ? new THREE.Vector3(0.05, 1, 0.5) : new THREE.Vector3(0.1, 0.36, 1)).normalize();
  cam.position.copy(c).addScaledVector(dir, 100); cam.lookAt(c); cam.updateMatrixWorld(); const inv = cam.matrixWorldInverse, b = new THREE.Box3();
  model.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i += 3) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv)); });
  const mx = (b.min.x + b.max.x) / 2, my = (b.min.y + b.max.y) / 2, half = Math.max(b.max.x - b.min.x, b.max.y - b.min.y) / 2; const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
  cam.position.addScaledVector(right, mx).addScaledVector(up, my); cam.fov = (2 * Math.atan((half * 1.14) / 100) * 180) / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  Object.assign(sun.shadow.camera, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: 1, far: 140 }); sun.shadow.camera.updateProjectionMatrix(); sun.target.position.copy(c);
  renderer.setRenderTarget(sum); renderer.clear(); renderer.autoClear = true;
  for (let i = 0; i < samples; i++) {
    const a = (i * 0.61803) % 1, e = (i + 0.5) / samples, dome = i % 2, el = dome ? Math.acos(1 - e * 0.92) : 1.0 + 0.3 * (a - 0.5), az = dome ? a * Math.PI * 2 : -0.62 + 0.6 * (e - 0.5);
    sun.position.set(Math.sin(el) * Math.sin(az), Math.cos(el), Math.sin(el) * Math.cos(az)).multiplyScalar(60).add(c);
    cam.setViewOffset(SIZE, SIZE, ((i * 0.7549) % 1) - 0.5, ((i * 0.5698) % 1) - 0.5, SIZE, SIZE);
    renderer.setRenderTarget(shot); renderer.render(scene, cam); renderer.autoClear = false; add.children[0].material.uniforms.k.value = 1 / samples; renderer.setRenderTarget(sum); renderer.render(add, flat); renderer.autoClear = true;
  }
  cam.clearViewOffset(); renderer.setRenderTarget(null); renderer.render(out, flat);
  // The game never shows them larger than about 180 pixels, twice that is plenty for sharp screens.
  const small = Object.assign(document.createElement('canvas'), { width: SAVED, height: SAVED }), c2 = small.getContext('2d'); c2.imageSmoothingQuality = 'high'; c2.drawImage(renderer.domElement, 0, 0, SAVED, SAVED); return small.toDataURL('image/webp', 0.92);
};
window.ids = Object.keys(catalog); window.go = 1;
