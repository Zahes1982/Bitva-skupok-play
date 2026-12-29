// Neutral architectural preview: coordinates in metres, position refers to feet.
// This module is independent of the client, networking, controls and game events.
// The supplied world owns movement/support; there is no duplicate wall geometry.
export function createWalkAdapter(world,{min=-250,max=250,radius=.34,step=1/120,maxFrame=.25,maxSpeed=7}={}){
 if(typeof world?.move!=='function'||typeof world?.support!=='function')throw new TypeError('world move/support required')
 if(![min,max,radius,step,maxFrame,maxSpeed].every(Number.isFinite)||min>=max||radius<=0||step<=0||maxFrame<step||maxSpeed<=0||min+radius>=max-radius)throw new RangeError('invalid options')
 const clamp=v=>Math.max(min+radius,Math.min(max-radius,v))
 const finite=p=>[p.x,p.y,p.z].every(Number.isFinite)
 let pos=null,previous=null,carry=0
 function reset({x,z,y}){
   if(![x,z,y].every(Number.isFinite))throw new TypeError('finite feet required')
   const q={x:clamp(x),z:clamp(z),y}
   q.y=world.support(q.x,q.z,q.y)
   if(!finite(q))throw new Error('invalid support')
   pos=q;previous={...q};carry=0
   return {...pos}
 }
 function advance(dt,vx,vz){
   if(!pos)throw new Error('reset first')
   if(![dt,vx,vz].every(Number.isFinite)||dt<0)throw new TypeError('finite nonnegative time and velocity required')
   const speed=Math.hypot(vx,vz), s=speed>maxSpeed?maxSpeed/speed:1
   vx*=s;vz*=s
   carry+=Math.min(dt,maxFrame)
   const steps=Math.floor((carry+1e-10)/step)
   carry-=steps*step
   if(carry<0)carry=0
   for(let i=0;i<steps;i++){
     previous={...pos}
     const next={...pos}
     const dx=clamp(next.x+vx*step)-next.x,dz=clamp(next.z+vz*step)-next.z
     world.move(next,dx,dz)
     if(!finite(next)||next.x<min+radius-1e-8||next.x>max-radius+1e-8||next.z<min+radius-1e-8||next.z>max-radius+1e-8)throw new Error('invalid movement result')
     pos=next
   }
   return {...pos}
 }
 return Object.freeze({reset,advance,position:()=>pos&&({...pos}),visualFeet:()=>pos&&({...pos}),previousFeet:()=>previous&&({...previous})})
}
