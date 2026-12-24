'use strict';

// Setup reuses the existing sheet. All changes stay in a draft until Save.
const setupDraftKey='tillthen.setup.draft';
function openSetup(existing=false, resumed=null, repace=false) {
  const original = existing ? plan : null;
  const sampleEdit=existing&&demo;
  const today=localDay();
  const last=cycles.reduce((latest,c)=>!latest||c.payday>latest.payday?c:latest,null);
  const followsClosedCycle=!existing&&last&&last.payday<=today;
  const start=followsClosedCycle?last.payday:today;
  const length=followsClosedCycle?Math.min(366,dayCount(last.start,shiftDay(last.payday,-1))):30;
  const source=original||(followsClosedCycle?last:null);
  const schedule=['monthly','four-weeks'].includes(source?.schedule)?source.schedule:'custom';
  const paydayAnchor=source?.paydayAnchor>=1&&source?.paydayAnchor<=31
    ? source.paydayAnchor:Number((source?.payday||start).slice(-2));
  function dateSuggestion(from,mode,anchor,skipPast=false){
    if(mode==='monthly'){
      if(!Number.isInteger(anchor)||anchor<1||anchor>31)return '';
      let offset=1, next=monthlyPayday(from,anchor,offset);
      while(skipPast&&next<=today&&offset<12)next=monthlyPayday(from,anchor,++offset);
      return next;
    }
    return shiftDay(from,mode==='four-weeks'?28:length);
  }
  const nextPayday=dateSuggestion(start,schedule,paydayAnchor,true);
  const carriedTargets=!!followsClosedCycle&&!!(last.savings||last.investment||last.reserve);
  const draft = original
    ? {start:original.start,payday:original.payday,incomes:original.incomes.map(x=>({...x})),
       savings:original.savings,investment:original.investment,marks:original.marks.map(x=>({...x})),schedule,paydayAnchor}
    : {start,payday:nextPayday>today?nextPayday:shiftDay(today,1),incomes:[{source:'Salary',date:today,amount:null,note:''}],
       savings:followsClosedCycle?(last.savings??last.reserve):0,
       investment:followsClosedCycle?(last.investment??0):0,marks:[],schedule,paydayAnchor};
  const previousLeftover=followsClosedCycle?Math.max(0,closingAmount(last)):0;
  draft.fixedBills=source?.fixedBills||0;
  draft.setAsides=(source?.setAsides||[]).map(x=>({...x}));
  draft.openingLeftover=original?.openingLeftover||0;
  const stages=['Add your income','Set money aside','Plan your spending dates'];
  const heading=document.querySelector('#title'), fields=document.querySelector('#fields');
  const error=document.querySelector('#error'), submit=form.querySelector('.primary');
  const cancel=document.querySelector('#cancel');
  let step=repace?2:0, pace=repace&&['single','weekly','daily'].includes(original?.pace)?original.pace:'weekly', given={}, lastSplit, datePreview=null, detailsOpen=!!existing;
  if(resumed){
    Object.assign(draft,resumed.draft);
    ({step,pace,given,lastSplit,datePreview}=resumed);
  }
  function draftControls(){
    if(step!==0)return [...fields.querySelectorAll('input,select')].filter(x=>x.id!=='pacing-style');
    // Keep the existing saved-draft order even though the fields moved visually.
    return ['start','schedule','paydayAnchor','payday',
      ...draft.incomes.flatMap((_,i)=>['source-','income-','received-','note-'].map(prefix=>prefix+i))]
      .map(name=>form.elements[name]);
  }
  function remember(){
    if(sampleEdit)return;
    const values=draftControls().map(x=>x.value);
    const snapshot={existing,repace,originalStart:original?.start,step,pace,given,lastSplit,datePreview,draft,values,checkpointInputMode:"cumulative"};
    try{localStorage.setItem(setupDraftKey,JSON.stringify(snapshot));}catch{}
  }
  const cents = value => Math.round(Number(value)*100);
  const sum = rows => rows.reduce((n,x)=>n+x.amount,0);
  const spendable = () => sum(draft.incomes)+draft.openingLeftover-draft.savings-draft.investment-fixedReserve(draft);
  const checkpoints = () => {
    const rows=[], size=pace==='single'?dayCount(draft.start,shiftDay(draft.payday,-1)):pace==='daily'?1:7;
    for(let start=draft.start;start<draft.payday;start=shiftDay(start,size)){
      const end=[shiftDay(start,size-1),shiftDay(draft.payday,-1)].sort()[0];
      rows.push({start,end,name:pace==='single'?'Through payday':(pace==='daily'?'Day ':'Week ')+(rows.length+1)});
    }
    // Split by days so a short final week does not get a full week's money.
    let d=draft.start, days=0;
    while(d<draft.payday){days++;d=shiftDay(d,1);}
    let used=0, prefix=0;
    return rows.map(row=>{
      for(let date=row.start;date<=row.end;date=shiftDay(date,1))used++;
      const cumulative=used===days?spendable():Math.min(spendable(),Math.round(spendable()*used/days/100)*100);
      const allocation=cumulative-prefix;prefix=cumulative;
      return {...row,amount:given[row.end]??allocation};
    });
  };
  const saveCheckpointInputs = () => {
    const inputs=[...fields.querySelectorAll('[data-checkpoint]')];
    if(inputs.some(input=>input.value===''||!input.validity.valid))return false;
    try{
      const amounts=stretchesFromCumulative(inputs.map(input=>cents(input.value)),spendable());
      inputs.forEach((input,i)=>{given[input.dataset.checkpoint]=amounts[i];});
      return true;
    }catch{return false;}
  };
  const refreshRemaining = () => {
    const inputs=[...fields.querySelectorAll('[data-checkpoint]')];
    const last=inputs.at(-1);
    const remainder=spendable()-cents(last?.value??0);
    const target=fields.querySelector('#setup-remaining');
    if(target)target.textContent=remainder<0?money(-remainder)+' over the available amount':money(remainder)+' unallocated';
    let previous=0;
    for(const input of inputs){
      const cumulative=cents(input.value), delta=cumulative-previous;
      input.parentElement.querySelector('.setup-total').textContent=
        input.value===''?'Enter a cumulative limit.':delta<0?'Must be at least the preceding limit.':money(delta)+' for this stretch';
      previous=cumulative;
    }
  };
  const incomeRows = () => draft.incomes.map((_,i)=>({
    source:form.elements['source-'+i].value,
    date:form.elements['received-'+i].value,
    amount:form.elements['income-'+i].value===''?null:cents(form.elements['income-'+i].value),
    note:form.elements['note-'+i].value.trim()
  }));
  const captureDates = () => {
    draft.start=form.elements.start.value;
    draft.payday=form.elements.payday.value;
    draft.schedule=form.elements.schedule.value;
    if(draft.schedule==='monthly')draft.paydayAnchor=Number(form.elements.paydayAnchor.value);
    draft.incomes=incomeRows();
  };
  const summary = text => '<div class="panel setup-summary">'+text+'</div>';
  const choices = (label, html) => '<label>'+label+html+'</label>';
  const msg = value => {error.textContent=value;};
  function adjustedBudgets(payday){
    const final=shiftDay(payday,-1);
    const marks=original.marks.filter(m=>m.date<=final).map(m=>({...m}));
    const moved=original.marks.filter(m=>m.date>final);
    const total=sum(moved);
    if(payday!==original.payday){
      const last=marks.at(-1);
      if(last?.date===final)last.amount+=total;
      else marks.push({name:'Final budget',date:final,amount:total});
    }
    return {marks,moved,total,final};
  }
  function dateChangePreview(){
    if(!datePreview)return '';
    const {moved,total,final,marks}=datePreview;
    const note=moved.length
      ? '<p>'+money(total)+' from '+moved.length+' later '+(moved.length===1?'budget moves':'budgets move')+' into the budget ending '+shortDate(final)+'.</p>'+
        '<ul>'+moved.map(m=>'<li>'+esc(m.name)+' · '+shortDate(m.date)+' · '+money(m.amount)+'</li>').join('')+'</ul>'
      : '<p>Existing spending limits stay the same. The last spending day is now '+shortDate(final)+'.</p>';
    return '<section class="panel date-preview"><b>Review payday change</b>'+note+
      '<p>New budget through '+shortDate(final)+': '+money(marks.at(-1)?.amount||0)+'.</p>'+
      '<p>Expenses are not moved. Save plan to apply these dates.</p></section>';
  }
  const renderStep = () => {
    heading.textContent=stages[step];
    form.dataset.setup='true';
    submit.textContent=(existing?step===1:step===2)?'Save plan':'Continue';
    cancel.textContent=step?'Back':'Cancel';
    msg('');
    let body='<p class="sub setup-step">Step '+(step+1)+' of '+(existing?2:3)+'</p>';
    if(step===0){
      body+='<p class="sub">Enter the money you’ve already received.</p>'+
        '<div class="setup-amount">'+amt('income-0','Amount received',draft.incomes[0].amount)+'</div>'+
        field('payday','Next payday','date',draft.payday)+
        '<details id="setup-details"'+(detailsOpen||draft.incomes.length>1?' open':'')+'><summary>More options</summary>'+
        (followsClosedCycle?'<p class="sub">Starts on your previous payday. Use the actual date you received your new income.</p>':'')+
        field('start','Cycle starts','date',draft.start)+
        choices('Payday schedule','<select name="schedule">'+[['custom','Custom dates'],['monthly','Same day each month'],['four-weeks','Every four weeks']].map(([value,label])=>
          '<option value="'+value+'"'+(draft.schedule===value?' selected':'')+'>'+label+'</option>').join('')+'</select>')+
        '<div id="monthly-anchor"'+(draft.schedule==='monthly'?'':' hidden')+'>'+field('paydayAnchor','Usual day of the month','number',draft.paydayAnchor,'min="1" max="31" step="1" inputmode="numeric"'+(draft.schedule==='monthly'?'':' disabled'))+
        '<p class="sub">If the month is shorter, use its last day.</p></div>'+
        draft.incomes.map((x,i)=>'<fieldset class="income-entry"><legend>'+(i===0?'First income':'Income '+(i+1))+'</legend>'+
          choices('Income source','<select name="source-'+i+'"><option'+(x.source==='Salary'?' selected':'')+'>Salary</option><option'+(x.source==='Other income'?' selected':'')+'>Other income</option></select>')+
          (i?amt('income-'+i,'Amount received',x.amount):'')+field('received-'+i,'Date received','date',x.date)+
          field('note-'+i,'Income note (optional)','text',x.note,'maxlength="120"',false)+
          (draft.incomes.length>1?'<button class="text" type="button" data-remove="'+i+'">Remove income '+(i+1)+'</button>':'')+'</fieldset>').join('')+
        '<button type="button" class="text" id="add-income">Add another income</button></details>';
    } else if(step===1){
      body+=summary('<b>'+money(sum(draft.incomes))+'</b> total income')+dateChangePreview()+
        '<p class="sub">'+(carriedTargets?'Savings and investing are prefilled from your last plan. Review or change them below. ':'Set aside what you want to save or invest. ')+'Till Then won’t move any money.</p>'+
        amt('savings','Set aside for savings',draft.savings)+amt('investment','Set aside for investing',draft.investment)+amt('fixedBills','Set aside for fixed bills',draft.fixedBills??0)+
        '<p id="spendable-preview" aria-live="polite"></p>';
    } else {
      const previous=cycles.find(c=>c.payday===draft.start);
      body+=summary('<b>'+money(spendable())+'</b> to split across spending dates')+
        (repace?'<p class="sub">Saving replaces this cycle’s spending dates and recalculates rollover. Logged expenses and income won’t change.</p>':'')+
        (previous?'<p class="sub">Previous cycle: '+closingBalance(previous)+'.</p>':'')+
        '<p class="sub">Within this pay cycle, anything left carries into the next stretch. If you go over, it reduces the next stretch. The next cycle starts with its own opening amounts.</p>'+
        '<label>Pacing style<select id="pacing-style">'+[['single','Single bucket till payday'],['weekly','Weekly checkpoints'],['daily','Daily allowance']].map(([id,label])=>
          '<option value="'+id+'"'+(pace===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
        '<p id="setup-remaining" aria-live="polite"></p>'+
        '<p class="sub">Enter the total you plan to spend through each date. Later totals must be at least as high.</p>'+
        '<div class="setup-checkpoints">'+cumulativeCheckpoints(checkpoints()).map(row=>'<label>'+row.name+' · Total through '+pretty(row.end)+
          '<input type="number" min="0" step=".01" max="999999999" required inputmode="decimal" value="'+(row.cumulative/100)+'" data-checkpoint="'+row.end+'"><small class="setup-total"></small></label>').join('')+'</div>';
    }
    if(step===0&&previousLeftover>0){
      body+='<button type="button" id="opening-leftover">'+(draft.openingLeftover?'Remove':'Add')+' last cycle’s leftover · '+money(previousLeftover)+'</button><p>Include this only if it is separate from your entered income.</p>';
    }
    if(step>0&&draft.openingLeftover)body+='<p>Opening amount from last cycle · '+money(draft.openingLeftover)+'</p>';
    fields.innerHTML=body;
    const opening=fields.querySelector('#opening-leftover');
    if(opening)opening.onclick=()=>{captureDates();draft.openingLeftover=draft.openingLeftover?0:previousLeftover;renderStep();};
    if(step===0){
      const scheduleInput=form.elements.schedule,anchor=form.elements.paydayAnchor;
      const syncSchedule=()=>{
        const monthly=scheduleInput.value==='monthly';
        anchor.disabled=!monthly;fields.querySelector('#monthly-anchor').hidden=!monthly;
      };
      const suggest=()=>{
        syncSchedule();
        const startDate=form.elements.start.value;
        if(scheduleInput.value==='custom'||!validDate(startDate))return;
        const proposed=dateSuggestion(startDate,scheduleInput.value,Number(anchor.value),!existing);
        if(proposed)form.elements.payday.value=proposed;
      };
      scheduleInput.onchange=suggest;anchor.onchange=suggest;form.elements.start.onchange=suggest;
      const details=fields.querySelector('#setup-details');
      details.ontoggle=()=>{detailsOpen=details.open;};
      details.addEventListener('invalid',()=>{details.open=true;},true);
      fields.querySelector('#add-income').onclick=()=>{detailsOpen=true;captureDates();draft.incomes.push({source:'Other income',date:localDay(),amount:null,note:''});renderStep();fields.querySelector('.income-entry:last-of-type input').focus();};
      for(const b of fields.querySelectorAll('[data-remove]'))b.onclick=()=>{detailsOpen=true;captureDates();draft.incomes.splice(Number(b.dataset.remove),1);renderStep();fields.querySelector('#add-income').focus();};
    } else if(step===1){
      const show=()=>{
        const funds=sum(draft.incomes)+draft.openingLeftover;
        const held=cents(form.elements.savings.value)+cents(form.elements.investment.value)+fixedReserve({...draft,fixedBills:cents(form.elements.fixedBills.value)});
        const left=funds-held;
        fields.querySelector('#spendable-preview').textContent=left<0?'Set-asides exceed income.':money(funds)+' − '+money(held)+' = '+money(left)+' available to plan';
      };
      form.elements.savings.oninput=show;form.elements.investment.oninput=show;form.elements.fixedBills.oninput=show;show();
    } else {
      fields.querySelector('#pacing-style').onchange=event=>{
        pace=event.target.value;given={};renderStep();fields.querySelector('#pacing-style').focus();
      };
      for(const input of fields.querySelectorAll('[data-checkpoint]'))input.oninput=refreshRemaining;
      refreshRemaining();
    }
    remember();
  };
  const clearDraft=()=>{if(sampleEdit)return;try{localStorage.removeItem(setupDraftKey);}catch{}};
  const reset = () => {
    clearDraft();
    form.removeEventListener('input',remember);
    form.removeEventListener('change',remember);
    delete form.dataset.setup;
    submit.textContent='Save';cancel.textContent='Cancel';
    cancel.onclick=()=>sheet.close();
    form.onsubmit=null;fields.innerHTML='';msg('');
  };
  sheet.addEventListener('close',reset,{once:true});
  cancel.onclick=()=>{
    if(step===0||repace){sheet.close();return;}
    if(step===2)saveCheckpointInputs();
    if(step===1){draft.savings=cents(form.elements.savings.value);draft.investment=cents(form.elements.investment.value);draft.fixedBills=cents(form.elements.fixedBills.value);}
    step--;renderStep();
  };
  const finish=()=>{
    const next={...original,start:draft.start,payday:draft.payday,
      incomes:draft.incomes,savings:draft.savings,investment:draft.investment,fixedBills:draft.fixedBills??0,setAsides:draft.setAsides||[],
      openingLeftover:draft.openingLeftover,funds:sum(draft.incomes)+draft.openingLeftover,reserve:draft.savings+draft.investment+fixedReserve(draft),
      schedule:draft.schedule,paydayAnchor:draft.schedule==='monthly'?draft.paydayAnchor:null,
      pace:repace?pace:(original?.pace||pace),marks:draft.marks,expenses:original?.expenses||[]};
    const firstPlan=!existing&&!cycles.length;
    if(savePlan(ensureFinalBudget(next,0), existing?index:cycles.length, sampleEdit)){
      clearDraft();tab='Today';render();
      if(firstPlan){
        const success=document.querySelector('#first-plan-success');
        success.textContent='Your plan is ready.';
        setTimeout(()=>{success.textContent='';},7000);
      }
    }
  };
  form.onsubmit=event=>{
    event.preventDefault();msg('');
    if(step===0){
      captureDates();
      if(draft.schedule==='monthly'&&(!Number.isInteger(draft.paydayAnchor)||draft.paydayAnchor<1||draft.paydayAnchor>31))
        return msg('Choose a usual monthly payday from 1 to 31.');
      if(!validDate(draft.start)||!validDate(draft.payday)||draft.start>localDay()||draft.start>=draft.payday||draft.payday>shiftDay(draft.start,366))
        return msg('Start on or before today and choose a later payday within one year.');
      if(draft.incomes.some(x=>!x.amount||x.date<draft.start||x.date>=draft.payday||x.date>localDay())){
        fields.querySelector('#setup-details').open=true;
        return msg('Each income needs a positive amount and a received date within this cycle, no later than today.');
      }
      if(!sampleEdit&&cycles.some((c,i)=>(!existing||i!==index)&&draft.start<c.payday&&c.start<draft.payday))
        return msg('These dates overlap another pay cycle.');
      const gap=sampleEdit?'':cycleGap(draft.start,draft.payday,original);
      if(gap)return msg(gap);
      if(original){
        const excluded=[...original.expenses,...(original.extras||[])].filter(x=>x.date<draft.start||x.date>=draft.payday);
        if(excluded.length)
          return msg('These dates exclude '+excluded.length+' logged '+(excluded.length===1?'entry':'entries')+' ('+
            [...new Set(excluded.map(x=>shortDate(x.date)))].join(', ')+'). Review those entries first; nothing was moved.');
        if(original.marks.some(x=>x.date<draft.start))
          return msg('The new start date would exclude a spending deadline. Review your Plan first.');
        const adjusted=adjustedBudgets(draft.payday);
        draft.marks=adjusted.marks;
        datePreview=draft.payday!==original.payday?adjusted:null;
      }
    } else if(step===1){
      draft.savings=cents(form.elements.savings.value);draft.investment=cents(form.elements.investment.value);draft.fixedBills=cents(form.elements.fixedBills.value);
      if(spendable()<0)return msg('Set-asides together can’t exceed your income.');
      if(existing){
        if(sum(draft.marks)>spendable())return msg('This leaves less than your checkpoint budgets. Lower those budgets in Plan first.');
        finish();return;
      }
      const split=[draft.start,draft.payday,spendable()].join('|');
      if(lastSplit!==split)given={};
      lastSplit=split;
    } else {
      if(!saveCheckpointInputs())return msg('Enter increasing or equal cumulative limits within your spending pool.');
      draft.marks=checkpoints().map(({end,name,amount})=>({date:end,name,amount}));
      if(sum(draft.marks)>spendable())return msg('Lower your checkpoint amounts so they fit your available money.');
      finish();return;
    }
    step++;renderStep();
  };
  form.addEventListener('input',remember);
  form.addEventListener('change',remember);
  renderStep();
  if(resumed){
    let resumedValues=resumed.values;
    if(step===2&&resumed.checkpointInputMode!=='cumulative'){
      let running=0,validPrefix=true;
      resumedValues=resumed.values.map(value=>{
        if(value===''||!Number.isFinite(Number(value))||Number(value)<0)validPrefix=false;
        if(!validPrefix)return '';
        running+=cents(value);return String(running/100);
      });
    }
    draftControls().filter(x=>step!==2||x.id!=='pacing-style').forEach((x,i)=>{
      if(resumedValues[i]!==undefined)x.value=resumedValues[i];
    });
    if(step===0){
      const monthly=form.elements.schedule.value==='monthly';
      form.elements.paydayAnchor.disabled=!monthly;fields.querySelector('#monthly-anchor').hidden=!monthly;
    }
    if(step===1)form.elements.savings.oninput();
    if(step===2)refreshRemaining();
  }
  remember();
  sheet.showModal();
  if(step===0)heading.focus();
}

function resumeSetupDraft(){
  if(storageIssue)return;
  try{
    const saved=JSON.parse(localStorage.getItem(setupDraftKey));
    if(!saved||!Array.isArray(saved.values)||!Number.isInteger(saved.step)||saved.step<0||saved.step>2)return;
    if(saved.existing){
      const target=cycles.findIndex(c=>c.start===saved.originalStart);
      if(target<0)return;
      index=target;plan=cycles[index];
    }
    const intro=document.querySelector('#welcome-intro');
    if(intro.open)intro.close();
    openSetup(saved.existing,saved,saved.repace===true);
  }catch{}
}
