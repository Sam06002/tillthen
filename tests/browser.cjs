const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
  const temp=await mkdtemp(path.join(tmpdir(),'tillthen-test-'));
  const url=pathToFileURL(path.resolve('app/src/main/assets/index.html')).href;
  async function fresh(){
    const context=await browser.newContext({reducedMotion:'reduce'});
    const page=await context.newPage();await page.goto(url);
    return page;
  }
  const click=(p,name)=>p.getByRole('button',{name,exact:true}).click();
  async function failWrites(p){
    await p.evaluate(()=>{window.origWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){
      if(k==='tillthen.cycles.v2')throw Error('fixture');return origWrite.call(this,k,v);
    };});
  }
  async function retry(p){await p.evaluate(()=>Storage.prototype.setItem=origWrite);}
  try{
    const p=await fresh();
    await p.locator('#leave-intro').click();await click(p,'Continue on this device');
    await p.locator('[name="income-0"]').fill('10000');await click(p,'Continue');
    await p.reload();
    assert.equal(await p.locator('#title').innerText(),'Set money aside');
    await p.locator('[name=savings]').fill('1500');await click(p,'Continue');
    await failWrites(p);await click(p,'Save plan');assert.match(await p.locator('#error').innerText(),/Could not save/);
    await retry(p);await click(p,'Save plan');
    const unsaved=await p.evaluate(()=>localStorage.getItem(key));
    const today=await p.evaluate(()=>localDay());
    await click(p,'Log an expense');
    const amount=p.getByLabel('Amount (₹)'), result=p.locator('#purchase-result');
    await amount.fill('999999999');assert.match(await result.innerText(),/over your budget/);
    await amount.fill('0');assert.equal(await result.innerText(),'');
    await amount.fill('350');
    const current=await p.evaluate(()=>money(budget(plan,localDay()).left-35000));
    assert.match(await result.innerText(),/left through/);
    assert.ok((await result.innerText()).startsWith(current));
    await p.getByLabel('Date paid').fill('');assert.equal(await result.innerText(),'');
    await p.getByLabel('Date paid').fill(today);
    assert.match(await result.innerText(),/left through/);
    assert.equal(await p.evaluate(()=>localStorage.getItem(key)),unsaved);
    await click(p,'Cancel');assert.equal(await p.evaluate(()=>localStorage.getItem(key)),unsaved);
    await click(p,'Log an expense');await amount.fill('350');
    await failWrites(p);await click(p,'Save');assert.equal(await p.evaluate(()=>plan.expenses.length),0);
    await retry(p);
    const submitTwice=page=>page.locator('#form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});
    await submitTwice(p);
    assert.equal(await p.evaluate(()=>plan.expenses.length),1,'A repeated submit must record the expense once');
    await click(p,'Activity');
    await p.locator('[data-action="expense-0"]').click();await failWrites(p);await click(p,'Delete expense');
    assert.equal(await p.evaluate(()=>plan.expenses.length),1);await retry(p);await click(p,'Cancel');
    await click(p,'Today');
    await click(p,'Add extra income');await amount.fill('10.49');
    await submitTwice(p);
    assert.equal(await p.evaluate(()=>plan.extras.length),1,'A repeated submit must record extra income once');
    await click(p,'Log an expense');await amount.fill('350');await click(p,'Save');
    assert.equal(await p.evaluate(()=>plan.expenses.length),2,'Two distinct saves may have identical amounts');
    await p.reload();
    assert.deepEqual(await p.evaluate(()=>[plan.expenses.length,plan.extras.length]),[2,1]);
    await click(p,'Activity');
    const before=await p.evaluate(()=>cycles);
    await click(p,'Export backup');
    await p.getByLabel('Passphrase',{exact:true}).fill('example test key');
    await p.getByLabel('Repeat passphrase').fill('different');
    await click(p,'Save encrypted file');assert.match(await p.locator('#backup-status').innerText(),/differ/);
    await p.getByLabel('Repeat passphrase').fill('example test key');
    const download=p.waitForEvent('download');await click(p,'Save encrypted file');
    const saved=path.join(temp,'test.ttbackup');await (await download).saveAs(saved);
    const target=await fresh();await target.locator('#leave-intro').click();
    assert.equal(await target.locator('#backup-file').isVisible(),false,'Native file input must not leak into the dashboard.');
    const chooseBackup=async (page, file)=>{
      await click(page,'Restore backup');
      const dialog=page.getByRole('dialog',{name:'Restore backup'});
      assert.equal(await dialog.isVisible(),true);
      assert.equal(await dialog.getByRole('button',{name:'Preview backup'}).isVisible(),false);
      const chooser=page.waitForEvent('filechooser');
      await click(page,'Choose backup file');
      await (await chooser).setFiles(file);
    };
    await click(target,'Restore backup');
    await click(target,'Cancel');
    assert.equal(await target.locator('#backup-dialog').isVisible(),false);
    await chooseBackup(target,saved);
    await target.getByLabel('Passphrase',{exact:true}).fill('example test key');
    await click(target,'Preview backup');
    await target.evaluate(()=>window.restoreDocumentMarker=true);
    await click(target,'Replace and restore');
    await target.waitForFunction(()=>document.querySelector('.hero'));
    assert.equal(await target.evaluate(()=>window.restoreDocumentMarker),true,'Restore must render without navigating the Android WebView.');
    assert.deepEqual(await target.evaluate(()=>cycles),before);
    await target.evaluate(()=>localStorage.setItem(key,'corrupt'));await target.reload();
    assert.match(await target.locator('h1').innerText(),/saved budget/);
    await chooseBackup(target,saved);
    await target.getByLabel('Passphrase',{exact:true}).fill('example test key');
    await click(target,'Preview backup');
    await target.evaluate(()=>window.restoreDocumentMarker=true);
    await click(target,'Replace and restore');
    await target.waitForFunction(()=>document.querySelector('.hero'));
    assert.equal(await target.evaluate(()=>window.restoreDocumentMarker),true,'Restore must render without navigating the Android WebView.');
    assert.deepEqual(await target.evaluate(()=>cycles),before);
    console.log('Passed setup draft, failed writes, retry, encrypted export, clean browser restore and corrupt-data recovery.');
  }finally{await browser.close();await rm(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
