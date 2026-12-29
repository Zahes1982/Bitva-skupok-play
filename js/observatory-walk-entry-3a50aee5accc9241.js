// Isolated architectural path for the existing neutral Walk control.
// No change to battle client, its scene, storage, networking or other worlds.
function isObservatoryWalkEntry(event) {
  if (!(event.target instanceof Element) || !event.target.closest('#walk')) return false;
  if(navigator.onLine===false)return false;
  const debug=window.__yastrixDebug;
  const tabs=document.getElementById('arenaTabs');
  const app=document.getElementById('app');
  const exit=document.getElementById('previewExit');
  return debug?.world==='sniper' && !!tabs && !tabs.hidden &&
    !!tabs.querySelector('[data-arena=sniper].selected') && !!app &&
    !app.classList.contains('walking') && !!exit && exit.hidden;
}
// Capture before the existing walking handler, but ONLY at the pre-round Observatory menu.
// Return before the normal handler for all other targets/worlds.
window.addEventListener('click',event=>{
  if(!isObservatoryWalkEntry(event))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const url=new URL('./architecture-v9-r1/index.html',location.href);
  url.searchParams.set('entry','walk');
  const tier=document.getElementById('graphicsModeSelect')?.value;
  if(['auto','fast','detail'].includes(tier))url.searchParams.set('tier',tier);
  location.assign(url.href);
},{capture:true});
