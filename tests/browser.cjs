const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {mkdtemp,rm}=require('node:fs/promises');
const {tmpdir}=require('node:os');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
  const temp=await mkdtemp(path.join(tmpdir(),'tillthen-test-'));
  const assetRoot=path.resolve('app/src/main/assets');
  const origin='https://appassets.androidplatform.net';
  const url=origin+'/assets/index.html';
  // Serve bundled files through the same secure origin as Android. Chromium's
  // file:// localStorage behavior is undefined and may change across reloads.
  // No requests are sent to the network, including during offline reload.
  const bundled=new Set(['index.html','style.css','shell.css','appearance.css','shell.js','backup.js','core.js','insights.js','setup.js','design.js','app.js','intro.js','backup-ui.js']);
  async function newContext(options){
    const context=await browser.newContext(options);
    await context.route('**/*',async route=>{
      const requested=new URL(route.request().url());
      const name=requested.pathname.slice('/assets/'.length);
      if(requested.origin!==origin||!requested.pathname.startsWith('/assets/')||!bundled.has(name))return route.abort();
      await route.fulfill({path:path.join(assetRoot,name)});
    });
    return context;
  }
  async function contextWithSeen(options){
    const context=await newContext(options);
    await context.addInitScript(()=>localStorage.setItem("tillthen.intro.seen.v1","1"));
    return context;
  }
  async function fresh(){
    const context=await contextWithSeen({reducedMotion:'reduce'});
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
    // A real first launch opens once; reopening keeps access to the entire welcome screen.
    for(const colorScheme of ['light','dark']){
      const c=await newContext({colorScheme,viewport:{width:320,height:700},reducedMotion:colorScheme==='dark'?'reduce':'no-preference'});
      const page=await c.newPage();
      await page.clock.install();
      await page.goto(url);
      const intro=page.locator('#welcome-intro');
      assert.ok(await intro.isVisible());
      assert.equal(await page.evaluate(()=>localStorage.getItem(introSeenKey)),'1');
      if(colorScheme==='dark')assert.match(await page.locator('#intro-scene').innerText(),/How it adds up/);
      else{
        await page.clock.runFor(10000);
        assert.equal(await page.locator('#intro-create').isVisible(),false);
        await page.clock.runFor(2050);
        assert.equal(await page.locator('#intro-create').isVisible(),true);
      }
      await page.addStyleTag({content:'html{font-size:32px}'});
      assert.equal(await intro.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
      await click(page,'Skip intro');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await page.reload();assert.equal(await intro.isVisible(),false);
      // These cases have no seen flag, and must still bypass the intro.
      await page.evaluate(()=>{
        localStorage.removeItem(introSeenKey);
        const start=localDay(), payday=shiftDay(start,9);
        localStorage.setItem(key,JSON.stringify([{start,payday,funds:420000,reserve:0,marks:[{date:shiftDay(payday,-1),amount:420000}],expenses:[]}]));
      });
      await page.reload();assert.equal(await intro.isVisible(),false);
      assert.equal(await page.locator('.hero strong').innerText(),'₹4,200');
      const calculation=page.locator('.balance-explainer details');
      await calculation.locator('summary').click();
      await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
      assert.equal(await calculation.evaluate(el=>el.open),true);
      await click(page,'Can I buy this?');
      await page.getByLabel('Amount (₹)').fill('350');
      await page.locator('.category-pills label').filter({hasText:/^Food$/}).click();
      assert.equal(await page.getByRole('radio',{name:'Food',exact:true}).isChecked(),true);
      assert.match(await page.locator('#purchase-result').innerText(),/₹3,850 left/);
      await page.addStyleTag({content:'html{font-size:32px}'});
      await page.setViewportSize({width:320,height:320});
      const save=await page.locator('#form .primary').boundingBox();
      assert.ok(save&&save.y+save.height<=321,'Expense Save remains reachable above keyboard');
      await click(page,'Cancel');
      await page.setViewportSize({width:320,height:700});
      await page.evaluate(()=>document.querySelectorAll('style').forEach(el=>el.remove()));
      assert.equal(await page.evaluate(()=>plan.expenses.length),0);
      await click(page,'Can I buy this?');await page.getByLabel('Amount (₹)').fill('350');
      await page.locator('.category-pills label').filter({hasText:/^Food$/}).click();
      await page.locator('#form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});
      assert.equal(await page.locator('.hero strong').innerText(),'₹3,850');
      assert.equal(await page.evaluate(()=>plan.expenses.length),1);
      assert.equal(await page.evaluate(()=>plan.expenses[0].category),'Food');
      await page.evaluate(()=>{localStorage.removeItem(introSeenKey);localStorage.setItem(key,'corrupt');});
      await page.reload();assert.equal(await intro.isVisible(),false);
      assert.equal(await page.locator('#export-budget').isVisible(),true);
      await c.close();
    }
    // Preserve the keyboard-height regression from the setup-footer branch.
    for(const colorScheme of ['light','dark']){
      const context=await contextWithSeen({colorScheme,viewport:{width:360,height:800},isMobile:true,hasTouch:true});
      const page=await context.newPage();await page.goto(url);await click(page,'Let’s sort payday');
      await page.locator('#setup-details summary').click();
      await page.addStyleTag({content:'html{font-size:32px}'});
      await page.setViewportSize({width:320,height:320});
      const sheet=page.locator('#sheet'), next=page.locator('#form .primary'), cancel=page.locator('#cancel');
      // The footer must remain anchored after the entrance animation has settled.
      await sheet.evaluate(el=>Promise.all(el.getAnimations().map(animation=>animation.finished.catch(()=>{}))));
      const bounds=await next.boundingBox(), cancelBounds=await cancel.boundingBox();
      assert.ok(bounds&&cancelBounds&&bounds.y+bounds.height<=320&&cancelBounds.y+cancelBounds.height<=320);
      assert.ok(bounds.height>=44&&cancelBounds.height>=44);
      assert.equal(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
      const content=sheet.locator('.sheet-content');
      assert.ok(await content.evaluate(el=>el.scrollHeight>el.clientHeight));
      await content.evaluate(el=>{el.scrollTop=el.scrollHeight;});
      assert.deepEqual(await next.boundingBox(),bounds);
      await click(page,'Cancel');await context.close();
    }
    const welcomeContext=await contextWithSeen({viewport:{width:320,height:700}});
    const welcome=await welcomeContext.newPage();
    await welcome.clock.install();
    await welcome.goto(url);
    assert.equal(await welcome.getByRole('button',{name:'Restore backup'}).isVisible(),true);
    assert.equal(await welcome.getByRole('button',{name:'Export backup'}).isVisible(),false);
    assert.equal(await welcome.getByRole('heading',{name:'Make it to payday.'}).isVisible(),true);
    assert.equal(await welcome.locator('.first-run button.primary').count(),1);
    const ring=welcome.getByRole('img',{name:/^Example: 9 days to payday/});
    assert.equal(await ring.isVisible(),true);
    await ring.evaluate(el=>{window.firstRunRing=el;window.ringAnimation=el.querySelector('.first-ring-fill').getAnimations()[0];});
    await welcome.evaluate(()=>window.ringAnimation.finished.then(()=>true));
    assert.equal(await welcome.evaluate(()=>window.ringAnimation.playState),'finished');
    await welcome.evaluate(()=>window.dispatchEvent(new Event('focus')));
    assert.equal(await ring.evaluate(el=>el===window.firstRunRing),true);
    assert.equal(await ring.evaluate(el=>el.querySelector('.first-ring-fill').getAnimations()[0]===window.ringAnimation),true);
    const fits=()=>welcome.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
    assert.equal(await fits(),true);
    const largeText=await welcome.addStyleTag({content:'html,body{font-size:32px}'});
    assert.equal(await fits(),true,'First-run content must fit 320px at 2x text');
    await largeText.evaluate(style=>style.remove());
    await click(welcome,'Watch intro');
    assert.equal(await welcome.getByRole('button',{name:'Watch original video'}).count(),0);
    assert.equal(await welcome.locator('#intro-video').count(),0);
    const scene=welcome.locator('#intro-scene');
    assert.match(await scene.innerText(),/₹1,000/);
    await welcome.clock.runFor(3100);assert.match(await scene.innerText(),/₹800/);
    await welcome.locator('#play-intro').click();
    await welcome.clock.runFor(5000);assert.match(await scene.innerText(),/₹800/);
    await welcome.locator('#play-intro').click();
    await welcome.clock.runFor(3200);assert.match(await scene.innerText(),/Rolls into your next stretch/);
    await welcome.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await welcome.clock.runFor(5000);assert.match(await scene.innerText(),/Rolls into your next stretch/);
    await welcome.evaluate(()=>delete document.hidden);
    await welcome.locator('#play-intro').click();
    await welcome.clock.runFor(4000);assert.match(await scene.innerText(),/₹4,200/);
    assert.equal(await welcome.locator('#intro-create').isVisible(),false,'CTA must not end the intro before 10 seconds');
    await welcome.clock.runFor(2000);assert.equal(await welcome.locator('#intro-create').isVisible(),true,'CTA must appear after the full 12-second walkthrough');
    await click(welcome,'Replay intro');assert.match(await scene.innerText(),/₹1,000/);
    await click(welcome,'Skip intro');
    await click(welcome,'Watch intro');
    await welcome.clock.runFor(12500);
    await welcome.locator('#intro-create').click();
    assert.equal(await welcome.locator('#sheet').isVisible(),true);
    await click(welcome,'Cancel');
    await click(welcome,'Explore a sample plan');
    assert.equal(await welcome.locator('.hero').isVisible(),true);
    assert.equal(await welcome.locator('#export-budget').isVisible(),false,'Sample data must not be exportable');
    await welcomeContext.close();
    const themeContext=await contextWithSeen({colorScheme:'dark',viewport:{width:320,height:680}});
    const themed=await themeContext.newPage();await themed.goto(url);
    assert.equal(await themed.locator('html').getAttribute('data-theme'),'dark');
    await click(themed,'Settings');
    await click(themed,'Light');
    await click(themed,'Iris');
    await themed.getByLabel('Card artwork').uncheck();
    await themed.getByLabel('Reduce motion').check();
    await click(themed,'Done');await themed.reload();
    assert.equal(await themed.locator('html').getAttribute('data-theme'),'light');
    assert.equal(await themed.locator('html').getAttribute('data-accent'),'iris');
    assert.equal(await themed.locator('html').getAttribute('data-artwork'),'false');
    await click(themed,'Watch intro');assert.match(await themed.locator('#intro-scene').innerText(),/How it adds up/);
    await click(themed,'Skip intro');await click(themed,'Explore a sample plan');
    assert.equal(await themed.locator('#app nav').evaluate(el=>getComputedStyle(el).position),'fixed');
    assert.equal(await themed.locator('#app nav button svg').count(),4,'Every tab has its own decorative icon');
    assert.equal(await themed.locator('.hero strong').innerText(),'₹6,200');
    assert.match(await themed.locator('.hero').innerText(),/Based on logged activity, not bank balance/);
    assert.equal(await themed.locator('.today-dock').evaluate(el=>getComputedStyle(el).position),'static','Actions stay in the scroll flow');
    await themed.evaluate(()=>window.savedNav=document.querySelector('nav'));
    await click(themed,'Plan');
    assert.ok(await themed.evaluate(()=>window.savedNav===document.querySelector('nav')));
    assert.equal(await themed.locator('.enter-forward,.enter-back').count(),0);
    await themed.locator('[data-action="mark-2"]').click();
    assert.equal(await themed.getByLabel('Cumulative limit (₹)').inputValue(),'26000');
    await themed.getByLabel('Cumulative limit (₹)').fill('25500');
    assert.match(await themed.locator('#checkpoint-preview').innerText(),/₹11,500 for this stretch/);
    await click(themed,'Save');
    assert.deepEqual(await themed.evaluate(()=>plan.marks.map(m=>m.amount)),[600000,800000,1150000]);
    await click(themed,'Today');
    assert.equal(await themed.locator('.hero strong').innerText(),'₹6,200','Changing later cumulative limits preserves the current allowance');
    await click(themed,'Insights');assert.equal(await themed.getByRole('heading',{name:'Insights'}).isVisible(),true);
    assert.equal(await themed.evaluate(()=>window.tillBack()),true);
    assert.equal(await themed.getByRole('heading',{name:'Today'}).isVisible(),true);
    await click(themed,'Log an expense');
    assert.equal(await themed.evaluate(()=>window.tillBack()),true);
    assert.equal(await themed.locator('#sheet').isVisible(),false);
    const enlarged=await themed.addStyleTag({content:'html{font-size:32px}'});
    for(const tab of ['Today','Plan','Activity','Insights']){
      await click(themed,tab);
      assert.equal(await themed.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,tab+' fits at 320px with 2x text');
      assert.ok(await themed.locator('#tab-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1),tab+' has no clipped internal overflow');
      await themed.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
      await themed.waitForFunction(()=>{
        const nav=document.querySelector('#app nav'), footer=document.querySelector('footer');
        return footer.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top+1;
      });
    }
    await enlarged.evaluate(el=>el.remove());
    await click(themed,'Settings');
    await click(themed,'Dark');
    await click(themed,'Done');
    await click(themed,'Exit to start your plan');
    await click(themed,'Let’s sort payday');
    const darkForm=await themed.locator('#sheet').evaluate(el=>{
      const amount=el.querySelector('.setup-amount input'), buttons=el.querySelector('.buttons');
      return {input:getComputedStyle(amount).backgroundColor, text:getComputedStyle(amount).color, sheet:getComputedStyle(el).backgroundColor, footer:getComputedStyle(buttons).backgroundColor, buttonBottom:buttons.getBoundingClientRect().bottom, height:innerHeight};
    });
    assert.equal(darkForm.footer,darkForm.sheet,'Setup footer matches the dark sheet');
    assert.notEqual(darkForm.input,'rgb(237, 242, 232)','Dark setup input does not inherit the old light-only color');
    assert.notEqual(darkForm.input,darkForm.text);
    assert.ok(darkForm.buttonBottom <= darkForm.height+1,'Setup actions fit within the viewport');
    await click(themed,'Cancel');
    await themeContext.setOffline(true);await themed.reload();
    assert.equal(await themed.getByRole('heading',{name:'Make it to payday.'}).isVisible(),true);
    await themeContext.close();
    // Theme and motion checks use a real rendered sample, not CSS snapshots.
    const motionContext=await contextWithSeen({viewport:{width:320,height:700},reducedMotion:'no-preference'});
    const animated=await motionContext.newPage();
    await animated.goto(url);
    await click(animated,'Explore a sample plan');
    const initialBudget=await animated.evaluate(()=>JSON.stringify(plan));
    const mountedNav=await animated.locator('#app nav').elementHandle();
    for(const mode of ['System','Light','Dark']){
      for(const accent of ['Pine','Tide','Iris','Clay']){
        await click(animated,'Settings');await click(animated,mode);await click(animated,accent);
        await click(animated,'Done');
        // Theme colours transition; test the fully rendered destination palette.
        await animated.locator('.today-dock .primary').evaluate(el=>Promise.all(el.getAnimations().map(animation=>animation.finished.catch(()=>{}))));
        const contrast=await animated.evaluate(()=>{
          const channel=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
          const rgb=s=>s.match(/\d+(?:\.\d+)?/g).slice(0,3).map(Number);
          const lum=s=>rgb(s).map(channel).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
          const ratio=(x,y)=>(Math.max(lum(x),lum(y))+.05)/(Math.min(lum(x),lum(y))+.05);
          const button=document.querySelector('.today-dock .primary');
          const style=getComputedStyle(button);
          return ratio(style.color,style.backgroundColor);
        });
        assert.ok(contrast>=4.5,mode+' '+accent+' primary CTA contrast: '+contrast);
        assert.equal(await animated.locator('.hero strong').innerText(),'₹6,200');
      }
    }
    await animated.locator('nav button[data-action="Plan"]').evaluate(el=>el.click());
    assert.equal(await animated.locator('nav .selection').evaluate(el=>getComputedStyle(el).transitionDuration.split(',')[0]),'0.31s');
    await animated.locator('nav button[data-action="Insights"]').evaluate(el=>el.click());
    await animated.locator('nav button[data-action="Today"]').evaluate(el=>el.click());
    assert.equal(await animated.locator('#app nav button[aria-current="page"]').innerText(),'Today');
    assert.ok(await mountedNav.evaluate(el=>el===document.querySelector('#app nav')),'Navigation stays mounted across rapid taps');
    assert.equal(await animated.evaluate(()=>JSON.stringify(plan)),initialBudget);
    await click(animated,'Settings');await animated.getByLabel('Reduce motion').check();await click(animated,'Done');
    await click(animated,'Plan');
    assert.ok(await animated.locator('#app nav .selection').evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration)<=.001),'Reduced motion removes visible transition');
    await motionContext.close();
    const midnightContext=await contextWithSeen({timezoneId:'Asia/Kolkata',reducedMotion:'reduce'});
    const midnight=await midnightContext.newPage();
    await midnight.clock.install({time:new Date('2026-12-07T18:29:00Z')});
    await midnight.goto(url);
    await midnight.evaluate(()=>{
      localStorage.setItem('tillthen.cycles.v2',JSON.stringify([{
        start:'2026-12-01',payday:'2026-12-10',funds:500000,reserve:0,
        marks:[{date:'2026-12-07',amount:100000},{date:'2026-12-09',amount:400000}],
        expenses:[{date:'2026-12-07',amount:120000}]
      }]));
    });
    await midnight.reload();
    assert.equal(await midnight.locator('.hero strong').innerText(),'-₹200');
    assert.match(await midnight.locator('.pace').innerText(),/₹0\/day/);
    await midnight.clock.setSystemTime(new Date('2026-12-07T18:31:00Z'));
    await midnight.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(await midnight.locator('.hero strong').innerText(),'₹3,800');
    await midnight.clock.setSystemTime(new Date('2026-12-09T18:31:00Z'));
    await midnight.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    assert.equal(await midnight.locator('.pace').innerText(),'Last day of cycle');
    await midnightContext.close();
    const p=await fresh();
    await click(p,'Watch intro');
    assert.match(await p.locator('#intro-scene').innerText(),/How it adds up/);
    assert.match(await p.locator('#intro-scene').innerText(),/₹4,200/);
    assert.equal(await p.locator('#play-intro').isVisible(),false);
    assert.equal(await p.locator('#intro-video').count(),0,'No second video is bundled in the dialogue');
    assert.equal(await p.getByRole('button',{name:'Watch original video'}).count(),0);
    assert.equal(await p.locator('#leave-intro').evaluate(el=>{
      const swatch=document.createElement('span');swatch.style.color='var(--link)';el.append(swatch);
      const expected=getComputedStyle(swatch).color;swatch.remove();
      return getComputedStyle(el).color===expected;
    }),true,'Skip uses the active accent link token');
    await click(p,'Skip intro');
    const draftCheck=await fresh();
    await click(draftCheck,'Let’s sort payday');
    assert.equal(await draftCheck.getByLabel('Amount received (₹)').isVisible(),true);
    assert.equal(await draftCheck.getByLabel('Next payday').isVisible(),true);
    assert.equal(await draftCheck.getByLabel('Cycle starts').isVisible(),false);
    await draftCheck.locator('#setup-details summary').click();
    await click(draftCheck,'Add another income');
    await draftCheck.locator('[name="income-1"]').fill('125.45');
    await click(draftCheck,'Remove income 1');
    assert.equal(await draftCheck.locator('[name="income-0"]').inputValue(),'125.45');
    // Inject a draft in the field order used before the amount-first redesign.
    await draftCheck.evaluate(()=>{
      const today=localDay(), next=shiftDay(today,12);
      const draft={start:today,payday:next,schedule:'custom',paydayAnchor:1,savings:0,investment:0,marks:[],
        incomes:[{source:'Salary',date:today,amount:null,note:''}],openingLeftover:0};
      const values=[today,'monthly','18',next,'Other income','123.45',today,'Saved before redesign'];
      localStorage.setItem(setupDraftKey,JSON.stringify({existing:false,step:0,pace:'weekly',given:{},draft,values}));
    });
    // Resume a draft even without a stored intro marker.
    await draftCheck.addInitScript(()=>localStorage.removeItem('tillthen.intro.seen.v1'));
    await draftCheck.reload();
    assert.equal(await draftCheck.locator('#welcome-intro').isVisible(),false);
    assert.equal(await draftCheck.locator('[name="income-0"]').inputValue(),'123.45');
    await draftCheck.locator('#setup-details summary').click();
    assert.equal(await draftCheck.locator('[name="note-0"]').inputValue(),'Saved before redesign');
    assert.equal(await draftCheck.locator('[name="paydayAnchor"]').isVisible(),true);
    assert.equal(await draftCheck.locator('[name="paydayAnchor"]').inputValue(),'18');
    await draftCheck.context().close();
    await click(p,'Let’s sort payday');
    await p.locator('[name="income-0"]').fill('10000');await click(p,'Continue');
    await p.reload();
    assert.equal(await p.locator('#title').innerText(),'Set money aside');
    await p.locator('[name=savings]').fill('1500');await click(p,'Continue');
    assert.equal(await p.locator('[data-checkpoint]').last().inputValue(),'8500','Final cumulative limit equals the plan pool');
    await p.locator('[data-checkpoint]').last().fill('1');
    await click(p,'Save plan');assert.match(await p.locator('#error').innerText(),/cumulative limits/);
    await p.locator('[data-checkpoint]').last().fill('8500');
    await failWrites(p);await click(p,'Save plan');assert.match(await p.locator('#error').innerText(),/Could not save/);
    await retry(p);await click(p,'Save plan');
    assert.match(await p.locator('#first-plan-success').innerText(),/Your plan is ready/);
    const unsaved=await p.evaluate(()=>localStorage.getItem(key));
    const today=await p.evaluate(()=>localDay());
    await click(p,'Log an expense');
    const amount=p.getByLabel('Amount (₹)'), result=p.locator('#purchase-result');
    await amount.fill('999999999');assert.match(await result.innerText(),/over your budget/);
    await amount.fill('0');assert.equal(await result.innerText(),'');
    await amount.fill('350');
    const current=await p.evaluate(()=>money(budget(plan,localDay()).left-35000));
    assert.match(await result.innerText(),/left\s+through/);
    assert.ok((await result.innerText()).startsWith(current));
    await p.locator('.expense-details summary').click();
    await p.getByLabel('Date paid').fill('');assert.equal(await result.innerText(),'');
    await p.getByLabel('Date paid').fill(today);
    assert.match(await result.innerText(),/left\s+through/);
    assert.equal(await p.evaluate(()=>localStorage.getItem(key)),unsaved);
    await click(p,'Cancel');assert.equal(await p.evaluate(()=>localStorage.getItem(key)),unsaved);
    await click(p,'Log an expense');await amount.fill('350');
    await failWrites(p);await click(p,'Save');assert.equal(await p.evaluate(()=>plan.expenses.length),0);
    await retry(p);
    const submitTwice=page=>page.locator('#form').evaluate(form=>{form.requestSubmit();form.requestSubmit();});
    await submitTwice(p);
    assert.equal(await p.evaluate(()=>plan.expenses.length),1,'A repeated submit must record the expense once');
    await click(p,'Activity');
    await p.locator('[data-action="ledger:0:expense:0"]').click();await failWrites(p);await click(p,'Delete expense');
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
    await click(p,'Filters');
    await p.getByLabel('Entry type').selectOption('extra');
    assert.equal(await p.locator('#ledger-results button').count(),1);
    await p.getByLabel('Search notes or amounts').fill('10.49');
    assert.equal(await p.locator('#ledger-results button').count(),1);
    await p.getByLabel('Search notes or amounts').fill('');
    await p.getByLabel('Entry type').selectOption('expense');
    await p.locator('[data-action="ledger:0:expense:0"]').click();
    await p.locator('#form select[name=category]').selectOption('Food');
    await click(p,'Save');
    await p.locator('[data-action="ledger:0:expense:0"]').click();
    await click(p,'Delete expense');
    assert.equal(await p.evaluate(()=>plan.expenses.length),1);
    await click(p,'Undo');
    assert.equal(await p.evaluate(()=>plan.expenses[0].category),'Food');
    assert.equal(await p.evaluate(()=>plan.expenses.length),2);
    await click(p,'Insights');
    assert.match(await p.getByRole('heading',{name:'Spending by category'}).locator('..').innerText(),/Food/);
    const before=await p.evaluate(()=>cycles);
    await click(p,'Settings');await click(p,'Explore sample plan');
    assert.equal(await p.locator('.demo').isVisible(),true);
    await click(p,'Plan');await click(p,'Edit plan details');
    await p.locator('[name="income-0"]').fill('51000');
    assert.equal(await p.evaluate(()=>localStorage.getItem(setupDraftKey)),null,'Sample edits must not persist a setup draft');
    await click(p,'Continue');
    await click(p,'Save plan');
    assert.equal(await p.evaluate(()=>demo),true);
    assert.equal(await p.evaluate(()=>plan.funds),5100000);
    await click(p,'Exit sample');assert.deepEqual(await p.evaluate(()=>cycles),before);
    await click(p,'Settings');await click(p,'Export encrypted backup');
    await p.getByLabel('Passphrase',{exact:true}).fill('example test key');
    await p.getByLabel('Repeat passphrase').fill('different');
    await click(p,'Save encrypted file');assert.match(await p.locator('#backup-status').innerText(),/differ/);
    await p.getByLabel('Repeat passphrase').fill('example test key');
    const download=p.waitForEvent('download');await click(p,'Save encrypted file');
    const saved=path.join(temp,'test.ttbackup');await (await download).saveAs(saved);
    const target=await fresh();
    assert.equal(await target.locator('#backup-file').isVisible(),false,'Native file input must not leak into the dashboard.');
    const chooseBackup=async (page, file)=>{
      await page.locator('#import-budget').click();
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
    assert.match(await target.getByRole('region',{name:'Backup contents'}).innerText(),/Pay cycles/);
    assert.equal(await target.evaluate(()=>localStorage.getItem(key))===JSON.stringify(before),false);
    await target.evaluate(()=>window.restoreDocumentMarker=true);
    await click(target,'Replace and restore');
    await target.waitForFunction(()=>document.querySelector('.hero'));
    assert.equal(await target.evaluate(()=>window.restoreDocumentMarker),true,'Restore must render without navigating the Android WebView.');
    assert.deepEqual(await target.evaluate(()=>cycles),before);
    assert.equal(await target.evaluate(()=>localStorage.getItem(key)),JSON.stringify(before),'Restored records must be persisted');
    await target.evaluate(()=>localStorage.setItem(key,'corrupt'));await target.reload();
    assert.equal(await target.evaluate(()=>localStorage.getItem(key)),'corrupt','Retain unreadable bytes across reload for recovery');
    assert.match(await target.locator('h1').innerText(),/saved budget/);
    assert.equal(await target.locator('#export-budget').isVisible(),true);
    await chooseBackup(target,saved);
    await target.getByLabel('Passphrase',{exact:true}).fill('example test key');
    await click(target,'Preview backup');
    assert.match(await target.getByRole('region',{name:'Backup contents'}).innerText(),/Pay cycles/);
    assert.equal(await target.evaluate(()=>localStorage.getItem(key))===JSON.stringify(before),false);
    await target.evaluate(()=>window.restoreDocumentMarker=true);
    await click(target,'Replace and restore');
    await target.waitForFunction(()=>document.querySelector('.hero'));
    assert.equal(await target.evaluate(()=>window.restoreDocumentMarker),true,'Restore must render without navigating the Android WebView.');
    assert.deepEqual(await target.evaluate(()=>cycles),before);
    // The direct-file preview is supported too; keep it a separate smoke test.
    const fileContext=await browser.newContext({reducedMotion:'reduce',offline:true});
    await fileContext.addInitScript(()=>localStorage.setItem('tillthen.intro.seen.v1','1'));
    const filePage=await fileContext.newPage();
    await filePage.goto(pathToFileURL(path.join(assetRoot,'index.html')).href);
    await click(filePage,'Explore a sample plan');
    assert.equal(await filePage.locator('.hero').isVisible(),true);
    await fileContext.close();
    console.log('Passed setup draft, failed writes, retry, encrypted export, clean browser restore and corrupt-data recovery.');
  }finally{await browser.close();await rm(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
