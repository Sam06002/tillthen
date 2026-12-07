'use strict';

// Setup reuses the existing sheet. All changes stay in a draft until Save.
function openSetup(existing=false) {
  const original = existing ? plan : null;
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
  const stages=['Add your income','Set money aside','Plan your spending dates'];
  const heading=document.querySelector('#title'), fields=document.querySelector('#fields');
  const error=document.querySelector('#error'), submit=form.querySelector('.primary');
  const cancel=document.querySelector('#cancel');
  let step=0, pace='weekly', given={}, lastSplit, datePreview=null;
  const cents = value => Math.round(Number(value)*100);
  const sum = rows => rows.reduce((n,x)=>n+x.amount,0);
  const spendable = () => sum(draft.incomes)-draft.savings-draft.investment;
  const checkpoints = () => {
    const rows=[], size=pace==='daily'?1:7;
    for(let start=draft.start;start<draft.payday;start=shiftDay(start,size)){
      const end=[shiftDay(start,size-1),shiftDay(draft.payday,-1)].sort()[0];
      rows.push({start,end,name:(size===1?'Day ':'Week ')+(rows.length+1)});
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
    for(const input of fields.querySelectorAll('[data-checkpoint]')){
      if(input.value!==''&&input.validity.valid)given[input.dataset.checkpoint]=cents(input.value);
    }
  };
  const refreshRemaining = () => {
    const inputs=[...fields.querySelectorAll('[data-checkpoint]')];
    const remainder=spendable()-inputs.reduce((n,input)=>n+cents(input.value),0);
    const target=fields.querySelector('#setup-remaining');
    if(target)target.textContent=remainder<0?money(-remainder)+' over the available amount':money(remainder)+' unallocated';
    let cumulative=0;
    for(const input of inputs){
      cumulative+=cents(input.value);
      input.parentElement.querySelector('.setup-total').textContent=money(cumulative)+' planned through '+shortDate(input.dataset.checkpoint);
    }
  };
  const incomeRows = () => [...fields.querySelectorAll('.income-entry')].map((entry,i)=>({
    source:entry.querySelector('select').value,
    date:entry.querySelector('[type=date]').value,
    amount:entry.querySelector('[type=number]').value===''?null:cents(entry.querySelector('[type=number]').value),
    note:entry.querySelector('[name="note-'+i+'"]').value.trim()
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
      body+='<p class="sub">Add money you’ve received for this pay cycle. You can add other income here later.</p>'+
        (followsClosedCycle?'<p class="sub">Starts on your previous payday. Use the actual date you received your new income.</p>':'')+
        field('start','Cycle starts','date',draft.start)+
        choices('Payday schedule','<select name="schedule">'+[['custom','Custom dates'],['monthly','Same day each month'],['four-weeks','Every four weeks']].map(([value,label])=>
          '<option value="'+value+'"'+(draft.schedule===value?' selected':'')+'>'+label+'</option>').join('')+'</select>')+
        '<div id="monthly-anchor"'+(draft.schedule==='monthly'?'':' hidden')+'>'+field('paydayAnchor','Usual day of the month','number',draft.paydayAnchor,'min="1" max="31" step="1" inputmode="numeric"'+(draft.schedule==='monthly'?'':' disabled'))+
        '<p class="sub">If the month is shorter, use its last day.</p></div>'+
        field('payday','Next payday','date',draft.payday)+
        '<p class="sub">You can change this date without changing your usual schedule.</p>'+
        draft.incomes.map((x,i)=>'<fieldset class="income-entry"><legend>Income '+(i+1)+'</legend>'+
          choices('Income source','<select name="source-'+i+'"><option'+(x.source==='Salary'?' selected':'')+'>Salary</option><option'+(x.source==='Other income'?' selected':'')+'>Other income</option></select>')+
          amt('income-'+i,'Income amount',x.amount)+field('received-'+i,'Date received','date',x.date)+
          field('note-'+i,'Income note (optional)','text',x.note,'maxlength="120"',false)+
          (draft.incomes.length>1?'<button class="text" type="button" data-remove="'+i+'">Remove income '+(i+1)+'</button>':'')+'</fieldset>').join('')+
        '<button class="wide" type="button" id="add-income">＋ Add another income</button>';
    } else if(step===1){
      body+=summary('<b>'+money(sum(draft.incomes))+'</b> total income')+dateChangePreview()+
        '<p class="sub">'+(carriedTargets?'Savings and investing are prefilled from your last plan. Review or change them below. ':'Set aside what you want to save or invest. ')+'Till Then won’t move any money.</p>'+
        amt('savings','Set aside for savings',draft.savings)+amt('investment','Set aside for investing',draft.investment)+
        '<p id="spendable-preview" aria-live="polite"></p>';
    } else {
      const previous=cycles.find(c=>c.payday===draft.start);
      body+=summary('<b>'+money(spendable())+'</b> to split across spending dates')+
        (previous?'<p class="sub">Previous cycle: '+closingBalance(previous)+'. Not included in this plan.</p>':'')+
        '<p class="sub">Within this pay cycle, anything left carries into the next stretch. If you go over, it reduces the next stretch. Nothing carries across payday.</p>'+
        '<div class="row setup-preset"><b>'+(pace==='weekly'?'Suggested weekly dates':'Suggested daily dates')+'</b>'+
          '<button type="button" class="text" id="switch-pace">Switch to '+(pace==='weekly'?'daily':'weekly')+'</button></div>'+
        '<p id="setup-remaining" aria-live="polite"></p>'+
        '<div class="setup-checkpoints">'+checkpoints().map(row=>'<label>'+row.name+' · '+pretty(row.start)+(row.start===row.end?'':' to '+pretty(row.end))+
          '<input type="number" min="0" step=".01" max="999999999" required inputmode="decimal" value="'+(row.amount/100)+'" data-checkpoint="'+row.end+'"><small class="setup-total"></small></label>').join('')+'</div>';
    }
    fields.innerHTML=body;
    if(step===0){
      const scheduleInput=form.elements.schedule,anchor=form.elements.paydayAnchor;
      const suggest=()=>{
        const monthly=scheduleInput.value==='monthly';
        anchor.disabled=!monthly;fields.querySelector('#monthly-anchor').hidden=!monthly;
        const startDate=form.elements.start.value;
        if(scheduleInput.value==='custom'||!validDate(startDate))return;
        const proposed=dateSuggestion(startDate,scheduleInput.value,Number(anchor.value),!existing);
        if(proposed)form.elements.payday.value=proposed;
      };
      scheduleInput.onchange=suggest;anchor.onchange=suggest;form.elements.start.onchange=suggest;
      fields.querySelector('#add-income').onclick=()=>{captureDates();draft.incomes.push({source:'Other income',date:localDay(),amount:null,note:''});renderStep();fields.querySelector('.income-entry:last-of-type input').focus();};
      for(const b of fields.querySelectorAll('[data-remove]'))b.onclick=()=>{captureDates();draft.incomes.splice(Number(b.dataset.remove),1);renderStep();};
    } else if(step===1){
      const show=()=>{
        const left=sum(draft.incomes)-cents(form.elements.savings.value)-cents(form.elements.investment.value);
        fields.querySelector('#spendable-preview').textContent=left<0?'Set-asides exceed income.':money(left)+' left to budget';
      };
      form.elements.savings.oninput=show;form.elements.investment.oninput=show;show();
    } else {
      fields.querySelector('#switch-pace').onclick=()=>{
        pace=pace==='weekly'?'daily':'weekly';given={};renderStep();fields.querySelector('#switch-pace').focus();
      };
      for(const input of fields.querySelectorAll('[data-checkpoint]'))input.oninput=refreshRemaining;
      refreshRemaining();
    }
  };
  const reset = () => {
    delete form.dataset.setup;
    submit.textContent='Save';cancel.textContent='Cancel';
    cancel.onclick=()=>sheet.close();
    form.onsubmit=null;fields.innerHTML='';msg('');
  };
  sheet.addEventListener('close',reset,{once:true});
  cancel.onclick=()=>{
    if(step===0){sheet.close();return;}
    if(step===2)saveCheckpointInputs();
    if(step===1){draft.savings=cents(form.elements.savings.value);draft.investment=cents(form.elements.investment.value);}
    step--;renderStep();
  };
  const finish=()=>{
    const next={...original,start:draft.start,payday:draft.payday,
      incomes:draft.incomes,savings:draft.savings,investment:draft.investment,
      funds:sum(draft.incomes),reserve:draft.savings+draft.investment,
      schedule:draft.schedule,paydayAnchor:draft.schedule==='monthly'?draft.paydayAnchor:null,
      pace:original?.pace||pace,marks:draft.marks,expenses:original?.expenses||[]};
    if(!existing){index=cycles.length;tab='Today';}
    demo=false;plan=ensureFinalBudget(next,0);cycles[index]=plan;persist();sheet.close();render();
  };
  form.onsubmit=event=>{
    event.preventDefault();msg('');
    if(step===0){
      captureDates();
      if(draft.schedule==='monthly'&&(!Number.isInteger(draft.paydayAnchor)||draft.paydayAnchor<1||draft.paydayAnchor>31))
        return msg('Choose a usual monthly payday from 1 to 31.');
      if(!validDate(draft.start)||!validDate(draft.payday)||draft.start>localDay()||draft.start>=draft.payday||draft.payday>shiftDay(draft.start,366))
        return msg('Start on or before today and choose a later payday within one year.');
      if(draft.incomes.some(x=>!x.amount||x.date<draft.start||x.date>=draft.payday||x.date>localDay()))
        return msg('Each income needs a positive amount and a received date within this cycle, no later than today.');
      if(cycles.some((c,i)=>(!existing||i!==index)&&draft.start<c.payday&&c.start<draft.payday))
        return msg('These dates overlap another pay cycle.');
      const gap=cycleGap(draft.start,draft.payday,original);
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
      draft.savings=cents(form.elements.savings.value);draft.investment=cents(form.elements.investment.value);
      if(spendable()<0)return msg('Savings and investing together can’t exceed your income.');
      if(existing){
        if(sum(draft.marks)>spendable())return msg('This leaves less than your checkpoint budgets. Lower those budgets in Plan first.');
        finish();return;
      }
      const split=[draft.start,draft.payday,spendable()].join('|');
      if(lastSplit!==split)given={};
      lastSplit=split;
    } else {
      saveCheckpointInputs();
      draft.marks=checkpoints().map(({end,name,amount})=>({date:end,name,amount}));
      if(sum(draft.marks)>spendable())return msg('Lower your checkpoint amounts so they fit your available money.');
      finish();return;
    }
    step++;renderStep();
  };
  renderStep();sheet.showModal();
}
