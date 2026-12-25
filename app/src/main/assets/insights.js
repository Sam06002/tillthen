'use strict';
const ledgerFilter={query:'',type:'all',scope:'all',category:'all'};
const trackedCycles=()=>demo?[plan]:cycles;
const ledgerRows=(day,filters,limit=Infinity)=>{
  const rows=ledgerEntries(trackedCycles(),demo?0:index,day,filters).slice(0,limit);
  if(!rows.length)return '<p class="sub">'+(filters.scope==='selected'?'Your next entry will appear here.':'No matching entries.')+'</p>';
  const recent=filters.scope==='selected';
  let previous=null;
  return rows.map(({entry:e,entryIndex,type,cycle,cycleIndex})=>{
    const title=type==='expense'?e.name||'Expense':e.source||'Extra income';
    const date=e.date===day?'Today':e.date===shiftDay(day,-1)?'Yesterday':pretty(e.date);
    const group=recent||e.date===previous?'':'<p class="ledger-day">'+date+'</p>';
    previous=e.date;
    const note=[type==='extra'?'Extra income':e.category||'Uncategorized',type==='extra'?e.note:null,recent?date:cycleIndex!==(demo?0:index)?dateRange(cycle.start,shiftDay(cycle.payday,-1)):null].filter(Boolean).map(esc).join(' · ');
    return group+'<button class="list-action row entry" data-action="ledger:'+cycleIndex+':'+type+':'+entryIndex+
      '">'+categoryIcon(type==='extra'?'income':e.category)+'<span><b>'+esc(title)+'</b><small>'+note+'</small></span><b class="amount">'+(type==='extra'?'+':'')+
      money(type==='expense'?-e.amount:e.amount)+'</b></button>';
  }).join('');
};
function renderActivity(day,closed){
  const select=(name,choices)=>'<label>'+({type:'Entry type',scope:'Pay cycles',category:'Category'}[name])+
    '<select data-ledger="'+name+'">'+choices.map(([id,label])=>'<option value="'+id+'"'+(ledgerFilter[name]===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
  const summary=budget(plan,day);
  const filtering=['type','scope','category'].some(k=>ledgerFilter[k]!=='all');
  return '<section class="screen-heading"><h1>Activity</h1><p class="sub">'+dateRange(plan.start,shiftDay(plan.payday,-1))+'</p></section>'+
    '<div class="ledger-summary"><section class="surface-card"><p class="sub">Expenses</p><strong>'+money(summary.spent)+'</strong></section>'+
    '<section class="surface-card"><p class="sub">Extra income</p><strong>'+money(summary.extras)+'</strong></section></div>'+
    (closed&&!demo?closedCycleAction(day)+btn('Log a missed expense','missed','wide'):
    btn(glyph('plus')+'Log an expense','expense','primary wide add-entry')+(!demo&&cycles.some(c=>c.payday<=day)?btn('Log a missed expense','choose-past','wide'):''))+
    '<div class="find-row"><label class="find-field">'+glyph('search')+'<input type="search" id="ledger-query" placeholder="Search notes or amounts" aria-label="Search notes or amounts" value="'+esc(ledgerFilter.query)+'"></label>'+
    '<button type="button" id="toggle-filters" aria-controls="ledger-filters" aria-expanded="'+filtering+'" aria-label="Filters">'+glyph('filters')+'</button></div>'+
    '<div id="ledger-filters" class="filters"'+(filtering?'':' hidden')+'>'+select('type',[['all','All'],['expense','Expenses'],['extra','Extra income']])+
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
  const categories=s.categories.map(([name,amount])=>{
    const share=s.spent?amount/s.spent:0;
    return '<div class="category-line">'+categoryIcon(name)+'<div><div class="category-data"><b>'+esc(name)+'</b><span>'+pct(share)+'</span><b>'+money(amount)+'</b></div>'+
      '<div class="allocation"><i style="width:'+100*share+'%"></i></div></div></div>';
  }).join('');
  return '<section class="screen-heading"><h1>Insights</h1><p class="sub">'+dateRange(plan.start,shiftDay(plan.payday,-1))+'</p></section>'+
    '<section class="panel spending-pace"><h2>Spending pace</h2><strong>'+money(s.spent)+'</strong>'+
    '<p class="sub">'+pct(s.spendShare)+' of '+money(s.spendable)+' spent · '+pct(s.dayShare)+' of cycle elapsed</p>'+
    pacePlot(plan,day,s)+'<div class="plot-key"><span>Spent</span><span>Even pace</span></div>'+
    '<p class="pace-note" data-status="'+(s.paceDelta<0?'tight':'safe')+'">'+(s.paceDelta===0?'On pace.':money(Math.abs(s.paceDelta))+(s.paceDelta>0?' below':' above')+' an even spending pace.')+'</p></section>'+
    '<section class="panel category-breakdown"><h2>Spending by category</h2>'+(categories||'<p class="sub">Log an expense to see this breakdown.</p>')+'</section>'+
    '<section class="panel chart"><h2>Past payday cycles</h2>'+(past.length?
      '<svg viewBox="0 0 '+(Math.max(past.length,2)*48+12)+' 128" role="img" aria-label="Planned and actual spending for the last '+past.length+' closed cycles">'+bars+'</svg>'+
      '<p class="sub">Left bar: planned. Right bar: spent.</p><details><summary>Show amounts</summary>'+past.map(c=>'<p>'+pretty(c.start)+': '+money(c.spendable)+' planned · '+money(c.spent)+' spent · '+money(c.spendable-c.spent)+' left</p>').join('')+'</details>'
      :'<p class="sub">Completed cycles will appear here.</p>')+'</section>';
}
function initialPace(p,info){
  const start=info.next?shiftDay(p.marks[p.marks.indexOf(info.next)-1]?.date||shiftDay(p.start,-1),1):p.start;
  return daysAndPace(start,info.end,info.stretch).paisePerDay;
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
