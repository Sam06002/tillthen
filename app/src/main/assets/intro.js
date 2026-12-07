'use strict';
(() => {
  const key='tillthen.intro.seen.v1';
  const dialog=document.querySelector('#welcome-intro');
  const media=document.querySelector('#intro-video');
  const fallback=document.querySelector('#intro-static');
  const dismiss=document.querySelector('#leave-intro');
  const play=document.querySelector('#play-intro');
  const replay=document.querySelector('#replay-intro');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let first=false, request=0;
  const pause=()=>{request++;media.pause();};
  function showStatic(allowPlay){
    media.hidden=true;fallback.hidden=false;
    play.hidden=!allowPlay;play.textContent='Play intro';
    dismiss.textContent=first?'Continue':'Back to app';
  }
  async function start(){
    const attempt=++request;
    if(!media.getAttribute('src'))media.src='intro.webm';
    media.hidden=false;fallback.hidden=true;
    dismiss.textContent=first?'Skip intro':'Back to app';
    play.hidden=false;
    try{
      await media.play();
      if(attempt!==request||!dialog.open)return;
      play.textContent='Pause';
    }catch{
      if(attempt===request&&dialog.open)showStatic(!media.error);
    }
  }
  function open(initial){
    if(dialog.open)return;
    first=initial;dialog.showModal();
    if(media.readyState)media.currentTime=0;
    if(reduced)showStatic(true);else start();
    dismiss.focus();
  }
  dismiss.onclick=()=>dialog.close();
  replay.onclick=()=>open(false);
  play.onclick=()=>{
    if(media.paused||media.hidden){
      if(media.ended&&media.readyState)media.currentTime=0;
      start();
    }else{pause();play.textContent='Resume';}
  };
  media.addEventListener('error',()=>{if(dialog.open)showStatic(false);});
  media.addEventListener('ended',()=>{
    if(!dialog.open)return;
    if(first)dialog.close();
    else play.textContent='Replay';
  });
  dialog.addEventListener('close',()=>{
    pause();
    try{localStorage.setItem(key,'1');}catch{}
    if(first)document.querySelector('#app button')?.focus();else replay.focus();
  });
  try{
    if(!storageIssue&&!localStorage.getItem(key)&&!cycles.length)open(true);
  }catch{}
})();
