'use strict';
const lastBackupKey='tillthen.last-backup.v1';
function refreshBackupLabel(){
  const label=document.querySelector('#last-backup');
  let date=null;
  try{const stamp=localStorage.getItem(lastBackupKey);if(stamp&&Number.isFinite(Date.parse(stamp)))date=new Date(stamp);}catch{}
  label.textContent=date?'Last backed up: '+date.toLocaleDateString('en-IN',{dateStyle:'medium'}):'Last backed up: Never';
  label.dataset.status=date?'safe':'tight';
}
function recordBackup(){
  try{localStorage.setItem(lastBackupKey,new Date().toISOString());}catch{}
  refreshBackupLabel();
}
const backupSummary=(records)=>{
  const sorted=[...records].sort((a,b)=>a.start.localeCompare(b.start));
  const total=records.reduce((n,p)=>n+BigInt(closingAmount(p)),0n);
  const abs=total<0n?-total:total;
  const decimals=String(abs%100n).padStart(2,'0').replace(/0+$/,'');
  const balance=(total<0n?'-':'')+'₹'+(abs/100n).toLocaleString('en-IN')+(decimals?'.'+decimals:'');
  return '<dl><dt>Pay cycles</dt><dd>'+records.length+'</dd><dt>Date range</dt><dd>'+
    (sorted.length?pretty(sorted[0].start)+' to '+pretty(shiftDay(sorted.at(-1).payday,-1)):'No dates')+
    '</dd><dt>Combined cycle balance</dt><dd>'+balance+'</dd><dt>Entries</dt><dd>'+
    records.reduce((n,p)=>n+p.expenses.length+(p.extras||[]).length,0)+'</dd></dl>';
};
(() => {
  const dialog=document.querySelector('#backup-dialog'), fields=document.querySelector('#backup-fields');
  const status=document.querySelector('#backup-status'), submit=document.querySelector('#backup-submit');
  const backupForm=document.querySelector('#backup-form');
  let mode, file, candidate, generation=0;
  const bridge=window.TillFiles;
  const notice=document.getElementById('backup-notice');
  const nativeShell=navigator.userAgent.includes('TillThenAndroid');
  function available(){
    if(nativeShell&&!bridge){notice.textContent='Update Android System WebView to use the file picker.';return false;}
    return true;
  }
  function begin(which){
    mode=which; file=null; candidate=null; generation++;
    status.textContent='';submit.disabled=false;submit.hidden=false;
    document.querySelector('#backup-title').textContent=which==='export'?'Export encrypted backup':'Restore encrypted backup';
    fields.innerHTML='<label>Passphrase<input name="secret" type="password" required autocomplete="off"></label>';
    if(which==='export'){
      fields.insertAdjacentHTML('beforeend','<label>Repeat passphrase<input name="repeat" required type="password" autocomplete="off"></label><p>Only this passphrase can unlock your backup. If you forget it, your backup cannot be recovered.</p>');
    }
    if(which==='export'){
      fields.insertAdjacentHTML('beforeend','<p id="pass-strength" class="sub" aria-live="polite"></p>');
      const input=backupForm.elements.secret;
      input.addEventListener('input',()=>{
        const length=input.value.length;
        document.querySelector('#pass-strength').textContent=length<12?'Use at least 12 characters.':length<18?'Passphrase length: Good.':'Passphrase length: Long.';
      });
    }
    submit.textContent=which==='export'?'Save encrypted file':'Preview backup';
    if(!dialog.open)dialog.showModal();
    if(which==='import')backupForm.elements.secret.focus();
  }
  document.querySelector('#export-budget').onclick=()=>{
    if(!available())return;
    begin('export');
    if(storageIssue)status.textContent='This encrypted rescue copy preserves unreadable records for recovery.';
  };
  document.querySelector('#import-budget').onclick=()=>{
    if(!available())return;
    mode='pick';file=null;candidate=null;generation++;
    status.textContent='';submit.disabled=true;submit.hidden=true;
    document.querySelector('#backup-title').textContent='Restore backup';
    fields.innerHTML='<div class="backup-picker"><span class="backup-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-4-4 4 4 4-4M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg></span><p>Choose the encrypted backup file you saved. You’ll preview its contents before replacing anything.</p><button class="primary" type="button" id="choose-backup">Choose backup file</button></div>';
    document.querySelector('#choose-backup').onclick=()=>{
      status.textContent='';
      if(bridge)bridge.postMessage(JSON.stringify({action:'open'}));
      else document.querySelector('#backup-file').click();
    };
    dialog.showModal();
  };
  window.tillFileResult=(event,value)=>{
    if(event==='opened'){if(dialog.open&&mode==='pick'){begin('import');file=value;}}
    else if(event==='saved'){if(dialog.open)dialog.close();recordBackup();notice.textContent='Encrypted backup saved.';}
    else if(event==='cancelled'){submit.disabled=mode==='pick';}
    else {submit.disabled=mode==='pick';(dialog.open?status:notice).textContent='File operation failed. Try again.';}
  };
  document.querySelector('#backup-file').onchange=async e=>{
    const picked=e.target.files[0];e.target.value='';if(!picked)return;
    const operation=generation;
    try{
      if(picked.size>Backup.limit)throw Error();
      const contents=await picked.text();
      if(operation===generation)window.tillFileResult('opened',contents);
    }catch{if(operation===generation)window.tillFileResult('error');}
  };
  document.querySelector('#backup-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{generation++;mode=null;file=null;candidate=null;fields.replaceChildren();});
  backupForm.onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    const operation=generation;
    submit.disabled=true;
    try {
      if(candidate){
        storeCycles(localStorage,key,candidate);
        try{localStorage.removeItem(setupDraftKey);localStorage.setItem(introSeenKey,"1");}catch{}
        cycles=candidate;
        storageIssue=false;
        index=landingCycleIndex(cycles,localDay());
        plan=cycles[index];
        demo=false;tab='Today';tabHistory.length=0;
        if(sheet.open)sheet.close();
        dialog.close();
        render();
        notice.textContent='Encrypted backup restored.';
        return;
      }
      const pass=backupForm.elements.secret.value;
      if(mode==='export'){
        if(pass!==backupForm.elements.repeat.value){status.textContent='The two passphrases differ.';return;}
        if(pass.length<12){status.textContent='Use at least 12 characters for the passphrase.';return;}
        const data=storageIssue?{rescue:true,raw:localStorage.getItem(key)??localStorage.getItem('finco.cycles.v1')}: {schema:2,cycles};
        status.textContent="Working…";
        const encrypted=await Backup.encrypt(data,pass);
        if(operation!==generation)return;
        if(bridge){bridge.postMessage(JSON.stringify({action:'save',file:encrypted}));return;}
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob([encrypted],{type:'application/octet-stream'}));link.download='TillThen.tillthen';link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),1000);
        recordBackup();dialog.close();notice.textContent='Encrypted file prepared for download.';
      }else{
        status.textContent="Working…";
        const payload=await Backup.decrypt(file,pass);
        if(operation!==generation)return;
        if(payload.schema!==2)throw Error();
        const records=decodeCycles(payload.cycles).map(p=>ensureFinalBudget(p));
        candidate=records;
        fields.innerHTML='<section aria-label="Backup contents"><h3>Inside this backup</h3>'+backupSummary(records)+'</section>'+
          (!storageIssue?'<section aria-label="Current device contents"><h3>On this device</h3>'+backupSummary(cycles)+'</section>':'');
        status.textContent='Replace this device’s budget with '+records.length+' pay cycles, '+records.reduce((n,p)=>n+p.expenses.length,0)+' expenses and '+records.reduce((n,p)=>n+(p.extras||[]).length,0)+' extra income entries?';
        submit.textContent='Replace and restore';
      }
    }catch{
      if(operation===generation)status.textContent=candidate?'Could not write restored records. Your previous budget is intact.':'Could not open or create this backup. Check the passphrase, file and available storage.';
    }finally{if(operation===generation)submit.disabled=false;}
  };
  window.tillBack=()=>{
    const preferencesDialog=document.querySelector('#preferences-dialog');
    if(preferencesDialog.open){preferencesDialog.close();return true;}
    if(dialog.open){dialog.close();return true;}
    if(sheet.open){document.querySelector('#cancel').click();return true;}
    const intro=document.querySelector('#welcome-intro');
    if(intro.open){intro.close();return true;}
    if(tabHistory.length){tab=tabHistory.pop();window.scrollTo(0,0);render();return true;}
    if(demo){exitSample();return true;}
    return false;
  };
  resumeSetupDraft();
  if(bridge){
    const notify=()=>bridge.postMessage(JSON.stringify({action:'back',active:!!document.querySelector('dialog[open]')||tabHistory.length>0||demo}));
    const theme=()=>bridge.postMessage(JSON.stringify({action:'theme',dark:document.documentElement.dataset.theme==='dark'}));
    document.addEventListener('till-navigation',notify);
    document.addEventListener('till-preferences',theme);
    theme();
    for(const element of document.querySelectorAll('dialog'))new MutationObserver(notify).observe(element,{attributes:true,attributeFilter:['open']});
    notify();
  }
})();
