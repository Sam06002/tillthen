'use strict';
const ledgerFilter={query:'',type:'all',scope:'all',category:'all'};
const trackedCycles=()=>demo?[plan]:cycles;
const ledgerRows=(day,filters,limit=Infinity)=>{
  const rows=ledgerEntries(trackedCycles(),demo?0:index,day,filters).slice(0,limit);
  if(!rows.length)return '<p class="sub">No matching entries.</p>';
  let previous=null;
  return rows.map(({entry:e,entryIndex,type,cycle,cycleIndex})=>{
    const title=type==='expense'?e.name||'Expense':e.source||'Extra income';
    const date=e.date===day?'Today':e.date===shiftDay(day,-1)?'Yesterday':pretty(e.date);
    const group=e.date===previous?'':'<p class="ledger-day">'+date+'</p>';
    previous=e.date;
    const note=[e.category,type==='extra'?e.note:null,dateRange(cycle.start,shiftDay(cycle.payday,-1))].filter(Boolean).map(esc).join(' · ');
    return group+'<button class="list-action row" data-action="ledger:'+cycleIndex+':'+type+':'+entryIndex+
      '"><span><b>'+esc(title)+'</b><small>'+note+'</small></span><b class="amount">'+(type==='extra'?'+':'')+
      money(type==='expense'?-e.amount:e.amount)+'</b></button>';
  }).join('');
};
function renderActivity(day,closed){
  const select=(name,choices)=>'<label>'+({type:'Entry type',scope:'Pay cycles',category:'Category'}[name])+
    '<select data-ledger="'+name+'">'+choices.map(([id,label])=>'<option value="'+id+'"'+(ledgerFilter[name]===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
  const summary=budget(plan,day);
  return '<section class="screen-heading"><p class="screen-kicker">Recorded transactions</p><h1>Activity</h1><p class="sub">Selected cycle: '+dateRange(plan.start,shiftDay(plan.payday,-1))+'</p></section>'+
    '<div class="ledger-summary"><section class="surface-card"><p class="sub">Expenses</p><strong>'+money(summary.spent)+'</strong></section>'+
    '<section class="surface-card"><p class="sub">Extra income</p><strong>'+money(summary.extras)+'</strong></section></div>'+
    (closed&&!demo?closedCycleAction(day)+btn('Log a missed expense','missed','wide'):
    btn('＋ Log an expense','expense','primary wide')+(!demo&&cycles.some(c=>c.payday<=day)?btn('Log a missed expense','choose-past','wide'):''))+
    '<label>Search notes or amounts<input type="search" id="ledger-query" value="'+esc(ledgerFilter.query)+'"></label>'+
    '<div class="filters">'+select('type',[['all','All'],['expense','Expenses'],['extra','Extra income']])+
    select('scope',[['all','All cycles'],['current','Current cycle'],['past','Past cycles']])+
    select('category',[['all','All categories'],...expenseCategories.map(x=>[x,x]),['Uncategorized','Uncategorized']])+'</div>'+
    '<div id="ledger-results" class="ledger-list">'+ledgerRows(day,ledgerFilter)+'</div>';
}
function renderInsights(day){
  const s=cycleSummary(plan,day);
  const pct=p=>Math.round(100*p)+'%';
  const past=trackedCycles().filter(p=>p.payday<=day).sort((a,b)=>a.start.localeCompare(b.start)).slice(-6)
    .map(p=>({start:p.start,...cycleSummary(p,p.payday)}));
  const max=Math.max(1,...past.flatMap(c=>[c.spendable,c.spent]));
  const bars=past.map((c,i)=>{
    const h=(x)=>Math.max(0,Math.min(95,95*x/max));
    const rect=(x,value,cls)=>'<rect class="'+cls+'" x="'+x+'" y="'+(101-h(value))+'" width="14" height="'+h(value)+'" rx="2"/>';
    return rect(13+48*i,c.spendable,'planned')+rect(29+48*i,c.spent,c.spent>c.spendable?'actual over':'actual')+
      '<text x="'+(29+48*i)+'" y="118" text-anchor="middle" fill="currentColor" font-size="9">'+shortDate(c.start)+'</text>';
  }).join('');
  const meter=(value,label)=>'<label>'+label+'<meter aria-label="'+label+'" min="0" max="100" value="'+Math.min(100,Math.round(100*value))+'"></meter></label>';
  return '<section class="screen-heading"><p class="screen-kicker">Understand your spending</p><h1>Insights</h1><p class="sub">Selected cycle: '+dateRange(plan.start,shiftDay(plan.payday,-1))+'</p></section><section class="panel insight-bars"><h2>Spending pace</h2>'+
    meter(s.dayShare,pct(s.dayShare)+' through this cycle')+meter(s.spendShare,pct(s.spendShare)+' of spendable budget used')+
    '<p>'+(s.paceDelta===0?'On pace.':money(Math.abs(s.paceDelta))+(s.paceDelta>0?' below':' above')+' an even spending pace.')+'</p></section>'+
    '<section class="panel chart"><h2>Past payday cycles</h2>'+(past.length?
      '<svg viewBox="0 0 '+(Math.max(past.length,2)*48+12)+' 128" role="img" aria-label="Planned and actual spending for the last '+past.length+' closed cycles">'+bars+'</svg>'+
      '<p class="sub">Left bar: planned. Right bar: spent.</p><details><summary>Show amounts</summary>'+past.map(c=>'<p>'+pretty(c.start)+': '+money(c.spendable)+' planned · '+money(c.spent)+' spent · '+money(c.spendable-c.spent)+' left</p>').join('')+'</details>'
      :'<p class="sub">Completed cycles will appear here.</p>')+'</section>'+
    '<section class="panel insight-bars"><h2>Spending by category</h2>'+(s.categories.length?s.categories.map(([name,amount])=>meter(s.spent?amount/s.spent:0,name+' · '+money(amount))).join(''):'<p class="sub">Log an expense to see this breakdown.</p>')+'</section>';
}
function initialPace(p,info){
  const start=info.next?shiftDay(p.marks[p.marks.indexOf(info.next)-1]?.date||shiftDay(p.start,-1),1):p.start;
  return daysAndPace(start,info.end,info.stretch).paisePerDay;
}
function todayDetails(p,today,info){
  const initial=initialPace(p,info);
  const level=info.left<0?'over':initial>0&&info.paisePerDay<.6*initial?'tight':'safe';
  const title=level==='over'?'Over by '+money(-info.left):level==='tight'?'Tight buffer':'On pace';
  return '<p class="status-pill" data-status="'+level+'">'+(level==='over'?'<span aria-hidden="true">⚠</span> ':'')+title+'</p>'+
    '<p class="sub">Initial pace: '+money(initial)+'/day</p>';
}
function periodStrip(p,today,info){
  if(p.marks.length<2)return '';
  return '<section aria-label="Spending periods"><h2>Spending periods</h2><div class="period-strip">'+p.marks.map((m,i)=>{
    const start=i?shiftDay(p.marks[i-1].date,1):p.start;
    if(m.date<today)return '';
    const active=start<=today&&today<=m.date;
    return '<div'+(active?' aria-current="true"':'')+'><strong>'+dateRange(start,m.date)+'</strong><small>'+
      (active?money(info.left)+' left':money(m.amount)+' planned · Upcoming')+'</small></div>';
  }).join('')+'</div></section>';
}
