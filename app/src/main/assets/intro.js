'use strict';
(() => {
  const dialog=document.querySelector('#welcome-intro');
  const dismiss=document.querySelector('#leave-intro'), play=document.querySelector('#play-intro');
  const replay=document.querySelector('#replay-intro'), create=document.querySelector('#intro-create');
  const toggle=document.querySelector('#intro-toggle'), state=document.querySelector('#intro-state');
  const scene=document.querySelector('#intro-scene');
  const duration=16800;
  const beats=[
    ['₹1,000','To spend through the 7th.'],
    ['₹800','Spent. ₹200 left.'],
    ['₹200','Carried into your next spending period.'],
    ['₹4,200','Now available through the 15th.'],
  ];
  let elapsed=0, started=null, pending=0, frame=-1, summary=false, complete=false;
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
    toggle.hidden=complete||summary;
    play.hidden=summary;
  }
  function pause(){
    cancelAnimationFrame(pending);
    if(started!==null){elapsed=Math.min(duration,elapsed+performance.now()-started);started=null;}
    controls(true);
  }
  function finish(){
    const returnFocus=document.activeElement===toggle;
    pause();complete=true;
    draw(3);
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
    const returnFocus=document.activeElement===play||document.activeElement===toggle;
    pause();summary=true;complete=true;
    scene.innerHTML='<div class="intro-phase intro-summary"><b>How it adds up</b><p>Example</p><ul>'+
      beats.map(([amount,line])=>'<li><strong>'+amount+'</strong>: '+line+'</li>').join('')+'</ul></div>';
    create.hidden=cycles.length>0;
    controls(true);
    if(returnFocus)dismiss.focus();
  }
  function startLive(){
    pause();summary=false;
    elapsed=0;frame=-1;complete=false;create.hidden=true;
    if(!window.requestAnimationFrame||preferences.reduced()){showSummary();return;}
    started=performance.now();controls(false);tick();
  }
  function togglePlayback(){
    if(summary)return;
    if(complete){startLive();return;}
    if(started!==null){pause();return;}
    started=performance.now();controls(false);tick();
  }
  replay.onclick=()=>{
    if(dialog.open)return;
    dialog.showModal();
    if(preferences.reduced())showSummary();else startLive();
    dismiss.focus();
  };
  dismiss.onclick=()=>dialog.close();
  toggle.onclick=play.onclick=togglePlayback;
  create.onclick=()=>{dialog.close();openSetup();};
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)pause();});
  document.addEventListener('till-preferences',()=>{if(dialog.open&&preferences.reduced())showSummary();});
  dialog.addEventListener('close',()=>{if(dialog.open)return;pause();if(!sheet.open)replay.focus();});
})();
