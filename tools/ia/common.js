// أدوات قياس البنية (فريق ia): تفتح dist/index.html ببيانات اختبار الكثافة نفسها.
process.env.KEEP_FOLDS = '1';
const fs = require('fs'),
  path = require('path');
const ROOT = path.join(__dirname, '../..');
const { chromium } = require('playwright');
const lib = require(ROOT + '/tests/lib'),
  external = lib.external,
  FILE = process.env.DIST ? 'file://' + process.env.DIST : lib.FILE; /* DIST: بناء آخر للمقارنة */
/* البيانات التجريبية وطريقة فتح الشاشات: من tests/density.test.js نفسه حتى لا تفترق النسختان */
const src = fs.readFileSync(process.env.SEED_FROM || ROOT + '/tests/density.test.js', 'utf8');
const cut = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const seed = eval('(()=>{' + cut('const seed =', 'const enter =') + ';return seed})()');
const enter = eval('(()=>{' + cut('const enter =', 'const prim =') + ';return enter})()');
async function open(browser, w = 390) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, acceptDownloads: false });
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('dialog', d => d.dismiss().catch(() => {}));
  await p.route(external, r => r.abort());
  await p.goto(FILE);
  await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  return p;
}
module.exports = { chromium, seed, enter, open, ROOT };
