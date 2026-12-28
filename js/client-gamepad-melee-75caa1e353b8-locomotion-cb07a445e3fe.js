import {createDuel as createCoreDuel} from "./client-solo-melee-7176a8139eca-locomotion-f08f76c7d0b6.js";
// Browser standard Gamepad API; no device-specific guessing or synthetic DOM keys.
const zero = () => ({ forward:0, strafe:0, lookX:0, lookY:0, guard:false, edges:[], connected:false, recognized:false, armed:false });
const bounded = x => Number.isFinite(x) ? Math.max(-1,Math.min(1,x)) : 0;
const setting = (v, d, min, max) => Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : d;
export const CONTROL_HINT = 'Левый стик / крестовина — движение, правый стик — камера. ✕ / A — удар, ○ / B — рывок, □ / X — приём бойца, △ / Y — поддержка, L1 / LB или L2 / LT — блок, R2 / RT — удар, Options / Menu — настройки.';

export function radial(x,y,deadZone) {
  x=bounded(x); y=bounded(y);
  deadZone=setting(deadZone,.18,.05,.45);
  const magnitude=Math.hypot(x,y);
  if (magnitude<=deadZone) return [0,0];
  const strength=Math.min(1,(magnitude-deadZone)/(1-deadZone));
  return [x/magnitude*strength,y/magnitude*strength];
}
function key(p,i) {
  const b=p?.buttons?.[i];
  return b?.pressed===true || (typeof b?.value==='number' && b.value>=.55);
}
function padId(p) {return String(p.index)+':'+String(p.id);}
function recognized(p) {return p?.connected!==false && p?.mapping==='standard' && p.axes?.length>=4 && p.buttons?.length>=16;}
export function createGamepadInput(getPads,config={}) {
  let selected=null, armed=false, previous=new Set();
  let moveDeadZone=setting(config.moveDeadZone,.18,.05,.45), lookDeadZone=setting(config.lookDeadZone,.22,.05,.45);
  const reset=()=>{armed=false; previous.clear();};
  function sample(enabled=true) {
    const out=zero(); let all;
    try{all=Array.from(getPads()||[]).filter(p=>p&&p.connected!==false);}catch{return (selected=null,reset(),out);}
    const pads=all.filter(recognized);
    out.connected=all.length>0;
    out.recognized=pads.length>0;
    const p=pads.find(q=>padId(q)===selected)||pads[0];
    if(!p){selected=null;reset();return out;}
    const id=padId(p);
    if(id!==selected){selected=id;reset();}
    if(!enabled){reset();return out;}
    let [strafe,forward]=radial(p.axes[0],-p.axes[1],moveDeadZone);
    const [lookX,lookY]=radial(p.axes[2],p.axes[3],lookDeadZone);
    const dx=Number(key(p,15))-Number(key(p,14)), dy=Number(key(p,12))-Number(key(p,13));
    // D-pad overrides left stick, keeping diagonal magnitude at most 1.
    if(dx||dy)[strafe,forward]=radial(dx,dy,0.05);
    const pressed=new Set();
    if(key(p,0)||key(p,7)) pressed.add('attack');
    if(key(p,1)) pressed.add('dodge');
    if(key(p,2)) pressed.add('ability');
    if(key(p,3)) pressed.add('support');
    if(key(p,9)) pressed.add('options');
    const guard=key(p,4)||key(p,6);
    // Reconnect, round transition, and focus/visibility recovery require neutral first.
    if(!armed){if(!(forward||strafe||lookX||lookY||guard||pressed.size)) armed=true;out.armed=armed;return out;}
    const edges=[...pressed].filter(k=>!previous.has(k));
    previous=pressed;
    return {...out, forward,strafe,lookX,lookY,guard,armed:true,edges};
  }
  const read=(enabled=true)=>sample(enabled);
  // Settings changes require neutral input before accepting actions.
  return {read,reset,configure(next={}) {
    moveDeadZone=setting(next.moveDeadZone,moveDeadZone,.05,.45);
    lookDeadZone=setting(next.lookDeadZone,lookDeadZone,.05,.45);
    reset();
  }};
}

export function mergeInput(input,pad) {
  // Existing keyboard/touch movement wins entirely over left-stick movement.
  const forward=Number.isFinite(input.forward)?input.forward:0;
  const strafe=Number.isFinite(input.strafe)?input.strafe:0;
  return {...input,forward:forward||strafe?forward:pad.forward,
    strafe:forward||strafe?strafe:pad.strafe,guard:!!(input.guard||pad.guard)};
}


// Keep existing core and network contract intact. The adapter only wraps melee.
export function attachGamepad(core, options, environment={}) {
  if(options.mode!=='melee') return core;
  const doc=environment.document||document, win=environment.window||window;
  const getPads=environment.getPads||(()=>win.navigator.getGamepads?.()||[]);
  const clock=environment.clock||(()=>performance.now());
  const pad=createGamepadInput(getPads);
  const actionTimes=new Map();
  const events=new AbortController();
  const hint=doc.createElement('p'); hint.id='duelGamepadHint'; hint.textContent=CONTROL_HINT;
  const status=doc.createElement('small');status.id='duelGamepadStatus'; status.setAttribute('role','status');
  const controls=doc.createElement('div');controls.id='duelGamepadControls';
  // Optional per-duel deadzones; no change to default keyboard/mouse settings.
  function slider(id,label,initial,key) {
    const l=doc.createElement('label'),r=doc.createElement('input');
    l.textContent=label+' ';r.id=id;r.type='range';r.min='0.08';r.max='0.35';r.step='0.01';r.value=String(initial);
    r.setAttribute('aria-label',label);r.style.width='110px';r.style.verticalAlign='middle';
    l.append(r);controls.append(l);r.addEventListener('input',()=>pad.configure({[key]:Number(r.value)}),{signal:events.signal});
  }
  slider('duelPadMoveZone','Мёртвая зона движения',.18,'moveDeadZone');
  slider('duelPadLookZone','Мёртвая зона камеры',.22,'lookDeadZone');
  controls.style.display='grid'; controls.style.gap='4px'; controls.style.marginTop='6px';
  const badge=doc.createElement('span');badge.id='duelGamepadBadge';badge.hidden=true;badge.setAttribute('role','status');
  let disposed=false, ready=false, lastStatus='', focus=doc.hasFocus?.()??true;
  let lastFrame, padMotion=false, flushTimer=null;
  function reset() {pad.reset();ready=false;actionTimes.clear();}
  const neutral=()=>{
    if(!padMotion||!core.playing||!lastFrame||disposed) return;
    padMotion=false;
    const zero={...lastFrame,dt:0,time:clock(),forward:0,strafe:0,guard:false};
    core.tick(zero);
    // The existing network send interval is ~48ms. Retry one neutral update
    // after that interval if still hidden/unfocused; no background loop.
    clearTimeout(flushTimer);
    flushTimer=setTimeout(()=>{
      if(!disposed&&core.playing&&(!focus||doc.hidden))core.tick({...zero,time:clock()});
    },60);
  };
  function hide() {focus=false;reset();neutral();}
  win.addEventListener('blur',hide,{signal:events.signal});
  win.addEventListener('focus',()=>{focus=true;reset();clearTimeout(flushTimer);},{signal:events.signal});
  for(const name of ['gamepadconnected','gamepaddisconnected'])win.addEventListener(name,reset,{signal:events.signal});
  doc.addEventListener('visibilitychange',()=>{reset();if(doc.hidden)neutral();else{focus=doc.hasFocus?.()??true;clearTimeout(flushTimer);}},{signal:events.signal});
  function mount() {
    const help=doc.querySelector('#duelHelp');
    if(help&&!hint.isConnected)help.append(hint,status,controls);
    const tools=doc.querySelector('#duelTools');
    if(tools&&!badge.isConnected)tools.append(badge);
  }
  function show(sample) {
    const s=!sample.connected?'Геймпад не обнаружен. Подключите контроллер и нажмите любую кнопку.'
      :!sample.recognized?'Контроллер обнаружен, но браузер не назначил стандартную раскладку.'
        :sample.armed?'Геймпад готов':'Геймпад подключён';
    if(lastStatus!==s){lastStatus=s;status.textContent=s;badge.textContent=sample.armed?'🎮 Геймпад':'🎮 Нейтраль';}
    badge.hidden=!sample.recognized||!core.playing;
  }
  function dispatch(key,down=true,source='existing'){
    const now=clock(), old=actionTimes.get(key);
    // Avoid a keyboard/pad pair firing the same edge twice in one frame,
    // without suppressing repeated taps on the same input device.
    if(down&&key!=='guard'){
      if(old&&old.source!==source&&now-old.time<65)return;
      actionTimes.set(key,{source,time:now});
    }
    return core.act(key,down);
  }
  function blocked() {
    return doc.hidden||!focus||!!doc.querySelector('dialog[open]');
  }
  function tick(input) {
    if(disposed)return;
    lastFrame=input;
    const active=core.playing && core.state?.frame?.phase==='active' && !blocked();
    if(!active&&ready)reset();
    ready=active;
    const sample=pad.read(active);
    if(core.active){mount();show(sample);}
    // No synthetic key or mouse events. Forward only the present-frame input.
    if(!active) {padMotion=false;return core.tick(input);}
    if(sample.edges.includes('options')) {reset();dispatch('options',true,'gamepad');padMotion=false;return core.tick(input);}
    if(sample.lookX||sample.lookY) {
      const dt=Math.max(0,Math.min(.083,Number(input.dt)||0));
      options.gamepadLook?.(sample.lookX*2.7*dt,sample.lookY*2.2*dt);
    }
    const merged=mergeInput(input,sample);
    padMotion=!!(sample.forward||sample.strafe||sample.guard);
    const out=core.tick(merged);
    for(const key of sample.edges)if(key!=='options')dispatch(key,true,'gamepad');
    return out;
  }
  // Explicit forwarding preserves the original getter semantics.
  return {
    open(...a){const out=core.open(...a);mount();reset();show(pad.read(false));return out;},
    tick, act:dispatch,
    release(){reset();return core.release();},
    walk:(...a)=>core.walk(...a),hide:()=>core.hide(),
    get active(){return core.active;},get playing(){return core.playing;},get state(){return core.state;},
    dispose(){disposed=true;clearTimeout(flushTimer);events.abort();reset();hint.remove();status.remove();controls.remove();badge.remove();return core.dispose();}
  };
}

export function createDuel(options){return attachGamepad(createCoreDuel(options),options);}
