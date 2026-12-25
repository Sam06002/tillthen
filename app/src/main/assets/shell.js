'use strict';
const preferences=(()=>{
  const key='tillthen.preferences.v1';
  const accents=['pine','tide','iris','clay'];
  const themes=['system','light','dark'];
  const systemTheme=matchMedia('(prefers-color-scheme: dark)');
  const systemMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const root=document.documentElement;
  let nativeDark=null;
  let state={appearance:'system',reducedMotion:false,currency:'symbol',accent:'pine',artwork:true};
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'{}');
    if(themes.includes(saved?.appearance))state.appearance=saved.appearance;
    if(accents.includes(saved?.accent))state.accent=saved.accent;
    state.artwork=saved?.artwork!==false;
    state.reducedMotion=saved?.reducedMotion===true;
    if(saved?.currency==='code')state.currency='code';
  }catch{/* A preference failure must never prevent opening a budget. */}
  const listen=(query,callback)=>query.addEventListener?query.addEventListener('change',callback):query.addListener(callback);
  function apply(){
    root.dataset.accent=state.accent;
    root.dataset.artwork=String(state.artwork);
    root.dataset.theme=state.appearance==='system'?((nativeDark??systemTheme.matches)?'dark':'light'):state.appearance;
    root.dataset.reducedMotion=String(state.reducedMotion||systemMotion.matches);
    document.dispatchEvent(new Event('till-preferences'));
  }
  window.tillSystemTheme=dark=>{nativeDark=dark===true;apply();};
  listen(systemTheme,apply);listen(systemMotion,apply);
  apply();
  function update(patch){
    const next={...state,...patch};
    try{localStorage.setItem(key,JSON.stringify(next));}catch{return false;}
    state=next;apply();return true;
  }
  return {get:()=>({...state}),update,systemReduced:()=>systemMotion.matches,reduced:()=>root.dataset.reducedMotion==='true'};
})();
(()=>{
  const settings=document.querySelector('#preferences-dialog');
  const modes=settings.querySelectorAll('[data-mode]');
  const accents=settings.querySelectorAll('[data-accent]');
  const art=settings.querySelector('#pref-art');
  const currency=document.querySelector('#pref-currency');
  const reduced=document.querySelector('#pref-motion');
  const notice=document.querySelector('#pref-notice');
  const show=document.querySelector('#settings-open');
  function syncControls(){
    const state=preferences.get();
    for(const b of modes)b.setAttribute('aria-pressed',String(state.appearance===b.dataset.mode));
    for(const b of accents){
      const selected=state.accent===b.dataset.accent;
      b.setAttribute('aria-pressed',String(selected));
      if(selected)settings.querySelector('#accent-name').textContent=b.getAttribute('aria-label');
    }
    currency.value=state.currency;
    art.checked=state.artwork;
    reduced.disabled=preferences.systemReduced();
    reduced.checked=preferences.reduced();
    settings.querySelector('#motion-state').textContent=reduced.disabled?'Enabled by your device':'Skip transitions and animations';
  }
  document.addEventListener('till-preferences',syncControls);
  syncControls();
  show.addEventListener('click',()=>{
    syncControls();notice.textContent='';
    refreshBackupLabel();
    document.querySelector('#vault-export').hidden=!cycles.length&&!storageIssue;
    settings.showModal();
    settings.scrollTop=0;
  });
  function update(patch){
    if(preferences.update(patch)){
      notice.textContent='';
      if('currency' in patch)render();
    }else{
      syncControls();
      notice.textContent='Could not save this preference on your device.';
      notice.scrollIntoView({block:'nearest'});
    }
  }
  for(const b of modes)b.onclick=()=>update({appearance:b.dataset.mode});
  for(const b of accents)b.onclick=()=>update({accent:b.dataset.accent});
  art.onchange=()=>update({artwork:art.checked});
  currency.onchange=()=>update({currency:currency.value});
  reduced.onchange=()=>update({reducedMotion:reduced.checked});
  document.querySelector('#preferences-close').onclick=()=>settings.close();
  for(const [id,destination] of [['vault-export','export-budget'],['vault-restore','import-budget'],['vault-intro','replay-intro']]){
    document.getElementById(id).onclick=()=>{settings.close();document.getElementById(destination).click();};
  }
  document.getElementById('vault-sample').onclick=()=>{
    if(storageIssue){notice.textContent='Restore or recover your budget before opening a sample.';return;}
    settings.close();showSample();
  };
  document.getElementById('vault-reset').onclick=()=>{
    settings.close();
    const panel=document.querySelector('#sheet'),form=panel.querySelector('form');
    panel.querySelector('#title').textContent='Reset app data';
    panel.querySelector('#fields').innerHTML='<p>This removes every plan and expense from this device. Export an encrypted backup first if you want to keep a copy.</p><label>Type RESET to confirm<input name="confirmReset" required autocomplete="off" spellcheck="false"></label>';
    const error=panel.querySelector('#error');error.textContent='';
    const submit=form.querySelector('.primary');submit.textContent='Reset data';
    panel.addEventListener('close',()=>{submit.textContent='Save';},{once:true});
    form.onsubmit=event=>{
      event.preventDefault();
      if(form.elements.confirmReset.value!=='RESET'){error.textContent='Type RESET exactly to continue.';return;}
      try{storeCycles(localStorage,key,[]);}
      catch{error.textContent='Could not reset. Your previous budget is intact.';return;}
      for(const name of ['finco.cycles.v1',setupDraftKey,'tillthen.last-backup.v1','tillthen.preferences.v1']){
        try{localStorage.removeItem(name);}catch{/* Current budget remains cleared. */}
      }
      location.reload();
    };
    panel.showModal();
  };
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
