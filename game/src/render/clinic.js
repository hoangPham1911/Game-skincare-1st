// Optional wide view. The room is measured in metres and built only on the first visit.
// It borrows the WebGL context and the studio reflections, never the patient's camera or depth map.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { makeRng } from '../core/rng.js';
import { clamp } from '../core/space.js';
import { createFullscreenPass } from './shared.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const up = V(0,1,0), PI = Math.PI;
function canvasMap(w,h,draw) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h; draw(c.getContext('2d'),w,h);
  const map=new THREE.CanvasTexture(c);
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

function buildRoom(scene) {
  const rng=makeRng(1612);
  const pbr=(color,roughness=0.55,metalness=0,extra={})=>new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
  const white=pbr(0xf6f4eb,0.32), wall=pbr(0xdadfd9), cool=pbr(0x8fb6b3), panel=pbr(0x416c6a),
    dark=pbr(0x263b3e,0.43), chrome=pbr(0xd3d9df,0.19,0.96), steel=pbr(0xc6cccb,0.36,0.80),
    black=pbr(0x142125), linen=pbr(0xfaf6e9,0.86), amber=pbr(0x80442b,0.2,0.13), blue=pbr(0x89c6d2,0.65),
    glow=new THREE.MeshBasicMaterial({color:new THREE.Color(2.3,1.86,1.34)}),
    sky=new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,2.85,3.25)});
  const oakMap=canvasMap(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#bd9674'; ctx.fillRect(0,0,w,h);
    for(let j=0;j<2100;j++){
      ctx.strokeStyle=rng()<0.4?'rgba(76,36,10,.07)':'rgba(253,234,188,.09)';
      const y=rng()*h, slope=1+3*rng();
      ctx.lineWidth=rng()*1.6;
      ctx.beginPath();
      for(let x=0;x<=w;x+=4) ctx.lineTo(x,y+slope*Math.sin(PI*2*x/w+0.6*Math.sin(y*0.08))+rng()*0.8);
      ctx.stroke();
    }
  });
  const oak=pbr(0xffffff,0.54,0,{map:oakMap});
  const speck=canvasMap(384,384,(ctx,w,h)=>{
    ctx.fillStyle='#f6f6f6'; ctx.fillRect(0,0,w,h);
    for(let i=0;i<w*h*0.55;i++){
      ctx.fillStyle='rgba(39,33,28,'+rng()*0.17+')'; ctx.fillRect(rng()*w,rng()*h,1,1);
    }
  });
  speck.repeat.set(5,5);
  const leather=pbr(0x75a8a4,0.48,0,{bumpMap:speck,bumpScale:0.00065});
  const paper=pbr(0xf9f8ee,0.87,0,{map:speck,bumpMap:speck,bumpScale:0.00038});
  const stone=pbr(0xc4c6bb,0.55,0,{map:speck});
  const group=(parent,x=0,y=0,z=0,hit)=>{
    const g=new THREE.Group(); g.position.set(x,y,z); parent.add(g);
    if(hit) g.userData.hit=hit;
    return g;
  };
  const mesh=(parent,geometry,m,x,y,z,cast=true)=>{
    const o=new THREE.Mesh(geometry,m);
    o.position.set(x,y,z); o.castShadow=cast && !m.isMeshBasicMaterial; o.receiveShadow=true;
    parent.add(o); return o;
  };
  const cube=new THREE.BoxGeometry(), cylinder=new THREE.CylinderGeometry(1,1,1,36);
  const box=(g,m,x,y,z,w,h,d,r=0,cast=true)=>{
    const b=mesh(g,r ? new RoundedBoxGeometry(w,h,d,3,r) : cube,m,x,y,z,cast);
    if (!r) b.scale.set(w,h,d);
    return b;
  };
  const cyl=(g,m,x,y,z,r,h)=>{
    const c=mesh(g,cylinder,m,x,y,z); c.scale.set(r,h,r); return c;
  };
  const rod=(g,m,p,q,r)=>{
    const a=V(...p), b=V(...q), mid=a.clone().lerp(b,0.5);
    const o=cyl(g,m,...mid.toArray(),r,a.distanceTo(b));
    o.quaternion.setFromUnitVectors(up,b.sub(a).normalize()); return o;
  };
  const tube=(g,m,pts,r,closed=false)=>mesh(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(...p)),closed),Math.max(20,pts.length*5),r,9,closed),m,0,0,0);
  const hoop=(g,m,x,y,z,r,t)=>mesh(g,new THREE.TorusGeometry(r,t,12,64),m,x,y,z);
  const ball=(g,m,x,y,z,w,h,d)=>{
    const o=mesh(g,new THREE.SphereGeometry(1,32,18),m,x,y,z); o.scale.set(w,h,d); return o;
  };
  const joint=(g,x,y,z,r)=>{
    cyl(g,white,x,y,z,r,0.056).rotation.x=PI/2;
    cyl(g,steel,x,y,z+0.03,r*0.69,0.008).rotation.x=PI/2;
    cyl(g,dark,x,y,z+0.035,r*0.25,0.009).rotation.x=PI/2;
  };
  const shadowTex=canvasMap(128,128,ctx=>{
    const grad=ctx.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'#201714d4'); grad.addColorStop(0.48,'#20171468'); grad.addColorStop(1,'#20171400');
    ctx.fillStyle=grad; ctx.fillRect(0,0,128,128);
  });
  const shade=(g,x,y,z,w,d,opacity=0.45)=>{
    const m=new THREE.MeshBasicMaterial({map:shadowTex, transparent:true,depthWrite:false,opacity});
    const o=mesh(g,new THREE.PlaneGeometry(w,d),m,x,y+0.001,z,false); o.rotation.x=-PI/2;
  };
  function wheels(g,x,z) {
    cyl(g,steel,x,0.081,z,0.012,0.059);
    cyl(g,black,x,0.036,z,0.036,0.027).rotation.x=PI/2;
    cyl(g,steel,x,0.036,z,0.02,0.031).rotation.x=PI/2;
    shade(g,x,0,z,0.17,0.13,0.6);
  }
  function bottle(g,x,y,z,h,m,kind=0) {
    const b=group(g,x,y,z), r=h*(kind===1?0.155:0.196);
    b.rotation.y=(rng()-0.5)*0.9;
    shade(b,0,0,0,3.9*r,3.4*r);
    cyl(b,m,0,h*0.345,0,r,h*0.69);
    ball(b,m,0,h*0.69,0,r,h*0.092,r);
    cyl(b,paper,0,h*0.35,0,r*1.01,h*0.43);
    cyl(b,kind===1?panel:cool,0,h*0.18,0,r*1.015,h*0.06);
    for (const [k,width] of [[0.47,0.78],[0.375,1.1],[0.34,0.85],[0.305,0.91]])
      box(b,panel,0,k*h,r*1.016,r*width,h*(k>0.4?0.032:0.009),0.002);
    cyl(b,kind===2?dark:white,0,h*0.81,0,r*0.51,h*0.15);
    if (kind===1) {
      cyl(b,white,0,h*0.915,0,r*0.2,h*0.13);
      box(b,white,r*0.35,h*0.99,0,r*2,h*0.055,r*0.55,0.005);
    } else cyl(b,kind===2?black:chrome,0,h*0.91,0,r*0.53,h*0.08);
  }
  function towels(g,x,y,z,w,m,n=3) {
    for(let i=0;i<n;i++){
      const f=group(g,x,y+0.03+i*0.057,z); f.rotation.y=(rng()-0.5)*0.08;
      box(f,m,0,0,0,w,0.062,0.21,0.026);
      box(f,m,0,-0.008,0.003,w*0.99,0.038,0.215,0.017);
      for(const side of [-1,1]) box(f,cool,side*w*0.38,0,0,0.006,0.0625,0.211,0.002);
    }
  }
  function plant(x,y,z,scale) {
    const p=group(scene,x,y,z); p.scale.setScalar(scale);
    shade(p,0,0,0,0.4,0.38);
    mesh(p,new THREE.CylinderGeometry(0.115,0.085,0.18,48),paper,0,0.09,0);
    cyl(p,dark,0,0.179,0,0.106,0.008);
    const stem=pbr(0x507038,0.67);
    const greens=[0x285f42,0x5b8940,0x386c3c,0x739951].map(c=>pbr(c,0.45,0,{side:THREE.DoubleSide,vertexColors:true}));
    // Arch each lamina from the petiole to a pointed tip. A folded midrib catches window light.
    for(let i=0;i<29;i++){
      const q=group(p); q.rotation.y=i*2.399;
      const f=i/28, r=0.016+0.108*f+rng()*0.026, h=0.59-0.297*f+0.065*rng();
      tube(q,stem,[[0,0.18,0],[r*0.35,0.21+(h-0.18)*0.58,0],[r,h,0]],0.0027);
      const leaf=new THREE.PlaneGeometry(1,1,12,18), points=leaf.attributes.position;
      const colours=[], span=0.043+0.035*rng(), tilt=rng()-0.5, bend=rng()-0.5;
      for(let j=0;j<points.count;j++){
        const t=0.5-points.getY(j), a=points.getX(j)*2, b=Math.abs(a);
        const w=span*Math.pow(Math.sin(t*PI),0.84)*(1.08-0.28*t);
        const x=r+0.058*t+0.20*f*t+0.048*t*t;
        const y=h+(0.27-0.08*f)*t-(0.091+0.245*f)*t*t + w*(0.19*b-0.32*b*b + tilt*a + 0.064*b*Math.sin(19*t+i));
        points.setXYZ(j,x,y,w*a+0.063*t*t*bend);
        const light=0.57+0.44*t+0.25*(1-b)+0.16*Math.sin(49*t-b*5.2)*b;
        colours.push(light,light,light*0.94);
      }
      leaf.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
      leaf.computeVertexNormals();
      mesh(q,leaf,greens[i%4],0,0,0);
    }
  }

  // Clinic shell, soft daylight and the small sink area.
  box(scene,wall,0,1.6,-2.25,7,3.4,0.12,0,false);
  box(scene,wall,3.18,1.6,0,0.12,3.4,5,0,false);
  box(scene,wall,-3.18,1.6,0.4,0.12,3.4,5.4,0,false);
  box(scene,white,0,3.10,0,7,0.1,6,0,false);
  box(scene,panel,0,-0.05,0,7,0.09,7,0,false);
  for(let j=0;j<10;j++) for(let i=-5;i<6;i++) box(scene,stone,i*0.66,-0.026,j*0.66-1.98,0.658,0.052,0.658,0,false);
  box(scene,white,0,0.052,-2.17,6.3,0.102,0.04);
  box(scene,sky,-3.07,1.65,-0.37,0.04,2.28,3.21);
  for (const z of [-1.99,-0.40,1.25]) box(scene,white,-3.025,1.65,z,0.065,2.32,0.05);
  for (let i=0;i<30;i++) box(scene,linen,-2.97,0.57+i*0.076,-0.37,0.09,0.012,3.25,0,false).rotation.z=-0.23;
  box(scene,white,-2.97,0.515,-0.37,0.3,0.06,3.42,0.008);
  for(const side of [-1,1]) for(let i=0;i<12;i++) {
    const curtain=box(scene,paper,-2.83+0.05*Math.sin(2*i),1.50,side*1.62-0.36+i*0.038,0.093,2.85,0.082,0.03,false);
    curtain.rotation.y=Math.sin(i)*0.24;
  }
  plant(-2.34,0,-1.40,2.36);

  const cabinet=group(scene,-0.55,0,-1.86);
  box(cabinet,dark,0,0.43,0,2.74,0.83,0.54);
  for (let i=0;i<5;i++) {
    const x=(i-2)*0.55, drawers=i>2?3:1;
    for(let j=0;j<drawers;j++){
      const height=0.76/drawers;
      box(cabinet,i>2?cool:white,x,0.08+height*(j+0.5),0.275,0.545,height-0.005,0.045,0.006);
      box(cabinet,steel,x,0.012+height*(j+1),0.32,0.19,0.014,0.044,0.006);
    }
    box(cabinet,white,x,2.095,-0.14,0.545,0.84,0.351,0.008);
    box(cabinet,steel,x+0.20,1.80,0.05,0.012,0.135,0.03,0.004);
  }
  box(cabinet,oak,0,0.87,0,2.81,0.06,0.68,0.008);
  box(cabinet,white,0,0.905,0,2.81,0.02,0.68,0.006);
  box(cabinet,oak,0,1.65,-0.12,2.81,0.05,0.4,0.006);
  box(cabinet,glow,0,1.62,0.044,2.72,0.018,0.022);
  for(let j=0;j<5;j++) for(let i=0;i<10;i++) box(cabinet,cool,(i-4.5)*0.278,0.99+0.14*j,-0.31,0.275,0.137,0.022,0.005);
  for (const x of [-0.97,0,0.97]) {
    const light=new THREE.PointLight(0xffdea6,0.53,1.10);
    light.position.set(x,1.51,-0.085); cabinet.add(light);
  }
  box(cabinet,white,-0.57,0.929,0.028,0.63,0.034,0.406,0.015);
  box(cabinet,steel,-0.57,0.948,0.028,0.55,0.011,0.35,0.005);
  tube(cabinet,chrome,[[-0.58,0.91,-0.19],[-0.58,1.19,-0.19],[-0.58,1.227,-0.118],[-0.58,1.203,0.017],[-0.58,1.147,0.033]],0.016);
  cyl(cabinet,chrome,-0.58,0.98,-0.19,0.032,0.135);
  box(cabinet,chrome,-0.543,1.026,-0.151,0.045,0.01,0.11,0.005);
  bottle(cabinet,-0.99,0.916,-0.082,0.24,white,1);
  bottle(cabinet,-1.14,0.916,-0.063,0.21,amber,1);
  bottle(cabinet,-0.12,0.916,-0.092,0.23,blue,1);
  towels(cabinet,0.27,0.916,0.03,0.32,paper);
  for (let i=0;i<6;i++) bottle(cabinet,0.64+i*0.111,0.916,-0.06+rng()*0.2,0.14+rng()*0.1,i%2?white:amber,i%3);
  box(cabinet,white,-1.12,1.37,-0.24,0.18,0.30,0.15,0.026);
  box(cabinet,panel,-1.12,1.385,-0.161,0.027,0.145,0.009,0.003);
  box(cabinet,dark,-1.12,1.22,-0.207,0.12,0.028,0.093,0.012);
  box(scene,panel,1.96,1.57,-2.12,2.16,3.14,0.135);
  for(let i=0;i<12;i++) box(scene,oak,0.94+i*0.054,1.57,-2.025,0.036,3.14,0.07,0.004);
  const clock=group(scene,2.26,1.94,-2.012);
  cyl(clock,linen,0,0,0,0.228,0.05).rotation.x=PI/2;
  hoop(clock,chrome,0,0,0.028,0.23,0.012);
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    box(clock,dark,0.196*Math.sin(a),0.196*Math.cos(a),0.029,0.009,0.023,0.005).rotation.z=-a;
  }
  rod(clock,dark,[0,0,0.04],[-0.09,0.04,0.04],0.009);
  rod(clock,dark,[0,0,0.042],[0.14,0.10,0.042],0.006);
  cyl(clock,chrome,0,0,0.046,0.017,0.01).rotation.x=PI/2;
  plant(2.41,0,-1.38,1.77);
  // Reclining treatment chair. Hinges are shared between the cushion and its shell.
  const bed=group(scene,-0.19,0,0.09,'chair');
  bed.rotation.y=-0.36;
  shade(bed,0,0,0,2.9,1.65,0.58);
  box(bed,dark,0,0.048,0,1.24,0.085,0.65,0.04);
  box(bed,white,0,0.104,0,1.29,0.106,0.68,0.052);
  box(bed,white,0,0.15,0,1.08,0.108,0.55,0.05);
  for(const sign of [-1,1]) {
    const z=sign*0.165;
    rod(bed,steel,[-0.28,0.20,z],[0.17,0.53,z],0.041);
    rod(bed,chrome,[0.30,0.20,z],[-0.20,0.53,z],0.028);
    rod(bed,dark,[0.30,0.20,z],[0.04,0.365,z],0.042);
  }
  box(bed,white,0,0.552,0,0.68,0.11,0.54,0.05);
  box(bed,panel,0,0.609,0,0.64,0.046,0.51,0.017);
  function seat(parent,x,y,length,width,angle=0) {
    const c=group(parent,x,y);
    c.rotation.z=angle;
    box(c,white,0,-0.068,0,length,0.083,width+0.012,0.041);
    box(c,dark,0,-0.031,0,length*0.973,0.015,width*0.991,0.007);
    box(c,leather,0,0.047,0,length+0.004,0.143,width,0.065);
    for (const side of [-1,1]) {
      const z=side*(width/2+0.001);
      tube(c,cool,[[-length*0.5+0.025,0.042,z*0.965],[-length*0.5+0.066,0.055,z],[0,0.057,z],[length*0.5-0.069,0.055,z],[length*0.5-0.027,0.047,z*0.964]],0.0034);
    }
    return c;
  }
  seat(bed,0,0.65,0.49,0.686);
  const back=seat(bed,-0.565,0.862,0.75,0.655,-0.56);
  const leg=seat(bed,0.585,0.556,0.67,0.605,-0.28);
  box(leg,white,0.359,-0.057,0,0.23,0.046,0.416,0.022);
  box(leg,leather,0.422,0.028,0,0.148,0.125,0.50,0.05);
  box(back,chrome,-0.437,-0.062,0,0.26,0.052,0.18,0.018);
  const head=seat(back,-0.524,0,0.262,0.424);
  box(head,paper,-0.02,0.135,0,0.265,0.092,0.433,0.044);
  // A draped sheet rolls over the backrest edges. Folds run along the long axis.
  const sheet=new THREE.PlaneGeometry(1,1,32,72), pos=sheet.attributes.position;
  for (let i=0;i<pos.count;i++) {
    const u=pos.getX(i),v=pos.getY(i),a=clamp((Math.abs(v)-0.31)*10)*PI/2;
    const z=Math.sign(v)*(Math.min(Math.abs(v),0.31)*0.86+0.081*Math.sin(a));
    const y=0.129-0.078*(1-Math.cos(a))-0.98*Math.max(0,Math.abs(v)-0.41);
    const wave=0.003*Math.sin(v*45+u*7)+0.0016*Math.sin(v*111-u*3);
    pos.setXYZ(i,u*0.665,y+wave,z+0.007*Math.sin(u*27+v)*Math.sin(a));
  }
  sheet.computeVertexNormals();
  const cover=paper.clone(); cover.side=THREE.DoubleSide;
  mesh(back,sheet,cover,0,0,0);
  for (const sign of [-1,1]) {
    const z=sign*0.389;
    joint(bed,-0.235,0.65,sign*0.34,0.059);
    joint(bed,0.236,0.648,sign*0.34,0.052);
    rod(bed,chrome,[-0.215,0.626,z],[-0.135,0.871,z],0.022);
    rod(bed,chrome,[0.145,0.638,z],[0.188,0.867,z],0.022);
    box(bed,white,0.018,0.86,z,0.614,0.059,0.132,0.029);
    box(bed,leather,0.018,0.903,z,0.627,0.071,0.142,0.035);
  }
  const panelBox=group(bed,0.003,0.638,0.366);
  box(panelBox,white,0,0,0,0.205,0.087,0.037,0.016);
  for (let i=0;i<4;i++) cyl(panelBox,i===0?panel:steel,(i-1.5)*0.045,0,0.021,0.016,0.008).rotation.x=PI/2;
  box(bed,white,0.28,0.047,0.59,0.25,0.082,0.18,0.028);
  for (const side of [-1,1]) box(bed,dark,0.28+side*0.052,0.09,0.59,0.085,0.023,0.135,0.01).rotation.x=0.11;
  tube(bed,dark,[[0.06,0.08,0.25],[0.08,0.012,0.45],[0.14,0.009,0.67],[0.17,0.042,0.602]],0.007);

  const stool=group(scene,-1.62,0,0.49);
  shade(stool,0,0,0,0.87,0.87);
  for(let i=0;i<5;i++){
    const x=0.282*Math.cos(i*2*PI/5), z=0.282*Math.sin(i*2*PI/5);
    rod(stool,steel,[0,0.139,0],[x,0.105,z],0.018);
    wheels(stool,x,z);
  }
  cyl(stool,dark,0,0.22,0,0.046,0.24);
  cyl(stool,chrome,0,0.383,0,0.032,0.145);
  hoop(stool,chrome,0,0.226,0,0.179,0.012).rotation.x=PI/2;
  for (const i of [-1,1]) rod(stool,chrome,[0,0.215,0],[0.175*i,0.226,0],0.009);
  cyl(stool,dark,0,0.447,0,0.185,0.025);
  cyl(stool,leather,0,0.496,0,0.211,0.083);
  ball(stool,leather,0,0.536,0,0.212,0.038,0.212);
  hoop(stool,cool,0,0.527,0,0.21,0.004).rotation.x=PI/2;
  rod(stool,chrome,[-0.17,0.425,0],[-0.233,0.764,0],0.018);
  box(stool,leather,-0.24,0.725,0,0.074,0.176,0.337,0.037).rotation.z=0.11;
  stool.rotation.y=0.46;

  // Jointed inspection lamp, with an actual open lens and a dimmable LED diffuser.
  const lamp=group(scene,-1.54,0,-0.65,'lamp');
  shade(lamp,0,0,0,0.88,0.83);
  cyl(lamp,white,0,0.059,0,0.25,0.085);
  cyl(lamp,dark,0,0.023,0,0.247,0.033);
  cyl(lamp,white,0,0.624,0,0.04,1.105);
  cyl(lamp,steel,0,1.23,0,0.027,0.248);
  cyl(lamp,panel,0,1.11,0,0.047,0.097);
  const a=[0,1.316,0], b=[-0.286,1.962,0.132], c=[0.46,1.85,0.397];
  for(const [p,q] of [[a,b],[b,c]]) {
    rod(lamp,white,p,q,0.029);
    rod(lamp,chrome,[p[0]+0.045,p[1]-0.025,p[2]],[q[0]+0.045,q[1]-0.025,q[2]],0.009);
  }
  for (const p of [a,b,c]) joint(lamp,...p,0.062);
  tube(lamp,white,[c,[0.49,1.85,0.487],[0.527,1.792,0.515]],0.022);
  const optic=group(lamp,0.679,1.751,0.562);
  optic.rotation.set(1.06,0.205,-0.15);
  hoop(optic,white,0,0,0,0.179,0.039);
  hoop(optic,dark,0,0,0.021,0.142,0.009);
  hoop(optic,chrome,0,0,0.024,0.205,0.004);
  const ring=new THREE.MeshBasicMaterial({color:0xe5eceb});
  hoop(optic,ring,0,0,0.034,0.174,0.018);
  const glass=new THREE.MeshPhysicalMaterial({color:0xa6ced3,transparent:true,opacity:0.15,roughness:0.08,depthWrite:false});
  ball(optic,glass,0,0,0,0.144,0.144,0.021).castShadow=false;
  tube(optic,white,[[0.165,-0.079,0],[0.241,-0.073,0],[0.24,0.072,0],[0.167,0.09,0]],0.013);
  const led=new THREE.SpotLight(0xe2f9ff,0,1.65,0.52,0.68);
  led.position.set(-0.84,1.70,-0.07); led.target.position.set(-0.99,1.05,-0.17); scene.add(led,led.target);

  // Stainless cart, lower shelf, wheeled legs and a removable tray.
  const cart=group(scene,1.30,0,-0.045,'tray');
  cart.rotation.y=-0.22;
  shade(cart,0,0,0,1.21,0.89);
  for(const x of [-0.329,0.329]) for(const z of [-0.203,0.203]){
    wheels(cart,x,z);
    cyl(cart,chrome,x,0.5,z,0.016,0.811);
    cyl(cart,white,x,0.256,z,0.021,0.14);
    cyl(cart,dark,x,0.91,z,0.018,0.021);
  }
  for(const y of [0.27,0.834]){
    box(cart,steel,0,y,0,0.707,0.036,0.46,0.013);
    for(const z of [-0.219,0.219]) box(cart,chrome,0,y+0.028,z,0.679,0.039,0.009,0.004);
    for(const x of [-0.343,0.343]) box(cart,chrome,x,y+0.028,0,0.009,0.039,0.44,0.004);
  }
  tube(cart,chrome,[[0.33,0.86,-0.196],[0.36,0.993,-0.17],[0.362,1.0,0.175],[0.33,0.86,0.196]],0.015);
  towels(cart,-0.15,0.29,0,0.287,blue);
  towels(cart,-0.155,0.463,0.013,0.287,paper,2);
  for(let i=0;i<3;i++) bottle(cart,0.065+0.104*i,0.29,0.034,0.224,i===1?blue:white,1);
  box(cart,white,0,0.712,0,0.614,0.186,0.403,0.018);
  box(cart,cool,0,0.711,0.202,0.579,0.135,0.011,0.005);
  box(cart,steel,0,0.72,0.229,0.196,0.024,0.055,0.009);
  box(cart,blue,-0.066,0.858,0.01,0.489,0.01,0.363,0.004);
  for(let i=0;i<3;i++) bottle(cart,0.247,0.854,0.134-i*0.127,[0.147,0.181,0.225][i],[amber,white,blue][i],i);
  for(let i=0;i<4;i++) {
    const x=-0.249+i*0.063;
    cyl(cart,chrome,x,0.874,0.049,0.007,0.174).rotation.x=PI/2;
    cyl(cart,steel,x,0.874,-0.054,0.003,0.036).rotation.x=PI/2;
    hoop(cart,i===3?white:chrome,x,0.874,-0.092,0.012+i*0.002,0.0029).rotation.x=PI/2;
  }
  for(let i=0;i<4;i++) cyl(cart,paper,0.082,0.873+i*0.015,0.061,0.055,0.016);
  bottle(cart,0.059,0.866,-0.073,0.154,white,1);
  return on => {
    led.intensity=on ? 2.65 : 0;
    ring.color.setScalar(on ? 5 : 0.65);
  };
}

// Short-range contact shading, then a gentle shoulder for the bright window and enamel.
const finishRoom=/* glsl */`
in vec2 vUv;
layout(location=0) out vec4 oColor;
uniform sampler2D uView,uDepth;
uniform vec2 uScale;
float zAt(vec2 uv) { return 2.0 / (20.0 - 19.9 * texture(uDepth,uv).r); }
void main() {
  vec3 c=texture(uView,vUv).rgb;
  float z=zAt(vUv), ao=0.0;
  float spin=6.283185 * fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  for (int i=0; i<12; ++i) {
    float r=0.008+0.135*pow((float(i)+0.5)/12.0,2.0);
    vec2 off=vec2(cos(spin),sin(spin))*r*uScale/z;
    float a=z-zAt(vUv+off), b=z-zAt(vUv-off);
    float w=max(0.0,min(a+b,r));
    ao+=smoothstep(0.002,0.65*r+0.003,w)*(1.0-smoothstep(0.035,0.38,max(a,b)));
    spin+=2.39996;
  }
  c*=1.0-0.047*ao;
  vec2 p=vUv-0.5;
  c*=1.0-0.38*dot(p,p);
  c=(c*(2.12*c+0.12))/(c*(2.06*c+0.82)+0.19);
  oColor=vec4(mix(c*12.92,1.055*pow(max(c,vec3(0.0001)),vec3(1.0/2.4))-0.055,step(0.0031308,c)),1.0);
}`;

export function createClinic(renderer,environment,bus) {
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(42,1,0.1,20);
  scene.background=new THREE.Color(0xe3edea);
  scene.environment=environment;
  scene.environmentIntensity=0.50;
  const sky=new THREE.HemisphereLight(0xf0fbff,0xffdcc5,1.06);
  const sun=new THREE.DirectionalLight(0xfff0d8,2.13);
  sun.position.set(-4.5,5.9,2.4);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-4,right:4,bottom:-4,top:4,near:1,far:15});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048); sun.shadow.normalBias=0.003; sun.shadow.bias=-0.0002;
  sun.shadow.radius=3;
  const fill=new THREE.DirectionalLight(0xd8efff,0.65); fill.position.set(2,3,3);
  scene.add(sky,sun,fill);
  const setLight=buildRoom(scene);
  const ray=new THREE.Raycaster(), cursor=new THREE.Vector2();
  const target=V(-0.07,0.95,-0.23);
  let yaw=0.26, pitch=0.205, distance=3.83, drag=null, dirty=true, shadowReady=false;
  const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4,depthTexture:new THREE.DepthTexture(1,1)});
  const post=createFullscreenPass({fragmentShader:finishRoom,uniforms:{
    uView:{value:rt.texture},uDepth:{value:rt.depthTexture},uScale:{value:new THREE.Vector2()}
  }});
  function hit(x,y) {
    cursor.set(x/innerWidth*2-1,1-y/innerHeight*2); ray.setFromCamera(cursor,camera);
    let o=ray.intersectObjects(scene.children,true)[0]?.object;
    while(o && !o.userData.hit) o=o.parent;
    return o?.userData.hit;
  }
  function input(e) {
    const {clientX:x,clientY:y}=e;
    if (e.type==='wheel') {
      distance=clamp(distance*Math.exp(clamp(e.deltaY,-200,200)*0.0012),2.0,4.16); dirty=true;
    } else if (e.type==='pointerdown') drag={x,y,yaw,pitch,moved:false};
    else if (e.type==='pointermove' && drag) {
      if (Math.hypot(x-drag.x,y-drag.y)>4) drag.moved=true;
      if (drag.moved) {
        yaw=clamp(drag.yaw-(x-drag.x)*0.0032,-0.53,0.68);
        pitch=clamp(drag.pitch+(y-drag.y)*0.003,0.065,0.62);
        dirty=true;
      }
    } else if (e.type==='pointermove') {
      bus.emit('room-hover',{name:hit(x,y),x,y}); return;
    } else if(e.type==='pointerup' || e.type==='pointercancel') {
      const click=drag && !drag.moved && e.type==='pointerup'; drag=null;
      if(click) bus.emit('room-pick',hit(x,y));
    }
    bus.emit('room-hover',{});
  }
  function render() {
    const h=Math.min(innerHeight,1080),w=Math.round(innerWidth*h/innerHeight);
    if (rt.width!==w || rt.height!==h) { rt.setSize(w,h); dirty=true; }
    if (!dirty) return;
    camera.aspect=w/h; camera.updateProjectionMatrix();
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      .multiplyScalar(distance).add(target);
    camera.lookAt(target);
    post.uniforms.uScale.value.set(camera.projectionMatrix.elements[0]*0.5,camera.projectionMatrix.elements[5]*0.5);
    const previous=renderer.shadowMap.type;
    renderer.shadowMap.type=THREE.PCFShadowMap;
    renderer.shadowMap.needsUpdate=!shadowReady;
    renderer.setRenderTarget(rt); renderer.render(scene,camera);
    renderer.shadowMap.type=previous;
    post.render(renderer,null);
    dirty=false; shadowReady=true;
  }
  return {render,input,visit(on){drag=null; setLight(on); dirty=true;}};
}
