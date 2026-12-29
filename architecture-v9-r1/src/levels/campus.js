import {arcade} from './solstice.js';
import {maps} from './valley-maps.js';
import { exhibit, printChart } from './laboratory.js';
import {rotunda} from './rotunda.js';
import * as T from '@vendor/three.module.min.js';

// A tile per floor plan, shared between storeys. Baked in local metres to
// keep contact shading and window light independent of shadow-map quality.
export function floorAtlas(rooms, fast) {
  const tile = fast ? 128 : 256,
    c = document.createElement('canvas');
  c.width = c.height = tile * 5;
  const g = c.getContext('2d');
  rooms.forEach((b, id) => {
    const { x, z, width: w, depth: d } = b;
    g.save();
    g.translate((id % 5) * tile, Math.floor(id / 5) * tile);
    g.beginPath();
    g.rect(0, 0, tile, tile);
    g.clip();
    g.scale(tile / w, tile / d);
    g.translate(w / 2, d / 2);
    g.fillStyle = '#393f50';
    g.fillRect(-w / 2, -d / 2, w, d);
    function pool(u, v, a, r, stops) {
      g.save();
      g.translate(u, v);
      g.scale(a, r);
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (const [t, s] of stops) grad.addColorStop(t, s);
      g.fillStyle = grad;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    const warm = [
      [0, '#ffe9af62'],
      [1, '#fff4d600'],
    ];
    for (const k of [-1, 1]) pool(0, k * d * 0.32, 5, 4, warm);
    for (const o of b.parts) {
      if (o.baseY > b.levels[1] + 0.01) continue;
      const u = o.x - x,
        v = o.z - z;
      if (o.role === 'sill' && o.baseY === b.levels[b.type === 'annex' ? 1 : 0]) {
        if (v > d / 2 - 0.3 || u < 0.3 - w / 2) {
          pool(u, v, 7, 8, [
            [0, '#fff4dcdf'],
            [1, '#dddaca00'],
          ]);
          g.fillStyle = '#fff0c7';
          for (const dir of [-1, 1]) {
            const side = v > d / 2 - 0.3,
              wide = (side ? o.width : o.depth) * 0.5;
            const A = side ? u + dir * wide * 0.5 : u,
              B = side ? v : v + dir * wide * 0.5;
            g.beginPath();
            for (const [i, j] of [
              [-1, 0],
              [1, 0],
              [1, 1],
              [-1, 1],
            ])
              g.lineTo(
                A + (side ? i * wide * 0.47 : 0) + 1.13 + j * 3.32,
                B + (side ? 0 : i * wide * 0.47) - 0.83 - j * 2.35,
              );
            g.fill();
          }
        }
      }
    }
    // Central skylight spill, cool inset carpet and a brass perimeter inlay.
    const town = b.type.startsWith('town');
    pool(0, 0, 4, 6, [[0,'#ffecc58a'],[1,'#ffefc400']]);
    const dx = w * 0.25;
    g.fillStyle = town ? '#612b1e80' : '#10364798';
    if(x!==51)g.fillRect(dx - 2.85, -1, 5.7, 4.45);
    g.strokeStyle = '#c79e6785';
    g.lineWidth = 0.09;
    if(x!==51)g.strokeRect(dx - 2.66, -0.81, 5.32, 4.07);
    for (const o of b.parts) {
      if (o.baseY > b.levels[0] + 0.01 || !o.cover) continue;
      const u = o.x - x,
        v = o.z - z;
      for (const size of [1.1, 0.68, 0.45, 0.24, 0.1]) {
        g.fillStyle = '#060d1b44';
        g.fillRect(u - o.width / 2 - size, v - o.depth / 2 - size, o.width + 2 * size, o.depth + 2 * size);
      }
    }
    g.restore();
  });
  const map = new T.CanvasTexture(c);
  map.flipY = false;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  return map;
}

// Reuse the scene's concrete photo and the per-plan light map, including on
// low quality. Material classes: render, floor, brick, timber, enamel, paving.
export function daylight(mat, atlas, sun) {
  mat.aoMap = atlas;
  mat.aoMapIntensity = 0;
  mat.onBeforeCompile = (s) => {
    s.uniforms.sunDepth={value:sun};
    s.uniforms.plans = { value: atlas };
    s.vertexShader =
      'attribute vec4 slab;attribute vec2 finish;varying vec4 surfaceData;varying vec4 detailUV;varying vec4 labPos;\n' +
      s.vertexShader;
    s.fragmentShader =
      'uniform sampler2D plans,sunDepth;varying vec4 surfaceData;varying vec4 detailUV;varying vec4 labPos;\n' + s.fragmentShader;
    s.vertexShader = s.vertexShader.replace(
      '#include <color_vertex>',
      `
   #include <color_vertex>
   vec3 P=(instanceMatrix*vec4(position,1.)).xyz;
   labPos=vec4(P,slab.x==51.?1.:0.);
   vec2 local=P.xz-slab.xy;
   vec2 uv=(abs(normal.y)>.5?P.xz:vec2(P.x+P.z,P.y));
   float face=dot(normal.xz,local);
   // Directional and sky irradiance are handled by the standard BRDF.
   float shade=1.;
   if(normal.y<-.5)shade=.72;
   #ifndef STANDARD
     // Fixed daylight approximation for low-cost profiles. Same solar direction as sky.js.
     float ndl=max(0.,dot(normal,normalize(vec3(-25.,36.,16.))));
     vec3 ambient=mix(vec3(.24,.23,.22),vec3(.54,.61,.72),normal.y*.5+.5);
     vColor.rgb*=ambient+vec3(.79,.71,.57)*ndl;
   #endif
   if(face<-.5 && (finish.x==2.||finish.x==1.)) shade*=.68;

   if(finish.x==4.)shade=1.8;
   float id=finish.y;
   surfaceData=vec4(uv,finish.x,position.y+.5);
   detailUV=vec4((vec2(mod(id,5.),floor(id/5.))+clamp(local/slab.zw+.5,.005,.995))*.2,local);
   if(finish.x==6.)surfaceData.w=slab.w*.5;
   if(normal.y>.5&&finish.x==3.)surfaceData.z=8.;
   if(normal.y<-.5 && finish.x==3.)surfaceData.z=9.;
   vColor.rgb*=shade;
   #ifdef USE_MAP
    vMapUv=uv*.26;
   #endif
  `,
    );
    s.fragmentShader = `
      float panelLine(vec2 p){
        vec2 fw=max(vec2(.012),fwidth(p));
        vec2 q=abs(fract(p+.5)-.5);
        vec2 line=(1.-smoothstep(vec2(0.),fw+.009,q))*min(vec2(1.),.023/fw);
        return max(line.x,line.y);
      }
    ` + s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `
   vec2 p=surfaceData.xy;
   float style=floor(surfaceData.z+.5);
   vec3 ink=diffuseColor.rgb;
   #ifdef USE_MAP
    vec3 grain=texture2D(map,vMapUv).rgb;
    ink*=.67+.76*grain;
    vec3 weather=texture2D(map,vMapUv*.31+vec2(.28,.07)).rgb;
    ink*=.85+.43*weather;
    float micro=dot(grain,vec3(.30,.59,.11));
    #else
    float micro=.42;
   #endif
   if(style==8.){
     float line=panelLine(p*.85);
     ink*=texture2D(plans,detailUV.xy).rgb*1.04*(1.-line*.24);
     vec2 edge=abs(detailUV.zw);
     ink*=1.+.16*cos(edge.x*2.51)*exp(-.12*edge.y);
   }else if(style==9.){
     float joint=panelLine(detailUV.zw*vec2(.83,1.66));
     vec2 a=abs(detailUV.zw);
     float pool=exp(-1.2*abs(a.x-2.5))+.8*exp(-.63*length(a));
     ink*=(.8+pool*vec3(1.6,1.17,.59))*(1.-joint*.53);
   }else if(style==2.){
     vec2 q=p*vec2(2.3,7.1);q.x+=mod(floor(q.y),2.)*.5;
     vec2 edge=abs(fract(q)-.5);
     float seam=max(smoothstep(.475,.5,edge.x),smoothstep(.429,.5,edge.y));
     float mixout=smoothstep(.22,1.,fwidth(q.y));
     float tone=fract(sin(dot(floor(q),vec2(5.1,12.3)))*173.11);
     ink=mix(mix(ink*(.79+.32*tone),vec3(.39,.33,.27),.66*seam),ink,mixout);
   }else if(style==5.){
     float u=p.x*5.8;
     float seam=1.-smoothstep(.022,.083,abs(fract(u)-.5));
     float board=.86+.13*cos(47.7*floor(u+.5))+.055*sin(51.*u+sin(p.y*3.+u));
     ink*=mix(board-.48*seam,.84,smoothstep(.18,.68,fwidth(u)));
   }else if(style==6.){
     ink*=.97-.33*panelLine(p*vec2(.82,1.64));
   }
   float heightField=.002*(micro-.4);
   if(style==1.||style==2.||style==5.){
     float foot=smoothstep(0.,.17,surfaceData.w);
     float soffit=smoothstep(.0,.27,1.-surfaceData.w);
     ink*=mix(vec3(.57,.61,.65),vec3(1.),foot*soffit);
     ink*=mix(vec3(.61,.57,.48),vec3(1.),smoothstep(.03,1.15,p.y+.35*micro));
     if(style==1.){
       float joint=panelLine(p*vec2(.66,.92));
       ink*=1.-.28*joint;
       heightField-=.003*joint;
     }
     if(style==2.){
       vec2 cell=p*vec2(2.3,7.1);cell.x+=.5*mod(floor(cell.y),2.);
       vec2 seam=abs(fract(cell)-.5);
       heightField-=.005*smoothstep(.39,.49,max(seam.x,seam.y))*(1.-smoothstep(.1,.65,fwidth(cell.y)));
     }
     if(style==5.)heightField+=.0015*sin(36.44*p.x)*(1.-smoothstep(.03,.14,fwidth(p.x)));
   }
   if(style==6.){
     // A canopy shadow projected along the same sun vector as the outdoor sky.
     vec2 a=detailUV.zw;
     float shadow=(1.-smoothstep(2.2,2.85,abs(a.x-2.2)))*(1.-smoothstep(.0,.73,a.y-surfaceData.w));
     ink*=mix(vec3(1.),vec3(.39,.48,.57),shadow);
   }
   if(style==8.){
     vec3 indirect=texture2D(plans,detailUV.xy).rgb;
     ink*=mix(vec3(.60,.73,.90),vec3(1.24,1.06,.89),indirect.r);
   }
   if(style==9.)ink*=.75;

   if(labPos.w>.5){
     vec3 world=labPos.xyz;
     vec2 lm=world.xz-vec2(51.,30.);
     if(world.y<.09 && lm.y>10.96){
       float cover=(1.-smoothstep(3.,3.5,abs(lm.x-.66)))*(1.-smoothstep(11.6,12.31,lm.y));
       ink*=mix(vec3(1.),vec3(.39,.48,.61),cover)*(.6+.4*smoothstep(11.,11.44,lm.y));
     }
     if(style==11.){
       vec2 stone=p*vec2(.86,2.61);
       stone.x+=.5*mod(floor(stone.y),2.);
       float tone=fract(sin(dot(floor(stone),vec2(7.18,26.3)))*31.);
       float groove=panelLine(stone);
       ink*=mix(.68,1.15,tone)*(1.-groove*.63);
       heightField-=.006*groove;
     }
     if(style==12.)ink*=.57+.31*smoothstep(.10,.21,fract(p.x*18.));
     // Local ambient occlusion and solar masks in architectural metres.
     if(world.z>=40.98 && world.z<41.55 && world.y<17.){
       float course=mod(world.y-.045,3.391);
       float fascia=1.-smoothstep(.05,.6,3.39-course);
       float entry=1.-smoothstep(3.26,3.94,abs(lm.x-.72));
       float awning=entry*(1.-smoothstep(3.18,3.42,world.y))*
          smoothstep(.01,.34,world.y+.42);
       float bay=1.-smoothstep(2.85,3.36,abs(abs(lm.x)-7.2));
       float reveal=bay*smoothstep(1.45,2.25,course)*(1.-smoothstep(2.41,2.56,course));
       ink*=mix(vec3(1.),vec3(.38,.48,.59),max(max(fascia*.72,awning),reveal));
       ink*=mix(.54,1.,smoothstep(.0,.66,world.y));
     }
     if(world.y<3.36 && world.z<40.98 && style!=4.){
       float edge=min(13.43-abs(lm.x),10.93-abs(lm.y));
       float yf=world.y-.045;
       if(style==8.){
         // Brass meridian below the suspended planetarium.
         float strip=abs(lm.x+1.10);
         float field=1.-smoothstep(3.04,3.06,strip);
         vec3 slate=vec3(.028,.064,.076)*(.54+1.5*micro);
         slate*=1.-.33*panelLine(lm*vec2(.82,.65));
         ink=mix(ink,slate,field);
         ink=mix(ink,vec3(.64,.41,.18),1.-smoothstep(.011,.031,abs(strip-2.93)));
         vec2 dial=lm-vec2(-1.1,.43);
         float radius=length(dial);
         float aa=clamp(fwidth(radius),.004,.11);
         if(radius<2.68){
           float arc=atan(dial.y,dial.x+.00001)*5.729578;
           float notch=abs(fract(arc+.5)-.5)*radius*.174533;
           float rings=min(abs(radius-2.59),min(abs(radius-2.29),abs(radius-.84)));
           float line=min(rings,min(abs(dial.x),abs(dial.y)));
           if(radius>2.36 && radius<2.56)line=min(line,notch);
           float brass=1.-smoothstep(.007,.018+aa,line);
           vec3 stone=mix(vec3(.041,.089,.093),vec3(.12,.18,.16),micro);
           ink=mix(stone,vec3(.67,.448,.19),brass)*(.76+.36*micro);
         }
         vec2 rug=(lm-vec2(7.56,1.34))/vec2(2.77,1.62);
         float m=max(abs(rug.x),abs(rug.y));
         if(m<1.){
           float hair=sin(world.x*180.)*sin(world.z*194.);
           ink=mix(vec3(.092,.185,.19),vec3(.43,.31,.17),1.-smoothstep(.003,.017,abs(m-.944)));
           ink*=(.67+micro*.76+.042*hair)*smoothstep(.0,.6,m);
         }
         // Contact below the desk, dividing panel and stair base.
         vec2 outside=max(abs(lm-vec2(7.56,1.34))-vec2(1.6,.46),vec2(0.));
         float distanceToSupport=min(length(outside),length(max(abs(lm-vec2(4.32,-1.8))-vec2(.12,1.8),vec2(0.))));
         distanceToSupport=min(distanceToSupport,length(max(abs(lm-vec2(-10.9,0.))-vec2(1.08,3.),vec2(0.))));
         ink*=.29+.71*smoothstep(.0,.46,distanceToSupport);
         // Shape reflected daylight outside the rear door and on the window side.
         float spill=exp(-.23*length((lm-vec2(0.,-10.))*vec2(1.7,1.)));
         ink+=vec3(.30,.24,.16)*spill;
         ink*=.41+.59*smoothstep(.0,.64,edge);
       }else if(edge<.55 && world.y>.12){
         ink*=.5+.5*smoothstep(0.,.52,min(yf,3.25-yf));
         ink+=vec3(.27,.17,.07)*exp(-3.*abs(world.y-2.56))*smoothstep(1.,2.,abs(lm.x))*(1.-smoothstep(3.74,4.52,abs(lm.x)));
       }
     }
   }
   if(labPos.w>.5 && style!=4.){
     vec3 pos=labPos.xyz;
     vec2 plane=(pos.xz+pos.y*vec2(25.,-16.)/36.-vec2(35.,14.))/36.;
     vec2 pixel=1./vec2(textureSize(sunDepth,0));
     float direct=0.;
     for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
       float depth=texture2D(sunDepth,plane+vec2(float(i),float(j))*pixel).r*15.9375;
       direct+=smoothstep(.065,.21,depth-pos.y)/9.;
     }
     float indoors=step(abs(pos.x-51.),13.48)*step(abs(pos.z-30.),10.96);
     if(max(abs(plane.x-.5),abs(plane.y-.5))>.5)direct=0.;
     vec3 shade=mix(vec3(.29,.38,.5),vec3(.83,.89,.95),indoors);
     if(style==8. && pos.y<.1){
       // Window light on the interior floor with softened jamb and mullion shadows.
       float l=41.-pos.z;
       float sx=pos.x-1.5625*l;
       float span=abs(abs(sx-51.)-7.38);
       float gate=(1.-smoothstep(2.17,2.4,span))*smoothstep(.32,.5,l)*(1.-smoothstep(1.,1.26,l));
       gate*=smoothstep(.01,.095,abs(span-1.22));
       gate=max(gate,(1.-smoothstep(1.18,1.3,abs(sx-51.)))*(1.-smoothstep(.89,1.13,l)));
       ink+=vec3(.88,.74,.49)*gate;
       ink*=.65+.46*smoothstep(.0,3.,abs(pos.z-30.)*.41);
     }
     if(style==6.||style==11.||style==1.){
       ink*=clamp(.45+1.64*micro,.48,1.37);
       heightField+=.005*(micro-.5);
     }
     if(style==5.)ink*=vec3(.81,.81,.79);
     ink*=mix(vec3(1.18,1.1,1.),shade,direct);
   }
   diffuseColor.rgb=ink;
  `,
    );
    // Surface gradients in view space, with separate untreated metal trim.
    s.fragmentShader=s.fragmentShader
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp((style==7.?.38:style==8.?.56:style==5.?.68:.88)+.24*(micro-.4),.25,.98);
      `)
      .replace('#include <metalnessmap_fragment>', `
        #include <metalnessmap_fragment>
        if(style==7.)metalnessFactor=.66;
      `)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 rx=cross(dy,normal),ry=cross(normal,dx);
        float detS=dot(dx,rx);
        vec3 relief=(rx*dFdx(heightField)+ry*dFdy(heightField))*sign(detS)/max(abs(detS),1.e-8);
        normal=normalize(normal-relief/(1.+length(relief)*2.8));
      `);
  };
}

export function campus(root, tier) {
  const fast = tier === 'fast',
    panels = [],
    windows = [],
    pitched = [],
    details = [];
  const labels = [
    'ЛАБОРАТОРИЯ   /   01',
    'ДОМ ДОЛИНЫ',
    'ЦЕНТР ДАННЫХ',
    'ИНСТИТУТ',
    'РЕЦЕПЦИЯ',
    'СПЕКТР    01',
    'АРХИВ   /   B',
    'КВАРТИРА',
    'ОБСЕРВАТОРИЯ', 'Эмблема', 'Долина', 'Орбиты', 'Фазы',
  ];
  function detail(b, add) {
    const { x, z, width: w, depth: d, type, levels: L } = b,
      town = type.startsWith('town'),
      lab = x === 51,
      publicHall = type === 'annex' || type === 'office2';
    const frame = town ? '#584439' : '#26383d',
      cap = '#d2cdbf',
      oak = '#a37550',
      dark = '#20292b',
      top = L.at(-1);
    const info = lab ? 0 : town ? 1 : publicHall ? 3 : 2;
    const near = [];
    function local(...args) {
      near.push(args);
    }
    const entry = z + d / 2;
    const steel = '#667176';
    if (type !== 'annex') {
      const signWidth = town ? 3.25 : 5.4;
      add(x, 2.96, entry + 0.23, signWidth + 0.15, 0.77, 0.48, frame);
      panels.push([x, 2.96, entry + 0.48, signWidth, 0.71, info, 0]);
      for (const k of [-1, 1]) {
        add(x + k * 1.65, 1.22, entry + 0.035, 0.3, 2.44, 0.34, oak, 5);
        local(x + k * 1.65, 1.63, entry + 0.221, 0.09, 0.59, 0.04, '#fff4c8');
        // Stone base; the open threshold stays at its original height.
        add(x + k * (w * 0.25 + 0.72), 0.28, entry + 0.04, w / 2 - 1.45, 0.55, 0.12, '#555851');
        add(x + k * (w * 0.5 + 0.04), 0.28, z, 0.12, 0.55, d, '#555851');
      }
      add(x, 0.017, entry + 1.56, w + 1.2, 0.035, 3.05, '#a6a192', 6);
      add(x, 0.04, entry + 3.11, w + 1.2, 0.075, 0.14, '#c5c3b9');
      const path = z > 140 ? 5 : z > 0 ? Math.min(8, Math.max(5, (z < 80 ? 58 : 147) - entry)) : 5;
      add(x, 0.014, entry + 3.25 + path / 2, 2.78, 0.026, path, '#a7a292', 6);
      for (const k of [-1, 1]) add(x + 1.46 * k, 0.025, entry + 3.25 + path / 2, 0.14, 0.05, path, cap);
    }
    // Over the solid central bay, a stepped lantern with a bronzed timber screen.
    // Leave both thresholds and all window rectangles clear.
    if (!town && type !== 'annex') {
      const width = Math.min(5.8, w * .18);
      const y = 3.41, h = top - y + (lab ? 1.27 : .38);
      add(x, y + h / 2, entry + .38, width, h, .47, dark);
      add(x, y + h / 2, entry + .63, width - .22, h, .06, lab ? '#bb8051' : '#577271', 5);
      for (const k of [-1, 1])
        add(x + k * (width / 2 - .1), y + h / 2, entry + .63, .24, h, .54, frame);
      add(x, top + (lab ? 1.29 : .41), entry + .3, width + .37, .15, 1.56, frame);
      if (lab) {
        add(x,6.43,entry+.69,width-.27,5.92,.042,'#173137',7);
        for(let j=-14;j<=14;j++)add(x+.15*j,6.43,entry+.727,.057,5.89,.039,'#304948',7);
        add(x, 3.41, entry + 1.07, 7.5, .18, 2.4, frame);
        for (let j = -3; j <= 3; j++)
          local(x + j, 3.3, entry + 1.41, .15, .05, 1.38, '#f9cd88');
        arcade(add,x,entry,fast);
        rotunda(root,b,tier);
        exhibit(root,b,add,local,panels,fast);
        // Shadow line and recessed entry. Keep the clear door at 2.50 m.
        for(const k of [-1,1]){
          add(x+k*2.27,1.51,entry+.18,.83,2.96,.37,'#45494a',1);
          for(let j=0;j<5;j++)local(x+k*(1.93+.16*j),1.26,entry+.42,.062,2.50,.14,'#916c4b');
          add(x+k*2.24,1.58,entry+.527,.084,1.54,.036,'#ffdfa3',4);
          add(x+k*2.29,1.67,entry-.34,.91,3.15,.17,'#565854',5);
        }
        add(x,3.55,entry+2.26,7.55,.32,.18,steel,7);
        // Broad projecting roof plates and a recessed fascia above the top floor.
        add(x,top+.49,z,w+1.47,.21,d+1.46,'#474f50',7);
        add(x,top+.64,z,w+1.54,.1,d+1.5,'#c7c4b7');
        for(const k of [-1,1]){
          add(x+k*(w/2+.12),top/2,z,.36,top,3.61,'#775940',5);
        }
      }
    }
    if (publicHall) {
      // Narrow brick piers on the solid central strips. No supports through the lobby.
      const start=L[1];
      for(const k of [-1,1]){
        for(let j=-1;j<=1;j++)
          add(x+2.14*j,(top+start)/2,z+k*(d/2+.215),.72,top-start,.41,'#926750',2);
        add(x+k*(w/2+.12),(top+start)/2,z,.33,top-start,2.64,'#795b4a',2);
        add(x,top+.52,z+k*(d/2+.18),w+1.4,.44,1.39,'#697676',7);
      }
      for(let j=-1;j<=1;j++){
        add(x+j*w*.23,top+1.1,z-d*.17,w*.18,1.9,d*.34,'#515f62',7);
        add(x+j*w*.23,top+2.1,z-d*.17,w*.19,.22,d*.36,'#aca799');
      }
    }
    if (town) {
      const trim=type==='town3'?'#384f4b':'#674835';
      for(const k of [-1,1]){
        add(x+k*(w*.5+.04),top-.18,z,.79,.26,d+.82,trim,5);
        add(x+k*(w*.5-.31),top*.5,entry+.23,.09,top,.105,steel,7);
        add(x+k*(w*.5-.31),top-.11,entry+.24,.19,.22,.24,steel,7);
        if(type==='town2')add(x+k*(w/2-.63),top*.5,entry+.1,.38,top,.22,trim,5);
      }
      // Gable and eaves, centred on the existing roof.
      pitched.push([x, top, z, w, d, Math.min(2.45, w * 0.14), type === 'town2' ? '#56483d' : '#374246']);
    } else {
      add(x, top + 0.16, z, w + 0.43, 0.32, d + 0.43, frame);
      add(x, top + 0.34, z, w + 0.6, 0.08, d + 0.6, cap);
      // Shallow fins shade the opaque piers, never the clear window centres.
      for (const k of [-1, 1]) {
        const n = lab ? 7 : 4;
        for (let j = 0; j < n; j++)
          add(
            x + k * (w / 2 - 0.28 - j * 0.245),
            top * 0.5,
            entry + 0.09,
            0.115,
            top,
            0.49,
            lab ? oak : frame,
            5,
          );
      }
    }
    for (const o of b.parts) {
      const { x: u, z: v, width: W, depth: D, height: H, baseY: y } = o;
      if (o.role === 'sill') {
        const front = W > D,
          dir = Math.sign(front ? v - z : u - x);
        const span = front ? W : D,
          high = Math.min(2.45, L[L.indexOf(y) + 1] - y - 0.39) - H;
        const py = y + H + high / 2;
        windows.push([u, py, v, front, dir, span, high, town]);
        // Perimeter reveals in the same instance batches as the masonry.
        const bay = (offset, level, out, width, height, depth, color, kind = 0, nearby = false) =>
          (nearby ? local : add)(u + (front ? offset : out*dir), level, v + (front ? out*dir : offset),
            front ? width : depth, height, front ? depth : width, color, kind);
        const upper = y > 1, left = front ? u < x : v < z;
        const timber = town ? upper : lab ? left === front : publicHall ? !upper : !left;
        const hue = town ? '#9f6948' : lab ? '#ae794e' : '#917960';
        const skin = timber ? hue : town ? '#774939' : '#344b50';
        if(lab && upper && left){
          for(const sign of [-1,1])
            bay(sign*(span/2+.75),y+1.69,.26,.83,3.38,.46,'#777b76',1);
        }
        const reach = town ? .28 : publicHall ? .52 : .72;
        bay(0, y + H/2, .216, span + .57, H - .02, .15, skin, timber ? 5 : 2);
        bay(0, y + H - .047, .36, span + .72, .086, .59, frame);
        if ((upper || !front || town) && !(town && front && !fast))
          for (const k of [-1, 1])
            bay(k*(span/2 + .18), py, .14 + reach/2, .27, high + .15, reach, timber ? frame : cap);
        if(town && front && upper && dir>0 && type!=='town3'){
          // Juliet railing below the actual sill.
          bay(0,y+.07,.39,span+.88,.14,.74,frame);
          bay(0,y+.77,.72,span+.76,.074,.078,frame);
          for(let j=-2;j<=2;j++)bay(j*(span+.7)/4,y+.42,.72,.053,.69,.059,frame);
        }
        const rim = py + high/2;
        bay(0, rim + .11, reach/2, span + .85, .22, reach + .46, skin);
        // Interior joinery and warm cove below the window. All inset within the wall margin.
        if (!fast) {
          bay(0, y + H*.46, -.17, span + .22, H*.89, .12, town ? oak : '#3d5255', 5);
          bay(0, y + H - .073, -.24, span + .32, .066, .19, '#996947', 0, true);
          bay(0, rim + .16, -.21, span + .49, .26, .17, '#42362e', 0, true);
        }
        if (town && front && !fast)
          for (const k of [-1, 1])
            add(u + k * (span / 2 + 0.32), py, v + dir * 0.22, 0.42, high, 0.09, frame, 5);
      }
      if (o.role === 'desk') {
        add(u, y + .36, v + D/2+.016, W-.09, .65, .03, dark, 5);
        add(u, y + .58, v + D/2+.04, W-.12, .021, .018, '#ffcb77', 4);
        local(u, y + .33, v + D/2+.045, W*.45, .46, .037, '#36565b');
        panels.push([u, y + .34, v + D/2+.068, W*.42, .27, town ? 1 : info, 0]);
        if(!fast && !town) {
          for(const k of [-1,1]){
            local(u+k*W*.485,y+.34,v,.071,.67,D+.02,'#26393b');
            local(u+k*.31,y+H+.064,v+.17,.34,.12,.19,'#303934');
            local(u+k*.31,y+H+.132,v+.17,.32,.014,.18,'#e6ddc7');
          }
        }
        // No new floor footprint: equipment lives on the existing work surface.
        for (const k of [-1, 1]) {
          const a = u + k * W * 0.26;
          if (town) {
            local(a, y + H + 0.046, v, 0.32, 0.09, 0.29, k > 0 ? '#998158' : '#4d6353');
            local(a, y + H + 0.109, v, 0.27, 0.045, 0.25, '#d9c7a7');
          } else {
            local(a, y + H + 0.14, v, 0.075, 0.26, 0.08, frame);
            local(a, y + H + 0.47, v, 0.75, 0.46, 0.077, dark);
            local(a, y + H + 0.47, v + 0.043, 0.687, 0.39, 0.013, lab ? '#32808b' : '#455467');
            local(a, y + H + 0.025, v + 0.32, 0.55, 0.045, 0.17, frame);
            panels.push([a, y + H + .47, v + .053, .682, .38, 5, 0]);
          }
        }
      }
      if (o.role === 'seat') {
        local(u, y + H + 0.26, v - 0.23, 0.55, 0.52, 0.087, town ? '#926842' : '#303d40');
        local(u, y + H + 0.02, v, 0.58, 0.07, 0.52, '#52655f');
      }
      if (o.role === 'divider') {
        add(u - .104, y + H/2, v, .036, H, D, '#654b37', 5);
        add(u - .145, y + 1.63, v, .065, 1.74, 3.26, dark);
        panels.push([u - .18, y + 1.63, v, 3.08, 1.58, 10, -Math.PI / 2]);
        add(u - .152, y + .65, v, .12, .065, 3.58, frame);
        add(u - .174, y + 2.51, v, .15, .037, 3.28, '#ffde9b', 4);
        for (const k of [-1, 1]) local(u - .17, y + 1.62 + k * .826, v, 0.05, 0.08, 3.14, oak);
      }
      if (o.role === 'cabinet') {
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 8; i++)
            local(
              u - W / 2 - 0.021,
              y + 0.22 + j * 0.5,
              v - 0.96 + i * 0.27,
              0.052,
              0.37,
              0.231,
              [oak, '#ece1c8', '#475955', '#b1a99b'][(i * 7 + j) % 4],
            );
      }
    }
    for (let i = 0; i < L.length - 1; i++) {
      if (i === 0 && type === 'annex') continue;
      const y = L[i],
        ceiling = L[i + 1];
      // A suspended lighting track over the existing work tables.
      if (!town && !fast) {
        const cx = x + w * .25;
        const level = ceiling - Math.min(.68, (ceiling-y)*.18);
        add(cx, level, z+1.34, 3.68, .13, .31, frame);
        add(cx, level-.074, z+1.34, 3.57, .025, .27, '#ffe5ae', 4);
        for (const k of [-1,1])
          local(cx+k*1.24, (level+ceiling)/2, z+1.34, .029, ceiling-level, .029, frame);
      }
      if(!fast && !town && !(lab && i===0)){
        // Timber acoustic slats, light rails and exposed returns follow the existing slab.
        for(const k of [-1,1]){
          const u=x+k*w*.27;
          if(k<0 && u-w*.12 < b.sx+1.08)continue;
          local(u,ceiling-.205,z,w*.24,.07,d*.81,'#443d32');
          for(let j=-5;j<=5;j++)
            local(u+j*w*.021,ceiling-.27,z,.119,.096,d*.81,j%3?'#654d3e':'#755c49');
          for(const sign of [-1,1]){
            local(u,ceiling-.329,z+sign*d*.27,w*.237,.065,.205,'#373a38');
            local(u,ceiling-.37,z+sign*d*.27,w*.22,.022,.143,'#fff5cc');
          }
        }
        // Recessed wall directory beside, rather than inside, the existing cabinet.
        const a=x+w*.5-.3;
        local(a,y+1.56,z+1.19,.044,1.56,1.66,'#2c4145');
        for(let j=0;j<5;j++){
          local(a-.035,y+.94+j*.28,z+1.19,.026,.019,1.47,'#bf996a');
          local(a-.034,y+1.07+j*.28,z+.69,.024,.129,.22,'#e0d2ab');
          local(a-.035,y+1.07+j*.28,z+1.29,.023,.039,.77,'#a9b7ad');
        }
      }
      // Graphic ribbon set flush with the stair core, with repeated vertical timber battens.
      for (let j = 0; j < 8; j++)
        local(b.sx + 1.101, y + 1.38, z - 2.7 + 0.13 * j, 0.052, 2.66, 0.076, oak);
      for (const k of [-1, 1]) {
        const h = ceiling - y;
        if (!town) {
          if(lab && i===0)continue;
          if (i > 0)
            for (let r = 0; r < 2; r++)
              add(x + k * 0.5, y + h / 2, z + (r % 2 ? 1 : -1) * (d / 2 + 0.05), 0.09, h, 0.17, frame);
          // Acoustic ceiling rafts over the circulation area.
          local(x + k * 2.5, ceiling - 0.225, z, 0.91, 0.11, d * 0.68, '#554b40');
          for (let j = -1; j <= 1; j++)
            local(x + k * 2.5, ceiling - 0.294, z + j * d * 0.225, 0.13, 0.028, d * 0.19, '#fff1ba');
        } else {
          local(x + k * 1.18, y + 0.011, z, 0.085, 0.018, d * 0.51, '#b59570');
        }
      }
      if (town) {
        add(x, y + 0.008, z, 2.3, 0.012, d * 0.51, '#76544a');
        panels.push([x, y + 1.57, z - d / 2 + 0.15, 1.41, 1.16, 7, 0]);
        if (!i) panels.pop();
      }
    }
    if (!fast) details.push([x, z, near]);
  }
  function finish() {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = labels.length * 144 + 288;
    const g = cv.getContext('2d');
    for (let i = 0; i < labels.length; i++) {
      g.save();
      g.translate(0, i * 144 + (i>9 ? 288 : 0));
      if(i===9)g.scale(1,3);
      g.fillStyle = '#213238';
      g.fillRect(0, 0, 1024, 144);
      g.strokeStyle = '#c6a476';
      g.lineWidth = 6;
      for (const a of [-0.66, 0.66]) {
        g.beginPath();
        g.ellipse(86, 72, 60, 24, a, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = '#ffdaa4';
      g.beginPath();
      g.arc(86, 72, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f3e7cf';
      g.font = 'bold 58px sans-serif';
      g.fillText(labels[i], 188, 92, 810);
      if (i === 5 || i === 7) {
        g.fillStyle = '#182d34';
        g.fillRect(0, 0, 1024, 144);
        g.strokeStyle = '#b99f75';
        g.lineWidth = 2;
        for (let j = 0; j < 17; j++) {
          g.beginPath();
          g.arc(235, 73, 8 + j * 12, 0.23 * j, Math.PI * 1.66 + 0.23 * j);
          g.stroke();
        }
        g.fillStyle = '#f8e9bf';
        g.font = 'bold 35px sans-serif';
        g.fillText(i === 5 ? 'СПЕКТР   01' : 'АЛЬПЫ', 515, 58);
        g.strokeStyle = '#65c6b9';
        g.beginPath();
        for (let j = 0; j < 428; j++)
          g.lineTo(510 + j, 106 - 22 * Math.sin(0.13 * j) * Math.cos(0.019 * j));
        g.stroke();
      }
      if (i === 9 || i === 10) {
        // Original panoramic relief print and orbit insignia in the existing sign atlas.
        const sky = g.createLinearGradient(0,0,0,144);
        sky.addColorStop(0, '#1a3d49');
        sky.addColorStop(.62, '#e5ac73');
        sky.addColorStop(1, '#fcdb97');
        g.fillStyle=sky;
        g.fillRect(0,0,1024,144);
        g.save();
        g.scale(i===9 ? 9 : 3.6, 1);
        const cx=i===9 ? 56 : 193;
        g.fillStyle='#ffe6a4';
        g.beginPath();g.arc(cx,54,16,0,Math.PI*2);g.fill();
        g.strokeStyle='#ffe4a4';g.lineWidth=.85;
        for (const r of [27,34,45]) {
          g.beginPath();g.arc(cx,54,r,0,Math.PI*2);g.stroke();
        }
        g.restore();
        for (let j=0;j<5;j++) {
          g.fillStyle=['#987968','#775658','#435961','#233c43','#112c30'][j];
          g.beginPath();g.moveTo(0,144);
          for(let t=0;t<=1024;t+=2) {
            const a=t*.012+7*j;
            g.lineTo(t,67+14*j+14*Math.sin(a)+6*Math.sin(3*a)+3*Math.sin(8*a)+1.7*Math.sin(27*a));
          }
          g.lineTo(1024,144);g.fill();
        }
        if(i===10){
          g.fillStyle='#feedc9';g.font='bold 24px sans-serif';
          g.fillText('Д О Л И Н А    /    0 1', 51, 125);
        }
      }
      if(i===9){
        // Enamel astronomical dial instead of a painted exterior billboard.
        g.fillStyle='#223739';g.fillRect(0,0,1024,144);
        g.translate(512,72);g.scale(8.7,1);
        for(const r of [30,46,56]){
          g.strokeStyle='#ba9e70';g.lineWidth=1;g.beginPath();g.arc(0,0,r,0,6.284);g.stroke();
        }
        for(let j=0;j<60;j++){
          g.rotate(Math.PI/30);g.fillStyle='#f7dea8';g.fillRect(-.59,48,1.18,j%5?3:7);
        }
        g.fillRect(-2,-41,4,43);g.rotate(2.14);g.fillRect(-1,0,2,32);
        g.beginPath();g.arc(0,0,5,0,6.284);g.fill();
      }
      if(i>10)printChart(g,i);
      g.restore();
    }
    const paint = new T.CanvasTexture(cv);
    paint.colorSpace = T.SRGBColorSpace;
    paint.anisotropy = 4;
    function batch(name, pts, uv, mat, colors) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      if (uv) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      if (colors) geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      const mesh = new T.Mesh(geo, mat);
      mesh.name = name;
      mesh.userData.noMerge = true;
      mat.userData.owned = true;
      root.add(mesh);
    }
    const quad = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ];
    const sign = [],
      su = [];
    for (const [x, y, z, w, h, id, a] of panels)
      for (const [u, v] of quad) {
        sign.push(x + Math.cos(a) * w * (u - 0.5), y + h * (v - 0.5), z - Math.sin(a) * w * (u - 0.5));
        su.push(u, 1 - (id + (id>9 ? 2 : 0) + (id===9 ? 3 : 1) * (.015 + .97 * (1-v))) / (labels.length+2));
      }
    batch('Навигация', sign, su, new T.MeshBasicMaterial({ map: paint }));
    const glass = [],
      gu = [];
    for (const [x, y, z, front, dir, w, h, town] of windows)
      for (const [u, v] of quad) {
        const dx = (u - 0.5) * w;
        glass.push(x + (front ? dx : 0.094 * dir), y + (v - 0.5) * h, z + (front ? 0.094 * dir : dx));
        gu.push(u, v);
      }
    // Clear middle opening, reflective side leaves. The silhouette remains transparent.
    const view=new T.TextureLoader().load(maps.sky);
    view.colorSpace=T.SRGBColorSpace;
    const frame = new T.ShaderMaterial({
      uniforms:{land:{value:view}},
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `varying vec2 U;varying vec3 P;void main(){U=uv;P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D land;varying vec2 U;varying vec3 P;void main(){
      float a=abs(U.x-.5);if(a<.234&&U.y<.85)discard;
      float rim=min(abs(a-.241)*3.,abs(U.y-.871));
      vec3 ray=normalize(P-cameraPosition);
      float az=ray.x+ray.z;
      float ridge=.063*sin(13.*az)+.034*sin(28.*az)+.014*cos(78.*az);
      float sky=smoothstep(.03,.057,ray.y+ridge+.063*U.y);
      vec3 c=mix(vec3(.025,.067,.075),vec3(.32,.49,.59),sky);
      c*=mix(1.,.29,smoothstep(.63,.99,U.y));
      c+=.20*pow(max(0.,1.-abs(ray.y+ridge-.05)),28.);
      rim=min(rim,abs(a-.418)*3.);
      if(P.x>37. && P.x<65. && P.z>18. && P.z<42.){
        float incidence=abs(abs(P.z-30.)>10.7?ray.z:ray.x);
        float fresnel=pow(1.-incidence,3.);
        c=mix(c,vec3(.13,.24,.31),.42);
        c+=vec3(.37,.44,.48)*fresnel;
        c*=.59+.41*smoothstep(.0,.23,min(U.y,1.-U.y));
        vec3 reflected=ray;
        if(abs(P.z-30.)>10.7)reflected.z*=-1.;else reflected.x*=-1.;
        vec2 env=vec2(.5+atan(reflected.z,reflected.x)/6.283185,.51-asin(reflected.y)/3.14159);
        vec3 photo=texture2D(land,env).rgb;
        c=mix(c,photo*vec3(.51,.71,.81),.84);
        c+=.18*exp(-100.*abs(a-.267));
        c*=.54+.46*smoothstep(.01,.095,min(U.y,1.-U.y));
      }
      float metal=1.-smoothstep(.009,.024,rim);
      gl_FragColor=vec4(mix(c,vec3(.046,.066,.07),metal),.52+.12*sky+.35*metal);
      #include <colorspace_fragment>
    }`,
    });
    batch('Боковые створки', glass, gu, frame);
    const rp = [],
      rc = [];
    for (const [x, y, z, w, d, r, col] of pitched) {
      const tri = (A, B, C, t) => {
        rp.push(...A, ...B, ...C);
        const color = new T.Color(col).multiplyScalar(t);
        for (let i = 0; i < 3; i++) rc.push(...color.toArray());
      };
      for (const k of [-1, 1]) {
        const end = z + k * (d / 2 + 0.05);
        tri([x - w / 2, y, end], [x + w / 2, y, end], [x, y + r, end], 1.3);
        const low = x + k * (w / 2 + 0.43),
          f = z - d / 2 - 0.39,
          b = z + d / 2 + 0.39;
        tri([low, y, f], [low, y, b], [x, y + r, b], 1 - k * 0.33);
        tri([x, y + r, b], [x, y + r, f], [low, y, f], 1 - k * 0.33);
      }
    }
    batch(
      'Скатные кровли',
      rp,
      null,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
      rc,
    );
    const decor = new T.MeshBasicMaterial();
    decor.userData.owned = true;
    for (const [x, z, parts] of details) {
      const lod = new T.LOD(),
        mesh = new T.InstancedMesh(new T.BoxGeometry(), decor, parts.length),
        m = new T.Object3D();
      parts.forEach(([u, y, v, w, h, d, c], i) => {
        m.position.set(u - x, y, v - z);
        m.scale.set(w, h, d);
        m.updateMatrix();
        mesh.setMatrixAt(i, m.matrix);
        mesh.setColorAt(i, new T.Color(c));
      });
      lod.position.set(x, 0, z);
      lod.userData.noMerge = true;
      lod.addLevel(mesh, 0);
      lod.addLevel(new T.Group(), tier === 'detail' ? 90 : 48, 0.12);
      root.add(lod);
    }
  }
  return { detail, finish };
}
