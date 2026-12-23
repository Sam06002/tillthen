const test = require('node:test');
const assert = require('node:assert/strict');
const {budget,cycleSummary,ledgerEntries,todayBudget,closingAmount,landingCycleIndex,formatMoney,purchasePreview,readCycles,storeCycles,decodeCycles,monthlyPayday,localDay,shiftDay,dayCount,cumulativeCheckpoints,stretchesFromCumulative,reviseCheckpoint,removeCheckpoint}=require('../app/src/main/assets/core.js');
const date=n=>'2026-12-'+String(n).padStart(2,'0');
const plan={start:date(1),payday:date(16),funds:600000,reserve:100000,marks:[
  {name:'Week one',date:date(7),amount:100000},{name:'Next',date:date(15),amount:400000}
],expenses:[{name:'Lunch',date:date(7),amount:80000}]};
for(const [amount,before,after] of [[80000,20000,420000],[100000,0,400000],[120000,-20000,380000]]){
  test('Rollover after '+amount+' paise spent',()=>{
    const p={...plan,expenses:[{date:date(7),amount}]};
    assert.equal(budget(p,date(7)).left,before);
    assert.equal(budget(p,date(8)).left,after);
  });
}
test('Extra income opens on its received date, including paise',()=>{
  const p={...plan,extras:[{date:date(8),amount:1050}]};
  assert.equal(budget(p,date(7)).left,20000);
  assert.equal(budget(p,date(8)).left,421050);
});
test('Legacy caps migrate once; failed writes preserve the last good record',()=>{
  const db=new Map([['finco.cycles.v1',JSON.stringify([{...plan,marks:[plan.marks[0],{...plan.marks[1],amount:500000}]}])]]);
  const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
  const data=readCycles(storage,'current');
  assert.deepEqual(data,[plan]);storeCycles(storage,'current',data);
  assert.deepEqual(readCycles(storage,'current'),data);
  storage.setItem=()=>{throw Error('full');};
  assert.throws(()=>storeCycles(storage,'current',[]));
  assert.deepEqual(readCycles(storage,'current'),data);
});
test('Civil dates handle midnight, changed phone timezone, clock rollback and DST',()=>{
  const original=process.env.TZ;
  try{
    const timestamp=Date.parse('2026-12-07T20:00:00Z');
    process.env.TZ='Asia/Kolkata';assert.equal(localDay(0,timestamp),date(8));
    assert.equal(localDay(0,timestamp-86400000),date(7));
    process.env.TZ='America/Los_Angeles';assert.equal(localDay(0,timestamp),date(7));
    assert.equal(shiftDay('2026-03-08',1),'2026-03-09');assert.equal(dayCount('2026-03-07','2026-03-09'),3);
    assert.equal(monthlyPayday('2028-01-31',31),'2028-02-29');
  }finally{if(original===undefined)delete process.env.TZ;else process.env.TZ=original;}
});
test('No spendable money and historical adjustment',()=>{
  const next={...plan,marks:[],expenses:[],reserve:plan.funds};
  assert.equal(budget(next,date(2)).left,0);
  assert.equal(budget({...plan,expenses:[]},date(16)).left,500000);
  assert.equal(budget(next,date(2)).left,0);
});

test('Purchase preview matches logged balance without saving or changing the plan',()=>{
  const before=JSON.stringify(plan);
  const a=purchasePreview(plan,date(8),150000);
  assert.deepEqual(a,{end:date(15),left:270000,days:8,rollsForward:false});
  assert.equal(a.left,budget({...plan,expenses:[...plan.expenses,{date:date(8),amount:150000}]},date(8)).left);
  assert.equal(JSON.stringify(plan),before);
});
test('Preview handles a zero balance, carry-forward shortfall, received extras and payday bounds',()=>{
  assert.equal(purchasePreview(plan,date(7),20000).left,0);
  const a=purchasePreview(plan,date(7),35000);
  assert.equal(a.left,-15000);
  assert.equal(a.rollsForward,true);
  assert.equal(purchasePreview({...plan,extras:[{date:date(8),amount:1050}]},date(8),150001).left,271049);
  for(const amount of [NaN,0,-1,.5,Infinity,Number.MAX_SAFE_INTEGER+1])
    assert.equal(purchasePreview(plan,date(7),amount),null);
  assert.equal(purchasePreview(plan,date(16),100),null);
  assert.equal(purchasePreview(plan,'',100),null);
});

test('A historical correction updates rollover in exact paise without touching the next cycle',()=>{
  const prior={...plan,expenses:[{name:'Lunch',date:date(7),amount:80001}],
    extras:[{date:date(7),amount:1049},{date:date(8),amount:1050}]};
  const next={start:date(16),payday:date(31),funds:210005,reserve:10000,
    marks:[{name:'Next payday',date:date(30),amount:200005}],expenses:[]};
  const corrected={...prior,expenses:[{...prior.expenses[0],amount:120002}]};
  assert.equal(budget(prior,date(8)).left,422098);
  assert.equal(budget(corrected,date(8)).left,382097);
  assert.equal(budget(corrected,date(16)).left,382097);
  assert.equal(budget(next,date(16)).left,200005);
  assert.deepEqual(decodeCycles([corrected,next]),[corrected,next]);
});

test('An explicit opening leftover is counted once, not on top of the stored pool',()=>{
  const next={start:date(16),payday:date(31),funds:215005,reserve:10000,
    incomes:[{date:date(16),amount:210005}],openingLeftover:5000,savings:10000,investment:0,
    marks:[{name:'Next payday',date:date(30),amount:205005}],expenses:[]};
  const data=decodeCycles(JSON.parse(JSON.stringify([next])))[0];
  assert.equal(budget(data,date(16)).left,205005);
  assert.equal(purchasePreview(data,date(16),1).left,205004);
});

for(const [name,schedule,payday,firstBalance,secondBalance,closingBalance] of [
  ['monthly','monthly','2026-02-28',224926,474926,974957],
  ['four-weeks','four-weeks','2026-03-04',114981,264981,565031]
]){
  test('Saved v0.6 '+name+' plan survives a round trip with exact paise',()=>{
    const fixture=require('./fixtures/v0.6-'+name+'.json');
    const key='tillthen.cycles.v2', old=JSON.stringify(fixture), db=new Map([[key,old]]);
    const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
    const cycles=readCycles(storage,key), [p]=cycles;
    assert.deepEqual(cycles,fixture);
    assert.equal(db.get(key),old,'Opening the old plan must not rewrite it');
    assert.equal(p.payday,payday);
    assert.equal(p.schedule,schedule);
    assert.equal(budget(p,p.start).left,firstBalance);
    assert.equal(budget(p,shiftDay(p.marks[0].date,1)).left,secondBalance);
    assert.equal(budget(p,payday).left,closingBalance);
    assert.equal(p.marks.reduce((sum,m)=>sum+m.amount,0),p.funds-p.reserve);
    storeCycles(storage,key,cycles);
    assert.deepEqual(readCycles(storage,key),fixture);
  });
}

test('Payday closes the cycle without a zero divisor or changing the stored allocations',()=>{
  const snapshot=JSON.stringify(plan);
  assert.equal(todayBudget(plan,date(15)).days,1);
  assert.equal(todayBudget(plan,date(15)).lastDay,true);
  const closing=todayBudget(plan,date(16));
  assert.equal(closing.closed,true);
  assert.equal(closing.lastDay,true);
  assert.equal(closing.days,0);
  assert.equal(closing.paisePerDay,0);
  assert.equal(closing.left,420000);
  assert.equal(JSON.stringify(plan),snapshot);
});
test('Closing includes unallocated money once, and excludes income paid on the next payday',()=>{
  const p={...plan,marks:[plan.marks[0],{...plan.marks[1],amount:200000}],
    extras:[{date:date(15),amount:1501},{date:date(16),amount:60000}]};
  assert.equal(todayBudget(p,date(15)).left,221501);
  assert.equal(closingAmount(p),421501);
  assert.equal(todayBudget(p,date(20)).left,421501);
  assert.equal(closingAmount({...p,marks:[p.marks[0]]}),421501);
});
test('Zero and overspent budgets have zero daily pace; exact paise render in Indian format',()=>{
  for(const spent of [100000,120000]){
    const p={...plan,expenses:[{date:date(6),amount:spent}]};
    assert.equal(todayBudget(p,date(6)).paisePerDay,0);
  }
  assert.equal(formatMoney(-20000),'-₹200');
  assert.equal(formatMoney(12500005),'₹1,25,000.05');
  assert.equal(formatMoney(Number.MAX_SAFE_INTEGER),'₹9,00,71,99,25,47,409.91');
});
test('Active cycle takes over on its start date; a future cycle never becomes the landing view',()=>{
  const following={...plan,start:date(16),payday:date(30)};
  assert.equal(landingCycleIndex([following,plan],date(8)),1);
  assert.equal(landingCycleIndex([following,plan],date(16)),0);
  assert.equal(landingCycleIndex([following],date(15)),-1);
});

test('Insights compare money actually available against dated spend and categorize old entries',()=>{
  const p={...plan,expenses:[{...plan.expenses[0],category:'Food'},{date:date(9),amount:17051}],
    extras:[{date:date(9),amount:2350}]};
  const day8=cycleSummary(p,date(8));
  assert.equal(day8.spendable,500000);assert.equal(day8.spent,80000);
  assert.deepEqual(day8.categories,[['Food',80000]]);
  const closed=cycleSummary(p,date(17));
  assert.equal(closed.dayShare,1);assert.equal(closed.spendable,502350);
  assert.deepEqual(closed.categories,[['Food',80000],['Uncategorized',17051]]);
});
test('Ledger filters include matching income, preserve duplicate expenses, and separate past cycles',()=>{
  const p={...plan,expenses:[plan.expenses[0],{...plan.expenses[0]}],
    extras:[{date:date(8),amount:1000,note:'Side job'}]};
  const f={scope:'all',type:'all',category:'all',query:''};
  assert.equal(ledgerEntries([p],0,date(8),f).length,3);
  assert.equal(ledgerEntries([p],0,date(8),{...f,type:'extra',query:'side'}).length,1);
  assert.equal(ledgerEntries([p],0,date(8),{...f,scope:'past'}).length,0);
  assert.deepEqual(ledgerEntries([p],0,date(16),{...f,scope:'past',type:'expense'}).map(x=>x.entryIndex),[1,0]);
});
test('Named set-asides are validated without changing older savings records',()=>{
  const p={...plan,savings:42000,investment:40000,fixedBills:8000,
    incomes:[{date:date(1),amount:600000}],setAsides:[{name:'SIP',amount:10000}]};
  assert.deepEqual(decodeCycles([p]),[p]);
  assert.throws(()=>decodeCycles([{...p,setAsides:[{name:'Bad',amount:-1}]}]));
  assert.throws(()=>decodeCycles([{...p,reserve:99999}]));
});

test('Cumulative checkpoint edits preserve later limits and stored stretch format',()=>{
  const p={...plan,funds:900000,reserve:100000,marks:[
    {name:'First',date:date(5),amount:100000},
    {name:'Middle',date:date(10),amount:400000},
    {name:'Last',date:date(15),amount:300000}
  ]};
  const changed=reviseCheckpoint(p,1,{name:'Middle',date:date(10),cumulative:450000},date(6));
  assert.deepEqual(changed.map(m=>m.amount),[100000,350000,350000]);
  assert.deepEqual(cumulativeCheckpoints(changed).map(m=>m.cumulative),[100000,450000,800000]);
  assert.deepEqual(p.marks.map(m=>m.amount),[100000,400000,300000]);
  assert.deepEqual(decodeCycles([{...p,marks:changed}])[0].marks,changed);
  assert.throws(()=>reviseCheckpoint(p,1,{name:'Middle',date:date(10),cumulative:90000},date(6)));
  assert.throws(()=>reviseCheckpoint(p,1,{name:'Middle',date:date(10),cumulative:850000},date(6)));
  assert.throws(()=>reviseCheckpoint(p,0,{name:'First',date:date(6),cumulative:100000},date(6)),/Closed/);
  assert.throws(()=>reviseCheckpoint(p,2,{name:'Last',date:date(14),cumulative:800000},date(6)),/payday/);
  const removed=removeCheckpoint(p,1,date(6));
  assert.deepEqual(removed.map(m=>m.amount),[100000,700000]);
  assert.throws(()=>removeCheckpoint(p,2,date(6)));
  assert.deepEqual(stretchesFromCumulative([100000,100000,800000],800000),[100000,0,700000]);
  assert.deepEqual(stretchesFromCumulative([0],0),[0]);
});
