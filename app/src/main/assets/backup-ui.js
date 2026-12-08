'use strict';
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
      fields.insertAdjacentHTML('beforeend','<label>Repeat passphrase<input name="repeat" required type="password" autocomplete="off"></label><p>If you forget this passphrase, your backup cannot be recovered.</p>');
    }
    submit.textContent=which==='export'?'Save encrypted file':'Preview backup';
    dialog.showModal();
  }
  document.querySelector('#export-budget').onclick=()=>{
    if(!available())return;
    begin('export');
    if(storageIssue)status.textContent='This encrypted rescue copy preserves unreadable records for recovery.';
  };
  document.querySelector('#import-budget').onclick=()=>{
    if(!available())return;
    if(bridge)bridge.postMessage(JSON.stringify({action:'open'}));
    else document.querySelector('#backup-file').click();
  };
  window.tillFileResult=(event,value)=>{
    if(event==='opened'){begin('import');file=value;}
    else if(event==='saved'){if(dialog.open)dialog.close();notice.textContent='Encrypted backup saved.';}
    else if(event==='cancelled'){submit.disabled=false;}
    else {submit.disabled=false;(dialog.open?status:notice).textContent='File operation failed. Try again.';}
  };
  document.querySelector('#backup-file').onchange=async e=>{
    const picked=e.target.files[0];e.target.value='';if(!picked)return;
    try{
      if(picked.size>Backup.limit)throw Error();
      window.tillFileResult('opened',await picked.text());
    }catch{window.tillFileResult('error');}
  };
  document.querySelector('#backup-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{generation++;file=null;candidate=null;fields.replaceChildren();});
  backupForm.onsubmit=async e=>{
    e.preventDefault();
    if(submit.disabled)return;
    const operation=generation;
    submit.disabled=true;
    try {
      if(candidate){
        storeCycles(localStorage,key,candidate);
        try{localStorage.removeItem(setupDraftKey);}catch{}
        cycles=candidate;
        storageIssue=false;
        index=landingCycleIndex();
        plan=cycles[index];
        demo=false;tab='Today';
        if(sheet.open)sheet.close();
        dialog.close();
        render();
        notice.textContent='Encrypted backup restored.';
        return;
      }
      const pass=backupForm.elements.secret.value;
      if(mode==='export'){
        if(pass!==backupForm.elements.repeat.value){status.textContent='The two passphrases differ.';return;}
        const data=storageIssue?{rescue:true,raw:localStorage.getItem(key)??localStorage.getItem('finco.cycles.v1')}: {schema:2,cycles};
        const encrypted=await Backup.encrypt(data,pass);
        if(operation!==generation)return;
        if(bridge){bridge.postMessage(JSON.stringify({action:'save',file:encrypted}));return;}
        const link=document.createElement('a');
        link.href=URL.createObjectURL(new Blob([encrypted],{type:'application/octet-stream'}));link.download='TillThen.ttbackup';link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),1000);
        dialog.close();notice.textContent='Encrypted file prepared for download.';
      }else{
        const payload=await Backup.decrypt(file,pass);
        if(operation!==generation)return;
        if(payload.schema!==2)throw Error();
        const records=decodeCycles(payload.cycles).map(p=>ensureFinalBudget(p));
        candidate=records;
        fields.replaceChildren();
        status.textContent='Replace this device’s budget with '+records.length+' pay cycles, '+records.reduce((n,p)=>n+p.expenses.length,0)+' expenses and '+records.reduce((n,p)=>n+(p.extras||[]).length,0)+' extra income entries?';
        submit.textContent='Replace and restore';
      }
    }catch{
      if(operation===generation)status.textContent=candidate?'Could not write restored records. Your previous budget is intact.':'Could not open or create this backup. Check the passphrase, file and available storage.';
    }finally{if(operation===generation)submit.disabled=false;}
  };
  window.tillBack=()=>{
    if(dialog.open){dialog.close();return true;}
    if(sheet.open){document.querySelector('#cancel').click();return true;}
    const intro=document.querySelector('#welcome-intro');
    if(intro.open){intro.close();return true;}
    return false;
  };
  resumeSetupDraft();
  if(bridge){
    const notify=()=>bridge.postMessage(JSON.stringify({action:'back',active:!!document.querySelector('dialog[open]')}));
    for(const element of document.querySelectorAll('dialog'))new MutationObserver(notify).observe(element,{attributes:true,attributeFilter:['open']});
    notify();
  }
})();
