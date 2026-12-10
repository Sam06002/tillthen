'use strict';
const validDate = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
const validMoney = n => Number.isSafeInteger(n)&&n>=0;
const validEntries = a => Array.isArray(a)&&a.every(x=>x&&validDate(x.date)&&validMoney(x.amount));
function decodeCycles(data, legacy=false){
  if(!Array.isArray(data)||data.some(p=>!p||!validDate(p.start)||!validDate(p.payday)||p.start>=p.payday||
    !validMoney(p.funds)||!validMoney(p.reserve)||!validEntries(p.marks)||!validEntries(p.expenses)||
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
        (p.incomes && (p.reserve!==p.savings+p.investment||p.funds!==total(p.incomes)+(p.openingLeftover||0))))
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
const shiftDay = (date,offset) => {
  const d = new Date(date+'T12:00:00');
  d.setDate(d.getDate()+offset);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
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
  const spent = spentThrough(day);
  let priorTotal = 0, previous = null, next = null;
  for (const mark of p.marks) {
    if (mark.date >= day) { next = mark; break; }
    priorTotal += mark.amount;
    previous = mark;
  }
  const stretch = next ? next.amount : day>=p.payday ? 0 : p.funds - p.reserve - priorTotal;
  const previousSpent = previous ? spentThrough(previous.date) : 0;
  const extras=extraThrough(p,day);
  const previousExtras=previous?extraThrough(p,previous.date):0;
  const newIncome=extras-previousExtras;
  const carry = priorTotal + previousExtras - previousSpent;
  const stretchSpent = spent - previousSpent;
  const available = stretch + carry + newIncome;
  return {spent,stretch,carry,stretchSpent,available,left:available-stretchSpent,next,extras,newIncome};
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

if (typeof module === 'object') module.exports = {
  budget, purchasePreview, validDate, localDay, shiftDay, monthlyPayday, dayCount, readCycles, storeCycles, decodeCycles
};
