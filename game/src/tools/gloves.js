// Two hands come in from opposite sides. Units are cm. Each finger has its own
// distal pad, nail bed beneath the stretched glove, and gathers at the joints.
import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/space.js';
import { padOffset } from '../render/press.js';

const bell = (d,w) => Math.exp(-(d*d)/(w*w));
const rings = 204, sides = 80;
const TAU = Math.PI*2;

function normals(g) {
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i=0; i<=rings; i++) {
    const start=i*(sides+1), end=start+sides;
    a.fromBufferAttribute(n,start).add(b.fromBufferAttribute(n,end)).normalize();
    for (const j of [start,end]) n.setXYZ(j,a.x,a.y,a.z);
  }
  a.set(0,0,0);
  for (let j=0;j<=sides;j++) a.add(b.fromBufferAttribute(n,j));
  a.normalize();
  for (let j=0;j<=sides;j++) n.setXYZ(j,a.x,a.y,a.z);
  return n;
}

export function gloveGeometry(side) {
  const g = new THREE.BufferGeometry(), pos = [], uv = [], index = [], colours = [];
  const width = side > 0 ? 0.655 : 0.708, height = width * 0.843, phase = side * 1.72;
  let along = 0, rise = 0, last = 0;
  for (let i=0; i<=rings; i++) {
    // Keep most of the loops at the terminal joint.
    const u = i/rings, s = 4.0*u + 6.5*u**4;
    const tilt = (30 + 2*side - 16*smooth(1.55,2.66,s) + 18*smooth(4.4,5.9,s))*Math.PI/180;
    along += Math.cos(tilt)*(s-last); rise += Math.sin(tilt)*(s-last); last=s;
    const cap = 0.80 - side*0.025;
    const tip = s < cap ? (1-(1-s/cap)**2.35)**(1/2.35) : 1;
    const distal = bell(s-2.35,0.39), joint = bell(s-5.27,0.59);
    const taper = tip * (1 - 0.08*bell(s-1.64,0.48) + 0.054*distal + 0.10*joint + 0.07*smooth(2,5,s) + 0.25*smooth(6,10,s));
    for (let j=0;j<=sides;j++) {
      const t = j/sides*TAU, y = Math.cos(t), z = Math.sin(t);
      const x = s + 0.028*Math.cos(3*t+phase) + 0.03*y;
      const cuticle = 1.47 - y*y*0.43;
      const back = smooth(0.51,0.81,z);
      const nail = back * smooth(0.16,0.39,x) * (1-smooth(cuticle-0.07,cuticle+0.08,x));
      const pad = bell(s-0.73,0.58)*smooth(0,-0.84,z);
      const bend = x + 0.07*Math.sin(t+phase) + 0.06*Math.sin(3*t+s);
      // Tension lines fade out over the taut nail and converge on the sides.
      const slip = bend + 0.24*y + 0.1*Math.cos(2*t+0.6*s);
      const fold = (centre,w) => bell(slip-centre,w) - 0.55*bell(slip-centre-w*1.22,w*0.72);
      const ridge = (1-0.92*nail)*(1-0.58*pad)*(0.008*fold(0.68,0.046) + 0.014*fold(1.09,0.055)
          + 0.018*fold(1.43,0.067) + 0.014*fold(1.78,0.048));
      const gathered = (0.017*distal*Math.sin(bend*25+phase+1.8*Math.sin(4*t+s)+0.82*Math.cos(bend*11+t)) + 0.021*joint*Math.sin(bend*22)) *
          (0.52+0.32*Math.sin(3*t+phase)+0.16*Math.cos(7*t+2*s));
      const tension = (1-0.85*nail)*bell(s-0.48,0.64)*(
        0.009 * bell(y - 0.62 + 0.26*x,0.09) * Math.sin(5*t + 4*s + phase)
        + 0.006 * Math.sin(6*t + 2*s + phase)*Math.sin(3*t-7*s)
        + 0.007 * fold(0.40,0.045) + 0.004 * fold(0.29,0.037));
      // Fine oblique folds at the sides of the nail. Leave the pad itself smooth.
      const crease = (d,w) => bell(d,w) - 0.62*bell(d-1.31*w,0.74*w);
      const stress = smooth(0.01,0.62,z) * bell(s-0.43,0.38) * (
        0.009 * crease(s - 0.37 - 0.34*y - side*0.075,0.051) * bell(y-0.22,0.48)
        + 0.005 * crease(s - 0.28 - 0.31*y - side*0.075,0.036) * bell(y-0.24,0.35)
        + 0.012 * crease(s - 0.22 + y*0.41,0.048) * bell(y+0.48,0.38));
      const wrinkle = tip*(stress + ridge + tension + gathered + 0.008*Math.sin(s*5.3+t*4)*Math.sin(t*3-s*2));
      const r = height*taper*(1+0.12*pad) + wrinkle;
      const across = width*taper*y*(1 + 0.09*pad + 0.04*z) + y*wrinkle + side*0.043*bell(s-0.8,1.05);
      let top = r*z;
      top = lerp(top, height*tip*(0.965-0.34*y*y) + 0.028*bell(s-0.75,0.48)+stress*0.85,nail);
      top -= 0.015*back*bell(x-cuticle,0.05);
      const px = along - Math.sin(tilt)*top, pz = rise + Math.cos(tilt)*top;
      pos.push(px,across,pz);
      // Orthographic coordinates across the cap avoid a pinched specular pole.
      uv.push((px + pz*0.36)/1.45 + phase, (across+0.28*pz)/1.45);
      const shade = 0.68 + 0.32*smooth(-0.72,0.67,z) + 0.065*nail + 2.6*wrinkle;
      colours.push(shade*(1+0.16*nail), shade*(1+0.04*pad),shade);
      if (i<rings && j<sides) {
        const q=i*(sides+1)+j;
        index.push(q,q+1,q+sides+1,q+1,q+sides+2,q+sides+1);
      }
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours,3));
  g.setIndex(index);
  // Put the lowest point of the belly at the contact, not the point of the nail.
  const p=g.attributes.position;
  let low=0;
  for (let i=1;i<p.count;i++) if (p.getZ(i)<p.getZ(low)) low=i;
  g.translate(-p.getX(low),0,-p.getZ(low));
  normals(g);
  const squeezed=new THREE.BufferGeometry();
  const q=p.clone();
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const weight = bell(x,0.92)*bell(z,0.81);
    q.setXYZ(i,x*(1+0.036*weight),y*(1+0.084*weight),z-0.115*weight*(1-Math.exp(-z*8)));
  }
  squeezed.setAttribute('position',q); squeezed.setIndex(g.index);
  g.morphAttributes.position=[q];
  g.morphAttributes.normal=[normals(squeezed)];
  g.computeBoundingSphere();
  return g;
}

export function createFingers(material) {
  const group = new THREE.Group();
  group.name='finger';
  const pair=[-1,1].map(side => {
    const mesh=new THREE.Mesh(gloveGeometry(side),material);
    mesh.castShadow=true;
    mesh.renderOrder=5;
    group.add(mesh);
    return {mesh,side};
  });
  let target=0, pinch=0;
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), basis=new THREE.Matrix4();
  return {
    group, elevation:0, slim:true, setLift() {},
    setPinch(t) { target=t; },
    // Tilt each digit independently. The two sides of a nose often have very different normals.
    placePads(dt,h,skin) {
      pinch += (target-pinch)*(1-Math.exp(-dt*22));
      const centre = h.restAt(...h.uv);
      for (const {mesh,side} of pair) {
        const [du,dv]=padOffset(side,pinch);
        const u=clamp(h.uv[0]+du), v=clamp(h.uv[1]+dv);
        const pad=h.restAt(u,v);
        const pads = skin.uniforms.uGlove.value;
        if (side<0) { pads.x = u; pads.y = v; } else { pads.z = u; pads.w = v; }
        z.copy(centre.normal).lerp(pad.normal,0.44).normalize();
        x.subVectors(pad.position,centre.position);
        x.addScaledVector(z,-x.dot(z)).normalize();
        y.crossVectors(z,x).normalize();
        mesh.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));
        mesh.rotateZ(-side * (0.43 + 0.09*side + 0.10*h.tilt[0] + 0.07*pinch));
        mesh.rotateX(side * (0.14 + h.tilt[1]*0.26));
        mesh.rotateY(-0.08*(1-pinch) + side*h.tilt[0]*0.18);
        mesh.position.copy(skin.surfaceAt(u,v).position).addScaledVector(z,h.hover*0.105-0.027*pinch);
        mesh.morphTargetInfluences[0]=pinch;
      }
    },
  };
}
