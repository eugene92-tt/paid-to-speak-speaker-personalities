const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const staff=pathToFileURL(path.join(root,'review-demo/admin.html')).href;
const participant=pathToFileURL(path.join(root,'review-demo/index.html')).href;
const output=path.join(root,'output/phase-5/dashboard');
fs.mkdirSync(output,{recursive:true});
async function main(){
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const errors=[];
  try{
    for(const persistent of [true,false]){
      const context=await browser.newContext({offline:true,viewport:{width:1440,height:980}});
      context.on('request',request=>{if(/^https?:/.test(request.url()))errors.push(request.url());});
      context.on('page',page=>{
        page.on('pageerror',e=>errors.push(e.message));
        page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
      });
      if(!persistent)await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('Disabled');}}));
      const dashboard=await context.newPage();
      await dashboard.goto(staff);
      await dashboard.waitForSelector('.lead-row');
      const totals=p=>p.locator('#metrics strong').allTextContents();
      assert.deepEqual(await totals(dashboard),['12','7','4','1']);
      assert.equal(await dashboard.locator('.lead-row').count(),12);
      const rules=await dashboard.evaluate(()=>['reserve','interest',null].map(choice=>
        ['A','B','C','D',undefined].map(m=>suggestedPriority(m,choice))));
      assert.deepEqual(rules,[['Warm','Warm','Hot','Warm','Unclassified'],['Warm','Warm','Warm','Nurture','Unclassified'],['Unclassified','Unclassified','Unclassified','Nurture','Unclassified']]);
      assert.deepEqual(await dashboard.locator('#activity dd').allTextContents(),['18','15','13','12','7','4','3','1']);
      if(persistent)await dashboard.screenshot({path:path.join(output,'overview.png'),fullPage:true});
      await dashboard.selectOption('#priority-filter','Hot');
      assert.equal(await dashboard.locator('.lead-row').count(),2);
      await dashboard.selectOption('#choice-filter','interest');
      assert.equal(await dashboard.locator('.lead-row').count(),0);
      await dashboard.selectOption('#priority-filter','');
      await dashboard.selectOption('#choice-filter','');
      await dashboard.fill('#lookup','Maya');
      assert.equal(await dashboard.locator('.lead-row').count(),1);
      await dashboard.locator('.lead-row').click();
      assert(await dashboard.locator('#detail-fields').innerText().then(s=>s.includes('Secondary personality')&&s.includes('Marketing consent')));
      await dashboard.selectOption('[name=priority]','Nurture');
      await dashboard.selectOption('[name=attendance]','Absent');
      await dashboard.selectOption('[name=followup]','In progress');
      await dashboard.selectOption('[name=enrolment]','Not enrolled');
      await dashboard.locator('#staff-edit button').click();
      assert.equal(await dashboard.locator('#saved-message').innerText(),'Demo changes saved.');
      if(persistent)await dashboard.screenshot({path:path.join(output,'lead-detail.png')});
      await dashboard.click('#detail-close');
      assert.deepEqual(await totals(dashboard),['12','7','4','0']);
      assert.equal(await dashboard.locator('#activity dd').nth(6).innerText(),'2');
      assert.match(await dashboard.locator('.lead-row').innerText(),/Nurture/);
      const download=dashboard.waitForEvent('download');
      await dashboard.click('#export');
      const csv=fs.readFileSync(await (await download).path(),'utf8');
      assert(csv.includes('Secondary personality')&&csv.includes('Maya Lim')&&csv.includes('In progress'));
      assert.equal(csv.trim().split('\r\n').length,2);
      await dashboard.fill('#lookup','');
      const page=await context.newPage();
      await page.goto(participant+'?event=demo01&source=qr');
      await page.locator('.hero-cta').click();
      for(let q=0;q<10;q++){await page.locator('#options input[value=C]').click();await page.click('#next');}
      await page.click('#review');
      await page.click('#next');
      await page.click('#continue');
      await page.selectOption('#contact-id','sample');
      await page.click('#lead-form button');
      await page.click('[data-choice=reserve]');
      await page.click('#full a[href="#staff"]');
      await page.waitForSelector('.lead-row');
      assert.deepEqual(await totals(page),['13','8','4',persistent?'0':'1']);
      assert.deepEqual((await page.locator('#activity dd').allTextContents()).slice(0,6),['19','16','14','13','8','4']);
      if(persistent){
        await dashboard.waitForFunction(()=>document.querySelector('#metrics strong').textContent==='13');
        await dashboard.reload();
        await dashboard.waitForSelector('.lead-row');
        assert.deepEqual(await totals(dashboard),['13','8','4','0']);
      }
      await page.selectOption('#campaign','demo01');
      await page.selectOption('#channel','qr');
      const expected=await page.evaluate(()=>demoStore.rows().filter(r=>r.kind==='visit'&&r.event==='demo01'&&r.source==='qr').length);
      assert.equal(await page.locator('#activity dd').first().innerText(),String(expected));
      await page.fill('#lookup','Sample Participant A');
      await page.locator('.lead-row').click();
      const details=await page.locator('#detail-fields').innerText();
      for(const term of ['demo01','qr','Hot','Declined','Business Speaker'])assert(details.includes(term),term);
      await page.click('#detail-close');
      await page.click('#return-participant');
      await page.locator('.hero-cta').click();
      await page.click('#next');
      await page.click('#continue');
      await page.click('#lead-form button');
      await page.click('[data-choice=interest]');
      await page.click('#full a[href="#staff"]');
      await page.waitForSelector('.lead-row');
      assert.match(await page.locator('.lead-row').innerText(),/Warm/);
      await page.selectOption('#campaign','');
      await page.selectOption('#channel','');
      await page.fill('#lookup','');
      assert.deepEqual(await totals(page),['13','7','5',persistent?'0':'1']);
      for(const width of [320,390,768,1280]){
        await page.setViewportSize({width,height:844});
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        if(width===390&&persistent)await page.screenshot({path:path.join(output,'mobile.png'),fullPage:true});
        await page.locator('.lead-row').first().click();
        assert(await page.locator('#lead-detail').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
        await page.keyboard.press('Escape');
      }
      const untracked=await context.newPage();
      await untracked.goto(staff);
      await untracked.evaluate(()=>{campaignConfig.trackingEnabled=false;});
      await untracked.click('#return-participant');
      await untracked.locator('.hero-cta').click();
      for(let q=0;q<10;q++){await untracked.locator('#options input[value=A]').click();await untracked.click('#next');}
      await untracked.click('#continue');
      await untracked.selectOption('#contact-id','alternate');
      await untracked.click('#lead-form button');
      await untracked.click('[data-choice=interest]');
      assert(await untracked.locator('#full').isVisible());
      assert.equal(await untracked.evaluate(()=>demoStore.rows().filter(r=>r.kind==='lead'&&r.choice==='interest').length),1);
      await context.close();
      console.log('PASS dashboard journey, attribution, metrics, changes, export and responsive layout. Storage available:',persistent);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
