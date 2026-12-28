// Abstract game avatar locomotion. Does not change collision shape or action rules.
export function createLocomotion(){
 let used=0,cooldown=0,held=false,spent=false;
 return {
 reset(){used=cooldown=0;held=spent=false},
 step(dt,wantsRun,moving,crouching){
  dt=Math.max(0,Number(dt)||0);
  wantsRun=!!wantsRun && !crouching;
  if(!wantsRun)spent=false;
  if(held&&(!wantsRun||!moving)&&used>0&&cooldown===0){cooldown=5;used=0}
  held=wantsRun&&moving;
  let left=dt,runTime=0;
  if(cooldown>0){const t=Math.min(cooldown,left); cooldown=Math.max(0,cooldown-t);left-=t}
  if(held&&!spent&&cooldown===0&&left>0){
    runTime=Math.min(5-used,left);used+=runTime;left-=runTime;
    if(used>=5-1e-8){used=0;cooldown=Math.max(0,5-left);spent=true}
  }
  return {multiplier:dt?1+runTime/dt:1,crouch:!!crouching,running:runTime>0,remaining:Math.max(0,5-used),cooldown};
 }
 };
}
