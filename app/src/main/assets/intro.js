'use strict';
(() => {
  const key='tillthen.intro.seen.v1';
  const dialog=document.querySelector('#welcome-intro'), media=document.querySelector('#intro-video');
  const dismiss=document.querySelector('#leave-intro'), play=document.querySelector('#play-intro');
  const replay=document.querySelector('#replay-intro'), create=document.querySelector('#intro-create');
  const toggle=document.querySelector('#intro-toggle'), state=document.querySelector('#intro-state');
  const scene=document.querySelector('#intro-scene');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const example=(label,amount,date,detail)=>'<div class="intro-example"><p>'+label+'</p><b class="intro-amount">'+amount+'</b>'+(date?'<p>'+date+'</p>':'')+'</div><p>'+detail+'</p>';
  const scenes=[
    example('PAYDAY','₹50,000','Salary received','Start with what came in.'),
    example('SET ASIDE','₹10,000','Save or invest','You decide where it goes. Till Then doesn’t move money.'),
    example('LEFT TO PLAN','₹40,000','Until your next payday','This is what you can budget for the cycle.'),
    example('WEEKLY PLAN','₹10,000','Per week × 4 weeks','Or plan the full ₹40,000 until payday.'),
    '<b>Till Then</b><p>Set some aside. Make the rest last.</p>'+example('YOUR FIRST WEEK','₹10,000','Through the 7th','Example for a four-week cycle.'),
  ];
  let first=false, request=0, frame=-1, complete=false;
  function draw(i){if(frame!==i){frame=i;scene.innerHTML=scenes[i];}}
  function sync(){
    const t=media.currentTime;
    draw(t<3.4?0:t<7.4?1:t<11.4?2:t<14.7?3:4);
    if(!complete&&t>=14.7&&first)create.hidden=false;
  }
  function controls(paused){
    const label=complete?'Replay intro':paused?'Play intro':'Pause intro';
    play.textContent=label;toggle.setAttribute('aria-label',label);
    state.textContent=paused&&!complete?'▶':'';
  }
  function finish(fallback=false){
    complete=true;draw(4);create.hidden=!first;
    if(fallback)scene.innerHTML='<b>Your payday plan</b><p>₹50,000 salary received</p><p>− ₹10,000 to save or invest</p>'+
      example('LEFT TO PLAN','₹40,000','Until your next payday','In a four-week cycle, that’s ₹10,000 a week.');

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
