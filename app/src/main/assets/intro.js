'use strict';
(() => {
  const dialog=document.querySelector('#welcome-intro'), media=document.querySelector('#intro-video');
  const dismiss=document.querySelector('#leave-intro'), play=document.querySelector('#play-intro');
  const replay=document.querySelector('#replay-intro'), create=document.querySelector('#intro-create');
  const toggle=document.querySelector('#intro-toggle'), state=document.querySelector('#intro-state');
  const scene=document.querySelector('#intro-scene'), videoButton=document.querySelector('#intro-video-fallback');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const duration=12000;
  const beats=[
    ['₹1,000','To spend through the 7th.'],
    ['₹800','Spent. ₹200 left.'],
    ['₹200','Carried into your next spending period.'],
    ['₹4,200','Now available through the 15th.'],
  ];
  let elapsed=0, started=null, pending=0, frame=-1, mode='live', complete=false;
  function draw(index){
    if(frame===index)return;
    frame=index;
    const [amount,line]=beats[index];
    scene.innerHTML='<div class="intro-phase intro-example"><p>Example</p><b class="intro-amount">'+amount+'</b><p>'+line+'</p></div>';
  }
  function controls(paused){
    const label=complete?'Replay intro':paused?'Play intro':'Pause intro';
    play.textContent=label;toggle.setAttribute('aria-label',label);
    state.textContent=paused&&!complete?'Paused':'';
    dialog.classList.toggle('intro-video-mode',mode==='video');
    toggle.hidden=complete||mode!=='live';
    play.hidden=mode==='summary';
    videoButton.hidden=mode==='summary';
    videoButton.textContent=mode==='video'?'Back to live intro':'Watch original video';
  }
  function pause(){
    cancelAnimationFrame(pending);
    if(started!==null){elapsed=Math.min(duration,elapsed+performance.now()-started);started=null;}
    media.pause();
    controls(true);
  }
  function finish(){
    const returnFocus=document.activeElement===toggle;
    pause();complete=true;
    if(mode==='live')draw(3);
    create.hidden=cycles.length>0;
    controls(true);
    if(returnFocus)play.focus();
  }
  function tick(){
    if(started===null||!dialog.open)return;
    const t=elapsed+performance.now()-started;
    draw(t<3000?0:t<6000?1:t<10000?2:3);
    if(t>=duration){finish();return;}
    pending=requestAnimationFrame(tick);
  }
  function showSummary(){
    const returnFocus=document.activeElement===play||document.activeElement===toggle||document.activeElement===videoButton;
    pause();mode='summary';media.hidden=true;complete=true;
    scene.innerHTML='<div class="intro-phase intro-summary"><b>How it adds up</b><p>Example</p><ul>'+
      beats.map(([amount,line])=>'<li><strong>'+amount+'</strong>: '+line+'</li>').join('')+'</ul></div>';
    create.hidden=cycles.length>0;
    controls(true);
    if(returnFocus)dismiss.focus();
  }
  function startLive(){
    pause();mode='live';media.hidden=true;
    elapsed=0;frame=-1;complete=false;create.hidden=true;
    if(!window.requestAnimationFrame||reduced.matches){showSummary();return;}
    started=performance.now();controls(false);tick();
  }
  async function playVideo(){
    if(!media.getAttribute('src'))media.src='intro.webm';
    if(complete||media.ended){media.currentTime=0;complete=false;create.hidden=true;}
    try{await media.play();if(dialog.open&&mode==='video')controls(media.paused);}
    catch{if(dialog.open&&mode==='video')showSummary();}
  }
  function togglePlayback(){
    if(mode==='summary')return;
    if(mode==='video'){if(media.paused||complete)playVideo();else pause();return;}
    if(complete){startLive();return;}
    if(started!==null){pause();return;}
    started=performance.now();controls(false);tick();
  }
  replay.onclick=()=>{
    if(dialog.open)return;
    dialog.showModal();
    if(reduced.matches)showSummary();else startLive();
    dismiss.focus();
  };
  videoButton.onclick=()=>{
    if(mode==='video'){startLive();return;}
    pause();mode='video';complete=false;create.hidden=true;media.hidden=false;
    scene.innerHTML='<p class="intro-video-caption">Original walkthrough: set money aside and plan what’s left until payday.</p>';
    if(media.readyState)media.currentTime=0;
    controls(true);playVideo();
  };
  dismiss.onclick=()=>dialog.close();
  toggle.onclick=play.onclick=togglePlayback;
  create.onclick=()=>{dialog.close();openSetup();};
  media.addEventListener('ended',()=>{if(dialog.open&&mode==='video')finish();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)pause();});
  reduced.addEventListener('change',()=>{if(dialog.open&&reduced.matches)showSummary();});
  dialog.addEventListener('close',()=>{if(dialog.open)return;pause();if(!sheet.open)replay.focus();});
})();
