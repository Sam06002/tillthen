'use strict';
(() => {
  const key='tillthen.intro.seen.v1';
  const dialog=document.querySelector('#welcome-intro'), media=document.querySelector('#intro-video');
  const dismiss=document.querySelector('#leave-intro'), play=document.querySelector('#play-intro');
  const replay=document.querySelector('#replay-intro'), create=document.querySelector('#intro-create');
  const toggle=document.querySelector('#intro-toggle'), state=document.querySelector('#intro-state');
  const scene=document.querySelector('#intro-scene');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const example=(amount,date,detail)=>'<div class="intro-example"><p>LEFT TO SPEND</p><b class="intro-amount">'+amount+'</b><p>'+date+'</p></div><p>'+detail+'</p>';
  const scenes=[
    '<p>7th → 15th</p><b>How much can I spend till payday?</b>',
    example('₹1,000','Through the 7th','Your starting budget'),
    example('₹200','Through the 7th','After an ₹800 expense'),
    example('₹4,200','Through the 15th','₹4,000 next budget + ₹200 carried over'),
    '<b>Till Then</b><p>One amount. One date.</p>'+example('₹4,200','Through the 15th','Includes ₹200 carried over.'),
  ];
  let first=false, request=0, frame=-1, complete=false;
  function draw(i){if(frame!==i){frame=i;scene.innerHTML=scenes[i];}}
  function sync(){
    const t=media.currentTime;
    draw(t<3?0:t<4.45?1:t<6?2:t<9?3:4);
    if(!complete&&t>=9&&first)create.hidden=false;
  }
  function controls(paused){
    const label=complete?'Replay intro':paused?'Play intro':'Pause intro';
    play.textContent=label;toggle.setAttribute('aria-label',label);
    state.textContent=paused&&!complete?'▶':'';
  }
  function finish(fallback=false){
    complete=true;draw(4);create.hidden=!first;
    dismiss.textContent=first?'Continue to app':'Back to app';
    play.hidden=fallback;toggle.hidden=fallback;controls(true);
  }
  function pause(){request++;media.pause();controls(true);}
  async function start(){
    const attempt=++request;
    if(!media.getAttribute('src'))media.src='intro.webm';
    if(complete||media.ended){media.currentTime=0;complete=false;create.hidden=true;}
    media.hidden=false;toggle.hidden=false;play.hidden=false;
    dismiss.textContent=first?'Skip intro':'Back to app';
    sync();
    try{
      await media.play();
      if(attempt===request&&dialog.open)controls(false);
    }catch{
      if(attempt===request&&dialog.open){media.hidden=true;finish(true);}
    }
  }
  function open(initial){
    if(dialog.open)return;
    first=initial;complete=false;frame=-1;create.hidden=true;dialog.showModal();
    if(media.readyState)media.currentTime=0;
    if(reduced){media.hidden=true;finish(true);}else start();
    dismiss.focus();
  }
  function togglePlayback(){if(media.paused||complete)start();else pause();}
  dismiss.onclick=()=>dialog.close();
  replay.onclick=()=>open(false);
  toggle.onclick=play.onclick=togglePlayback;
  create.onclick=()=>{dialog.close();openSetup();};
  media.addEventListener('timeupdate',sync);
  media.addEventListener('seeked',sync);
  media.addEventListener('ended',()=>{if(dialog.open)finish();});
  media.addEventListener('error',()=>{if(dialog.open){media.hidden=true;finish(true);}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)pause();});
  dialog.addEventListener('close',()=>{
    pause();
    try{localStorage.setItem(key,'1');}catch{}
    if(!sheet.open){if(first)document.querySelector('#app button')?.focus();else replay.focus();}
  });
  try{if(!storageIssue&&!localStorage.getItem(key)&&!cycles.length)open(true);}catch{}
})();
