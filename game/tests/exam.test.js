import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCameraRig } from '../src/core/cameraRig.js';
import { PATCH_CM } from '../src/core/space.js';
import { createHeads } from '../src/render/heads.js';
import { padOffset, pressAt } from '../src/render/press.js';
import { BLACKHEAD, FILAMENT } from '../src/skin/pores.js';
import { gloveGeometry } from '../src/tools/gloves.js';

const close = (a,b) => assert.ok(Math.abs(a-b)<1e-5, a+' != '+b);
const patch = { frameAt:(u,v)=>({
  position:new THREE.Vector3(u*PATCH_CM,v*PATCH_CM,0),
  normal:new THREE.Vector3(0,0,1), tangentU:new THREE.Vector3(1,0,0)
}) };

test('a pinch dents two contacts and raises the middle, with slopes matching the displaced skin',()=>{
  const uniforms={uPress:{value:new THREE.Vector4(0.4,0.45,0.039,0.104)},
    uPressRing:{value:-1},uPressDir:{value:new THREE.Vector2()}};
  const sample=(x,y)=>pressAt(uniforms,0.4+x,0.45+y);
  assert.ok(sample(0,0).height>0);
  for (const side of [-1,1]){
    const [x,y]=padOffset(side,1);
    assert.ok(Math.abs(x)<Math.abs(padOffset(side,0)[0]));
    assert.ok(sample(x,y).height < -0.09);
    const u=x+0.012,v=y-0.016,d=1e-6, scale=2*d*PATCH_CM;
    close(sample(u,v).slopeU,(sample(u+d,v).height-sample(u-d,v).height)/scale);
    close(sample(u,v).slopeV,(sample(u,v+d).height-sample(u,v-d).height)/scale);
  }
  uniforms.uPress.value.w=0;
  assert.equal(sample(0,0).height,0);
});

test('both gloves compress and widen near the skin while the back of the hand stays in place',()=>{
  for (const side of [-1,1]){
    const g=gloveGeometry(side), p=g.attributes.position, q=g.morphAttributes.position[0];
    assert.equal(p.count,q.count);
    for (const a of [p,q,g.attributes.normal,g.morphAttributes.normal[0]]) assert.ok(a.array.every(Number.isFinite));
    let compressed=0, widened=0, anchored=0;
    for(let i=0;i<p.count;i++){
      assert.ok(q.getZ(i)>=-1e-6);
      if(q.getZ(i)<p.getZ(i)-0.055) compressed++;
      if(Math.abs(q.getY(i))-Math.abs(p.getY(i))>0.014) widened++;
      if(p.getX(i)>3){ close(q.getZ(i),p.getZ(i)); anchored++; }
    }
    assert.ok(compressed>100 && widened>100 && anchored>100);
    g.dispose();
  }
});

test('the loupe centres the picked pore, projects it to the same ray and pans without turning',()=>{
  const camera=new THREE.PerspectiveCamera(30,16/9,0.5,80), events={};
  const dom={addEventListener:(name,f)=>{events[name]=f;},setPointerCapture(){}};
  const uv=new THREE.Vector2(0.62,0.49);
  const rig=createCameraRig({camera,dom,patch,pick:()=>({uv})});
  const focal=camera.projectionMatrix.elements[0], point=patch.frameAt(uv.x,uv.y).position;
  events.pointermove({clientX:935,clientY:350});
  rig.loupe(2,true,true);
  close(camera.projectionMatrix.elements[0],2*focal);
  const projected=point.clone().project(camera);
  close(projected.x,0); close(projected.y,0);
  rig.loupe(4);
  for(let i=0;i<60;i++) rig.update(1/60);
  close(camera.zoom,4);
  const ray=new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0,0),camera);
  close(ray.ray.distanceToPoint(point),0);
  const before=rig.get();
  events.pointerdown({button:1,clientX:650,clientY:360,pointerId:1,preventDefault(){},stopImmediatePropagation(){}});
  events.pointermove({clientX:730,clientY:330,pointerId:1});
  events.pointerup({pointerId:1}); rig.update(1);
  assert.ok(!rig.dragging() && rig.get().u<before.u && rig.get().v<before.v);
  close(rig.get().yaw,before.yaw);
  rig.loupe(1,false,true); close(camera.projectionMatrix.elements[0],focal);
});

test('raised caps follow individual pore loads, including zero, across day changes',()=>{
  const pores={count:3,kind:[BLACKHEAD,FILAMENT,BLACKHEAD],u:[0.4,0.3,0.5],v:[0.4,0.41,0.45],
    radiusMm:[0.17,0.18,0.16],stretch:[1,1,1],oxid:[1,0.2,0.9],angle:[1,2,3],plug:[1,0.6,0.8],region:[0,0,1]};
  const caps=createHeads(patch,pores,{material:{uniforms:{}}});
  const g=caps.mesh.geometry;
  assert.equal(g.instanceCount,2);
  caps.update({pores:{0:{plug:0}},clog:[1,0.5]});
  assert.equal(g.attributes.fill.getX(0),0);
  close(g.attributes.fill.getX(1),0.4);
  caps.lift(2,0.21);
  close(g.attributes.fill.getX(1),0.21);
  caps.lift(2,0);
  assert.equal(g.attributes.fill.getX(1),0);
  caps.update({pores:{0:{plug:0},2:{plug:0.15}},clog:[1,1]});
  assert.equal(g.attributes.fill.getX(0),0);
  close(g.attributes.fill.getX(1),0.15);
  caps.dispose();
});
