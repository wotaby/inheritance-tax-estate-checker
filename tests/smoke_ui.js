// Playwright Chromium 390px smoke test (file://). Exit 0 only if all pass.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const url = 'file://' + path.resolve(__dirname, '..', 'index.html');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [], external = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('request', r => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) external.push(r.url()); });
  let pass = 0, fail = 0;
  const ok = (c, n) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
  await page.goto(url);
  const txt = id => page.$eval('#' + id, e => e.textContent);
  // preset 1: T02-like
  await page.click('#presets button:nth-child(1)');
  ok((await txt('rTotal')) === '27,000,000円', 'T02 total');
  ok((await txt('rFinal')) === '13,500,000円', 'T02 final');
  ok((await txt('rBadge')) === '申告・納税必須', 'T02 badge');
  // preset 2: T03
  await page.click('#presets button:nth-child(2)');
  ok((await txt('tRed')) === '40,000,000円', 'T03 reduction');
  ok((await txt('rFinal')) === '0円', 'T03 final');
  ok((await txt('rBadge')) === '税額0円だが申告必須', 'T03 badge');
  // preset 3: T05
  await page.click('#presets button:nth-child(3)');
  ok((await txt('tSur')) === '1,000,000円', 'T05 surcharge');
  ok((await txt('rFinal')) === '6,000,000円', 'T05 final');
  // T04 manual
  await page.uncheck('#hasSpouse');
  await page.fill('#siblings', '0'); await page.fill('#children', '2');
  await page.fill('#cashSecurities', '50000000'); await page.fill('#landValue', '66000000'); await page.fill('#landArea', '440');
  await page.selectOption('#tokureiType', 'residential'); await page.fill('#lifeInsurance', '15000000'); await page.fill('#debtsFuneral', '1400000'); await page.fill('#surchargeRatio', '0');
  ok((await txt('rTotal')) === '4,700,000円', 'T04 total');
  ok((await txt('tRed')) === '39,600,000円', 'T04 reduction');
  // T01 / T06 boundaries
  await page.check('#hasSpouse'); await page.fill('#landValue', '0'); await page.fill('#landArea', '0'); await page.fill('#lifeInsurance', '0'); await page.fill('#debtsFuneral', '0');
  await page.fill('#cashSecurities', '45000000');
  ok((await txt('rBadge')) === '申告不要（原則）', 'T01 badge');
  await page.fill('#children', '0'); await page.fill('#cashSecurities', '0'); await page.fill('#debtsFuneral', '5000000');
  ok((await txt('tBasic')) === '36,000,000円' && (await txt('rFinal')) === '0円', 'T06');
  // no heirs error
  await page.uncheck('#hasSpouse');
  ok(await page.isVisible('#rError'), 'no-heir error shown');
  await page.check('#hasSpouse');
  // persistence
  const stored = await page.evaluate(() => localStorage.getItem('inheritance_tax_estate_checker_v1'));
  ok(!!stored && JSON.parse(stored).hasSpouse === true, 'localStorage saved');
  await page.reload();
  ok(await page.$eval('#hasSpouse', e => e.checked), 'persisted after reload');
  await page.click('#resetBtn');
  ok((await page.$eval('#children', e => e.value)) === '2', 'reset');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no horizontal scroll');
  const html = await page.content();
  ok(!/a8\.net/i.test(html) && !/hatena/i.test(html) && !/twitter\.com|x\.com|はてな/i.test(html), 'no A8/Hatena/X');
  ok(html.includes('note.com/wotaby') && html.includes('henachokoo09-22'), 'note + amazon links');
  ok(html.includes('参考目安（2026年12月時点）'), 'reference badge');
  ok(errors.length === 0, 'console errors: ' + errors.join('|'));
  ok(external.length === 0, 'external requests: ' + external.join('|'));
  await browser.close();
  console.log(`PASS=${pass} FAIL=${fail}`);
  process.exit(fail ? 1 : 0);
})();
