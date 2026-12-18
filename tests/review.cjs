// Test tooling only. Run with an existing Playwright installation and local Chrome.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname, '..');
const site = pathToFileURL(path.join(root, 'review-demo/index.html')).href;
const output = path.join(root, 'output/phase-5/participant');
const data = fs.readFileSync(path.join(root, 'public/js/questions.js'), 'utf8');
const questions = JSON.parse(data.split('const assessmentQuestions = ')[1].trim().slice(0, -1));
const failures = [];
const captures = [];
fs.mkdirSync(output, {recursive:true});

async function open(browser, width, height, mobile = false) {
  const page = await browser.newPage({viewport:{width,height},offline:true,isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(4500);
  page.on('console', m => {if (m.type() === 'error') failures.push(m.text())});
  page.on('pageerror', e => failures.push(e.message));
  page.on('requestfailed', r => failures.push(r.url()));
  await page.route(/^https?:/, route => {
    failures.push('External request: ' + route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    window.completions = [];
    document.addEventListener('assessment:complete', e => window.completions.push(e.detail));
  });
  await page.goto(site);
  assert(await page.evaluate(() => [...document.querySelectorAll('img[src]')].every(i => i.complete && i.naturalWidth)));
  assert.equal(await page.locator('.placeholder:visible').count(), 4);
  return page;
}

async function shot(page, slug, fullPage = true) {
  const name = page.viewportSize().width + '-' + slug + '.png';
  // Let the browser's native tap highlight fade before capturing a stable view.
  await page.waitForTimeout(400);
  await page.screenshot({path:path.join(output, name), fullPage});
  captures.push(name);
}

async function layout(page, stage) {
  const problems = await page.evaluate(() => {
    const errors = [];
    if (document.documentElement.scrollWidth > innerWidth) errors.push('horizontal overflow');
    for (const item of document.querySelectorAll('button, #options label, .choice, h1, .brand, .eyebrow, .subhead, .portraits li, summary')) {
      const box = item.getBoundingClientRect();
      if (!box.width) continue;
      if (box.left < -1 || box.right > innerWidth + 1 || item.scrollWidth > item.clientWidth+2 ||
          item.scrollHeight > item.clientHeight+2) errors.push(item.innerText + ' overflows');
      if (item.matches('.choice, .subhead') && parseFloat(getComputedStyle(item).fontSize) < 16)
        errors.push('Small text');
      if (item.matches('button, label') && box.height < 44) errors.push('Small target');
    }
    return errors;
  });
  assert.deepEqual(problems, [], page.viewportSize().width+' '+stage+': '+problems.join(', '));
}

async function checkQuestion(page, n, answered = n - 1) {
  const actual = await page.evaluate(() => {
    const $ = id => document.getElementById(id);
    return [
      $('position').textContent, $('progress').value, $('progress').max, $('percent').textContent,
      document.querySelectorAll('main>section:not([hidden])').length, $('prompt').textContent,
      [...$('options').querySelectorAll('label')].map(l =>
        [l.control.name,l.control.value,l.querySelector('.letter').textContent,l.querySelector('.choice').textContent]),
      $('next').textContent.trim()
    ];
  });
  const q = questions[n-1];
  assert.deepEqual(actual, ['Question '+n+' of 10',answered,10,(answered*10)+'% answered',1,q.prompt,
    Object.entries(q.choices).map(([key,text]) => [q.id,key,key,text]), n === 10 ? 'Discover My Speaker Personality' : 'Next']);
  await layout(page, 'Q'+n);
}

async function journey(browser, mobile) {
  const page = await open(browser, ...(mobile ? [390,844,true] : [1440,940]));
  const press = selector => mobile ? page.locator(selector).tap() : page.locator(selector).click();
  const pick = letter => press('input[value="'+letter+'"]');
  const selected = () => page.locator('#options input:checked').evaluateAll(els => els.map(x => x.value));
  const events = () => page.evaluate(() => window.completions);
  await layout(page,'landing');
  await shot(page,'landing',false);
  await shot(page,'home');
  if (mobile) {
    await press('#menu');
    assert(await page.locator('#links').isVisible());
    await press('a[href="#speakers"]');
    assert(await page.locator('#links').isHidden());
    assert.equal(new URL(page.url()).hash,'#speakers');
    await page.evaluate(() => scrollTo(0,0));
  } else {
    for (const id of ['how','speakers','faq']) {
      await press('a[href="#'+id+'"]');
      assert.equal(new URL(page.url()).hash,'#'+id);
    }
    for (const row of await page.locator('#faq details').all()) {
      await row.locator('summary').click();
      assert(await row.locator('p').isVisible());
      await row.locator('summary').click();
      assert(await row.locator('p').isHidden());
    }
  }
  await press('.hero-cta');
  await checkQuestion(page,1);
  await press('#back');
  assert(await page.locator('#home').isVisible());
  if (mobile) await press('#menu');
  await press('.start');
  const answers = {};
  for (let n=1; n<=10; n++) {
    await checkQuestion(page,n);
    if (n === 7) await shot(page,'question-7');
    await press('#next');
    assert(await page.locator('#error').isVisible());
    await checkQuestion(page,n);
    assert.deepEqual(await events(),[]);
    const letter = 'ABCD'[(n-1)%4];
    answers['Q'+n] = letter;
    await pick(letter);
    assert.deepEqual(await selected(),[letter]);
    assert(await page.locator('#error').isHidden());
    assert.equal(await page.locator('#progress').evaluate(el => el.value), n);
    if (n === 1) await shot(page,'quiz');
    if (n === 3) {
      await press('#back');
      await checkQuestion(page,2,3);
      assert.deepEqual(await selected(),['B']);
      await pick('D');
      answers.Q2='D';
      await press('#next');
      assert.deepEqual(await selected(),['C']);
      await press('#reset');
      assert(await page.locator('#confirm').isVisible());
      await press('[value="cancel"]');
      assert.deepEqual(await selected(),['C']);
      await press('.brand[data-home]');
      await press('footer [data-start]');
      await checkQuestion(page,3,3);
      assert.deepEqual(await selected(),['C']);
    }
    if (n === 10) await shot(page,'question-10');
    await press('#next');
  }
  assert(await page.locator('#result').isVisible());
  assert.deepEqual(await events(),[{answers}]);
  await layout(page,'completion');
  await shot(page,'complete');
  await press('#review');
  assert.deepEqual(await selected(),['B']);
  await pick('C');
  await press('#next');
  assert.deepEqual(await events(),[{answers},{answers:{...answers,Q10:'C'}}]);
  await press('#reset');
  await press('[value="restart"]');
  await page.waitForSelector('#quiz:not([hidden])');
  for(let n=1;n<=10;n++) {
    await checkQuestion(page,n);
    assert.deepEqual(await selected(),[]);
    await pick('A');
    await press('#next');
  }
  assert.deepEqual((await events())[2].answers,Object.fromEntries(questions.map(q => [q.id,'A'])));
  await press('.brand[data-home]');
  await press('.hero-cta');
  await page.reload();
  await press('.hero-cta');
  assert.deepEqual(await selected(),[]);
  await page.close();
  console.log('PASS '+(mobile?'touch emulation':'desktop mouse')+' full journey, validation, edits, structured answers, review, reset and reload');
}

async function keyboard(browser) {
  const page = await open(browser,1280,800);
  const key = k => page.keyboard.press(k);
  const focus = async selector => assert(await page.locator(selector).evaluate(el => el === document.activeElement), 'Expected focus on '+selector);
  await key('Tab');
  await focus('.skip');
  await key('Enter');
  await key('Tab');
  await focus('.hero-cta');
  assert.equal(await page.locator('.hero-cta').evaluate(e => getComputedStyle(e).outlineStyle),'solid');
  await key('Enter');
  for (let n=1;n<=10;n++) {
    await focus('#prompt');
    await key('Tab');
    await focus('input[value="A"]');
    await key('Space');
    await key('ArrowDown');
    await focus('input[value="B"]');
    assert(await page.locator('input[value="B"]').isChecked());
    assert.equal(await page.locator('label').nth(1).evaluate(e => getComputedStyle(e).outlineStyle),'solid');
    if (n===1) await shot(page,'keyboard');
    await key('Tab');
    await focus('#back');
    await key('Tab');
    await focus('#next');
    await key('Enter');
  }
  await focus('#result-title');
  await key('Shift+Tab');
  await focus('#reset');
  await key('Enter');
  await focus('button[value="cancel"]');
  await key('Escape');
  await focus('#reset');
  await key('Enter');
  await key('Tab');
  await key('Enter');
  await page.waitForSelector('#quiz:not([hidden])');
  await focus('#prompt');
  assert.equal(await page.locator('#options :checked').count(),0);
  await page.close();
  console.log('PASS keyboard-only journey, focus rings, arrow keys, modal Escape and keyboard restart');
}

async function widths(browser) {
  const page = await open(browser,1024,800);
  const sizes = [[320,568],[360,640],[375,667],[412,915],[480,800],[568,320],[740,920],
    [741,920],[768,1024],[800,1000],[801,900],[820,1180],[1024,800],[1280,720],[1920,1080]];
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    await page.goto(site);
    await layout(page,'home');
    if (width===1024) await shot(page,'home');
    await page.locator('.hero-cta').click();
    for (let n=1;n<=10;n++) {
      await checkQuestion(page,n);
      await page.evaluate(() => {
        document.querySelector('#options input').click();
        document.getElementById('next').click();
      });
      if (width===1024 && n===5) await shot(page,'quiz');
    }
    await layout(page,'complete');
  }
  await page.close();
  console.log('PASS landing, 10 questions and completion across '+sizes.map(s=>s[0]).join(', ')+' px');
}

async function conversions(browser) {
  const titles = ['Expert Speaker','Inspirational Speaker','Business Speaker','Emerging Speaker'];
  const tips = new Map();
  for (const [index, type] of [...'ABCD'].entries()) {
    for (const [variant, challenge] of [...'ABCD'].entries()) {
      const width = [1440,390,320,768][variant];
      const page = await open(browser,width,variant ? 844 : 940,variant===1);
      await page.locator('.hero-cta').click();
      for (let q=1;q<=10;q++) {
        await page.locator('input[value="'+(q===7 ? challenge : type)+'"]').click();
        await page.locator('#next').click();
      }
      assert.equal(await page.locator('#result-title').innerText(),titles[index]);
      assert(await page.locator('#contact').isHidden());
      await layout(page,'basic');
      if (variant<2) await shot(page,'result-'+type);
      await page.locator('#continue').click();
      await page.locator('#lead-form button').click();
      assert(await page.locator('#contact-id').evaluate(el=>el.validity.valueMissing));
      assert(await page.locator('#contact').isVisible());
      assert(!(await page.locator('#marketing').isChecked()));
      await page.selectOption('#contact-id','sample');
      assert.equal(await page.locator('#contact-facts dd').count(),4);
      assert.equal(await page.locator('#motivation').innerText(),questions[7].choices[type]);
      if (variant>=2) await page.locator('#marketing').check();
      if (index===0 && variant<2) {
        await layout(page,'contact');
        await shot(page,'contact');
        await page.locator('#contact .demo-controls summary').click();
        await page.locator('#contact .demo-controls input').check();
        await page.locator('#lead-form button').click();
        assert(await page.locator('#contact .save-error').isVisible());
        assert(await page.locator('#session').isHidden());
      }
      await page.locator('#lead-form button').click();
      await layout(page,'session');
      const choice = variant%2===0 ? 'reserve':'interest';
      const action = page.locator('[data-choice="'+choice+'"]');
      if (index===0 && variant<2) {
        await shot(page,'invitation');
        await page.locator('#session .demo-controls summary').click();
        await page.locator('#session .demo-controls input').check();
        await action.click();
        assert(await page.locator('#session .save-error').isVisible());
        assert(await page.locator('#full').isHidden());
      }
      await action.click();
      assert.equal(await page.locator('#full-title').innerText(),titles[index]);
      assert.match(await page.locator('#receipt').innerText(),choice==='reserve' ? /Demo reservation saved/:/Demo interest recorded/);
      assert.equal(await page.locator('#strengths li').count(),3);
      assert.equal(await page.locator('#opportunities li').count(),3);
      const tip = await page.locator('#recommendation').innerText();
      assert(tip.length>30);
      if (tips.has(challenge)) assert.equal(tip,tips.get(challenge));
      tips.set(challenge,tip);
      await layout(page,'full');
      if (!variant || index===0 && variant===1) await shot(page,'full-'+type+'-'+choice);
      await page.close();
    }
  }
  assert.equal(new Set(tips.values()).size,4);
  console.log('PASS 16 full profiles, 4 consent/choice pairings, required fixture selection, save failures and retry');
}

(async()=>{
  const browser = await chromium.launch({channel:process.argv[2] || 'chrome',headless:true});
  console.log('Browser',browser.version());
  try {
    const checks = [journey(browser,false), journey(browser,true)];
    if (!process.argv.includes('--journeys-only')) checks.push(keyboard(browser), widths(browser), conversions(browser));
    const results = await Promise.allSettled(checks);
    for (const r of results) if(r.status==='rejected') failures.push(r.reason.stack);
    console.log('Screenshots',captures.sort().join(', '));
    if (failures.length) throw new Error(failures.join('\n'));
    console.log('PASS no external requests, failed resources, page errors or console errors');
  } finally {await browser.close()}
})().catch(error => {console.error(error);process.exitCode=1});
