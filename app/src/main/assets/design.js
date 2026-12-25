'use strict';
// These marks use the same 24-unit grid as the navigation glyphs.
const symbols={
  plus:'M12 5v14M5 12h14',down:'M18 6 6 18m0-11v11h11',
  next:'m9 6 6 6-6 6',cross:'M6 6l12 12M6 18 18 6',
  calculator:'M7 2.5h10q3 0 3 3v13q0 3-3 3H7q-3 0-3-3v-13q0-3 3-3M8 7h8M8 12h.2M12 12h.2M16 12h.2M8 16h.2M12 16h.2M16 16h.2',
  Food:'M4 3v5a3 3 0 0 0 6 0V3M7 3v18M19 3q-5 2-5 10h5m0-10v18',
  Shopping:'m5 8-1.5 11q0 2 2 2h13q2 0 2-2L19 8ZM9 10V6a3 3 0 0 1 6 0v4',
  Transport:'M4 11 6 6q.4-1 1.5-1h9q1 0 1.5 1l2 5M4 11h16l1 2v5H3v-5zM5 18v2m14-2v2M6 14h2m8 0h2',
  Bills:'M5 3l3 1.5L12 3l4 1.5L19 3v18l-3-1.5-4 1.5-4-1.5L5 21ZM9 9h6m-6 4h4',
  Health:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  Other:'M4 5a2 2 0 0 1 2-2h6l9 9-9 9-8-8ZM8 8h.1',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  filters:'M3 7h3m4 0h11M3 17h11m4 0h3M6 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m8 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  income:'M5 19 19 5m-10 0h10v10'
};
function glyph(name){
  const d=Object.prototype.hasOwnProperty.call(symbols,name)?symbols[name]:symbols.Other;
  return '<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
}
function categoryIcon(name){
  const known=expenseCategories.includes(name)||name==='income'?name:'Other';
  return '<i aria-hidden="true" class="category-mark mark-'+known+'">'+glyph(known)+'</i>';
}
// A fixed decorative pattern, independent of the user's spending data.
const waves='<svg aria-hidden="true" class="waves" viewBox="0 0 210 154" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width=".86">'+
  Array.from({length:20},(_,j)=>'<path d="M-5 '+(102+j*2.65)+' C75 '+(144-j*4)+' 89 '+(-12+j*7.2)+' 219 '+(63-j*3.6)+'"/>').join('')+'</svg>';
function balanceCard(p,day,info,deadline,progress){
  const {closed,left,days,lastDay,paisePerDay}=info;
  const paydayDays=dayCount(day,shiftDay(p.payday,-1));
  const status=left<0?'over':left===0||paisePerDay<.6*initialPace(p,info)?'tight':'safe';
  const amount=money(left);
  const stateText=status==='tight'?'Tight buffer':'On pace';
  const paceText=lastDay?'Last day':days+' '+(days===1?'day':'days')+' left';
  return '<section aria-label="Spending balance" class="hero'+(left<0?' over-budget':'')+'">'+waves+
    '<div class="hero-top"><p class="hero-kicker">'+(left<0?'Over budget':closed?'Left at cycle end':'Safe to spend')+'</p>'+
    (closed||left<0?'':'<span class="status-pill" data-status="'+status+'">'+stateText+'</span>')+'</div>'+
    '<strong class="'+(amount.length>13?'long-money':amount.length>8?'mid-money':'')+'">'+amount+'</strong>'+
    '<p class="hero-deadline">'+deadline+(closed?'':'<span> · '+paceText+'</span>')+'</p>'+
    (closed?(lastDay?'<p class="pace">Last day of cycle</p>':''):'<div class="track" role="img" aria-label="'+esc(money(info.stretchSpent)+' spent from '+money(info.available)+' this stretch')+'"><span style="width:'+progress+'%"></span></div>'+
    '<div class="hero-stats"><div class="pace">'+(lastDay?'<b>Last day of cycle</b>':'<small>Daily pace</small><b>'+money(paisePerDay)+'<em>/day</em></b>')+'</div>'+
    '<div><small>Next payday</small><b>'+shortDate(p.payday)+'<em> · '+paydayDays+(paydayDays===1?' day':' days')+'</em></b></div></div>')+
    '<p class="hero-basis">Based on logged activity, not bank balance.</p></section>';
}
function allocationBar(p,info){
  const total=p.funds+info.extras;
  if(!total)return '';
  const share=100*(total-p.reserve)/total;
  return '<div class="allocation" role="img" aria-label="'+Math.round(share)+'% for spending, '+Math.round(100-share)+'% set aside"><i style="width:'+share+'%"></i></div>';
}
function renderTabBody(body){
  const badge=document.getElementById('sample-badge');
  if(demo){
    badge.innerHTML='<button type="button" class="demo" aria-label="'+(cycles.length?'Exit sample':'Exit to start your plan')+'">Sample mode '+glyph('cross')+'</button>';
    badge.firstElementChild.onclick=exitSample;
  }else badge.replaceChildren();
  let pane=app.querySelector('#tab-body');
  if(!pane){
    app.innerHTML='<nav aria-label="Main navigation"><i class="selection" aria-hidden="true"></i>'+
      tabs.map(t=>'<button type="button" data-action="'+t+'">'+navIcon(t)+'<span>'+t+'</span></button>').join('')+
      '</nav><div id="tab-body"></div>';
    pane=document.getElementById('tab-body');
  }
  const nav=app.querySelector('nav');
  const previous=tabs.indexOf(pane.dataset.page), current=tabs.indexOf(tab);
  for(const button of nav.querySelectorAll('button')){
    button.setAttribute('aria-current',button.dataset.action===tab?'page':'false');
  }
  nav.style.setProperty('--slot',String(current));
  pane.dataset.page=tab;
  // Leave the live controls in place so a rapid second tap retargets the transition.
  const next=document.createElement('div');
  next.className='tab-page';
  next.innerHTML=body;
  if(previous>=0&&previous!==current&&!preferences.reduced()){
    next.classList.add(previous<current?'enter-forward':'enter-back');
  }
  pane.replaceChildren(next);
  if(previous>=0&&previous!==current){
    const heading=next.querySelector('h1');
    if(heading&&!nav.contains(document.activeElement)){
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
    }
  }
}
// Compare recorded spending with an even pace through the last elapsed day.
// Limit samples for long custom pay cycles, while retaining the final total.
function pacePlot(p,day,stats){
  const end=shiftDay(p.payday,-1), through=day<end?day:end;
  const elapsed=Math.max(1,dayCount(p.start,through));
  const entries=p.expenses.filter(e=>e.date<=through).sort((a,b)=>a.date.localeCompare(b.date));
  const goal=Math.floor(stats.dayShare*stats.spendable);
  const top=Math.max(1,stats.spent,goal);
  const y=v=>(106-95*v/top).toFixed(2);
  let total=0, j=0, path='M5 106';
  const n=Math.min(elapsed,120);
  for(let i=1;i<=n;i++){
    const offset=Math.ceil(i*elapsed/n), date=shiftDay(p.start,offset-1);
    while(j<entries.length&&entries[j].date<=date)total+=entries[j++].amount;
    path+=' L'+(5+290*offset/elapsed).toFixed(2)+' '+y(total);
  }
  return '<svg class="pace-plot" viewBox="0 0 300 112" role="img" aria-label="Cumulative spending '+money(stats.spent)+' compared with '+money(goal)+' at an even pace through '+pretty(through)+'">'+
    '<defs><linearGradient id="fill-spent" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".21"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>'+
    '<path stroke="var(--line)" d="M5 11h290M5 58h290M5 106h290"/>'+
    '<path d="'+path+' V106 H5 Z" fill="url(#fill-spent)"/>'+
    '<path d="M5 106L295 '+y(goal)+'" stroke="var(--text-secondary)" stroke-width="1.5" stroke-dasharray="5 5"/>'+
    '<path d="'+path+'" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+
    '<circle cx="295" cy="'+y(total)+'" r="4" fill="currentColor" stroke="var(--bg-surface)" stroke-width="1.5"/></svg>'+
    '<div class="plot-dates"><span>'+shortDate(p.start)+'</span><span>'+shortDate(through)+'</span></div>';
}
