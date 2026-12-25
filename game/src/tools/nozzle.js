// The glass and everything moving through it share this profile in tool-local cm.
// The lip is level against the skin. Above it the bore leans towards the pump.
import * as THREE from 'three';
import { clamp, smooth } from '../core/space.js';
import { makeThread } from './plugShape.js';
import { createPlugs, ringAt } from './plugs.js';

export const BORE = 0.225;
const LEAN = 1.15, AXIS = Math.hypot(1, LEAN), EXIT = 1.115;
export const boreX = z => LEAN * Math.max(0, z - 0.05);

// The root follows the pore until the last bit clears the lip. From then on the
// entire strand travels in the nozzle frame, even if the hand moves or tilts.
export function createIntake(group, material, skin, reservoir) {
  const plugs=createPlugs(group,material), active=new Map(), flowing=new Set();
  plugs.mesh.name='suction intake';
  plugs.mesh.castShadow=false;
  const inverse=new THREE.Quaternion(), local=new THREE.Vector3();

  function start(thread,uv,source) {
    const plug=plugs.add(thread,uv);
    plug.shown=0;
    const stream={plug,source,x:0,y:0,z:0,travel:0,age:0,fed:false,started:false};
    flowing.add(stream);
    if (source) active.set(source,stream);
    return stream;
  }
  function detach(s) {
    if (s.source) active.delete(s.source);
    s.source=null;
  }

  function draw(s,dt) {
    const {plug}=s, {thread}=plug;
    // Allow for the widest ridged section of the wax, including its projection
    // across the sloping wall. Clamp the whole cross-section, not just the axis.
    const limit=Math.max(0.008,BORE-0.005-2.38*thread.radius);
    if (!s.started || s.source) {
      const surface=skin.surfaceAt(...plug.uv);
      local.copy(surface.position).sub(group.position).applyQuaternion(inverse);
      s.z=clamp(local.z,1.5*thread.radius,0.095);
      const x=local.x-boreX(s.z), y=local.y;
      const scale=Math.min(1,limit/Math.max(0.0001,Math.hypot(x,y)));
      s.x=x*scale; s.y=y*scale; s.started=true;
    }
    if (!s.source) {
      s.age+=dt;
      const pace=thread.speed ?? (0.85+0.34*(Math.sin(thread.seed)*0.5+0.5));
      s.travel+=dt*(0.78+2.55*smooth(0,0.24,s.age))*pace;
    }
    const base=s.z+s.travel;
    if (base>=EXIT) return false;
    // Softly stretched while still rooted at the mouth, then recoils into a plump bit once free.
    const stretch=1.26-0.50*smooth(0,0.15,s.age);
    const span=Math.min(plug.shown*stretch/AXIS,EXIT-base);
    const phase=thread.seed*2.39, bend=thread.kind==='filament' ? 0.024 : 0.015;
    for (let k=0;k<plug.points.length;k++) {
      const d=span*ringAt(k), z=base+d, rise=s.travel+d;
      const pull=smooth(0,0.52,rise);
      const turn=0.72*pull*thread.sign, a=Math.cos(turn), b=Math.sin(turn);
      // Softer wax keeps some of its curl as the flow draws it into the bore.
      const curl=phase+rise*4.7, wave=phase+s.age*4.8+3.8*ringAt(k);
      const flex=Math.min(bend,span*0.26)*smooth(0,0.09,rise);
      const x=(a*s.x-b*s.y)*(1-0.72*pull)+0.045*pull*Math.cos(curl)+flex*Math.sin(wave);
      const y=(a*s.y+b*s.x)*(1-0.72*pull)+0.045*pull*Math.sin(curl)+flex*Math.cos(wave);
      const scale=Math.min(1,limit/Math.sqrt(x*x+y*y+1e-10));
      plug.points[k].set(boreX(z)+x*scale,y*scale,z);
    }
    plugs.pose(plug);
    return true;
  }

  return {
    // Each source is a pore in one stroke. Only newly extracted material enters
    // the tube, including when a pass pauses and crosses the same pore again.
    feed(source,uv,amount,free,thin) {
      const s=active.get(source) ?? start(makeThread(source.pore,{thin}),uv,source);
      s.plug.shown+=amount*s.plug.thread.length;
      s.fed=true;
      if (free) detach(s);
    },
    collect(plug) {
      const s=start(plug.thread,plug.uv,null);
      s.plug.shown=plug.shown;
    },
    update(dt) {
      reservoir?.update(dt);
      if (!flowing.size) return;
      inverse.copy(group.quaternion).invert();
      for (const s of flowing) {
        if (!s.fed) detach(s);
        s.fed=false;
        if (s.plug.slot<0 || !draw(s,dt)) {
          reservoir?.receive(s.plug);
          detach(s); plugs.remove(s.plug); flowing.delete(s);
        }
      }
    },
    clear() {
      // Switching tools must not throw away the material already inside the tube.
      for (const s of flowing) reservoir?.receive(s.plug);
      reservoir?.settle();
      active.clear(); flowing.clear(); plugs.clear();
    },
    dispose() { plugs.dispose(); }
  };
}
