import { h } from './dom.js';
import { icon } from './icons.js';
import { t } from '../i18n/index.js';
import './exam.css';

// The loupe, exam lamp and room are independent of the item being held.
export function createExamDesk({ root, bus, rig, tools, calm, focusTray }) {
  let room=false, lens=1, light=false;
  const keyLabels = new Map();
  const button = (name, glyph, hotkey, onclick, caption=true) => {
    const label=h('span', {class:caption ? 'control-name' : 'sr'});
    const el=h('button',{type:'button','data-key':name, onclick, 'aria-keyshortcuts':hotkey},
      h('i',{svg:icon[glyph]}),label,hotkey && caption && h('kbd',{},hotkey));
    keyLabels.set(el,[name,hotkey,label]);
    return el;
  };
  const select = (el, on) => el.setAttribute('aria-pressed',String(on));
  const magnify = (value, aim=false) => {
    if (tools.busy() || rig.dragging()) return;
    lens = value;
    rig.loupe(lens, aim, calm.matches);
    refresh();
  };
  const lamp = () => { light=!light; bus.emit('lamp',light); refresh(); };
  const visit = on => {
    if (tools.busy() || rig.dragging()) return;
    room=on;
    root.classList.toggle('in-room',room);
    bus.emit('clinic',room);
    refresh();
    (room ? back : enter).focus({preventScroll:true});
  };
  const enter=button('room','room','R',()=>visit(true));
  const loupe=button('lens','lens','L',()=>magnify(lens===1 ? 2 : 1));
  const illumination=button('lamp','lamp','D',lamp);
  const reset=button('reset','reset',null,()=>{ if (!tools.busy()) { magnify(1); rig.set('whole',calm.matches); } },false);
  const powers=[2,4].map(x=>h('button',{type:'button',class:'power','data-key':'lens-'+x, onclick:()=>magnify(lens===x ? 1 : x)},x+'×'));
  const bar=h('div',{class:'exam-controls'},enter,h('div',{class:'optics'},loupe,powers),illumination,reset);
  const glass=h('div',{class:'exam-glass','aria-hidden':'true'});
  const pan=h('span',{class:'exam-pan'});
  const back=button('back','back','Esc',()=>visit(false));
  const tray=button('tray','tray',null,()=>{ visit(false); focusTray(); });
  const roomLight=button('lamp','lamp','D',lamp);
  const help=h('p',{class:'room-help'});
  const hit=h('div',{class:'room-hit'});
  const tip=h('span',{class:'room-tip',hidden:true});
  const tour=h('div',{class:'room-tour'},hit,tip,help,h('div',{class:'exam-controls'},back,roomLight,tray));
  root.prepend(glass,pan);
  root.append(bar,tour);

  for (const type of ['pointerdown','pointermove','pointerup','pointercancel','pointerleave','wheel']) {
    hit.addEventListener(type, e=>{
      if (type==='wheel') e.preventDefault();
      if (type==='pointerdown') hit.setPointerCapture(e.pointerId);
      bus.emit('room-input', e);
    });
  }
  const offHover = bus.on('room-hover',({name,x,y})=>{
    tip.hidden = !name;
    if (name) {
      tip.textContent = t(`ui.exam.${name}`);
      tip.style.left=Math.min(x+16,innerWidth-180)+'px';
      tip.style.top=Math.min(y+16,innerHeight-55)+'px';
    }
    hit.classList.toggle('over',!!name);
  });
  const offPick=bus.on('room-pick',name=>{
    if (name==='lamp') lamp();
    else if (name==='chair' || name==='tray') {
      visit(false);
      if (name==='tray') focusTray();
    }
  });

  function refresh() {
    for (const [el,[name,k,label]] of keyLabels) {
      const text=t(`ui.exam.${name}`);
      label.textContent=text;
      el.title=k ? text+' ('+k+')' : text;
      el.setAttribute('aria-label',text);
    }
    glass.hidden=pan.hidden=lens===1 || room;
    bar.hidden=room;
    tour.hidden=!room;
    select(loupe,lens>1);
    select(illumination,light);
    select(roomLight,light);
    powers.forEach((el,i)=>select(el,lens===[2,4][i]));
    pan.textContent=t('ui.exam.pan');
    loupe.title+=' · '+pan.textContent;
    help.textContent=t('ui.exam.orbit');
    if (!room) tip.hidden=true;
  }
  return { refresh, inRoom:()=>room,
    key(e) {
      if (e.repeat) return false;
      const k=e.key.toLowerCase();
      if (k==='r' || (room && k==='escape')) visit(!room);
      else if (k==='d') lamp();
      else if (room) return false;
      else if (k==='l') magnify(lens===4 ? 1 : lens*2,true);
      else if (k==='escape' && lens>1) magnify(1);
      else return false;
      e.preventDefault(); return true;
    },
    dispose() { offHover(); offPick(); }
  };
}
