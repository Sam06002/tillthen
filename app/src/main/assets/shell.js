'use strict';
const preferences=(()=>{
  const key='tillthen.preferences.v1';
  const themes=['system','light','dark'];
  const systemTheme=matchMedia('(prefers-color-scheme: dark)');
  const systemMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const root=document.documentElement;
  let state={appearance:'system',reducedMotion:false};
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'{}');
    if(themes.includes(saved?.appearance))state.appearance=saved.appearance;
    state.reducedMotion=saved?.reducedMotion===true;
  }catch{/* A preference failure must never prevent opening a budget. */}
  const listen=(query,callback)=>query.addEventListener?query.addEventListener('change',callback):query.addListener(callback);
  function apply(){
    root.dataset.theme=state.appearance==='system'?(systemTheme.matches?'dark':'light'):state.appearance;
    root.dataset.reducedMotion=String(state.reducedMotion||systemMotion.matches);
    document.dispatchEvent(new Event('till-preferences'));
  }
  listen(systemTheme,apply);listen(systemMotion,apply);
  apply();
  function update(patch){
    const next={...state,...patch};
    try{localStorage.setItem(key,JSON.stringify(next));}catch{return false;}
    state=next;apply();return true;
  }
  return {get:()=>({...state}),update,reduced:()=>root.dataset.reducedMotion==='true'};
})();
(()=>{
  const settings=document.querySelector('#preferences-dialog');
  const appearance=document.querySelector('#pref-appearance');
  const reduced=document.querySelector('#pref-motion');
  const notice=document.querySelector('#pref-notice');
  const show=document.querySelector('#settings-open');
  show.addEventListener('click',()=>{
    const state=preferences.get();
    appearance.value=state.appearance;reduced.checked=state.reducedMotion;notice.textContent='';
    settings.showModal();
  });
  function update(){
    if(preferences.update({appearance:appearance.value,reducedMotion:reduced.checked}))notice.textContent='';
    else{
      const saved=preferences.get();appearance.value=saved.appearance;reduced.checked=saved.reducedMotion;
      notice.textContent='Could not save this preference on your device.';
    }
  }
  appearance.addEventListener('change',update);reduced.addEventListener('change',update);
  document.querySelector('#preferences-close').onclick=()=>settings.close();
  for(const sheet of [document.querySelector('#sheet'),document.querySelector('#backup-dialog'),settings]){
    const handle=document.createElement('button');
    handle.type='button';handle.className='bottom-handle';handle.setAttribute('aria-label','Close sheet');
    handle.addEventListener('click',event=>{if(!dragged||event.detail===0)sheet.close();});
    sheet.prepend(handle);
    let origin=null,dragged=false;
    handle.addEventListener('pointerdown',event=>{
      if(event.pointerType==='mouse'||!event.isPrimary)return;
      dragged=false;origin=event.clientY;handle.setPointerCapture(event.pointerId);
    });
    handle.addEventListener('pointermove',event=>{
      if(origin===null)return;
      const delta=Math.max(0,event.clientY-origin);
      if(delta>10)dragged=true;
      if(!preferences.reduced())sheet.style.translate='0 '+Math.min(delta,130)+'px';
    });
    const finish=(event,cancel=false)=>{
      if(origin===null)return;
      const close=!cancel&&event.clientY-origin>=70;
      origin=null;sheet.style.removeProperty('translate');
      if(close){dragged=true;sheet.close();}
    };
    handle.addEventListener('pointerup',event=>finish(event));
    handle.addEventListener('pointercancel',event=>finish(event,true));
    handle.addEventListener('lostpointercapture',event=>finish(event,true));
    sheet.addEventListener('close',()=>{origin=null;dragged=false;sheet.style.removeProperty('translate');});
  }
})();
