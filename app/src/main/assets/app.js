'use strict';
const app = document.querySelector('#app'), sheet = document.querySelector('#sheet');
const form = document.querySelector('#form');
const key = 'tillthen.cycles.v2';
let cycles=[], storageIssue=false;
try{cycles=readCycles(localStorage,key);}catch{storageIssue=true;}
let index = cycles.length - 1, demo = false, tab = 'Today', plan = cycles[index];
const activeCycleIndex = (day=localDay()) => cycles.findIndex(c=>c.start<=day&&day<c.payday);
const landingCycleIndex = (day=localDay()) => {
  const active=activeCycleIndex(day);
  if(active>=0)return active;
  return cycles.reduce((latest,c,i)=>latest<0||c.payday>cycles[latest].payday?i:latest,-1);
};
const pretty = d => new Date(d+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const money = n => '₹'+(n/100).toLocaleString('en-IN',{maximumFractionDigits:2});
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const btn = (label,action,cls='') => '<button class="'+cls+'" data-action="'+action+'">'+label+'</button>';
const shortDate = date => new Date(date+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'});
function recoveryDate(p,today) {
  // Each stretch opens the morning after the previous stretch ends.
  for (const mark of p.marks) {
    const start=shiftDay(mark.date,1);
    if (start>today&&start<p.payday&&budget(p,start).left>=0) return start;
  }
  return null;
}
function rolloverDetails(info) {
  const {stretch,carry,stretchSpent,available,newIncome}=info;
  const rollover=carry>0
    ? 'Includes '+money(carry)+' carried over'
    : carry<0?money(stretch)+' for this stretch · '+money(-carry)+' over from earlier':'';
  const headline=[rollover,newIncome?'+ '+money(newIncome)+' extra income':''].filter(Boolean).join(' · ')||'How this is calculated';
  return '<details class="rollover"><summary>'+headline+'</summary><div class="rollover-math">'+
    '<span>Budget added for this stretch</span><b>'+money(stretch)+'</b>'+
    (carry!==0?'<span>'+(carry>0?'Unused from earlier':'Overspending from earlier')+'</span><b>'+(carry>0?'+':'−')+money(Math.abs(carry))+'</b>':'')+
    (newIncome?'<span>Extra income received this stretch</span><b>+'+money(newIncome)+'</b>':'')+
    '<span>'+(newIncome?'Budget before this stretch’s expenses':'Balance at start of this stretch')+'</span><b>'+(available<0?'−':'')+money(Math.abs(available))+'</b>'+
    '<span>Logged in this stretch</span><b>−'+money(stretchSpent)+'</b></div></details>';
}
function budgetHelp(p,today,info,closed){
  const {spent,left,extras}=info;
  const allIncome=p.funds+extras;
  const beyondPool=spent-(allIncome-p.reserve);
  if(left>=0&&beyondPool<=0)return '';
  let message='';
  if(beyondPool>0){
    if(p.reserve&&spent<=allIncome){
      message=money(beyondPool)+' over your spending pool. That cuts into the money you planned to set aside.';
    }else if(p.reserve){
      message='You’ve used the whole spending pool and set-asides. Logged spending is '+money(spent-allIncome)+' above your planned income.';
    }else{
      message='Logged spending is '+money(beyondPool)+' above your total spending pool.';
    }
  }else if(!closed){
    const recovery=recoveryDate(p,today);
    message=recovery?'Back within budget on '+shortDate(recovery)+' if you log no more spending before then.':
      'No later stretch in this cycle has enough budget to cover the overage.';
  }
  return '<section class="panel budget-help" aria-label="Budget update">'+(message?'<p>'+message+'</p>':'')+
    '<div class="budget-actions">'+btn('Review expenses','Activity','text')+btn('Review plan','Plan','text')+'</div></section>';
}
function savePlan(candidate, position=index, sample=demo){
  if(!sample){
    const records=cycles.slice();
    records[position]=candidate;
    try{storeCycles(localStorage,key,records);}
    catch{
      document.querySelector('#error').textContent='Could not save on this device. Your previous budget is intact. Try again.';
      return false;
    }
    cycles=records;
  }
  index=position;
  demo=sample;
  plan=candidate;
  sheet.close();
  render();
  return true;
}
function cycleGap(start,payday,original=null){
  const others=cycles.filter(c=>c!==original);
  const before=others.filter(c=>c.payday<=start).reduce((last,c)=>!last||c.payday>last.payday?c:last,null);
  const after=others.filter(c=>c.start>=payday).reduce((first,c)=>!first||c.start<first.start?c:first,null);
  if(before&&before.payday!==start&&start!==original?.start)
    return 'Start on '+pretty(before.payday)+' so no spending dates are skipped.';
  if(after&&after.start!==payday&&payday!==original?.payday)
    return 'Set the next payday to '+pretty(after.start)+' so no spending dates are skipped.';
  return '';
}
function closingBalance(p){
  const left=budget(p,p.payday).left;
  return left<0?money(-left)+' over budget':left>0?money(left)+' left to spend':'Nothing left to spend';
}
function closedCycleAction(day){
  return activeCycleIndex(day)>=0
    ? btn('Switch to current cycle','current-cycle','primary wide')
    : btn('Start next pay cycle','new','primary wide');
}
const wholeMoney = n => money(Math.round(n/100)*100);
const planRemaining = p => p.funds-p.reserve-p.marks.reduce((sum,m)=>sum+m.amount,0);
function ensureFinalBudget(p,amount=planRemaining(p)){
  const date=shiftDay(p.payday,-1);
  if(p.marks.at(-1)?.date===date)return p;
  return {...p,marks:[...p.marks,{name:'Final budget',date,amount:Math.max(0,amount)}]};
}
const monthLabel = d => new Date(d+'T12:00:00').toLocaleDateString('en-IN',{month:'short'});
function dateRange(start,end){
  if(start===end)return shortDate(start);
  if(start.slice(0,7)===end.slice(0,7))return Number(start.slice(-2))+'–'+Number(end.slice(-2))+' '+monthLabel(end);
  return shortDate(start)+'–'+shortDate(end);
}
function planBudgetRows(p,today,row){
  const finalDay=shiftDay(p.payday,-1);
  const last=p.marks.at(-1);
  const eligible=!!last&&last.date===finalDay&&today<=finalDay;
  const unassigned=planRemaining(p);
  let cumulative=0;
  const marks=p.marks.map((m,i)=>{
    cumulative+=m.amount;
    const start=i?shiftDay(p.marks[i-1].date,1):p.start;
    const days=dayCount(start,m.date);
    const current=start<=today&&today<=m.date;
    const amount=m.amount%100===0?wholeMoney(m.amount):'≈'+wholeMoney(m.amount);
    const context=dateRange(start,m.date)+' · '+days+' '+(days===1?'day':'days')+' · ≈'+wholeMoney(m.amount/days)+'/day';
    return '<button class="list-action row planned-budget'+(current?' is-current':'')+'" data-action="mark-'+i+'"><span><b>'+esc(m.name)+'</b>'+
      (current?'<span class="tag current-budget">Current</span>':'')+'<small>'+context+'</small>'+
      '<small class="budget-total">'+money(cumulative)+' planned through '+shortDate(m.date)+'</small></span><span class="budget-amount"><span><b class="amount">'+
      amount+'</b><small>This stretch</small></span><span class="budget-chevron" aria-hidden="true">›</span></span></button>';
  }).join('');
  const remainder=last?.date===finalDay
    ? unassigned>0?'<section class="panel unassigned"><b>'+money(unassigned)+' unassigned</b><p>This stays out of your spending budgets until you assign it.</p>'+
      (eligible?btn('Spread evenly','spread','wide'):'')+'</section>':'<p class="sub budget-assigned">All planned spending money is assigned.</p>'
    : row('Final stretch',dateRange(last?shiftDay(last.date,1):p.start,finalDay)+' · remaining budget',money(unassigned));
  return '<div class="budget-timeline">'+marks+'</div>'+remainder;
}
function openSpread(){
  const today=localDay(), total=planRemaining(plan);
  const positions=plan.marks.map((m,i)=>m.date>=today?i:null).filter(i=>i!==null);
  if(total<=0||!positions.length||plan.marks.at(-1)?.date!==shiftDay(plan.payday,-1))return;
  let shareSoFar=0;
  const additions=positions.map((i,j)=>{
    const cumulative=j===positions.length-1?total:Math.min(total,Math.round(total*(j+1)/positions.length/100)*100);
    const extra=cumulative-shareSoFar;shareSoFar=cumulative;
    return {i,extra};
  });
  const fields=document.querySelector('#fields');
  document.querySelector('#title').textContent='Spread unassigned money';
  document.querySelector('#error').textContent='';
  fields.innerHTML='<p class="sub">Add '+money(total)+' across current and upcoming budgets. Past budgets and set-asides stay unchanged.</p>'+
    '<div class="rollover-math spread-preview">'+additions.map(({i,extra})=>
      '<span>'+esc(plan.marks[i].name)+' · through '+shortDate(plan.marks[i].date)+'</span><b>+'+money(extra)+'</b>').join('')+'</div>';
  form.onsubmit=e=>{
    e.preventDefault();
    if(additions.some(({i})=>plan.marks[i].date<localDay())){
      document.querySelector('#error').textContent='The date changed. Close this preview and try again.';return;
    }
    const marks=plan.marks.map(m=>({...m}));
    for(const {i,extra} of additions)marks[i].amount+=extra;
    savePlan({...plan,marks});
  };
  sheet.showModal();
}
function splitOptions(p,today){
  const finalDate=shiftDay(p.payday,-1);
  const segments=p.marks.map((m,i)=>({...m,i,start:i?shiftDay(p.marks[i-1].date,1):p.start}));
  const last=segments.at(-1);
  if(!last||last.date<finalDate){
    const remainder=p.funds-p.reserve-p.marks.reduce((n,m)=>n+m.amount,0);
    segments.push({date:finalDate,amount:remainder,i:null,start:last?shiftDay(last.date,1):p.start});
  }
  return segments.map(x=>({...x,first:[x.start,today].sort()[1],last:shiftDay(x.date,-1)}))
    .filter(x=>x.amount>1&&x.first<=x.last);
}
function openSplit(){
  const options=splitOptions(plan,localDay());
  if(!options.length)return;
  const fields=document.querySelector('#fields'), error=document.querySelector('#error');
  document.querySelector('#title').textContent='Add an earlier deadline';
  fields.innerHTML='<p class="sub">Give part of an existing budget an earlier deadline. No money is added, and your total budget stays the same.</p>'+
    '<label>Budget to split<select name="segment">'+options.map((x,i)=>'<option value="'+i+'">'+shortDate(x.start)+' to '+shortDate(x.date)+' · '+money(x.amount)+'</option>').join('')+'</select></label>'+
    field('date','First budget ends on','date',options[0].first)+amt('amount','Budget through that date')+
    '<div class="panel" id="split-preview" aria-live="polite"></div>';
  error.textContent='';
  const date=form.elements.date, amount=form.elements.amount;
  const selected=()=>options[Number(form.elements.segment.value)];
  const preview=()=>{
    const entry=selected(), first=Math.round(Number(amount.value)*100);
    const out=fields.querySelector('#split-preview');
    if(first<=0||first>=entry.amount||!date.validity.valid){
      out.textContent=money(entry.amount)+' to divide. Enter an amount smaller than the existing budget.';
      return;
    }
    out.textContent=money(first)+' through '+shortDate(date.value)+' · '+money(entry.amount-first)+' from '+shortDate(shiftDay(date.value,1))+' through '+shortDate(entry.date)+'. Total stays '+money(entry.amount)+'.';
  };
  const reset=()=>{
    const entry=selected();
    date.min=entry.first;date.max=entry.last;date.value=entry.first;
    amount.min='0.01';amount.max=String((entry.amount-1)/100);amount.value='';
    error.textContent='';preview();
  };
  form.elements.segment.onchange=reset;
  date.oninput=preview;amount.oninput=preview;reset();
  form.onsubmit=event=>{
    event.preventDefault();
    const entry=selected(), first=Math.round(Number(amount.value)*100);
    const end=date.value;
    if(!Number.isSafeInteger(first)||first<=0||first>=entry.amount||end<[entry.start,localDay()].sort()[1]||end>entry.last){
      error.textContent='Choose an earlier date in this budget and an amount below its total.';
      return;
    }
    const marks=plan.marks.map(mark=>({...mark}));
    if(entry.i!==null)marks[entry.i].amount-=first;
    marks.push({name:'Through '+shortDate(end),date:end,amount:first});
    marks.sort((a,b)=>a.date.localeCompare(b.date));
    savePlan({...plan,marks});
  };
  sheet.showModal();
}
let firstRunShown=false;
function render(){
  document.querySelector('#export-budget').hidden=!cycles.length&&!storageIssue;
  document.querySelector('#import-budget').textContent=!plan&&!storageIssue?'Got a backup? Restore it':'Restore backup';
  if(storageIssue){
    app.innerHTML='<section class="empty" role="status"><h1>Couldn’t open your saved budget</h1>'+
      '<p>Your data hasn’t been erased. Close and reopen Till Then, or tap Try again. If it still won’t open, don’t clear app data or uninstall.</p></section>'+
      btn('Try again','retry-storage','primary wide');return;
  }
  if(!plan){
    // Keep the first-run DOM on focus: replaying its entrance would also drop focus.
    if(app.firstElementChild?.classList.contains('first-run'))return;
    const ringClass=firstRunShown?'':' ring-enter';
    firstRunShown=true;
    app.innerHTML=`<section class="first-run" aria-labelledby="first-run-title">
      <div class="first-art">
        <p class="first-example">Example</p>
        <svg class="first-ring${ringClass}" viewBox="0 0 120 120" role="img" aria-label="Example: 9 days to payday">
          <circle class="first-ring-track" cx="60" cy="60" r="51"/>
          <circle class="first-ring-fill" cx="60" cy="60" r="51" pathLength="100" transform="rotate(-90 60 60)"/>
          <text x="60" y="66" text-anchor="middle">9</text>
          <text class="ring-unit" x="60" y="83" text-anchor="middle">days to payday</text>
        </svg>
        <div class="first-stickers" aria-hidden="true">
          <span><small>Example</small>₹350 for her gift? Safe.</span>
          <span><small>Example</small>Rent aa raha hai</span>
        </div>
      </div>
      <h1 id="first-run-title">Salary hits. Rent hits harder.</h1>
      <p class="first-sub">Payday tak kitna kharch kar sakte ho? One number, one date.</p>
      <div class="first-actions">${btn('Chalo, payday plan karte hain','new','primary')}${btn('Pehle sample dekho','demo')}</div>
      <p class="first-trust">No account. No bank login. Nothing leaves your phone. Bas math.</p>
    </section>`;
    return;
  }
  const today=localDay();
  const closed=today>=plan.payday;
  const info=budget(plan,today);
  const {stretchSpent,available,left,next}=info;
  const end=closed?shiftDay(plan.payday,-1):next?.date||shiftDay(plan.payday,-1);
  const deadline=closed?'Cycle ended '+pretty(end):'Through '+shortDate(end);
  const days=dayCount(today,end);
  const pace=!closed&&left>0&&days>0
    ? '<p class="pace">About '+money(Math.floor(left/days))+'/day for '+days+' '+(days===1?'day':'days')+'</p>'
    : '';
  const progress=available>0 ? Math.min(100,100*stretchSpent/available) : (stretchSpent>0?100:0);
  const row=(a,b,c)=>'<div class="row item"><span><b>'+a+'</b><small>'+b+'</small></span><b class="amount">'+c+'</b></div>';
  let body='';
  if(tab==='Today'){
    const handoff=closed&&!demo
      ? '<div class="home-actions">'+closedCycleAction(today)+
        '<p class="sub">Your previous plan and expenses stay saved. This balance does not move into another cycle.</p></div>'
      : '';
    body='<h1 class="today-title">Today</h1><section class="hero'+(left<0?' over-budget':'')+'"><p class="hero-kicker">'+
      (left<0?'Over budget':closed?'Left at cycle end':'Left to spend')+'</p><strong>'+money(Math.abs(left))+'</strong><p class="hero-deadline">'+
      deadline+'</p>'+pace+(!closed?'<div class="track" aria-hidden="true"><span style="width:'+progress+'%"></span></div>':'')+
      '</section>'+budgetHelp(plan,today,info,closed)+(!closed?
        '<div class="home-actions">'+btn('Log an expense','expense','primary wide')+btn('Add extra income','extra','wide')+'</div>'+
        '<div class="panel balance-explainer">'+rolloverDetails(info)+'</div>':
        (handoff+(left>=0?btn('Open previous plan','Plan','wide'):'')));
  }else if(tab==='Plan'){
    body='<div class="row"><h1>Your plan</h1>'+(plan.incomes?btn('Edit plan details','setup-edit','text'):btn('Edit cycle','cycle','text'))+'</div>'+
      '<section class="panel plan-pool"><p>To spend this cycle</p><strong>'+money(plan.funds+info.extras-plan.reserve)+'</strong><p>'+
      money(plan.funds+info.extras)+' '+(plan.openingLeftover?'total funds':plan.incomes||info.extras?'income':'starting funds')+' · '+money(plan.reserve)+' set aside</p>'+
      (plan.schedule==='monthly'?'<p>Monthly payday · day '+Number(plan.paydayAnchor)+'</p>':
        plan.schedule==='four-weeks'?'<p>Payday every four weeks</p>':'')+
      (info.extras?'<p>'+money(info.extras)+' of this is extra income, already available from the date received.</p>':'')+
      '<div class="plan-dates"><span>Starts <b>'+pretty(plan.start)+'</b></span><span>Payday <b>'+pretty(plan.payday)+'</b></span></div></section>'+
      '<section aria-label="Extra income"><div class="row plan-heading"><h2>Extra income</h2>'+(!closed?btn('＋ Add extra income','extra'):'')+'</div>'+
      '<p class="sub">Log money from family, side work, or other one-off income.</p>'+
      (plan.extras||[]).map((x,i)=>({...x,i})).sort((a,b)=>b.date.localeCompare(a.date)||b.i-a.i).map(x=>
        '<button class="list-action row" data-action="extra-'+x.i+'"><span><b>'+esc(x.source)+'</b><small>'+pretty(x.date)+(x.note?' · '+esc(x.note):'')+'</small></span><b class="amount">+'+money(x.amount)+'</b></button>').join('')+'</section>'+
      '<div class="row plan-heading"><h2>Spending budgets</h2></div>'+
      (splitOptions(plan,today).length?btn('Add an earlier deadline','split','wide deadline-action')+
      '<p class="sub">Need money for rent before a budget ends? Give part of that budget an earlier date without adding money.</p>':'')+
      planBudgetRows(plan,today,row);
    if(plan.openingLeftover)body+=row('Opening amount','Last cycle’s leftover',money(plan.openingLeftover));
    if(plan.incomes){
      body+='<h2>Income & set-asides</h2>'+plan.incomes.map(x=>row(esc(x.source),pretty(x.date)+(x.note?' · '+esc(x.note):''),money(x.amount))).join('')+row('Savings','Set aside',money(plan.savings))+row('Investing','Set aside',money(plan.investment));
    }
    if(!demo){body+=btn('Start another pay cycle','new','wide');if(cycles.length>1)body+='<h2>Pay cycles</h2>'+cycles.map((p,i)=>btn(pretty(p.start)+(i===index?' · Selected':''),'select-'+i,'wide')).join('');}
  }else{
    body='<h1>Activity</h1>'+(closed&&!demo
      ?closedCycleAction(today)+btn('Log a missed expense','missed','wide')+
        '<p class="sub">Choose the date you paid, through '+shortDate(shiftDay(plan.payday,-1))+'.</p>'
      :btn('＋ Log an expense','expense','primary wide'))+(plan.expenses.length?plan.expenses.map((e,i)=>({...e,i})).sort((a,b)=>b.date.localeCompare(a.date)||b.i-a.i).map(e=>'<button class="list-action row" data-action="expense-'+e.i+'"><span><b>'+esc(e.name)+'</b><br>'+pretty(e.date)+'</span><b>'+money(e.amount)+'</b></button>').join(''):'<p>Your expenses will appear here.</p>');
  }
  app.innerHTML=(demo?'<div class="demo"><span class="tag">Sample plan</span>'+btn('Create my plan','new','text')+'</div>':'')+'<nav>'+['Today','Plan','Activity'].map(t=>'<button aria-current="'+(t===tab?'page':'false')+'" data-action="'+t+'">'+t+'</button>').join('')+'</nav>'+body;
}
function field(name,label,type,value='',attrs='',required=true){
  return '<label>'+label+'<input '+(required?'required ':'')+'name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></label>';
}
const amt=(n,l,v)=>field(n,l+' (₹)','number',v==null?'':v/100,'inputmode="decimal" min="0" max="999999999" step=".01"');
function editExtra(i){
  const entry=(plan.extras||[])[i];
  if(!entry&&localDay()>=plan.payday){render();return;}
  const defaultDate=[localDay(),shiftDay(plan.payday,-1)].sort()[0];
  const sources=['Family / home','Side hustle','Other'];
  const error=document.querySelector('#error');
  document.querySelector('#title').textContent=entry?'Edit extra income':'Add extra income';
  document.querySelector('#fields').innerHTML=amt('amount','Amount',entry?.amount)+
    '<label>Source<select name="source">'+sources.map(source=>'<option'+(entry?.source===source?' selected':'')+'>'+source+'</option>').join('')+'</select></label>'+
    field('date','Date received','date',entry?.date||defaultDate,'min="'+esc(plan.start)+'" max="'+esc(defaultDate)+'"')+
    field('note','Note (optional)','text',entry?.note||'','maxlength="120"',false)+
    '<p class="sub">This increases your spending balance without changing your set-asides or scheduled milestone amounts.</p>'+
    (entry?'<button type="button" id="remove-extra" class="text">Delete extra income</button>':'');
  error.textContent='';
  const save=extras=>{
    savePlan({...plan,extras});
  };
  document.querySelector('#remove-extra')?.addEventListener('click',()=>{
    if(sheet.open)save(plan.extras.filter((_,j)=>j!==i));
  });
  form.onsubmit=event=>{
    event.preventDefault();
    const d=Object.fromEntries(new FormData(form)),amount=Math.round(Number(d.amount)*100);
    if(!entry&&localDay()>=plan.payday){
      error.textContent='This cycle has ended. Add new income in the current cycle.';return;
    }
    if(!Number.isSafeInteger(amount)||amount<=0||d.date<plan.start||d.date>defaultDate||!sources.includes(d.source)){
      error.textContent='Enter a positive amount and a received date within this cycle, no later than today.';
      return;
    }
    const extras=[...(plan.extras||[])];
    const next={amount,source:d.source,date:d.date,note:d.note.trim()};
    if(entry)extras[i]=next;else extras.push(next);
    save(extras);
  };
  sheet.showModal();
  form.elements.amount.focus();
}
function showPurchasePreview(){
  const amount=form.elements.amount, date=form.elements.date;
  const out=document.querySelector('#purchase-result');
  const update=()=>{
    const today=localDay();
    const info=date.value===today&&amount.validity.valid
      ? purchasePreview(plan,today,Math.round(Number(amount.value)*100)):null;
    let message='';
    if(info){
      const {end,left,days,rollsForward}=info;
      if(left<0)message=money(-left)+' over your budget through '+shortDate(end)+'. '+
        (rollsForward?'This shortfall reduces your next budget.':'This is your last budget before payday.');
      else if(left===0)message='Nothing left to spend through '+shortDate(end)+'.';
      else{
        const pace=Math.floor(left/days/100)*100;
        message=money(left)+' left through '+shortDate(end)+(days>1&&pace?' · about '+money(pace)+'/day.':'.');
      }
    }
    out.textContent=message;
    out.classList.toggle('preview-over',Boolean(info&&info.left<0));
  };
  amount.addEventListener('input',update);
  date.addEventListener('input',update);
  update();
}
function edit(kind,i){
  const missed=kind==='missed';
  if(missed)kind='expense';
  let fields='',title='',item,preview=false;
  if(kind==='mark'||kind==='expense'){
    const mark=kind==='mark';item=(mark?plan.marks:plan.expenses)[i];
    if(!mark&&!item&&(missed!==(localDay()>=plan.payday))){render();return;}
    preview=!mark&&!missed&&!item;
    title=missed?'Log a missed expense':(item?'Edit ': 'Add ')+(mark?'milestone':'expense');
    fields=mark
      ? field('name','Milestone name','text',item?.name||'','maxlength="60"')+field('date','Stretch ends on','date',item?.date||plan.start)+amt('amount','Budget for this stretch',item?.amount)
      : amt('amount','Amount',item?.amount)+(preview?'<div class="purchase-preview"><span>What if you spend this today?</span><div id="purchase-result" role="status" aria-atomic="true"></div><small>Based on what you’ve logged. Nothing is added until you save.</small></div>':'')+field('name','Note (optional)','text',item?.name==='Expense'?'':item?.name||'','maxlength="60"',false)+field('date','Date paid','date',item?.date||(missed?'':localDay()),'min="'+esc(plan.start)+'" max="'+esc([localDay(),shiftDay(plan.payday,-1)].sort()[0])+'"');
  }else{
    item=kind==='cycle'?plan:null;title=item?'Edit pay cycle':'New pay cycle';
    fields=field('start','Cycle starts','date',item?.start||localDay())+field('payday','Next payday','date',item?.payday||localDay(30))+amt('funds','Money available at start',item?.funds)+amt('reserve','Amount to save',item?.reserve??0);
  }
  document.querySelector('#title').textContent=title;
  document.querySelector('#fields').innerHTML=fields+(item&&['expense','mark'].includes(kind)?'<button type="button" id="remove" class="text">Delete '+kind.replace('mark','milestone')+'</button>':'');
  const err=document.querySelector('#error');err.textContent='';
  if(preview)showPurchasePreview();
  const remove=document.querySelector('#remove');
  if(remove)remove.onclick=()=>{
    if(!sheet.open)return;
    const next=JSON.parse(JSON.stringify(plan));
    if(kind==='mark'&&next.marks[i+1])next.marks[i+1].amount+=next.marks[i].amount;
    (kind==='mark'?next.marks:next.expenses).splice(i,1);
    savePlan(kind==='mark'?ensureFinalBudget(next,0):next);
  };
  form.onsubmit=e=>{
    e.preventDefault();const d=Object.fromEntries(new FormData(form));
    const p=kind==='new'?{marks:[],expenses:[]}:JSON.parse(JSON.stringify(plan));
    if(kind==='mark'||kind==='expense'){
      const list=kind==='mark'?p.marks:p.expenses, entry={name:d.name.trim(),date:d.date,amount:Math.round(Number(d.amount)*100)};
      if(kind==='expense'&&!item&&!missed&&localDay()>=plan.payday){err.textContent='This cycle has ended. To add a past expense, choose Log a missed expense in Activity.';return;}
      if(kind==='expense'&&(!Number.isSafeInteger(entry.amount)||entry.amount<=0||!validDate(entry.date)||entry.date>localDay())){
        err.textContent='Enter a positive amount and the date you paid.';return;
      }
      if(kind==='mark'&&!entry.name){err.textContent='Enter a milestone name.';return;}
      if(!entry.name)entry.name='Expense';
      if(i==null)list.push(entry);else list[i]=entry;
    }else Object.assign(p,{start:d.start,payday:d.payday,funds:Math.round(Number(d.funds)*100),reserve:Math.round(Number(d.reserve)*100)});
    p.marks.sort((a,b)=>a.date.localeCompare(b.date));
    let message='';
    if(p.start>=p.payday||p.start>localDay())message='Start on or before today and choose a later payday.';
    else if(p.reserve>p.funds)message='The savings goal exceeds the starting funds.';
    else if([...p.marks,...p.expenses,...(p.extras||[])].some(x=>x.date<p.start||x.date>=p.payday))message='Milestones, expenses and extra income must fall within this pay cycle.';
    else if(p.marks.some((m,j)=>j>0&&m.date===p.marks[j-1].date))message='Use a different end date for each stretch.';
    else if(p.marks.reduce((sum,m)=>sum+m.amount,0)>p.funds-p.reserve)message='Stretch budgets together can’t exceed spending money after savings.';
    else if((!demo||kind==='new')&&cycles.some((c,j)=>(kind==='new'||j!==index)&&p.start<c.payday&&c.start<p.payday))message='These dates overlap another pay cycle.';
    if(!message&&kind==='cycle'&&!demo)message=cycleGap(p.start,p.payday,plan);
    if(message){err.textContent=message;return;}
    savePlan(ensureFinalBudget(p,0));
  };
  sheet.showModal();
  if(kind==='expense')form.elements.amount.focus();
}
// A successful save closes the sheet synchronously. Ignore late submit events
// for that closed sheet, but leave the form retryable if storage failed.
form.addEventListener('submit', event=>{
  if(sheet.open)return;
  event.preventDefault();
  event.stopImmediatePropagation();
},true);
document.querySelector('#cancel').onclick=()=>sheet.close();
app.onclick=e=>{
  const action=e.target.closest('button')?.dataset.action;if(!action)return;
  if(storageIssue){if(action==='retry-storage')location.reload();return;}
  if(['Today','Plan','Activity'].includes(action))tab=action;
  else if(action==='new'||action==='setup-edit'){openSetup(action==='setup-edit');return;}
  else if(action==='current-cycle'){
    const current=activeCycleIndex();
    if(current>=0){index=current;plan=cycles[index];tab='Today';}
  }else if(action==='split'){openSplit();return;}
  else if(action==='spread'){openSpread();return;}
  else if(action==='demo'){
    demo=true;plan={start:localDay(-3),payday:localDay(27),funds:2000000,reserve:500000,marks:[{name:'First week',date:localDay(3),amount:100000},{name:'Mid-cycle',date:localDay(11),amount:400000},{name:'Final budget',date:localDay(26),amount:1000000}],expenses:[{name:'Lunch',date:localDay(),amount:18000},{name:'Metro recharge',date:localDay(-1),amount:20000}]};
  }else{
    const [kind,n]=action.split('-');
    if(kind==='select'){index=Number(n);plan=cycles[index];}
    else if(kind==='extra'){editExtra(n===undefined?null:Number(n));return;}
    else{edit(kind,n===undefined?null:Number(n));return;}
    if(plan)plan=ensureFinalBudget(plan);
  }render();
};
cycles=cycles.map(p=>ensureFinalBudget(p));
index=landingCycleIndex();
plan=cycles[index];
render();
window.addEventListener('focus',render);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
let shownDay=localDay();
setInterval(()=>{
  const today=localDay();
  if(today!==shownDay&&!document.hidden){shownDay=today;render();}
},15000);
