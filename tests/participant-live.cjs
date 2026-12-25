const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const passGate=async p=>{assert.equal(await p.locator('#gate-unlock').isDisabled(),true);for(const link of await p.locator('[data-gate]').all()){assert.equal(await link.getAttribute('target'),'_blank');assert.match(await link.getAttribute('rel'),/noopener/);const [pop]=await Promise.all([p.waitForEvent('popup'),link.click()]);await pop.close();}assert.equal(await p.locator('#gate-unlock').isDisabled(),false);await p.click('#gate-unlock');};
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
for(const width of [390,1440]){
const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto(pathToFileURL(path.resolve('public/index.html')).href);assert.deepEqual(await page.evaluate(()=>readCampaign('?event=unknown&source=unknown')),{event:'PTS-20261226',source:'direct'});const snap=n=>page.screenshot({path:'output/final-uat/'+width+'-'+n+'.png',fullPage:false,animations:'disabled'});
await snap('landing');
await page.locator('#speakers').scrollIntoViewIfNeeded();
await page.waitForFunction(()=>[...document.querySelectorAll('.portraits img,.brand img')].every(i=>i.complete&&i.naturalWidth>0));
assert.equal(await page.locator('.portraits img').count(),4);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
await snap('speakers');await page.locator('.hero-cta').click();for(let n=1;n<=10;n++){await page.locator('input[value=B]').click();await page.click('#next');}assert(await page.locator('#contact').isHidden());await passGate(page);
assert.match(await page.locator('#result-title').innerText(),/Inspirational/);assert(await page.locator('#email-note').isHidden());await snap('result');assert.equal(await page.locator('[href="#staff"]').count(),0);
assert.equal(await page.locator('.skip').evaluate(a=>a.getBoundingClientRect().width),1);
await page.locator('.skip').focus();assert(await page.locator('.skip').evaluate(a=>a.getBoundingClientRect().width>40));
await page.keyboard.press('Enter');assert(await page.locator('#main').evaluate(m=>m===document.activeElement));
await page.click('#continue');assert.equal(await page.locator('#strengths li').count(),3);assert(await page.locator('#receipt').isHidden());
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
await page.close();
}
const offline = await browser.newContext({offline:true, reducedMotion:'reduce'});
for (const letter of 'ABCD') {
  const profilePage = await offline.newPage();
  await profilePage.goto(pathToFileURL(path.resolve('public/index.html')).href);
  await profilePage.locator('.hero-cta').click();
  for (let question=1; question<=10; question++) {
    await profilePage.locator('input[value='+letter+']').click();
    await profilePage.click('#next');
  }
  await passGate(profilePage);
  await profilePage.click('#continue');
  const expected = await profilePage.evaluate(key=>({profile:speakerProfiles[key],tip:developmentTips[key]}),letter);
  assert.equal(await profilePage.locator('#full-description').innerText(),expected.profile.description);
  assert.equal(await profilePage.locator('#recommendation').innerText(),expected.tip);
  assert.deepEqual(await profilePage.locator('#opportunities li').allTextContents(),expected.profile.opportunities);
  await profilePage.close();
}
await offline.close();
console.log('PASS all four full profiles and Q7 recommendations from disk with network offline.');
const live=await browser.newPage({viewport:{width:390,height:844}});
let calls=[],failed=false;
await live.route('https://pts.invalid/**',async route=>{
 const req=route.request(), pathname=new URL(req.url()).pathname;
 if(pathname==='/api/profile'){
   if(req.method()==='GET')return route.fulfill({json:{enabled:true,notice:'Synthetic test notice'}});
   const body=req.postDataJSON();calls.push(body);
   if(!failed){failed=true;return route.fulfill({status:503,json:{ok:false}});}
   return route.fulfill({json:{ok:true,emailStatus:'review',choice:body.action==='interest'?'interest':undefined}});
 }
 const file=path.join('public',pathname==='/'?'index.html':pathname.slice(1));
 await route.fulfill({path:file});
});
await live.goto('https://pts.invalid/?event=PTS-20261226&source=qr');
await live.locator('.hero-cta').click();for(let n=0;n<10;n++){await live.locator('#options input').first().click();await live.click('#next');}
await live.waitForSelector('#contact:visible');assert.equal(await live.locator('#read-profile').count(),0);await live.fill('#name','Sample Reader');await live.fill('#email','sample@example.invalid');await live.fill('#occupation','Sample educator');await live.fill('#mobile','abc');await live.click('#lead-form button');assert.equal(calls.length,0);
await live.fill('#mobile','+60100000000');await live.click('#lead-form button');await live.waitForSelector('#contact .save-error:visible');await live.click('#lead-form button');await live.waitForSelector('#gate:visible');await passGate(live);
assert.match(await live.locator('#email-note').innerText(),/email a copy of your full profile to sample@example.invalid shortly/);await live.click('#continue');await live.click('#edit-choice');
assert.equal(calls[0].id,calls[1].id);assert.equal(calls[1].marketing,false);assert.equal(calls[1].campaign.event,'PTS-20261226');
await live.click('[data-choice=interest]');await live.waitForSelector('#full:visible');assert.match(await live.locator('#receipt').innerText(),/interest has been recorded/);
await live.click('#reset');await live.click('button[value=restart]');await live.waitForSelector('#quiz:visible');assert.equal(await live.locator('input:checked').count(),0);
await live.close();console.log('PASS browser interception: operational contact validation, failed save recovery, stable retry ID, consent, campaign and interest confirmation.');
const page=await browser.newPage();await page.goto(pathToFileURL(path.resolve('review-demo/index.html')).href);
const outcome=await page.evaluate(async()=>{campaignConfig.demoCapacity=7;const answers=Object.fromEntries(assessmentQuestions.map(q=>[q.id,'C']));participantService.complete();const result=await participantService.saveLead({contactId:'sample',marketing:false,answers});let rejected=false;try{await participantService.saveChoice(result.leadId,'reserve')}catch{rejected=true;}await participantService.saveChoice(result.leadId,'interest');participantService.reset();return [rejected,demoStore.get(result.leadId).choice,demoStore.rows().filter(r=>r.choice==='reserve').length];});assert.deepEqual(outcome,[true,'interest',7]);
console.log('PASS offline operational entry, result, disabled contact, full profile, staff route removal, responsive layout and simulated full-session fallback.');}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
