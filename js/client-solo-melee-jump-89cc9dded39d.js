import{createLocomotion as createAvatarLocomotion}from"./locomotion-controls-jump-c43f6b4feaf8.js";const LocalMeleeRound=(()=>{
const abilities = {
  granit: { name: 'Контрудар', cooldown: 20000 },
  vector: { name: 'Скольжение', cooldown: 17000 },
  sirena: { name: 'Импульс', cooldown: 24000 },
  pepel: { name: 'Двойник', cooldown: 22000 },
  noks: { name: 'Затмение', cooldown: 22000 },
  tayfun: { name: 'Вихрь', cooldown: 20000 },
  echo: { name: 'Отголосок', cooldown: 22000 },
  mira: { name: 'Контакт', cooldown: 30000 },
  metronome: { name: 'Разгон времени', cooldown: 21000 },
  founder: { name: 'Сделка', cooldown: 25000 },
  rubezh: { name: 'Периметр', cooldown: 23000 },
  aurora: { name: 'Предвидение', cooldown: 24000 },
  chesalda: { name: 'Липкая трясина', cooldown: 24000 },
  ekaterina: { name: 'Солнечная корона', cooldown: 30000 },
};
const unity = { name: 'Единство', cooldown: 25000 };

// Clip lengths describe presentation only. No action waits for a GLB to finish.
const clips = {
  granit: 10000 / 3, vector: 1500, sirena: 1500, pepel: 2000, noks: 3000,
  tayfun: 2000, echo: 2000, mira: 3500, metronome: 97000 / 24,
  founder: 4000, rubezh: 4000, aurora: 4000, chesalda: 4000, ekaterina: 4000,
};
const radius = 6.1, separation = 0.68, swing = 600, contact = 200, dash = 400;
const clamp = (x, bound = 1) => Number.isFinite(x) ? Math.max(-bound, Math.min(bound, x)) : 0;
const remaining = (end, now) => Math.max(0, Math.round(end - now));
// A 30 Hz recovery tick can land a few ulps below an exact action cost.
const enough = (p, cost) => p.stamina >= cost - 1e-8;
const slots = [0, 1];

function player(id, i) {
  if (typeof id !== 'string' || !Object.hasOwn(abilities, id)) throw new RangeError('Unavailable fighter');
  return {
    id, x: 0, y: 0.28, z: i ? -2.8 : 2.8, yaw: i * Math.PI, pitch: 0, aim: false,
    hp: 100, stamina: 100, speed: 0, walkX: 0, walkZ: 0, pose: 'idle', progress: 0,
    cooldown: 0, supportCooldown: 0, silenced: 0, blind: 0, ghost: 0, ghostX: 0, ghostZ: 0,
    brace: 0, counter: false, tempo: 0, halfDodge: false, echo: false,
  };
}

function direction(p, input) {
  p.aim = !!input.aim;
  if (Number.isFinite(input.yaw)) p.yaw = input.yaw;
  if (Number.isFinite(input.pitch)) p.pitch = clamp(input.pitch, Math.PI / 2);
  const f = clamp(input.forward), r = clamp(input.strafe), length = Math.max(1, Math.hypot(f, r));
  const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
  return { x: (f * sin + r * cos) / length, z: (r * sin - f * cos) / length };
}

function unit(p, move, sign) {
  const d = Math.hypot(move.x, move.z);
  return d ? { x: move.x / d, z: move.z / d } : { x: sign * Math.sin(p.yaw), z: -sign * Math.cos(p.yaw) };
}

function constrain(a, b) {
  for (const p of [a, b]) {
    const scale = radius / Math.max(radius, Math.hypot(p.x, p.z));
    p.x *= scale;
    p.z *= scale;
  }
  const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz);
  if (d >= separation) return;
  const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
  const ox = d > 1e-8 ? dx / d * separation / 2 : 0;
  const oz = d > 1e-8 ? dz / d * separation / 2 : separation / 2;
  // Keep the entire separated pair inside the ring, even on a tangent.
  const dot = Math.abs(x * ox + z * oz), free = radius ** 2 - (separation / 2) ** 2;
  const k = free / Math.max(free, dot + Math.sqrt(dot * dot + (x * x + z * z) * free));
  a.x = k * x + ox;
  a.z = k * z + oz;
  b.x = k * x - ox;
  b.z = k * z - oz;
}

function faces(p, other, cosine) {
  const dx = other.x - p.x, dz = other.z - p.z;
  return Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz >= cosine * Math.hypot(dx, dz);
}

function state() {
  return {
    swing: -Infinity, dodge: -Infinity, cast: -Infinity, hurt: -Infinity, spent: -Infinity,
    silence: 0, blind: 0, impact: 0, echoAt: 0, unityAt: 0, push: null,
  };
}

function createMelee(ids) {
  if (!Array.isArray(ids) || ids.length !== 2) throw new RangeError('A duel requires two fighters');
  const players = slots.map((i) => player(ids[i], i)), actions = slots.map(state);
  let now = 0;
  const game = { players, step, outcome: null, events: [] };

  function activate(i, move) {
    const p = players[i], s = actions[i], foe = players[1 - i];
    s.cast = now;
    game.events.push({ type: 'ability', slot: i });
    switch (p.id) {
      case 'granit':
        s.absorb = true;
        break;
      case 'vector':
        s.slide = unit(p, move, 1);
        break;
      case 'sirena':
        actions[1 - i].silence = now + 1500;
        break;
      case 'pepel':
        p.ghostX = p.x;
        p.ghostZ = p.z;
        break;
      case 'noks':
        actions[1 - i].blind = now + 3000;
        break;
      case 'tayfun':
        actions[1 - i].push = { ...unit(p, { x: foe.x - p.x, z: foe.z - p.z }, 1), time: now };
        break;
      case 'echo':
        p.echo = true;
        break;
      case 'metronome':
        p.halfDodge = true;
        break;
      case 'founder':
        p.deal = 4000;
        break;
      case 'rubezh':
      case 'chesalda':
        p.zone = { x: p.x, z: p.z, radius: 2.5, left: 3000 };
        break;
      case 'ekaterina':
        s.initialHp = p.hp;
        p.crown = 3000;
        break;
    }
  }

  function spend(p, s, cost) {
    p.stamina = p.stamina - cost < 1e-8 ? 0 : p.stamina - cost;
    s.spent = now;
  }

  function advance(i, input, move, dt) {
    const p = players[i], s = actions[i], foe = players[1 - i];
    const zone = foe.zone;
    const inside = zone && Math.hypot(p.x - zone.x, p.z - zone.z) <= zone.radius;
    p.cooldown = remaining(s.cast + abilities[p.id].cooldown, now);
    p.silenced = remaining(s.silence, now);
    p.blind = remaining(s.blind, now);
    p.ghost = p.id === 'pepel' ? remaining(s.cast + 2000, now) : 0;
    p.brace = s.absorb ? remaining(s.cast + 2000, now) : 0;
    p.tempo = p.id === 'metronome' ? remaining(s.cast + 4000, now) : 0;
    if (p.deal) p.deal = remaining(s.cast + 4000, now);
    if (p.id === 'aurora') p.foresight = remaining(s.cast + 4000, now);
    if (p.crown) {
      p.crown = remaining(s.cast + 3000, now);
      p.hp = Math.min(100, s.initialHp + 10 * (1 - p.crown / 3000));
    }
    if (!p.tempo) p.halfDodge = false;
    if (!input.guard) {
      const recovery = Math.min(dt, Math.max(0, (now - s.spent - 500) / 1000));
      const rate = (p.tempo ? 32 : 16) * (inside && foe.id === 'chesalda' ? 0.6 : 1);
      p.stamina = Math.min(100, p.stamina + recovery * rate);
    }
    if (!remaining(s.swing + swing, now) && !remaining(s.dodge + dash, now)) {
      const cost = p.halfDodge ? 14 : 28;
      if (input.dodge && enough(p, cost) && !remaining(s.dodge + 900, now)) {
        spend(p, s, cost);
        p.halfDodge = false;
        s.dodge = now;
        s.direction = unit(p, move, -1);
        game.events.push({ type: 'dodge', slot: i });
      } else if (input.attack && enough(p, 18)) {
        spend(p, s, 18);
        s.swing = now;
        s.impact = now + contact;
        game.events.push({ type: 'attack', slot: i });
      }
    }
    s.attacking = !!remaining(s.swing + swing, now);
    s.dodging = !!remaining(s.dodge + dash, now);
    s.guard = !!input.guard && !s.attacking && !s.dodging && enough(p, 20);
    const pace = s.dodging ? 1.65 / (dash / 1000) : s.guard ? 1.65 : s.attacking ? 2.4 : 3.45;
    const speed = pace * (inside && foe.id === 'rubezh' ? 0.7 : 1);
    const dir = s.dodging ? s.direction : move;
    if (s.slide) {
      p.x += 2.35 * s.slide.x;
      p.z += 2.35 * s.slide.z;
      s.slide = null;
    }
    s.fromX = p.x;
    s.fromZ = p.z;
    p.speed = speed * Math.hypot(dir.x, dir.z);
    p.x += speed * dir.x * dt;
    p.z += speed * dir.z * dt;
    if (s.push) {
      const left = Math.max(0, 1 - (now - s.push.time) / 400);
      const next = Math.max(0, left - dt / 0.4);
      const distance = 2.4 * (left * left - next * next);
      p.x += s.push.x * distance;
      p.z += s.push.z * distance;
      if (next <= 1e-8) s.push = null;
    }
  }

  function strike(i, echo, damage) {
    const p = players[i], s = actions[i], target = 1 - i, foe = players[target], other = actions[target];
    if (remaining(other.dodge + 300, now)) return;
    if (!echo) {
      if (Math.hypot(foe.x - p.x, foe.z - p.z) > 1.88 || !faces(p, foe, Math.cos(55 * Math.PI / 180))) return;
      if (other.guard && faces(foe, p, Math.cos(70 * Math.PI / 180))) {
        spend(foe, other, 20);
        game.events.push({ type: 'guard', slot: target, target: i, damage: 0 });
        return;
      }
      p.counter = false;
      if (p.deal) {
        p.deal = 0;
        s.transfer = Math.min(12, foe.stamina, 100 - p.stamina);
      }
      if (foe.brace) {
        foe.brace = 0;
        other.absorb = false;
        other.reward = true;
        damage *= 0.4;
      }
      if (p.echo) {
        p.echo = false;
        s.echoAt = now + 350;
        s.echoDamage = damage * 0.15;
      }
    }
    damage = Math.min(foe.hp, damage);
    foe.hp = Math.round((foe.hp - damage) * 100) / 100;
    if (foe.crown) foe.crown = 0;
    other.hurt = now;
    game.events.push({ type: echo ? 'echo' : 'hit', slot: i, target, damage });
  }

  function pose(i, dt) {
    const p = players[i], s = actions[i];
    const dx = p.x - s.fromX, dz = p.z - s.fromZ, length = Math.hypot(dx, dz);
    p.speed = length > 1e-8 ? Math.min(p.speed, length / dt) : 0;
    p.walkX = p.speed ? dx / length : 0;
    p.walkZ = p.speed ? dz / length : 0;
    if (game.outcome) {
      p.pose = game.outcome.winner === i ? 'win' : 'loss';
      p.progress = 1;
      p.speed = p.walkX = p.walkZ = 0;
    } else if (s.dodging) {
      p.pose = 'dodge';
      p.progress = (now - s.dodge) / dash;
    } else if (s.attacking) {
      p.pose = 'attack';
      p.progress = (now - s.swing) / swing;
    } else if (remaining(s.hurt + 230, now)) {
      p.pose = 'hit';
      p.progress = (now - s.hurt) / 230;
    } else if (s.guard) {
      p.pose = 'guard';
      p.progress = 1;
    } else if (remaining(s.cast + clips[p.id], now)) {
      p.pose = 'ability';
      p.progress = (now - s.cast) / clips[p.id];
    } else {
      p.pose = 'idle';
      p.progress = (now / (p.id === 'mira' ? 4000 : 2000)) % 1;
    }
  }

  function step(dt, inputs) {
    game.events = [];
    if (game.outcome || !Number.isFinite(dt) || dt <= 0) return;
    now += dt * 1000;
    const commands = slots.map((i) => inputs?.[i] ?? {});
    const moves = players.map((p, i) => direction(p, commands[i]));
    // Both players sample fixed zones and support before movement or new silences.
    for (const i of slots) {
      const p = players[i], s = actions[i];
      if (p.zone) {
        p.zone.left = remaining(s.cast + 3000, now);
        if (!p.zone.left) p.zone = null;
      }
      p.supportCooldown = remaining(s.unityAt, now);
      if (commands[i].support && !p.supportCooldown && p.stamina < 100 && !remaining(s.silence, now)) {
        const amount = Math.min(15, 100 - p.stamina);
        p.stamina += amount;
        p.supportCooldown = unity.cooldown;
        s.unityAt = now + unity.cooldown;
        game.events.push({ type: 'support', slot: i, amount });
      }
    }
    // Both casts see the same pre-input snapshot, including simultaneous impulses.
    const ready = actions.map((s, i) => commands[i].ability && !remaining(s.silence, now)
      && !remaining(s.cast + abilities[players[i].id].cooldown, now));
    for (const i of slots) if (ready[i]) activate(i, moves[i]);
    for (const i of slots) advance(i, commands[i], moves[i], dt);
    constrain(...players);
    for (const i of slots) {
      const s = actions[i];
      if (s.impact && !remaining(s.impact, now)) {
        s.impact = 0;
        strike(i, false, players[i].counter ? 25 : 20);
      }
      if (s.echoAt && !remaining(s.echoAt, now)) {
        s.echoAt = 0;
        strike(i, true, s.echoDamage);
      }
    }
    // Apply simultaneous trades only after both contacts read the same stamina.
    for (const i of slots) if (actions[i].transfer) {
      const amount = actions[i].transfer, target = 1 - i;
      players[i].stamina += amount;
      players[target].stamina -= amount;
      actions[i].transfer = 0;
      game.events.push({ type: 'deal', slot: i, target, amount });
    }
    // A counter earned on this tick can only power a later blow.
    for (const i of slots) if (actions[i].reward) {
      players[i].counter = true;
      actions[i].reward = false;
    }
    const [a, b] = players;
    if (!a.hp || !b.hp) game.outcome = !a.hp && !b.hp
      ? { winner: null, reason: 'draw' }
      : { winner: a.hp ? 0 : 1, reason: 'knockout' };
    for (const i of slots) pose(i, dt);
  }
  return game;
}


// Fixed-timestep solo game simulation. All game rules come from createMelee.
// Arcade NPC: simple scripted locomotion and periodically queued game actions.
function localMeleeRound(ids,matchId){
  const game=createMelee(ids);
  let ticks=0, seq=0, elapsed=0, pending={}, result=null;
  const snapshot=(p)=>JSON.parse(JSON.stringify(p));
  function frame(events=[]){
    return {type:'frame',matchId,seq:++seq,phase:result?'settled':'active',startsAt:0,
      serverNow:Math.round(ticks*1000/30),players:game.players.map(snapshot),events,stalled:false,outcome:result};
  }
  function npc(){
    const a=game.players[0],b=game.players[1],distance=Math.hypot(a.x-b.x,a.z-b.z);
    const yaw=Math.atan2(a.x-b.x,b.z-a.z);
    return {yaw,pitch:0,forward:distance>1.3?.72:0,
      attack:ticks%110===0,ability:ticks%310===0,support:ticks%210===0,
      dodge:false,guard:ticks%150>=120&&ticks%150<137};
  }
  return {
    frame,
    input(data){
      for(const action of ['attack','ability','support','dodge'])if(data[action]) pending[action]=true;
    },
    advance(ms,controls){
      if(result)return;
      elapsed+=Math.max(0,Math.min(Number(ms)||0,1000))*30;
      if(elapsed<1000)return;
      const events=[];
      while(elapsed>=1000&&!result){
        elapsed-=1000;ticks++;
        game.step(1/30,[{...controls,...pending},npc()]);
        pending={};
        events.push(...game.events);
        result=game.outcome;
        if(!result&&ticks>=3600){
          const [a,b]=game.players;
          result={winner:a.hp===b.hp?null:a.hp>b.hp?0:1,reason:'timeout'};
        }
      }
      return frame(events);
    }
  };
}

return localMeleeRound;
})();
import{b as Zt,f as Nt}from"./chunk-JTFI7BBM.js";import{a as pe}from"./chunk-LU6GBPJ7.js";import"./chunk-VOASYDVI.js";import{b as he,h as me,l as Ut}from"./chunk-DWFNO754.js";import{a as ye}from"./chunk-YPXENBHV.js";import{c as xt}from"./chunk-JS7W6YSX.js";import{c as jt}from"./chunk-3ZEIRDXE.js";import{a as ue}from"./chunk-WCGPPSB2.js";import"./chunk-M65H3UZ7.js";import"./chunk-2PSKD7ST.js";import{a as fe}from"./chunk-2UDHEZWY.js";import{Ca as ct,Ja as se,Oa as ie,aa as Jt,ab as Dt,ca as N,cb as re,d as Yt,da as _t,db as ae,ea as Et,eb as ce,f as Bt,fa as O,h as Qt,hb as Rt,kb as le,la as $t,lb as Ft,na as Kt,oa as pt,pa as te,ra as ee,sb as de,ta as zt,ua as qt,wa as oe,xa as ne,ya as wt,za as Vt}from"./chunk-Q4EAEEFD.js";import"./chunk-YM7Z4ZIL.js";var Ge=["index","middle","ring","little","thumb"];function ge(t,s,r,a){let{side:n,hand:i,grip:o}=s,p=t.scale.x/a,c=(S,T)=>t.getObjectByName(S+"0"+T+(n<0?"R":"L")),l=c("middle",1).position.clone().normalize(),b=c("index",1).position.clone().sub(c("little",1).position).projectOnPlane(l).normalize(),e=new O().crossVectors(b,l),f=new Et().setFromRotationMatrix(new pt().makeBasis(e,b,l)).invert(),k=!r&&n<0,m=new O(0,k?-.084:0,k?.065:0),h=c("middle",1).position.length()*p,v=k?.034:.031;s.socket=m.clone().add(new O(n*v,-.008,.021-h));let x=[];for(let[S,T]of Ge.entries()){let d=c(T,1).position.clone().multiplyScalar(p).applyQuaternion(f).add(s.socket).sub(m),z=d.y,g=v-(S===3?.004:0),I=T==="thumb"?[[.008,.032,-g],[-.014,.039,-g],[-g,.033,-.012]]:[[.003,z,g],[-g*.74,z,.02],[-g,z-.003,-.014]],E=f.clone();for(let L=0;L<3;L++){let F=c(T,L+1),V=L<2?c(T,L+2).position.clone():new O().fromArray(F.userData.tip),[U,Y,at]=I[L],K=new O(U*n,Y,at).sub(d).normalize();d.addScaledVector(K,V.length()*p),K.applyQuaternion(E.clone().invert());let dt=new Et().setFromUnitVectors(V.normalize(),K);x.push({joint:F,angle:dt}),E.multiply(dt)}}s.wrap=S=>{i.quaternion.copy(S).invert().multiply(o.quaternion).multiply(f);for(let{joint:T,angle:P}of x)T.quaternion.copy(P)}}var st=2106676,Tt=1053726,ht=7767705,Ht=14016207,Re={granit:16749923,vector:4438527,sirena:16742551,pepel:16759126,noks:12754431,tayfun:4383715,echo:16764531,metronome:16758104,mira:4519869,founder:16762221,rubezh:16741464,aurora:8774399,chesalda:11401611,ekaterina:16768907};function we(t,s,r){let a=new ct;a.name=t;let n=new Map;function i(l,b,e,f,k){if(l!==s&&!n.has(l)){let h=new Ft({color:l});h.userData={mergeGroup:"shell",solidColor:h.color},n.set(l,h)}let m=new wt(b,l===s?s:n.get(l));return m.position.set(e,f,k),m.castShadow=m.receiveShadow=l!==s,a.add(m),m}let o=(l,b,e,f,k,m,h)=>i(l,new Vt(k,m,h),b,e,f),p=(l,b,e,f,k,m)=>i(l,new le(k,m,5,14),b,e,f);function c(l,b,e,f=0){let k=new re(e.map(([h,v])=>new _t(-h,v))),m=new ae(k,{depth:b,bevelEnabled:!0,bevelSize:.002,bevelThickness:.003,bevelSegments:1});return m.translate(0,0,-b/2).rotateY(Math.PI/2),i(l,m,f,0,0)}r({add:i,box:o,ring:p,plate:c}),fe(a,{mergeGroups:{shell:{metalness:.27,roughness:.49}}});for(let l of n.values())l.dispose();return a}function je(t,s){let{box:r,ring:a,plate:n}=t;n(st,.072,[[-.096,-.024],[-.06,.038],[.272,.044],[.339,.012],[.317,-.034],[.051,-.045]]),n(Tt,.053,[[-.179,-.056],[-.183,.015],[-.082,.028],[.015,.005],[-.052,-.021]]),r(st,0,-.072,.068,.043,.133,.045).rotation.x=.2;for(let i of[1,-1]){n(Ht,.011,[[.119,.016],[.171,.054],[.381,.039],[.425,.014],[.363,-.018],[.155,-.024]],i*.039),r(st,i*.033,.002,.469,.027,.045,.211),r(s,i*.047,.009,.478,.004,.011,.184),r(s,i*.04,.005,.014,.005,.013,.11);for(let o=0;o<4;o++)r(st,i*.048,.01,.177+o*.025,.006,.029,.009).rotation.x=.43;n(ht,.011,[[.25,.038],[.386,.027],[.421,.012],[.378,-.009],[.297,-.012]],i*.046),r(st,i*.055,.007,.343,.005,.02,.072).rotation.x=.105,r(s,i*.059,.007,.346,.003,.006,.057).rotation.x=.105,r(ht,i*.041,-.018,.03,.006,.009,.075);for(let o of[-.032,.096,.268])a(Tt,i*.045,.018,o,.006,.002).rotation.y=Math.PI/2;r(ht,i*.036,.069,.082,.014,.095,.032).rotation.x=.26}r(Tt,0,.051,.076,.082,.019,.115),a(st,0,.102,.056,.043,.012),a(st,0,.102,.096,.043,.012),r(ht,0,.147,.077,.034,.012,.055),r(s,0,.152,.077,.012,.005,.058),a(s,0,.102,.044,.035,.003),a(s,0,.102,.109,.035,.003),r(s,0,.003,.464,.022,.024,.24);for(let i of[.424,.544,.579])a(st,0,0,i,.043,.01);a(s,0,0,.59,.036,.005),r(st,0,.046,.483,.046,.016,.127);for(let i=0;i<5;i++)r(ht,0,.056,.435+i*.023,.031,.005,.009);r(Tt,0,-.036,.288,.049,.022,.132)}function He(t,s){let{box:r,ring:a,plate:n}=t;r(Tt,0,0,0,.035,.245,.038),r(ht,0,-.116,0,.047,.029,.051),n(st,.035,[[-.088,.109],[-.041,.07],[.076,.074],[.13,.162],[.016,.129]]),n(Ht,.022,[[-.029,.117],[-.013,.713],[.095,.905],[.066,.524],[.073,.15]]),n(st,.031,[[-.035,.104],[-.018,.708],[.044,.805],[.017,.633],[.023,.139]]),n(s,.027,[[.054,.14],[.054,.461],[.075,.779],[.095,.905],[.087,.624],[.089,.16]]);for(let i of[-1,1]){n(ht,.009,[[.005,.339],[.024,.374],[.042,.731],[.016,.677]],i*.014),r(s,i*.02,.557,.027,.004,.351,.007).rotation.x=.051,a(s,i*.022,.134,.008,.026,.005).rotation.y=Math.PI/2;for(let o=0;o<3;o++)r(s,i*.019,.238+o*.04,-.002,.004,.011,.036).rotation.x=.37}}function Oe(t,s){let r=[];return t.traverse(a=>{if(a.name==="Neural_body"&&(s==="echo"||s==="pepel")){let n=a.geometry,i=n.clone(),{position:o}=n.attributes,p=a.skeleton.bones,c=p.findIndex(f=>f.name==="root"),l=p.findIndex(f=>f.name==="pelvis"),{skinIndex:b,skinWeight:e}=i.attributes;for(let f=0;f<o.count;f++){let k=o.getY(f);if(!(k>.63))for(let m=0;m<4;m++){if(b.getComponent(f,m)!==l)continue;let h=(m+1)%4;for(let S=0;S<4;S++)S!==m&&e.getComponent(f,S)<e.getComponent(f,h)&&(h=S);let v=e.getComponent(f,m),x=v*N.smoothstep(k,.2,.63);e.setComponent(f,m,x),b.setComponent(f,h,c),e.setComponent(f,h,v-x+e.getComponent(f,h));break}}r.push({part:a,original:n,fitted:i})}}),r}function Xe(t,s,r){let n=new ne,i=new qt(new Float32Array(60),3).setUsage(Jt),o=[],p=[];for(let f=0;f<10;f++){let k=1-f/9,m=2*f;o.push(1,1,1,0,1,1,1,k*k*.68),f>0&&p.push(m-2,m-1,m,m,m-1,m+1)}n.setAttribute("position",i),n.setAttribute("color",new oe(o,4)),n.setIndex(p);let c=new wt(n,new zt({color:r,vertexColors:!0,transparent:!0,side:Yt,depthWrite:!1,blending:Bt}));c.frustumCulled=!1,c.material.forceSinglePass=!0,t.add(c);let l=new O,b=-1,e=0;return f=>{if((f<.08||f<b||f>.81||f-b>.15)&&(e=0),f<.08||f>.81){c.visible=!1,b=-1;return}(!e||f-b>.012)&&(i.array.copyWithin(6,0),s.updateMatrix(),l.set(0,.19,.075).applyMatrix4(s.matrix).toArray(i.array,0),l.set(0,.9,.095).applyMatrix4(s.matrix).toArray(i.array,3),i.needsUpdate=!0,e=Math.min(10,e+1),b=f,n.setDrawRange(0,6*(e-1))),c.material.opacity=1-N.smoothstep(f,.53,.81),c.visible=e>1}}function xe(t,s,r,a,n){let i=N.clamp((r[0].reach+r[1].reach)/1.07,.83,1.08),o=new Ft({color:16777215,emissive:Re[n]??6155007,roughness:.31}),p=new ct;p.visible=!1,t.add(p);let c=we(a?"Arc blade":"Prism",o,v=>(a?He:je)(v,o)),l=new ct;l.name="Guard",p.add(c,l);for(let v of r)v.cuff=we("Bracer",o,({add:x,box:S,ring:T})=>{x(Tt,new Dt(.038,.05,.114,18),0,-.058,0),T(st,0,-.091,0,.051,.007).rotation.x=Math.PI/2,x(st,new Dt(.045,.053,.076,18),0,-.048,0);for(let P of[-.077,-.013])T(ht,0,P,0,.054,.004).rotation.x=Math.PI/2;if(a&&v.side>0){x(st,new Dt(.074,.09,.11,8),0,-.064,0),T(o,0,-.007,0,.074,.005).rotation.x=Math.PI/2;for(let P=0;P<6;P++){let d=P*Math.PI/3,z=(g,I,E,L,F,V)=>S(g,I*Math.sin(d),E,I*Math.cos(d),L,F,V).rotation.set(0,d,.15);z(ht,.085,-.061,.062,.081,.009),z(Ht,.089,-.035,.048,.023,.007),z(Tt,.089,-.071,.025,.026,.008)}}}),p.add(v.cuff),v.grip=v.side<0?c:l,ge(s,v,a,i);let b=Oe(s,n),e;a||(e=new wt(new ce(1,1),new zt({color:16770748,toneMapped:!1})),c.add(e),e.position.set(0,0,.645));let f=new ee(o.emissive),k=a?Xe(p,c,f):null;function m(v,x,S,T=-1){if(k?.(T),p.visible!==v){p.visible=v;for(let{part:P,original:d,fitted:z}of b)P.geometry=v?z:d}o.emissiveIntensity=.85+2.8*x+.6*S,o.color.copy(f).multiplyScalar(.73),e&&(e.visible=x>.04,e.scale.set(.069*x,.069*x,.115*x))}function h(){m(!1,0,0),p.removeFromParent();for(let x of b)x.fitted.dispose();let v=new Set([o]);p.traverse(x=>{x.isMesh&&(v.add(x.geometry),v.add(x.material))});for(let x of v)x.dispose()}return{tool:c,guard:l,show:m,dispose:h}}var{clamp:kt,damp:be,smoothstep:bt}=N,ft=()=>new O,Ct=()=>new Et,Me=new O(0,1,0);function ve(t,s,r){let a=ue(s),n=w=>s.getObjectByName(w),i=n("pelvis"),o=n("spine"),p=n("chest"),c=n("head"),l=new pt,b=new pt,e=ft(),f=ft(),k=ft(),m=ft(),h=Ct(),v=new te,x=(w,C=ft())=>C.setFromMatrixPosition(w.matrixWorld).applyMatrix4(l),S=(w,C=Ct())=>(b.multiplyMatrices(l,w.matrixWorld).decompose(f,C,e),C);function T(){t.updateWorldMatrix(!0,!1),s.updateMatrixWorld(!0),l.copy(t.matrixWorld).invert()}T();function P(w,C){let A=S(w),M=x(C).sub(x(w)),W=M.length();M.normalize();let B=Ct();return{length:W,aim(H,j,Q){return B.setFromUnitVectors(M,e.subVectors(j,H).normalize()).multiply(A),w.quaternion.copy(Q).invert().multiply(B),B}}}function d(w,C,A){let M=P(w,C),W=P(C,A),B=M.length,H=W.length,j=ft(),Q=ft(),q=Ct(),X=x(A);return{start:Q,goal:j,rest:X,end:A,reach:B+H-.002,sole:Ct(),solve(it){S(w.parent,q),e.subVectors(j,Q);let rt=e.length();e.normalize();let J=kt((B*B-H*H+rt*rt)/(2*rt),-B,B);k.copy(it).projectOnPlane(e).setLength(Math.sqrt(Math.max(0,B*B-J*J))).addScaledVector(e,J).add(Q);let $=M.aim(Q,k,q);return W.aim(k,j,$)}}}let z=[],g=[];for(let w of["R","L"]){let C=w==="L"?1:-1,A=n("upper_arm"+w),M=n("forearm"+w),W=n("hand"+w);z.push(Object.assign(d(A,M,W),{side:C,arm:A,fore:M,hand:W,elbow:s.worldToLocal(M.getWorldPosition(ft())),wrist:s.worldToLocal(W.getWorldPosition(ft()))}));let B=n("thigh"+w);g.push(Object.assign(d(B,n("shin"+w),n("foot"+w)),{side:C,hip:B}))}let I=kt((z[0].reach+z[1].reach)/1.07,.83,1.08),E=ft(),L=Ct();function F(){T();for(let w of g)x(w.end,w.rest)}let V=0,U=1;function Y(w,C,A,M){let{x:W,z:B,ground:H,yaw:j,walkX:Q=0,walkZ:q=0}=C,X=Math.sin(j),it=Math.cos(j);(Q||q)&&(V=be(V,-it*Q-X*q,22,w),U=be(U,X*Q-it*q,22,w));let rt=H?kt((H(W+.23,B)-H(W-.23,B))/.46,-.46,.46):0,J=H?kt((H(W,B+.23)-H(W,B-.23))/.46,-.46,.46):0,$=-it*rt-X*J,et=X*rt-it*J;L.setFromUnitVectors(Me,f.set(-$,1,-et).normalize());let lt=A;for(let u of g){let{goal:y,rest:D,side:R}=u;x(u.end,y);let Z=y.z-D.z;y.x=R*Math.max(.055,R*(y.x+V*Z)),y.z=D.z+U*Z+R*.059,S(u.end,u.sole).premultiply(L),y.y+=$*y.x+et*y.z+D.y*(Math.hypot(1,$,et)-1);let ot=x(u.hip,u.start),nt=Math.sqrt(Math.max(0,u.reach**2-(y.x-ot.x-M)**2-(y.z-ot.z)**2));lt=Math.max(lt,Math.min(.21,ot.y-y.y-nt))}i.position.y-=lt/s.scale.y,i.position.x+=M/s.scale.x;for(let u of g){u.start.y-=lt,u.start.x+=M;let y=u.solve(m.set(u.side*.14,0,1));u.end.quaternion.copy(y).invert().multiply(u.sole)}}function at(w,C,A,M){w.quaternion.premultiply(h.setFromEuler(v.set(C,A,M,"YXZ")))}function K(w,C){let{grip:A,goal:M,start:W,socket:B}=w;M.copy(B).multiply(A.scale).applyQuaternion(A.quaternion).add(A.position),e.subVectors(M,W);let H=e.length();H>w.reach&&(e.multiplyScalar((w.reach-H)/H),A.position.add(e),C&&(w===z[0]?z[1]:z[0]).grip.position.add(e))}function dt(w){let{grip:C,goal:A,socket:M,side:W,cuff:B}=w;A.copy(M).multiply(C.scale).applyQuaternion(C.quaternion).add(C.position);let H=w.solve(m.set(W*.76,-1,-.29));w.wrap(H),B.position.copy(A),B.quaternion.setFromUnitVectors(Me,e.subVectors(A,k).normalize())}function Mt(w,C,A,M,W){let{pose:B,progress:H=0,pitch:j=0,speed:Q=0}=C,q=kt(H,0,1),X=_=>B===_?Math.sin(q*Math.PI):0,it=X("dodge"),rt=X("hit"),J=X("pickup"),$=B==="loss"?bt(q,0,.72):0,et=B==="win"?bt(q,0,.56):0,lt=bt(Q,.2,5),u=B==="attack",y=r&&u?bt(q,.085,.324)*(1-bt(q,.4,.85)):0,D=r&&u?bt(q,.31,.54)*(1-bt(q,.59,.95)):0,R=r&&u?Math.sin(Math.PI*bt(q,0,.245)):0,Z=!r&&u?Math.exp(-9*q)*Math.sin(17*q):0,ot=Math.sign((C.walkX||0)*Math.cos(C.yaw)+(C.walkZ||0)*Math.sin(C.yaw))||1,nt=.047+.067*M+.058*lt+.81*J+.28*it+.39*$+.18*y-.23*rt-.07*et+(!r?.23*(C.crouchBlend||0):0),Pt=(r?-.14:-.32)-R*.38+y*.49+D*.57+rt*.14,gt=kt(j,-.93,.93);T(),Y(w,C,.035-.032*lt+.015*M+.11*it+.31*J+.29*$+.058*W+(!r?.27*(C.crouchBlend||0):0),-ot*.095*it),at(o,nt-.29*gt,Pt*.63,-.105*rt+.21*ot*it),at(p,-.19*gt,Pt*.37,.036*M),at(c,-.51*gt-nt*.7+.4*$+.22*J-.12*et,-.79*Pt,.06*M);for(let _ of z)at(_.arm.parent,0,-.16*_.side,.015*_.side);s.updateMatrixWorld(!0);for(let _ of z)x(_.arm,_.start);E.lerpVectors(z[0].start,z[1].start,.5);let{tool:vt,guard:St}=A;if(r)vt.position.copy(z[0].start).add(f.set(-.066-.17*R+.175*y+.28*D,-.216+.32*R+.2*y-.063*D+.58*et+.18*W-.12*$,.329-.21*R+.19*y-.164*et).multiplyScalar(I)),vt.rotation.set(.52-.81*R+1.04*y+1.36*D+.29*lt-.74*et-.25*W,-.24-.84*R+.38*y+1.23*D,.34+.49*R-.4*y-.95*W,"YXZ"),St.position.copy(z[1].start).add(f.set(-.076-.11*W,-.106+.155*W-.23*$,.33+.082*W-.114*y).multiplyScalar(I)),St.rotation.set(-.32,-.21,.15);else{let _=x(c,f).y-E.y-.029,Gt=M*(.154+kt(_,.04,.128))+.043*Z+.29*et-.124*$-.08*J;vt.position.copy(E).add(f.set(-.108+.019*M,-.159+Gt,.18-.053*Z).multiplyScalar(I)),vt.rotation.set(-gt+.32*(1-M)+.255*lt*(1-M)-.115*Z-.84*et+.32*$,.21*(1-M)-.58*J,.08*(1-M)+.26*rt,"YXZ"),St.quaternion.copy(vt.quaternion),St.position.copy(vt.position).add(f.set(0,-.073,.264+.04*M).multiplyScalar(I).applyQuaternion(vt.quaternion))}for(let _ of z)_.grip.scale.setScalar(I);for(let _=0;_<3;_++)for(let Gt of z)K(Gt,!r);J>0&&(St.position.lerp(f.set(.042,-z[1].reach-.037,.12).add(z[1].start),J),St.quaternion.slerp(h.setFromEuler(v.set(1.47,0,0)),J),K(z[1],!1));for(let _ of z)dt(_);a();let We=u?r?y:Math.exp(-8*q):0;A.show(!0,We,r?W:M,u?q:-1)}return{arms:z,stance:F,pose:Mt}}function Ze(t,s){let r=s.tracks.map(a=>{let[n,i]=a.name.split("."),o=t.getObjectByName(n)[i];return{target:o,value:o.clone?.(),sample:a.createInterpolant()}});return(a,n)=>{for(let{target:i,value:o,sample:p}of r){let c=p.evaluate(s.duration*a);if(i.isQuaternion)i.slerp(o.fromArray(c),n);else if(o)i.lerp(o.fromArray(c),n);else for(let l=0;l<c.length;l++)i[l]=N.lerp(i[l],c[l],n)}}}function Ne(t,s){let r=[[],[]];for(let p of r)for(let c of[-.5,0,.5])for(let l of[-.5,0,.5])p.push({x:c,z:l,score:1/0});let a=new O,n=new pt,i=s.matrixWorld.clone().invert();t.traverse(p=>{if(!p.isSkinnedMesh)return;let c=p.geometry.attributes.position;n.multiplyMatrices(i,p.matrixWorld);for(let l=0;l<c.count;l++)if(!(c.getY(l)>.26)){p.getVertexPosition(l,a).applyMatrix4(n);for(let b of r[a.x>0?1:0]){let e=a.y+a.x*b.x+a.z*b.z;e>=b.score||(b.score=e,b.part=p,b.index=l)}}});let o=r.flat();return({ground:p,y:c})=>{s.updateWorldMatrix(!0,!1),t.updateMatrixWorld(!0),i.copy(s.parent.matrixWorld).invert();let l=0;for(let{part:b,index:e}of o)b.getVertexPosition(e,a).applyMatrix4(b.matrixWorld),a.applyMatrix4(i),l=Math.max(l,(p?p(a.x,a.z):c)-a.y);return Math.min(l,.2)}}function ze(t,s,r){let{entry:a,scene:n,animations:i}=s;if(!xt.some(g=>g.id===a.id))throw new RangeError("Unavailable fighter");let o=new ct;o.name="Duel · "+a.id,o.visible=!1,t.add(o);let p=n.position.clone(),c=n.scale.clone();s.stand(o);let l=n.position.y,b=r==="melee",e=ve(o,n,b),f=xe(o,n,e.arms,b,a.id),k=Ze(n,de.findByName(i,a.clip)),m=ye(n,i);e.stance();let h=Ne(n,o),v=[],x=[];n.traverse(g=>{g.morphTargetInfluences&&x.push([g.morphTargetInfluences,g.morphTargetInfluences.slice()]),g.isBone&&v.push([g,g.position.clone(),g.quaternion.clone(),g.scale.clone()])});function S(){for(let[g,I]of x)for(let E=0;E<I.length;E++)g[E]=I[E];for(let[g,I,E,L]of v)g.position.copy(I),g.quaternion.copy(E),g.scale.copy(L)}let T=0,P=0,avatarWalk=0,avatarCrouch=0,avatarFirst=true;function d(g,I){if(o.visible=I.visible!==!1,!o.visible){avatarFirst=true;return}if(!b){let v=Math.min(0.083,Math.max(0,g)),k=1-Math.exp(-20*v);if(avatarFirst||Math.hypot(I.x-o.position.x,I.y-o.position.y,I.z-o.position.z)>2.2){o.position.set(I.x,I.y,I.z);avatarFirst=false;avatarWalk=0;avatarCrouch=0}else{o.position.x+=(I.x-o.position.x)*k;o.position.y+=(I.y-o.position.y)*k;o.position.z+=(I.z-o.position.z)*k}avatarWalk=N.damp(avatarWalk,I.speed??0,13,v);avatarCrouch=N.damp(avatarCrouch,I.crouch?1:(I.jumpHeight||0)*.35,13,v);I={...I,speed:avatarWalk,crouchBlend:avatarCrouch}}else o.position.set(I.x,I.y,I.z);o.rotation.y=Math.PI-I.yaw,T=N.damp(T,I.aim?1:0,17,g),P=N.damp(P,I.pose==="guard"?1:0,21,g),S(),n.position.y=l,m.update(g,I.speed??0);for(let[F,V]of x)for(let U=0;U<V.length;U++)V[U]=F[U];for(let[F,V,U,Y]of v)V.copy(F.position),U.copy(F.quaternion),Y.copy(F.scale);let E=I.pose==="ability"?N.clamp(I.progress,0,1):-1,L=N.smoothstep(Math.min(E,1-E),0,.075);L<1&&e.pose(g,I,f,T,P),L>0&&(f.show(!1,0,0),k(E,L),n.position.y+=h(I))}function z(){S(),m.dispose(),f.dispose(),n.position.copy(p),n.scale.copy(c),n.removeFromParent(),o.removeFromParent()}return{root:o,update:d,dispose:z}}var{smoothstep:Te}=N,Ye={founder:16762221,rubezh:16741464,aurora:8774399,chesalda:11401611,ekaterina:16768907};function ke(t){let s=new Set;t.traverse(r=>{r.isMesh&&(r.isInstancedMesh&&r.dispose(),s.add(r.geometry),s.add(r.material),r.material.map&&s.add(r.material.map))}),t.removeFromParent();for(let r of s)r.dispose()}function Se(){let t=new ct;t.name="Duel supply";let s=new Ft({color:2702661,roughness:.41,metalness:.6}),r=new zt({color:16762981,toneMapped:!1}),a=new wt(new Vt(.75,.32,.48),s);a.position.y=.17,a.castShadow=!0;let n=new ie(new Vt(.078,.13,.5),r,5);for(let o=0;o<5;o++)n.setMatrixAt(o,new pt().makeTranslation((o-2)*.13,.28,0));let i=new wt(new Rt(1.31,1.35,64),r);return i.rotation.x=-Math.PI/2,i.position.y=.021,t.add(a,n,i),jt(t,0,.014,0,1.7,1.24,.8),{root:t,dispose:()=>ke(t)}}function Qe(t){let s=new ct;s.name="Duel ghost";let r=new zt({color:16759910,transparent:!0,depthWrite:!1,blending:Bt,toneMapped:!1});return t.scene.traverse(a=>{if(!a.isSkinnedMesh)return;let n=new se(a.geometry,r);n.bind(a.skeleton,a.bindMatrix),n.bindMode=Qt,n.matrixAutoUpdate=!1,n.matrix.copy(a.bindMatrix),n.frustumCulled=!1,s.add(n)}),{root:s,tint:r}}function Je(t){let s=new Rt(.005,1,64,6),r=s.attributes.position,a=new qt(new Float32Array(r.count*4),4);for(let i=0;i<r.count;i++){let o=Math.hypot(r.getX(i),r.getY(i));a.setXYZW(i,1,1,1,o>.99?1:.04+.13*o)}s.setAttribute("color",a);let n=new wt(s,new zt({color:Ye[t]??8120022,vertexColors:!0,transparent:!0,depthWrite:!1,toneMapped:!1}));return n.name="Duel zone",n.rotation.x=-Math.PI/2,n}function Ce(t,s,r){let a=new ct;t.add(a);let n=jt(a,0,0,0,1.18,.96,.73),i=new O,o=new O(0,0,1),p,c;function l(e,f){if(n.position.set(e.x,e.y+.016,e.z),e.ground&&(i.set(e.ground(e.x-.19,e.z)-e.ground(e.x+.19,e.z),.38,e.ground(e.x,e.z-.19)-e.ground(e.x,e.z+.19)).normalize(),n.quaternion.setFromUnitVectors(o,i)),!r)return;e.ghost>0?(c||(c=Qe(s),t.add(c.root)),c.root.visible=!0,c.root.position.set(e.ghostX-e.x,0,e.ghostZ-e.z),c.tint.opacity=Te(e.ghost,0,300)*(.32+.055*Math.sin(f*.012))):c&&(c.root.visible=!1);let k=e.zone?.left||e.crown||e.deal||e.foresight;k>0?(p||a.add(p=Je(e.id)),p.visible=!0,p.position.set(e.zone?.x??e.x,e.y+.019,e.zone?.z??e.z),p.scale.setScalar(e.zone?.radius??.59),p.material.opacity=Te(k,0,200)*(.84+.15*Math.cos(f*.006))):p&&(p.visible=!1)}function b(){c?.root.removeFromParent(),c?.tint.dispose(),ke(a)}return{update:l,dispose:b}}var{clamp:It,lerp:At}=N,_e=[...he,{...me,baseY:4.08,height:20}],Ae=new Kt,Wt=new $t,Ie=new O;function Ot(t,s,r,a=0){Ae.set(t,s);for(let n of _e){let i=n.width/2+a,o=n.depth/2+a;if(!(Math.abs(t.x-n.x)>r+i||Math.abs(t.z-n.z)>r+o)){if(Wt.min.set(n.x-i,n.baseY-a,n.z-o),Wt.max.set(n.x+i,n.baseY+n.height+a,n.z+o),Wt.containsPoint(t))return 0;Ae.intersectBox(Wt,Ie)&&(r=Math.min(r,Ie.distanceTo(t)))}}return r}function Xt(t,s){t.view?.enabled&&t.clearViewOffset(),t.fov!==s&&(t.fov=s,t.updateProjectionMatrix())}function $e(t,s,r){let a=new O,n=new O,i=new O,o=new O,p={x:.5,y:.5},c=1;function l(e,f){c=1;let k=t.aspect<1,m=k?7.1:4,h=e.yaw-.19-(e.pose==="idle"?.14*Math.sin(f*34e-5):0),v=h,x=m;if(s.set(e.x,e.y+(e.pose==="loss"?.81:.99),e.z),!r&&e.pose!=="idle"){x=0;for(let T of[0,.68,-.68,1.57,-1.57,2.36,-2.36,Math.PI]){let P=h+T;i.set(Math.sin(P),.3/m,-Math.cos(P)).normalize();let d=Ot(s,i,m,.24);if(d>x&&(x=d,v=P),d>=m)break}e.yaw+=v-h}t.position.set(e.x+x*Math.sin(v),s.y+.3,e.z-x*Math.cos(v)),r||(t.position.y=Math.max(t.position.y,Ut(t.position.x,t.position.z)+.4));let S=t.aspect;t.fov=x===m?34:Math.min(78,N.radToDeg(2*Math.atan(m*Math.tan(17*Math.PI/180)/x))),t.setViewOffset(S,1,k?0:.18*S,k?.24:0,S,1),t.lookAt(s)}function b(e,f,k,m){let h=Math.sin(e.yaw),v=Math.cos(e.yaw),x=r?It(e.pitch,-.65,.38):e.pitch,S=Math.cos(x);if(a.set(e.x,e.y+1.68,e.z),n.set(h*S,Math.sin(x),-v*S),t.position.copy(a),s.copy(a).addScaledVector(n,r?2.8:9),p.x=p.y=.5,!r&&e.aim)return c=0,Xt(t,k===2?12:25),t.lookAt(s),!1;c=Math.min(1,c+f*6);let T=N.smoothstep(c,0,1),P=t.aspect<1?67:54;Xt(t,At(t.fov,P,T));let d=(r?.88:.59)*Math.min(1,t.aspect+.3);i.set(d*v,r?.7:.36,d*h).addScaledVector(n,r?-3.4:-2.35);let z=i.length()*T;i.normalize();let g=r?z:Ot(a,i,z,.22),I=r?e.y:Ut(e.x+i.x*g,e.z+i.z*g);if(i.y<0&&(g=Math.max(0,Math.min(g,(a.y-I-.32)/-i.y))),t.position.addScaledVector(i,g),s.y-=(r?.48:.22)*T,t.lookAt(s),!r){let E=60;if(m){let L=m.x-e.x,F=m.z-e.z,V=L*h-F*v,U=a.y+V*Math.tan(x)-m.y;V>0&&Math.abs(L*v+F*h)<.38&&U>=0&&U<=1.86&&(E=Math.min(E,V/S))}E=Ot(a,n,E),t.updateMatrixWorld(),o.copy(a).addScaledVector(n,Math.max(.2,E)).project(t),p.x=It(.5+o.x/2,0,1),p.y=It(.5-o.y/2,0,1)}return g>.71}return{portrait:l,follow:b,reticle:p,reset(){c=1}}}function Pe(t,s,r,a,n,i){let o=s.serverNow;(t.stamp!==o||t.match!==s.matchId)&&(t.duration=!t.at||t.match!==s.matchId||Math.hypot(t.at.x-r.x,t.at.z-r.z)>3?0:It(o-t.stamp,0,100),t.from=t.at,t.start=a-n*1e3,t.stamp=o,t.match=s.matchId),i&&(t.duration=0);let p=t.duration?It((a-t.start)/t.duration,0,1):1,c={...r};if(p<1){let l=t.from,b=c.yaw-l.yaw;c.x=At(l.x,c.x,p),c.z=At(l.z,c.z,p),c.y=At(l.y,c.y,p),c.yaw=l.yaw+Math.atan2(Math.sin(b),Math.cos(b))*p,c.pitch=At(l.pitch,c.pitch,p),c.pose===l.pose&&c.progress>=l.progress&&(c.progress=At(l.progress,c.progress,p))}return t.at=c,c}function Ee(t,s,r){let a=new ct,n=ze(a,s,r),i=Ce(a,s,r==="melee");return{show(o,p,c){a.parent||t.add(a),n.update(o,c),i.update(c,p)},hide(){a.removeFromParent()},dispose(){a.removeFromParent(),i.dispose(),n.dispose()}}}function Ve({mode:t,parent:s,camera:r,target:a,cast:n,entry:i,onError:o}){let p=t==="melee",c=p?void 0:Ut,l=$e(r,a,p),b=r.fov,e,f,k,m,h,v,x,S,T=0,P=!1,d=!1,z,g={},I={};function E(){return e||f||(f=n.place(i,w=>e=Ee(s,w,t),()=>o(Error("Не удалось загрузить бойца "+i.name))).finally(()=>{f=null})),f}function L(){x?.abort(),k?.dispose(),m?.dispose(),x=k=m=v=h=null,I={}}async function F(w){try{let C=xt.find(M=>M.id===h);if(!C)throw Error("Боец соперника недоступен");let A=await pe(C,w);if(w.aborted)return A.dispose();m=A,k=Ee(s,A,t)}catch(C){if(w.aborted)return;m?.dispose(),m=null,o(C)}finally{w.aborted||(v=null)}}async function V(w,C){if(P)return;T=C;let A=w.find(M=>M.slot!==T)?.fighterId;A!==h&&L(),A&&!k&&!v&&(h=A,x=new AbortController,v=F(x.signal)),await Promise.all([E(),v])}function U(){d=!0,k?.hide(),S?.root.removeFromParent()}function Y({dt:w,time:C},A){U();let M=A??{x:0,z:0,y:p?.28:c(0,0),ground:c,yaw:Math.PI,pitch:0,pose:"idle"};l.portrait(M,C),e?.show(w,C,M)}function at({dt:w,time:C,zoom:A,...M}){return U(),M.y??=p?.28:c(M.x,M.z),!p&&(M.y+=M.jumpHeight||0),M.ground=c,M.visible=l.follow(M,w,A),e?.show(w,C,M),l.reticle}function K({dt:w,time:C,frame:A,yaw:M,pitch:W,aim:B,zoom:H}){d=!0;let j=A.players[T];if(A.phase==="settled")return z??=C,Y({dt:w,time:C},{x:j.x,y:j.y,z:j.z,ground:c,yaw:j.yaw,pitch:0,pose:A.outcome.winner===null?"idle":A.outcome.winner===T?"win":"loss",progress:It((C-z)/650,0,1)}),l.reticle;z=void 0;let Q=A.phase==="preparation"?null:A.players[1-T],q=Pe(g,A,j,C,w,B??j.aim),X=Q&&Pe(I,A,Q,C,w,!1);return q.yaw=M??q.yaw,q.pitch=W??q.pitch,q.aim=B??q.aim,q.ground=c,q.visible=l.follow(q,w,H,X),e?.show(w,C,q),X?(X.ground=c,k?.show(w,C,X)):(k?.hide(),I.at&&(I={})),A.center&&!p?(S??=Se(),S.root.parent||s.add(S.root)):S?.root.removeFromParent(),l.reticle}function dt(){d&&(e?.hide(),k?.hide(),S?.root.removeFromParent(),Xt(r,b),l.reset(),g={},I={},d=!1)}function Mt(){P||(P=!0,dt(),n.stop(),e=null,L(),S?.dispose())}return E(),{roster:V,render:K,walk:at,preview:Y,hide:dt,dispose:Mt,get ready(){return!P&&!!e&&(!h||!!k)}}}var Fe={granit:{name:"Контрудар",cooldown:2e4},vector:{name:"Скольжение",cooldown:17e3},sirena:{name:"Импульс",cooldown:24e3},pepel:{name:"Двойник",cooldown:22e3},noks:{name:"Затмение",cooldown:22e3},tayfun:{name:"Вихрь",cooldown:2e4},echo:{name:"Отголосок",cooldown:22e3},mira:{name:"Контакт",cooldown:3e4},metronome:{name:"Разгон времени",cooldown:21e3},founder:{name:"Сделка",cooldown:25e3},rubezh:{name:"Периметр",cooldown:23e3},aurora:{name:"Предвидение",cooldown:24e3},chesalda:{name:"Липкая трясина",cooldown:24e3},ekaterina:{name:"Солнечная корона",cooldown:3e4}},Le={name:"Единство",cooldown:25e3},Mo={granit:1e4/3,vector:1500,sirena:1500,pepel:2e3,noks:3e3,tayfun:2e3,echo:2e3,mira:3500,metronome:97e3/24,founder:4e3,rubezh:4e3,aurora:4e3,chesalda:4e3,ekaterina:4e3};var yt=t=>Math.ceil(t/1e3)+" с",Ke=t=>String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");function tt(t,s){t.textContent!==s&&(t.textContent=s)}function ut(t,s,r){t[s]!==r&&(t[s]=r)}function mt(t,s){ut(t,"hidden",!s),s&&tt(t,s)}function Be(t,s,r,a,n,i){let o=a?"active":n||i?"cooldown":"ready";t.dataset.state!==o&&(t.dataset.state=o),ut(t,"disabled",!!(i||n||a)),tt(t.firstElementChild,s+" · "+(a?yt(a):n?yt(n):i||"Готово")),tt(t.lastElementChild,r)}function qe({mode:t,slot:s,roster:r,onAction:a}){let n=t==="sniper",i=document.getElementById("duelHud"),o={};for(let h of i.querySelectorAll("[id]"))o[h.id.slice(4)]=h;let p=o.Stock.querySelector("strong"),c=new AbortController,{signal:l}=c;i.dataset.mode=t,o.Actions.hidden=n,o.Support.hidden=n,o.Reticle.hidden=!n,o.Stock.hidden=o.Ability.hidden=!1,o.Hunt.hidden=o.Net.hidden=!0,tt(o.Me,r[s].name),tt(o.Foe,r[1-s].name),tt(o.Stock.firstElementChild,n?"Патроны":"Выносливость"),mt(o.Hint,window.matchMedia("(pointer:coarse)").matches?"":n?"WASD · Q прицел · Колесо зум · F выстрел · E жест":"WASD · F удар · Пробел блок · Shift рывок · E приём · R поддержка");for(let[h,v]of Object.entries({Strike:"attack",Dodge:"dodge",Ability:"ability",Support:"support",Options:"options",Leave:"leave"}))o[h].addEventListener("click",()=>{(v==="options"||v==="leave")&&f(),a(v,!0)},{signal:l});let b=null;function e(h){o.Block.setAttribute("aria-pressed",String(h)),a("guard",h)}function f(h){b===null||h?.pointerId!=null&&h.pointerId!==b||(b=null,e(!1))}o.Block.addEventListener("pointerdown",h=>{b!==null||h.button!==0||o.Block.disabled||(b=h.pointerId,o.Block.setPointerCapture(b),e(!0))},{signal:l});for(let h of["pointerup","pointercancel","lostpointercapture"])o.Block.addEventListener(h,f,{signal:l});window.addEventListener("blur",f,{signal:l}),document.addEventListener("visibilitychange",f,{signal:l});function k(h,{aim:v,yaw:x,zoom:S,reticle:T,latency:P=0}={}){let d=h.players[s],z=h.phase==="active",g=z?h.players[1-s]:null;ut(i,"hidden",!1);let I=h.startsAt-h.serverNow;tt(o.Time.firstElementChild,z?n?"Снайпер":"Рубка":"Старт"),tt(o.Time.lastElementChild,Ke(z?Math.max(0,Math.floor(-I/1e3)):Math.max(0,Math.ceil(I/1e3)))),mt(o.Net,P>500?"Связь · "+yt(P):""),tt(o.Hp,String(Math.ceil(d.hp))),tt(o.EnemyHp,g?String(Math.ceil(g.hp)):"—"),ut(o.Bar,"value",d.hp),ut(o.EnemyBar,"value",g?.hp??100),i.classList.toggle("scoped",n&&!!v),i.classList.toggle("blinded",d.blind>0),o.Blink.classList.toggle("hit",d.pose==="hit");let E=z?d.silenced?yt(d.silenced):"":"Старт",L=d.zone?.left||d.brace||d.ghost||d.tempo||d.deal||d.foresight||d.crown;Be(o.Ability,"E",n?"Жест":Fe[d.id].name,L,d.cooldown,E);let F=z?I>-900?"Начали!":"":n?"Выберите позицию":"Приготовьтесь";if(ut(o.Hunt,"hidden",!g?.hunted),n){if(T&&(o.Reticle.style.left=T.x*100+"%",o.Reticle.style.top=T.y*100+"%"),tt(p,String(d.ammo)),tt(o.Stock.lastElementChild,d.hunted?"Холостые":v?S===2?"×2":"×1":h.center?"+5 в центре":""),mt(o.Cover,d.cover!=null?"Укрытие · "+yt(d.cover):""),o.Cover.classList.toggle("urgent",d.cover!=null&&d.cover<=3e3),mt(o.Slow,d.slow?"−50% · "+yt(d.slow):""),mt(o.Penalty,["","Предупреждение","Штраф · −1 патрон","Охота на вас"][d.cards]),d.cards&&ut(o.Penalty.dataset,"card",["","yellow","orange","red"][d.cards]),g?.hunted){let V=Math.atan2(g.x-d.x,d.z-g.z)-(x??d.yaw);o.Hunt.firstElementChild.style.transform="rotate("+V+"rad)",tt(o.Hunt.lastElementChild,"Охота · "+Math.round(Math.hypot(g.x-d.x,g.z-d.z))+" м")}d.pose==="pickup"?F="+5 патронов":z&&!d.ammo&&h.center&&(F="Пополните запас в центре")}else{let V=!z||d.pose==="dodge"||d.pose==="attack";d.stamina<20&&f(),ut(o.Block,"disabled",b===null&&(V||d.stamina<20)),ut(o.Dodge,"disabled",V||d.stamina<(d.halfDodge?14:28)),ut(o.Strike,"disabled",V||d.stamina<18),tt(p,String(Math.floor(d.stamina))),tt(o.Stock.lastElementChild,"/ 100"),Be(o.Support,"R",Le.name,0,d.supportCooldown,E||(d.stamina>=100?"Полная":"")),mt(o.Cover,d.silenced?"Без приёмов · "+yt(d.silenced):"");let U=g?.zone,Y=U&&Math.hypot(d.x-U.x,d.z-U.z)<=U.radius;mt(o.Slow,Y?g.id==="rubezh"?"Скорость −30%":"Восстановление −40%":""),mt(o.Penalty,d.blind?"Вспышка · "+yt(d.blind):""),d.foresight&&g?F=g.pose==="attack"?"Соперник атакует":g.cooldown?"Приём соперника через "+yt(g.cooldown):"Приём соперника готов":d.counter?F="Контрудар готов":d.echo&&(F="Отголосок готов")}mt(o.Notice,F)}function m(){f(),i.hidden=!0,i.classList.remove("scoped","blinded"),o.Cover.classList.remove("urgent"),delete o.Penalty.dataset.card}return{update:k,hide:m,dispose(){m(),c.abort()}}}function De(t,s){let r=s==="sniper",a=t.createSteps(s),n=new Map,i=0,o=!1,p=()=>!t.muted&&t.volume>0&&t.ctx?.state==="running";function c(e,f){o||(i>0&&(i-=e,p()?i<=0&&e<.4&&t.impactLayer(t.ctx.currentTime,"bandpass",3100,770,.16,.092,2.4):i=0),f&&a(e,f.x,f.z,f.speed))}function l({type:e,slot:f,target:k,cards:m,blank:h,zone:v},x){if(o)return;let S=f===x;if(e==="hit"&&S&&(i=0),(e==="win"||e==="loss")&&(o=!0),!p()){if(e==="shot"&&S&&!h&&!t.muted&&t.volume>0)t.playRangeShot();return;}let T=t.ctx.currentTime,P=e+":"+f;if(T-n.get(P)<(e==="cover"?.6:.075))return;n.set(P,T);let d=S?1:.63;switch(e){case"start":t.tone(470,940,.32,.14,"sine");break;case"win":case"loss":t.impactLayer(T,"lowpass",410,80,.46,.22),t.tone(e==="win"?330:245,e==="win"?870:83,.63,.14,"triangle");break;case"cover":t.tone(1030,875,.145,.082,"triangle");break;case"card":t.tone(m>=3?430:690,m>=3?96:370,m>=3?.64:.32,.12*d,"triangle"),m>=3&&t.impactLayer(T,"bandpass",1250,120,.55,.21*d);break;case"pickup":t.impactLayer(T,"bandpass",2700,880,.08,.2*d),t.impactLayer(T+.087,"lowpass",1680,215,.14,.31*d),t.tone(680,1250,.17,.06*d,"sine");break;case"shot":h?t.impactLayer(T,"bandpass",2400,610,.064,.21*d):S?(t.playRangeShot(),i=.35):(t.impactLayer(T,"lowpass",1550,155,.4,.39),t.tone(126,54,.22,.105,"triangle"));break;case"attack":case"dodge":t.impactLayer(T,"bandpass",e==="dodge"?1400:930,210,e==="dodge"?.38:.21,.17*d);break;case"guard":t.impactLayer(T,"bandpass",2350,340,.16,.32),t.tone(555,412,.115,.075,"triangle");break;case"echo":case"hit":{let z=e==="echo"?.42:v==="limb"?.72:1;t.impactLayer(T,"lowpass",690,90,.22,.4*z),t.impactLayer(T,"bandpass",2080,520,.08,.21*z),r&&S?t.tone(1510,1090,.12,.075,"sine"):t.tone(k===x?147:181,56,.19,.16*z,"sine");break}case"ability":t.impactLayer(T,"bandpass",350,2380,.37,.19*d,1.65),t.tone(180,640,.26,.085*d,"sine");break}}function b(){o=!0,i=0,n.clear()}return{tick:c,event:l,dispose:b}}const Solo=(function(createDuelStage,createDuelHud,playable,OnlineTransport,onlineSocketUrl,createDuelAudio){var linked=(()=>{var he=Object.defineProperty;var We=Object.getOwnPropertyDescriptor;var Be=Object.getOwnPropertyNames;var Ve=Object.prototype.hasOwnProperty;var Ye=(e,t)=>{for(var s in t)he(e,s,{get:t[s],enumerable:!0})},$e=(e,t,s,n)=>{if(t&&typeof t=="object"||typeof t=="function")for(let a of Be(t))!Ve.call(e,a)&&a!==s&&he(e,a,{get:()=>t[a],enumerable:!(n=We(t,a))||n.enumerable});return e};var Qe=e=>$e(he({},"__esModule",{value:!0}),e);var ft={};Ye(ft,{createDuel:()=>ut});var K=[-1,1].map(e=>({x:6*e,z:48*e,yaw:Math.atan2(-6*e,48*e)})),J=[],$=e=>-37+19*Math.sin(e*.014)+7*Math.sin(e*.033),ye=e=>10+3*Math.sin(e*.021),P={x:-43,z:-14,width:84,depth:10},Fe=[-100,P.z,74,164],_e=[18,97,181,231],L={x:137,z:30,width:38,depth:27};function we(e){let t=Math.max(0,Math.min(1,e));return t*t*(3-2*t)}function Ge(e,t){if(e>=12)return 0;if(e<=-91)return we((-e-91)/149)*(8.4+5*Math.sin(e*.035)*Math.cos(t*.026)+4*Math.cos(t*.035));let s=Math.abs(e-$(t))-ye(t);return-2.7+2.7*we((s+3)/12)}var Re=[24,64,16,8],V=24,Ke=Re.map((e,t)=>{let s=new Float32Array((e+1)*(4*V+1));for(let n=0;n<=4*V;n++)for(let a=0;a<=e;a++)s[n*(e+1)+a]=Ge(-250+125*(t+a/e),-250+n*125/V);return s});function ge(e,t){if(e>=16)return 0;let s=e<-125?0:e<0?1:2,n=Re[s],a=Ke[s],d=Math.max(0,((e+250)/125-s)*n),y=Math.max(0,Math.min(4*V,(t+250)*V/125)),p=Math.min(n-1,Math.floor(d)),x=Math.min(4*V-1,Math.floor(y)),h=x*(n+1)+p,c=h+n+1,m=d-p,l=y-x;return m+l<=1?a[h]+(a[h+1]-a[h])*m+(a[c]-a[h])*l:a[c+1]+(a[c]-a[c+1])*(1-m)+(a[h+1]-a[c+1])*(1-l)}function Q(e,t){if(Math.abs(e-P.x)<=P.width/2&&Math.abs(t-P.z)<=P.depth/2)return .1;if(e<-1)return ge(e,t);if(Math.abs(e-L.x)<=L.width/2&&Math.abs(t-L.z)<=L.depth/2)return .08;if(e>=48&&e<=96&&t>=-136&&t<=-105)return .14;for(let s of _e)if(Math.abs(s-e)<=4.5)return .1;if(e<=244)for(let s of Fe){if(Math.abs(s-t)<=5)return .08;if(t>=s-7.35&&t<=s+5.75)return .15}return ge(e,t)}function q(e,t,s,n,a,d=!1,y=Q(e,t)){let p={x:e,z:t,width:s,depth:n,baseY:y,height:a};return d&&(p.cover=!0),J.push(p),p}for(let[e,t]of[[-250,P.z-5],[P.z+5,250]])for(let s=e;s<t;s+=3){let n=Math.min(3,t-s),a=s+n/2,d=ye(a)+3.6+Math.abs($(s)-$(s+n))/2;q($(a),a,2*d,n,1.45,!1,-2.7)}var pt=[-1,1].map(e=>q(P.x,P.z+e*5,P.width,.24,1.08,!1,.1));function De(e){let t=e;return()=>(t=Math.imul(t,1664525)+1013904223|0,(t>>>0)/4294967296)}var qe=[],pe=De(731);for(let e=0;e<3;e++)for(let t=0;t<4;t++)qe.push([q(36+44*t,-200+26*e,12+pe()*9,12+pe()*8,6+pe()*5,!0),["town","town2","town3"][(e+t)%3]]);for(let[e,t,s,n,a,d]of[[51,30,27,22,17,"office"],[52,116,29,25,15,"office"],[138,116,35,29,29,"office2"],[207,116,22,27,13,"office2"],[38,-66,17,14,7,"town2"],[63,-65,15,12,8,"town3"],[129,-68,26,17,11,"town"],[206,-65,29,17,8,"town2"],[43,205,27,19,8,"town3"],[131,205,31,20,10,"town"],[207,205,18,17,9,"town3"]])qe.push([q(e,t,s,n,a,!0),d]);var et=[];function H(e,t,s,n,a,d){et.push([q(L.x+e,L.z+t,s,n,a,!0),d])}for(let e of[-1,1]){let t=e*(L.depth/2-.2),s=e*(L.width/2-.2);for(let n of[-1,1])H(n*14,t,10,.4,4.2,"wall"),H(n*5.7,t,6.6,.4,.92,"sill"),H(n*2.15,t,.5,.5,4.2,"post"),H(s,n*10.4,.4,5.4,4.2,"wall"),H(s,n*5,.4,5.4,.92,"sill"),H(s,n*2,.5,.6,4.2,"post"),H(e*9.5,n*6.6,.72,.72,4.2,"post");H(e*11,e*3.1,5.8,1.25,1.16,"desk"),H(e*5,-e*5.3,.55,5.7,2.4,"shelf"),H(e*14,-e*6,3,.94,1.42,"planter")}H(0,3.8,5.9,1.35,1.18,"reception");var mt=[48,96].flatMap(e=>[-107,-135].map(t=>q(e,t,.22,.22,5))),wt=q(-182,-45,14.4,14.4,11.8,!0,ge(-182,-45)-1),tt=[];for(let[e,t,s,n,a,d]of[...[-1,1].flatMap(y=>[[y*4,y*31,5.2,2.5,2.66,"container"],[-y*5,y*24,3.2,1.55,2.08,"wood"],[y*12,y*25,2.2,4.5,1.3,"concrete"],[y*6.8,y*7,3.1,1.2,1.96,"wood"],[-y*3.5,y*8,3.6,.96,1.2,"concrete"]]),[26,5,4.4,2.5,2.66,"container"],[29,-25,3,1.5,1.98,"wood"],[24,42,3.4,1,1.37,"concrete"],[18,-47,3.2,1,1.45,"concrete"],[8,57,4.4,2.4,2.65,"container"],[-9,-63,3.1,1.5,2.04,"wood"],[64,-111,3,1.1,1.26,"concrete"],[76,-110,3.8,.9,1.34,"concrete"],[58,-121,2.4,1.5,2.05,"wood"],[90,-117,4.8,2.5,2.66,"container"],[51,-124,2.9,.85,1.2,"concrete"],[70,-130,5.2,2.6,2.65,"container"],[92,-113,2.15,1.7,1.9,"wood"],[60,-133,3.4,.95,1.48,"concrete"],[85,-131,4.3,2.4,2.65,"container"],[96,-127,3.1,1.05,1.34,"concrete"],[45,-100,4.3,2.45,2.65,"container"],[99,-147,3,.9,1.28,"concrete"],[51,54,4.4,2.4,2.65,"container"],[129,62,3.8,.95,1.25,"concrete"],[130,83,2.5,1.5,1.9,"wood"],[153,68,4.3,.96,1.35,"concrete"],[-144,-2,2.8,1.3,1.36,"wood"],[-156,12,3,1.4,1.6,"wood"],[-133,8,2.7,.92,1.25,"concrete"],[-190,102,2.8,1.3,1.36,"wood"],[-125,170,2.8,1.3,1.36,"wood"],[-17,-22,2.5,.9,1.24,"concrete"]])tt.push([q(e,t,s,n,a,!0),d]);var gt=[[31,-55],[66,-55],[110,-65],[158,-65],[204,-53],[31,55],[71,55],[119,55],[168,55],[205,55],[31,145],[70,145],[164,145]].map(([e,t])=>q(e,t,.4,.4,3.6)),ot=[],nt=[],st=[];for(let e of Fe){for(let t of[36,72,134,208]){let s=e+7.6;st.push(q(t,s,2.1,.75,.66)),nt.push(q(t+3.2,s,1.65,.45,.96))}if(e!==-100)for(let t of[36,73,118,157,205])ot.push(q(t,e+6,.22,.22,4.5))}var at=e=>-14-31*we((-e-92)/90),Ee=[],me=De(876);for(let e=0;e<345;e++){let t=-238+me()*153,s=-237+me()*474;if(Math.abs(t-$(s))<ye(s)+17||Math.abs(s-8)<13||Math.hypot(t+182,s+45)<11||Math.hypot(t+150,s-20)<4||Math.hypot(t+120,s-174)<4||Ee.some(a=>(a.x-t)**2+(a.z-s)**2<12))continue;let n=.64+me()*1.19;t>-192&&Math.abs(s-at(t))<6||Ee.push(q(t,s,.38*n,.38*n,3.8*n))}var ee={granit:{name:"Контрудар",cooldown:2e4},vector:{name:"Скольжение",cooldown:17e3},sirena:{name:"Импульс",cooldown:24e3},pepel:{name:"Двойник",cooldown:22e3},noks:{name:"Затмение",cooldown:22e3},tayfun:{name:"Вихрь",cooldown:2e4},echo:{name:"Отголосок",cooldown:22e3},mira:{name:"Контакт",cooldown:3e4},metronome:{name:"Разгон времени",cooldown:21e3},founder:{name:"Сделка",cooldown:25e3},rubezh:{name:"Периметр",cooldown:23e3},aurora:{name:"Предвидение",cooldown:24e3},chesalda:{name:"Липкая трясина",cooldown:24e3},ekaterina:{name:"Солнечная корона",cooldown:3e4}};var xe={granit:1e4/3,vector:1500,sirena:1500,pepel:2e3,noks:3e3,tayfun:2e3,echo:2e3,mira:3500,metronome:97e3/24,founder:4e3,rubezh:4e3,aurora:4e3,chesalda:4e3,ekaterina:4e3};var rt=J.filter(e=>e.cover),_=(e,t=1)=>Number.isFinite(e)?Math.min(t,Math.max(-t,e)):0;function be(e,t,s){let n=Math.abs(e.x-t.x)-t.width*.5;if(n>=s)return!1;let a=Math.abs(e.z-t.z)-t.depth*.5;return a<s&&Math.max(0,n)**2+Math.max(0,a)**2<s*s}const avatarStates=new WeakMap;function it(e,t,s){Number.isFinite(t.yaw)&&(e.yaw=t.yaw),Number.isFinite(t.pitch)&&(e.pitch=_(t.pitch,1.43)),e.aim=t.aim===!0;let n=_(t.forward),a=_(t.strafe),d=Math.max(1,Math.hypot(n,a)),y=Math.sin(e.yaw),p=Math.cos(e.yaw),x=(e.slow>0?.5:1)*(e.aim?2:4.7),h=e.x,c=e.z;let av=avatarStates.get(e);if(!av){av=createAvatarLocomotion();avatarStates.set(e,av)}let avState=av.step(s,t.avatarRun,Math.hypot(n,a)>.01,!!t.avatarCrouch,!!t.avatarJump);x*=avState.multiplier;e.crouch=avState.crouch;e.running=avState.running;e.jumpHeight=avState.jumpHeight;(n||a)&&(e.x=_(h+(y*n+p*a)*s*x/d,249.5),J.some(l=>be(e,l,.34))&&(e.x=h),e.z=_(c+(y*a-p*n)*s*x/d,249.5),J.some(l=>be(e,l,.34))&&(e.z=c)),e.y=Q(e.x,e.z)+avState.jumpHeight;let m=Math.hypot(e.x-h,e.z-c);e.walkX=m?(e.x-h)/m:0,e.walkZ=m?(e.z-c)/m:0,e.speed=m?Math.round(m/s*1e3)/1e3:0}function ct(e,t,s=e){let n=Math.sin(s.yaw),a=-Math.cos(s.yaw),d=Math.tan(s.pitch),y=t.x-e.x,p=t.z-e.z,x=y*n+p*a,h=Math.abs(y*a-p*n),c=e.y+1.68,m=c+d*x-t.y;if(x<=0||h>.38||m<0||m>1.86)return null;let l=m>1.5?h<=.2?"head":null:m<.78||h>.26?"limb":"body";if(!l)return null;for(let o of J){let i=0,w=x,z=(v,g,M,A)=>{if(Math.abs(g)<1e-8)return v>=M&&v<=A;let F=(M-v)/g,R=(A-v)/g;return i=Math.max(i,Math.min(F,R)),w=Math.min(w,Math.max(F,R)),i<=w};if(z(e.x,n,o.x-o.width/2,o.x+o.width/2)&&z(e.z,a,o.z-o.depth/2,o.z+o.depth/2)&&z(c,d,o.baseY,o.baseY+o.height))return null}for(let o=.4;o<x;o+=.4)if(Q(e.x+n*o,e.z+a*o)>c+d*o)return null;return l}function He(e){if(!Array.isArray(e)||e.length!==2||e.some(p=>typeof p!="string"||!Object.hasOwn(ee,p)))throw new RangeError("Two fighters required");let t=e.map((p,x)=>({id:p,...K[x],y:Q(K[x].x,K[x].z),pitch:0,hp:100,ammo:5,slow:0,cards:0,hunted:!1,cover:null,aim:!1,speed:0,walkX:0,walkZ:0,pose:"idle",progress:0,cooldown:0})),s=e.map(()=>({shot:-1/0,hit:-1/0,cast:-1/0,pick:-1/0,entered:null,slow:0,pending:null})),n=[],a={players:t,events:n,step:y,center:!0,outcome:null},d=0;function y(p,x,h=!1){if(n.length=0,a.outcome)return;d+=p*1e3;let c=Math.round(d);for(let[l,o]of t.entries()){let i=s[l],w=x[l]||{};o.slow=Math.max(0,i.slow-c),it(o,w,p),!h&&(o.hunted||!rt.some(z=>be(o,z,i.entered===null?1:1.3))?i.entered=o.cover=null:(i.entered??=Math.round(d-p*1e3),c-i.entered>=1e4&&(o.cards++,o.cards===2&&(o.ammo=Math.max(0,o.ammo-1)),o.hunted=o.cards===3,n.push({type:"card",slot:l,cards:o.cards}),i.entered+=1e4),o.cover=o.hunted?null:1e4-(c-i.entered)))}if(h)return;if(a.center){let l=t.map(i=>Math.hypot(i.x,i.z)),o=Math.min(...l);if(o<=1.35){let i=l.indexOf(o);a.center=!1,t[i].ammo+=5,s[i].pick=c,n.push({type:"pickup",slot:i})}}for(let[l,o]of t.entries()){let i=s[l],w=x[l]||{},z=1-l,v=c-i.cast;if(o.cooldown=Math.max(0,ee[o.id].cooldown-v),w.ability&&!o.cooldown&&(o.cooldown=ee[o.id].cooldown,i.cast=c,n.push({type:"ability",slot:l})),w.attack&&o.ammo>0&&c-i.shot>=680&&(o.ammo--,o.slow=5e3,i.slow=c+5e3,i.shot=c,i.pending=o.hunted?null:ct(o,t[z],w.shotView),n.push({type:"shot",slot:l,blank:o.hunted})),i.pending&&c-i.shot>=130){let g=t[z],M=i.pending,A=M==="head"?g.hp:M==="body"?50:0;g.hp=Math.max(0,g.hp-A),M==="limb"&&(s[z].slow=c+5e3,g.slow=5e3),s[z].hit=c,n.push({type:"hit",slot:l,target:z,zone:M,damage:A}),i.pending=null}}a.stalled=!s.some(l=>l.pending)&&t.every(l=>l.hunted||!l.ammo&&!a.center);let m=t.findIndex(l=>l.hp===0);if(m>=0){let l=t[1-m].hp===0;a.outcome={winner:l?null:1-m,reason:l?"draw":n.find(o=>o.type==="hit"&&o.target===m).zone}}for(let[l,o]of t.entries()){let i=s[l],w=(z,v,g)=>{o.pose=z,o.progress=(c-v)/g};c-i.hit<260?w("hit",i.hit,260):c-i.shot<360?w("attack",i.shot,360):c-i.pick<640?w("pickup",i.pick,640):c-i.cast<xe[o.id]?w("ability",i.cast,xe[o.id]):(o.pose="idle",o.progress=0)}}return a}function lt(){let s=new Uint8Array(62001),n=new Int32Array(62001),a=new Int32Array(62001),d=c=>Math.max(0,Math.min(248,Math.round(c/2)+124)),y=c=>d(c.z)*249+d(c.x),p=c=>({x:(c%249-124)*2,z:(Math.floor(c/249)-124)*2});for(let c of J){let m=c.width/2+.55,l=c.depth/2+.55;for(let o=d(c.z-l);o<=d(c.z+l);o++)for(let i=d(c.x-m);i<=d(c.x+m);i++)Math.abs((i-124)*2-c.x)<=m&&Math.abs((o-124)*2-c.z)<=l&&(s[o*249+i]=1)}let x=[],h=0;return(c,m,l)=>{if(l>=h){h=l+60;let o=y(c),i=y(m);a.fill(-1);let w=1,z=o,v=1/0;n[0]=o,a[o]=o;for(let g=0;g<w;g++){let M=n[g],A=(M%249-i%249)**2+(Math.floor(M/249)-Math.floor(i/249))**2;if(A<v&&(z=M,v=A),M===i)break;for(let F of[M-249,M+249,M-1,M+1])F<0||F>=62001||s[F]||a[F]!==-1||Math.abs(F%249-M%249)>1||(a[F]=M,n[w++]=F)}x=[];for(let g=z;g!==o;g=a[g])x.push(p(g))}for(;x.length&&Math.hypot(c.x-x.at(-1).x,c.z-x.at(-1).z)<.55;)x.pop();return x.at(-1)||m}}function Oe(e,t,s=Math.random){let n=He(e),a=lt(),d=0,y=0,p=0,x=1050,h=0,c={};function m(){let[o,i]=n.players;if(d<720)return{};let w=Math.hypot(o.x-i.x,o.z-i.z),z=d<=900?{x:0,z:16}:!i.ammo&&n.center?{x:0,z:0}:o,v=z!==o?Math.hypot(i.x,i.z)>1:w>7,g=v?a(i,z,d):o,M={forward:v?1:0,yaw:Math.atan2(g.x-i.x,i.z-g.z)};return d>900&&d>=x&&w<32&&i.ammo&&(x=d+132+Math.floor(s()*55),M.attack=!0,(h++===0||h%3!==0&&s()<.32)&&(M.yaw+=.42)),d===955&&(M.ability=!0),M}function l(o=[]){let i=d<=900;return{type:"frame",matchId:t,seq:++y,phase:n.outcome?"settled":i?"preparation":"active",startsAt:3e4,serverNow:Math.round(d*1e3/30),center:n.center,players:n.players.map((w,z)=>i&&z?null:{...w}),events:o,stalled:!!n.stalled,outcome:n.outcome}}return{frame:l,input(o){d<=900||(o.attack&&!c.attack&&(c.shotView={yaw:o.yaw,pitch:o.pitch}),o.attack&&(c.attack=!0),o.ability&&(c.ability=!0))},advance(o,i){if(n.stalled||n.outcome||(p+=Math.max(0,Math.min(o,1e3))*30,p<1e3))return;let w=[];for(;p>=1e3&&!n.stalled&&!n.outcome;)p-=1e3,d++,n.step(1/30,[{...i,...c},m()],d<=900),c={},d>900&&w.push(...n.events);return l(w)}}}var f=e=>document.querySelector(e),Xe=e=>playable.find(t=>t.id===e),dt={head:"Попадание в голову",body:"Попадание в корпус",limb:"Попадание в конечность",knockout:"Нокаут",draw:"Одновременное попадание"};function ut(e){let{mode:t,cast:s,gameAudio:n,setPlaying:a,select:d,align:y,view:p,activePosition:x}=e,h=t==="sniper",c=onlineSocketUrl(location,"/duel"),m=f("#app"),l=f("#duelLobby"),o=f("#duelEnd"),i=f("#duelStatus"),w=f("#duelFighter"),z=f("#duelPin"),v=f("#duelReady"),g=f("#duelAgain"),M=new AbortController,A=(r,u,b="click")=>f(r).addEventListener(b,u,{signal:M.signal}),F=!1,R=!1,te=!1,T=s.selected()||playable[0],I,O,D,C,N,B,oe,U,Me=0,ne=0,se=0,ae=0,re={},S=null,Ze=0,ie=0,Y=0;async function ze(){if(O||R)return;let r=++Y;n.unlock().catch(()=>{}),w.disabled=f("#duelCreate").disabled=f("#duelJoin").disabled=!0,f("#duelSetup").hidden=!0,X("Загрузка бойцов…"),g.disabled=!0;let u=playable[(playable.indexOf(T)+1)%playable.length],b=[{slot:0,fighterId:T.id,name:f("#duelAlias").value.trim()||"Вы"},{slot:1,fighterId:u.id,name:"Бот · "+u.name}];try{if(await I.roster(b,0),r!==Y)return;if(!I.ready)return Z(U||"Не удалось загрузить бойцов.");let k="solo-"+ ++Ze;if(S=(h?Oe:LocalMeleeRound)(b.map(E=>E.fighterId),k),le(),await ve({matchId:k,phase:"preparation",slot:0,roster:b}),r!==Y)return;ie=performance.now(),h&&n.startScenery(),ue(S.frame())}catch{r===Y&&Z("Не удалось запустить матч. Повторите попытку.")}}function X(r,u=!1){i.textContent=r,i.dataset.state=u?"error":""}function ce(){I?.dispose(),U=null,f("#duelHero strong").textContent=T.name,f("#duelHero span").textContent=h?"Снайпер":T.ability,I=createDuelStage({...e,entry:T,onError(r){U=r.message,X(U,!0)}})}function le(){te=!1,re={}}function ke(){Y++,S=null,clearTimeout(oe),O?.close(),O=D=C=null,B?.dispose(),N?.dispose(),B=N=null,R=!1,n.stopScenery(),le()}function Z(r){ke(),a(!1),I.roster([],0),l.hidden=f("#duelSetup").hidden=!1,o.hidden=f("#duelWait").hidden=!0,f("#duelCreate").disabled=f("#duelJoin").disabled=!c,w.disabled=!1;let u=r||U||!c&&"Откройте игру на основном сайте для подключения.";X(u||"Создайте комнату или введите код друга.",!!u)}function Pe(r=!1){F=!0,m.classList.add("dueling"),f("#duelMap").textContent=h?"Обсерватория":"Кузня",f("#duelHelp p").textContent="WASD или стик для движения. Ведите по сцене, чтобы оглядеться. "+(h?"Q или правая кнопка мыши для прицела, колесо для увеличения. F или щелчок для выстрела. E для жеста. За каждые 10 секунд в укрытии выдают карточку. Вторая отнимает патрон, третья объявляет охоту и оставляет только холостые.":"F или щелчок для удара, пробел для блока, Shift для рывка. E для приёма бойца, R для поддержки Созвездия.")+" В настройках время дуэли продолжает идти.",w.replaceChildren(...playable.map(u=>new Option(u.name,u.id))),w.value=T.id,z.value="",Z(),r&&ze()}A("#duelFighter",()=>{T=Xe(w.value),s.choose(T.id),X("Создайте комнату или введите код друга."),ce()},"change"),A("#duelBack",()=>d(t)),A("#duelHome",()=>d("base")),A("#duelCopy",async()=>{try{await navigator.clipboard.writeText(D.code),D&&X("Код скопирован")}catch{X("Передайте другу код комнаты над списком игроков.")}});function G(r,u){return O?.send({type:r,protocol:1,matchId:D?.matchId,...u})}A("#duelReady",()=>{n.unlock().catch(()=>{}),h&&n.startScenery(),G("ready")&&(v.disabled=!0)}),A("#duelAgain",()=>{if(S)return ze();h&&n.startScenery(),G("rematch")&&(g.disabled=!0)});async function de(r){if(O||S||f("#duelSetup").hidden)return;let u=z.value.trim().toUpperCase();if(r==="join"&&!/^[A-Z0-9]{5}$/.test(u))return X("Введите пять символов кода.",!0);U&&ce(),n.unlock().catch(()=>{}),w.disabled=f("#duelCreate").disabled=f("#duelJoin").disabled=!0,X("Подключение к серверу…");let b=O=new OnlineTransport(c,{onMessage(k){O===b&&ue(k)},onClose(k,E){!E&&b===O&&Z("Связь с сервером потеряна. Подключитесь снова.")}});oe=setTimeout(()=>Z("Сервер не ответил. Повторите подключение."),12e3);try{await b.open(),O===b&&G(r,{mode:t,code:u,name:f("#duelAlias").value.trim(),fighterId:T.id})}catch{O===b&&Z("Сервер недоступен. Проверьте соединение и повторите попытку.")}}A("#duelCreate",()=>de("create")),A("#duelJoin",()=>de("join")),A("#duelPin",r=>{r.key==="Enter"&&de("join")},"keydown");async function ve(r){clearTimeout(oe),D=r;let{roster:u,slot:b}=r;if(r.phase!=="lobby"){C?.matchId!==r.matchId?(C=null,g.disabled=o.hidden=l.hidden=!0,B?.dispose(),N?.dispose(),B=createDuelHud({mode:t,slot:b,roster:u,onAction:Ce}),N=createDuelAudio(n,t),Me=ae=ne=0):(g.disabled=r.ready[b],g.textContent=g.disabled?"Ждём соперника…":"Принять реванш");return}if(f("#duelSetup").hidden=!0,f("#duelWait").hidden=!1,f("#duelCode").textContent=r.code,f("#duelRoster").replaceChildren(...u.map(k=>{let E=document.createElement("div"),W=document.createElement("strong"),j=document.createElement("span");return W.textContent=k.name+" · "+Xe(k.fighterId).name,E.dataset.ready=String(r.ready[k.slot]),j.textContent=r.ready[k.slot]?"Готов":k.slot===b?"Вы":"В комнате",E.append(W,j),E})),v.disabled=!0,X("Загрузка бойцов…"),await I.roster(u,b),D===r){if(!I.ready)return Z(U||"Модель не загружена. Попробуйте снова.");v.disabled=u.length<2||r.ready[b],X(u.length<2?"Передайте код другу и дождитесь подключения.":r.ready[b]?"Ждём готовности соперника…":"Оба игрока на месте. Подтвердите готовность.")}}function Te(r){R=!1,n.stopScenery(),B.hide(),a(!1),o.hidden=g.disabled=!1;let{outcome:u}=r,b=!u||u.winner===null,k=u?.winner===D.slot;f("#duelEnd small").textContent=h?"Обсерватория":"Кузня",f("#duelEnd h2").textContent=b?u?"Ничья":"Патовая ситуация":k?"Победа":"Поражение",f("#duelEnd p").textContent=u?(u.reason==="timeout"?"Время раунда истекло.":dt[u.reason]):S?"Раунд завершён. Можно сыграть ещё раз.":"У обоих игроков нет боевых патронов. Можно начать новый раунд по согласию обоих.",g.textContent=S?"Сыграть ещё":"Реванш",b||N.event({type:k?"win":"loss",slot:D.slot},D.slot)}function ue(r){if(r.type==="error")return Z(r.message);if(r.type==="room-closed")return Z("Соперник вышел. Комната закрыта.");if(r.type==="room")return ve(r);if(r.type!=="frame"||r.matchId!==D?.matchId||r.seq<=(C?.seq||0))return;let u=D.slot,b=r.players[u];C||(y(b),R=!0,a(!0)),se=performance.now();let k=C?.phase;if(C=r,!R)return;r.phase==="active"&&k!=="active"&&N.event({type:"start",slot:u},u);for(let W of r.events)N.event(W,u);let E=Math.ceil(b.cover/1e3);E>0&&E<=3&&E!==ae&&N.event({type:"cover",slot:u},u),ae=E,(r.outcome||r.stalled)&&Te(r)}function Ae(r){if(!R||!C)return;ne=performance.now();let{yaw:u,pitch:b,aim:k}=p();if(S)return S.input({yaw:u,pitch:b,...r});G("input",{...re,yaw:u,pitch:b,aim:k,seq:++Me,...r})}function Ce(r,u=!0){if(!(!R||f("#settings").open)&&(r==="guard"&&(te=u),!!u)){if(r==="leave")return d(t);if(r==="options")return f("#options").click();r==="guard"||h&&(r==="support"||r==="dodge")||Ae({[r]:!0})}}function Ne({dt:r,time:u,forward:b,strafe:k,guard:E,avatarRun=false,avatarCrouch=false,avatarJump=false}){if(!C)return I.preview({dt:r,time:u});if(S&&R){let Ie=performance.now(),{yaw:Le,pitch:Je,aim:Ue}=p(),Se=S.advance(Ie-ie,{yaw:Le,pitch:Je,aim:Ue,...f("#settings").open?{}:{forward:b,strafe:k,guard:te||E,avatarRun:h&&avatarRun,avatarCrouch:h&&avatarCrouch,avatarJump:h&&avatarJump}});ie=Ie,Se&&ue(Se)}let W=p(),j=C.players[D.slot];if(C.stalled&&!C.outcome)return I.preview({dt:r,time:u});let je=I.render({dt:r,time:u,frame:C,...W});if(!R)return;x.set(j.x,j.y+1.68,j.z);let fe=performance.now();if(!S&&fe-se>12e3)return Z("Нет ответа от сервера. Подключитесь снова.");re=f("#settings").open?{}:{forward:b,strafe:k,guard:te||E},!S&&fe-ne>=48&&Ae(),N.tick(r,j),h&&n.sceneryTick(j.x,j.z,u),B.update(C,{...W,reticle:je,latency:S?0:Math.max(0,fe-se)})}return ce(),{open:Pe,tick:Ne,act:Ce,release:le,walk(r){I.walk({...r,...p()})},hide:()=>I.hide(),get active(){return F},get playing(){return R},get state(){return{ready:I.ready,slot:D?.slot,frame:C}},dispose(){M.abort(),ke(),I.dispose(),m.classList.remove("dueling"),o.hidden=l.hidden=!0}}}return Qe(ft);})();

return linked.createDuel;})(Ve,qe,xt,Nt,Zt,De);export{Solo as createDuel};
