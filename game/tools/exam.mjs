// Visual and interaction checks for the examination view and the standalone page.
import { openGame } from './browser.mjs';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const [dir = 'out/exam', file, quality = 'low'] = process.argv.slice(2);
mkdirSync(dir,{recursive:true});
const g = await openGame({ width:1366, height:768, file:file ? resolve(file) : undefined,
  params:{ still:'1', intro:'0', quality } });
const { page } = g;
const key = id => page.locator('[data-key="'+id+'"]:visible').first().click({ timeout:5000 });
const frame = (n=3,dt=1/30) => page.evaluate(([n,dt])=>window.__game.frames(n,dt),[n,dt]);
const set = name => page.evaluate(p=>window.__game.rig.set(p),name);
const move = (x=683,y=384) => page.mouse.move(x,y);
const snap = async name => {
  await frame();
  await page.screenshot({path:resolve(dir,name+'.png')});
  console.log('saved',name);
};
const inspectLight = async on => {
  assert.deepEqual(await page.evaluate(()=>{
    const {skin,stage}=window.__game;
    return [skin.uniforms.uPolarised.value, stage.key.color.toArray().every(x=>Number.isFinite(x) && x>0)];
  }),[Number(on),true]);
};
const clickObject = async (x,y) => {
  await move(x,y);
  await page.locator('.room-hit.over').waitFor({timeout:2500});
  await page.mouse.click(x,y);
  await frame();
};
const inRoom = () => page.locator('.room-tour').isVisible();
const view = () => page.evaluate(()=>{
  const {camera,rig,game}=window.__game;
  const m=game.model();
  return [camera.zoom, rig.get(), m.seed, m.caseId, m.day, m.view.pores,
    window.__game.tools.current(), Array.from(window.__game.scene.getObjectByName('follicle caps').geometry.attributes.fill.array)];
});
try {
  await key('room'); await frame();
  await snap('clinic');
  await clickObject(468,174); await inspectLight(true); await snap('lit');
  await clickObject(697,506); assert.equal(await inRoom(),false);
  await inspectLight(true);
  await page.keyboard.press('r'); await frame();
  await clickObject(1050,472); assert.equal(await inRoom(),false);
  assert.ok(await page.locator('[data-key=item-finger]').isVisible());
  await page.keyboard.press('r'); await frame();
  await move(610,415); await page.mouse.down(); await move(776,511); await page.mouse.up();
  await page.mouse.wheel(0,-95); await snap('orbit');
  await page.keyboard.press('d'); await inspectLight(false); await key('back'); await frame();
  await page.keyboard.press('h'); await page.waitForTimeout(3100);
  await set('macro'); await snap('skin');
  await move(); await frame(7); await snap('hover');
  await page.mouse.down(); await frame(15,0.04); await snap('pinch');
  await page.mouse.up(); await frame(7);
  await set('nose'); await frame(8); await snap('nose');
  await page.keyboard.press('h');
  await set('whole');
  await move(3,3);
  await snap('desk');
  await key('lens-2'); await frame(15,0.06);
  assert.equal(await page.evaluate(()=>window.__game.camera.zoom),2);
  await key('lamp'); await key('lens-4'); await frame(15,0.06);
  assert.equal(await page.evaluate(()=>window.__game.camera.zoom),4);
  await move(); await frame(10); await snap('lens');
  await key('item-extractor'); await set('nose'); await move(); await frame(10);
  await snap('loupe');
  await inspectLight(true);
  const before=await view();
  await page.keyboard.press('r'); await frame();
  assert.ok(await inRoom());
  await page.keyboard.press('Escape'); await frame();
  assert.deepEqual(await view(),before);
  assert.equal(await inRoom(),false);
  await move(); await frame(6);
  await page.mouse.down(); await frame(8,0.06); await move(765); await frame(15,0.045); await page.mouse.up();
  await page.keyboard.press('Escape'); await frame(15,0.06);
  assert.equal(await page.evaluate(()=>window.__game.camera.zoom),1);
  await key('lamp'); await key('reset'); await frame(15,0.06);
  await move(666,372); await page.keyboard.press('l'); await frame(15,0.06);
  assert.equal((await view())[0],2);
  await page.keyboard.press('l'); await frame(15,0.06);
  assert.equal((await view())[0],4);
  await page.keyboard.press('l'); await frame(15,0.06);
  assert.equal((await view())[0],1);
  // Real pointer and actual raycasts. Pick an intact blackhead from the visible part
  // of the nose, then keep the same patient and empty follicle through a visit.
  await set('whole'); await key('item-finger'); await frame();
  const spot=await page.evaluate(()=>{
    const {scene,camera,patch}=window.__game;
    const mesh=scene.getObjectByName('follicle caps');
    const {mouth,fill}=mesh.geometry.attributes;
    const points=[];
    for(let i=0; i<fill.count; i++){
      const u=mouth.getX(i), v=mouth.getY(i), r=mouth.getZ(i);
      if(fill.getX(i)<0.7 || Math.hypot(u-0.5,v-0.45)>0.085) continue;
      const {position,normal}=patch.frameAt(u,v);
      if(normal.dot(camera.position.clone().sub(position).normalize())<0.83) continue;
      const p=position.clone().project(camera);
      const x=(p.x+1)*innerWidth/2,y=(1-p.y)*innerHeight/2;
      if(document.elementFromPoint(x,y)?.id==='view') points.push({i,u,v,r,x,y});
    }
    return points.sort((a,b)=>b.r-a.r)[0];
  });
  assert.ok(spot);
  await move(spot.x,spot.y); await page.keyboard.press('l'); await frame(18,0.06);
  await move(); await page.keyboard.press('l'); await frame(18,0.06);
  const distance=await page.evaluate(({u,v})=>{
    const p=window.__game.tools.hit({clientX:innerWidth/2,clientY:innerHeight/2}).uv;
    return Math.hypot(p.x-u,p.y-v);
  },spot);
  assert.ok(distance<0.002,'loupe drifted by '+distance*100+' mm');
  await page.mouse.down(); await frame(13,0.045); await snap('contact');
  await page.keyboard.press('r'); assert.equal(await inRoom(),false);
  await page.mouse.up(); await frame(8);
  await key('item-suction'); await move(); await frame(5);
  await page.mouse.down(); await frame(60,0.1);
  const cap=()=>page.evaluate(i=>window.__game.scene.getObjectByName('follicle caps')
    .geometry.attributes.fill.getX(i),spot.i);
  assert.equal(await cap(),0);
  await page.mouse.up(); await frame(6);
  await move(1,1); await frame(8);
  await snap('clean');
  const clean=await view();
  await page.keyboard.press('r'); await frame(); await page.keyboard.press('Escape'); await frame();
  assert.deepEqual(await view(),clean);
  assert.equal(await cap(),0);
  console.log('4x centre error in mm:',(distance*100).toFixed(3),'cap still empty:',await cap()===0);
  assert.deepEqual([...new Set(g.errors)].filter(e=>!e.includes('X3206')),[]);
} catch(e) {
  console.log(g.errors.slice(0,3)); await page.screenshot({path:resolve(dir,'failed.png')}); throw e;
} finally { await g.close(); }
