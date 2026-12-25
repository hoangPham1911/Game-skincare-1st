// Depth seen from a light. We draw it ourselves (instead of Three's shadow pass) because the skin needs raw depth:
// for a penumbra that widens with distance and for light passing through thin parts of the nose.
import * as THREE from 'three';

const CASTER_LAYER = 30;
export function createDepthView(size, { width, near = 1, far = 60 }) {
  const target = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  target.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.NearestFilter;
  const h = width / 2, camera = new THREE.OrthographicCamera(-h, h, h, -h, near, far);
  camera.layers.set(CASTER_LAYER);
  const plain = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), matrix = new THREE.Matrix4();
  const toUv = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  return {
    target, camera, matrix, range: far - near, width,
    look(from, to) {
      camera.position.copy(from); camera.lookAt(to); camera.updateMatrixWorld();
      matrix.multiplyMatrices(toUv, camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    },
    // Every visible mesh with castShadow is drawn with customDepthMaterial or a plain one.
    render(renderer, scene, casters) {
      const background = scene.background, kept = casters.map((m) => m.material);
      for (const m of casters) { m.layers.enable(CASTER_LAYER); m.material = m.customDepthMaterial ?? plain; }
      scene.background = null;
      renderer.setRenderTarget(target); renderer.render(scene, camera);
      casters.forEach((m, i) => { m.material = kept[i]; }); scene.background = background;
    },
    dispose() { target.depthTexture.dispose(); target.dispose(); plain.dispose(); },
  };
}
export function findCasters(scene) {
  const out = [];
  scene.traverseVisible((o) => { if (o.isMesh && o.castShadow) out.push(o); });
  return out;
}
