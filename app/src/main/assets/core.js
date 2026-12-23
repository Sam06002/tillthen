'use strict';
const validDate = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
const validMoney = n => Number.isSafeInteger(n)&&n>=0;
const fixedReserve = p => (p.fixedBills??0)+(p.setAsides||[]).reduce((n,x)=>n+x.amount,0);
const validEntries = a => Array.isArray(a)&&a.every(x=>x&&validDate(x.date)&&validMoney(x.amount));
function decodeCycles(data, legacy=false){
  if(!Array.isArray(data)||data.some(p=>!p||!validDate(p.start)||!validDate(p.payday)||p.start>=p.payday||
    !validMoney(p.funds)||!validMoney(p.reserve)||!validMoney(p.fixedBills??0)||
    (p.setAsides!=null&&(!Array.isArray(p.setAsides)||p.setAsides.some(x=>!x||typeof x.name!=='string'||!x.name.trim()||x.name.length>60||!validMoney(x.amount))))||!validEntries(p.marks)||!validEntries(p.expenses)||
    (p.extras!=null&&!validEntries(p.extras))||
    (p.incomes!=null&&(!validEntries(p.incomes)||!validMoney(p.savings)||!validMoney(p.investment)))))
    throw new Error('Invalid budget data');
  if(!legacy){
    const sorted=data.slice().sort((a,b)=>a.start.localeCompare(b.start));
    for(const [i,p] of sorted.entries()){
      const entries=[...p.marks,...p.expenses,...(p.incomes||[]),...(p.extras||[])];
      const total=rows=>rows.reduce((n,x)=>n+x.amount,0);
      if(p.reserve>p.funds || !validMoney(p.openingLeftover??0) ||
        entries.some(x=>x.date<p.start||x.date>=p.payday) ||
        p.marks.some((m,j)=>j>0&&m.date<=p.marks[j-1].date) ||
        total(p.marks)>p.funds-p.reserve || (i>0&&p.start<sorted[i-1].payday) ||
        !validMoney(total(p.expenses)) || !validMoney(p.funds+total(p.extras||[])) ||
        (p.incomes && (p.reserve!==p.savings+p.investment+fixedReserve(p)||p.funds!==total(p.incomes)+(p.openingLeftover||0))))
        throw Error('Inconsistent budget data');
    }
    return data;
  }
  return decodeCycles(data.map(p=>{
    let previous=0;
    return {...p,marks:p.marks.map(m=>{
      const amount=m.amount-previous;
      if(!validMoney(amount))throw new Error('Invalid legacy budget amounts');
      previous=m.amount;
      return {...m,amount};
    })};
  }));
}
const localDay = (offset=0, now=Date.now()) => {
  const d = new Date(now); d.setDate(d.getDate() + offset);
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
};
// Calendar arithmetic is independent of the phone's offset and DST. Only
// converting a clock timestamp into today's date depends on the local zone.
const shiftDay = (date,offset) => {
  const d=new Date(date+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate()+offset);
  return d.toISOString().slice(0,10);
};
const monthlyPayday = (start,anchor,months=1) => {
  const d=new Date(start+'T12:00:00Z');
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
  const last=new Date(d);last.setUTCMonth(last.getUTCMonth()+1,0);
  d.setUTCDate(Math.min(anchor,last.getUTCDate()));
  return d.toISOString().slice(0,10);
};
function extraThrough(p,date){
  return (p.extras||[]).filter(x=>x.date<=date).reduce((n,x)=>n+x.amount,0);
}
function budget(p,day) {
  const spentThrough = date => p.expenses.filter(e=>e.date<=date).reduce((s,e)=>s+e.amount,0);
  const reportDay=day>=p.payday?shiftDay(p.payday,-1):day;
  const spent = spentThrough(reportDay);
  let priorTotal = 0, previous = null, next = null;
  for (const mark of p.marks) {
    if (mark.date >= reportDay) { next = mark; break; }
    priorTotal += mark.amount;
    previous = mark;
  }
  const stretch = day>=p.payday || !next ? p.funds-p.reserve-priorTotal : next.amount;
  const previousSpent = previous ? spentThrough(previous.date) : 0;
  const extras=extraThrough(p,reportDay);
  const previousExtras=previous?extraThrough(p,previous.date):0;
  const newIncome=extras-previousExtras;
  const carry = priorTotal + previousExtras - previousSpent;
  const stretchSpent = spent - previousSpent;
  const available = stretch + carry + newIncome;
  return {spent,stretch,carry,stretchSpent,available,left:available-stretchSpent,next:day>=p.payday?null:next,extras,newIncome};
}
const planRemaining = p => p.funds-p.reserve-p.marks.reduce((sum,m)=>sum+m.amount,0);
// The persistence schema stores stretch amounts. Cumulative limits are a
// presentation/editor contract, so old backups do not need a migration.
function cumulativeCheckpoints(marks){
  let running=0;
  return marks.map(m=>({...m,cumulative:running+=m.amount}));
}
function stretchesFromCumulative(limits,pool){
  if(!validMoney(pool))throw Error('Invalid spending pool.');
  let previous=0;
  return limits.map(limit=>{
    if(!validMoney(limit)||limit<previous||limit>pool)throw Error('Cumulative limits must increase or stay equal and fit your spending pool.');
    const amount=limit-previous;previous=limit;return amount;
  });
}
function reviseCheckpoint(p,i,change,today){
  const rows=cumulativeCheckpoints(p.marks);
  const mark=rows[i], prior=rows[i-1], next=rows[i+1];
  if(!mark||mark.date<today||today>=p.payday)throw Error('Closed checkpoints cannot be changed.');
  if(typeof change.name!=='string'||!change.name.trim()||change.name.length>60)throw Error('Enter a checkpoint name.');
  if(!validDate(change.date)||change.date<today||change.date<p.start||change.date>=p.payday||
    (prior&&change.date<=prior.date)||(next&&change.date>=next.date)||(!next&&change.date!==mark.date))
    throw Error('Choose a date between adjacent checkpoints; change payday in plan details.');
  const limits=rows.map((m,j)=>j===i?change.cumulative:m.cumulative);
  const amounts=stretchesFromCumulative(limits,p.funds-p.reserve);
  return p.marks.map((m,j)=>({...m,...(j===i?{name:change.name.trim(),date:change.date}:{}),amount:amounts[j]}));
}
function removeCheckpoint(p,i,today){
  const mark=p.marks[i], next=p.marks[i+1];
  if(!mark||!next||mark.date<today||today>=p.payday)throw Error('Only a current or upcoming checkpoint before the final deadline can be removed.');
  return p.marks.flatMap((m,j)=>j===i?[]:[{...m,amount:j===i+1?m.amount+mark.amount:m.amount}]);
}
const activeCycleIndex = (cycles,day) => cycles.findIndex(c=>c.start<=day&&day<c.payday);
function landingCycleIndex(cycles,day){
  const active=activeCycleIndex(cycles,day);
  if(active>=0)return active;
  return cycles.reduce((latest,c,i)=>c.start<=day&&(latest<0||c.payday>cycles[latest].payday)?i:latest,-1);
}
function closingAmount(p){return budget(p,p.payday).left;}
function daysAndPace(day,end,left){
  const days=Math.max(0,dayCount(day,end));
  return {days,paisePerDay:days?Math.floor(Math.max(0,left)/days):0};
}
function todayBudget(p,day){
  const info=budget(p,day);
  const final=shiftDay(p.payday,-1);
  const closed=day>=p.payday;
  const end=closed?final:info.next?.date||final;
  return {...info,end,closed,lastDay:day===final||day===p.payday,...daysAndPace(day,end,info.left)};
}
const rupees=new Intl.NumberFormat('en-IN',{maximumFractionDigits:2});
function formatMoney(paise){
  if(!Number.isSafeInteger(paise))throw Error('Invalid amount');
  // Split before formatting so large exact paise don't vanish as floats.
  const amount=Math.abs(paise), fraction=String(amount%100).padStart(2,'0').replace(/0+$/,'');
  return (paise<0?'-':'')+'₹'+rupees.format(Math.floor(amount/100))+(fraction?'.'+fraction:'');
}
// A hypothetical expense never enters the saved plan.
function purchasePreview(p,day,amount) {
  if(!validDate(day)||day<p.start||day>=p.payday||!Number.isSafeInteger(amount)||amount<=0)return null;
  const info=budget(p,day), finalDate=shiftDay(p.payday,-1);
  const end=info.next?.date||finalDate;
  const left=info.left-amount;
  if(!Number.isSafeInteger(left))return null;
  return {end,left,days:dayCount(day,end),rollsForward:end<finalDate};
}
const dayCount = (start,end) => 1+(Date.parse(end)-Date.parse(start))/86400000;

function readCycles(storage, key) {
  const current = storage.getItem(key);
  return decodeCycles(JSON.parse(current ?? storage.getItem('finco.cycles.v1') ?? '[]'), current === null);
}

function storeCycles(storage, key, records) {
  decodeCycles(records);
  storage.setItem(key, JSON.stringify(records));
}

// Pure statistics: dates are inclusive up to the day before payday.
function cycleSummary(plan,day){
  const end=shiftDay(plan.payday,-1), through=day<end?day:end;
  const totalDays=dayCount(plan.start,end), elapsed=Math.max(0,dayCount(plan.start,through));
  const spent=budget(plan,through).spent, spendable=plan.funds-plan.reserve+extraThrough(plan,through);
  const dayShare=elapsed/totalDays, spendShare=spendable>0?spent/spendable:spent>0?1:0;
  const paceDelta=Math.floor(spendable*dayShare)-spent;
  const categories=new Map();
  for(const entry of plan.expenses)if(entry.date<=through){
    const name=expenseCategories.includes(entry.category)?entry.category:'Uncategorized';
    categories.set(name,(categories.get(name)||0)+entry.amount);
  }
  return {spent,spendable,dayShare,spendShare,paceDelta,categories:[...categories].sort((a,b)=>b[1]-a[1])};
}
const expenseCategories=['Food','Transport','Bills','Shopping','Health','Other'];
function ledgerEntries(records,selected,day,filters){
  const query=filters.query.trim().toLocaleLowerCase();
  return records.flatMap((cycle,cycleIndex)=>{
    const closed=cycle.payday<=day;
    if(filters.scope==='selected'&&cycleIndex!==selected)return [];
    if(filters.scope==='current'&&!(cycle.start<=day&&!closed)||filters.scope==='past'&&!closed)return [];
    return [['expense',cycle.expenses],['extra',cycle.extras||[]]].flatMap(([type,items])=>
      items.map((entry,entryIndex)=>({entry,entryIndex,type,cycle,cycleIndex}))
    );
  }).filter(({entry,type})=>{
    if(filters.type!=='all'&&filters.type!==type)return false;
    if(filters.category!=='all'&&(type!=='expense'||(entry.category||'Uncategorized')!==filters.category))return false;
    const raw=(entry.amount/100).toString();
    const money=formatMoney(entry.amount);
    return !query||[entry.name,entry.note,entry.source,entry.category,raw,money].some(x=>String(x??'').toLocaleLowerCase().includes(query));
  }).sort((a,b)=>b.entry.date.localeCompare(a.entry.date)||b.entryIndex-a.entryIndex||Number(b.cycleIndex===selected)-Number(a.cycleIndex===selected));
}
if (typeof module === 'object') module.exports = {
  budget, cycleSummary, ledgerEntries, expenseCategories, todayBudget, closingAmount, planRemaining, activeCycleIndex, landingCycleIndex, formatMoney, purchasePreview, validDate, localDay, shiftDay, monthlyPayday, dayCount, readCycles, storeCycles, decodeCycles, cumulativeCheckpoints, stretchesFromCumulative, reviseCheckpoint, removeCheckpoint
};
