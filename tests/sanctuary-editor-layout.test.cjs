'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { isolatePlaywrightPage } = require('./helpers/visitor-traffic');

async function run() {
  const root = path.resolve(__dirname, '..');
  const server = http.createServer((req, res) => {
    const file = path.join(root, new URL(req.url, 'http://localhost').pathname);
    fs.readFile(file, (error, body) => {
      const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' }[path.extname(file)];
      res.writeHead(error ? 404 : 200, { 'content-type': type || 'application/octet-stream' });
      res.end(error ? '' : body);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    for (const [width, height] of [[1440,900],[1280,650],[900,650],[899,650],[768,700],[390,844],[320,568],[844,390]]) {
      const page = await browser.newPage({ viewport: { width, height } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await isolatePlaywrightPage(page);
      await page.goto(origin + '/tests/sanctuary-management-fixed-draft-e2e.html');
      await page.locator('[data-sanctuary-edit-team="77"]').first().click();
      await page.locator('[data-draft-slot]:not(:disabled)').first().waitFor();
      const form = page.locator('[data-draft-form]');
      const save = form.locator('button[type="submit"]');
      const roster = form.locator('.sanctuary-management-roster');
      const selectPanel = panel => form.locator('[data-editor-panel-open="' + panel + '"]').click();
      const last = form.locator('[data-draft-slot]').last();
      const status = form.locator('[data-draft-status]');
      const saveIsReachable = () => save.evaluate(button => {
        const box = button.getBoundingClientRect();
        return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      });

      assert.equal(await roster.isVisible(), true);
      assert.equal(await saveIsReachable(), true);
      assert.equal(await last.evaluate(slot => slot.offsetHeight), 58);
      assert.equal(await form.locator('[name="draftTitle"]').evaluate(input => {
        const summary = input.closest('header').querySelector('[data-header-force-summary]');
        return input.getBoundingClientRect().bottom <= summary.getBoundingClientRect().top + 1;
      }), true);
      if (width === 390) {
        const title = form.locator('[name="draftTitle"]');
        const originalTitle = await title.inputValue();
        await title.fill('');
        await save.click();
        assert.equal(await status.innerText(), '팀 이름을 입력해 주세요.');
        await title.fill(originalTitle);
        await selectPanel('');
      }
      await last.click();
      const search = form.locator('[name="characterQuery"]');
      assert.equal(await search.isVisible(), true);
      assert.equal(await roster.isVisible(), width >= 900);
      assert.equal(await saveIsReachable(), true);
      assert.equal(await status.innerText(), '');
      const statusBox = await status.boundingBox();
      await form.locator('[data-character-search-submit]').click();
      assert.equal(await status.innerText(), '캐릭터 이름을 입력해 주세요.');
      assert.deepEqual(await status.boundingBox(), statusBox);
      await search.fill('테스트검색');
      await search.press('Enter');
      await form.locator('[data-draft-search-character="601"]').click();
      assert.equal(await roster.isVisible(), true);
      assert.equal(await form.locator('.sanctuary-management-candidate-rail').isVisible(), width >= 900);
      assert.equal(await last.getAttribute('data-occupied'), 'true');
      assert.match(await last.innerText(), /테스트검색/);
      assert.equal(await status.innerText(), '');
      if (width < 900) {
        assert.equal(await form.locator('[data-draft-force][aria-pressed="true"]').evaluate(button => {
          const rect = button.getBoundingClientRect();
          const label = button.querySelector('strong').getBoundingClientRect();
          return Math.abs((rect.left + rect.right) - (label.left + label.right)) < 2 &&
            Math.abs((rect.top + rect.bottom) - (label.top + label.bottom)) < 2;
        }), true);
      }
      await page.waitForFunction(() => {
        const slot=document.querySelector("[data-draft-slot][data-slot-number=\"10\"]");
        const rect = slot.getBoundingClientRect();
        const clip = slot.closest('.sanctuary-management-roster').getBoundingClientRect();
        return rect.top >= clip.top - 1 && rect.bottom <= clip.bottom + 1;
      },null,{timeout:2000});

      await selectPanel('schedule');
      assert.equal(await form.locator('[name="draftYear"]').isVisible(), true);
      assert.equal(await saveIsReachable(), true);
      await selectPanel('placement');
      assert.equal(await form.locator('[data-placement-mode="MANUAL"]').isVisible(), true);
      assert.equal(await saveIsReachable(), true);
      await selectPanel('');
      assert.equal(await last.getAttribute('data-occupied'), 'true');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      assert.deepEqual(errors, []);

      if (process.env.KINOJO_LAYOUT_EVIDENCE) {
        await fs.promises.mkdir(process.env.KINOJO_LAYOUT_EVIDENCE, { recursive: true });
        await page.screenshot({ path: path.join(process.env.KINOJO_LAYOUT_EVIDENCE, 'layout-' + width + 'x' + height + '.png') });
      }
      await page.close();
      console.log('PASS ' + width + 'x' + height + ' slot selection, search, assignment, schedule, settings and fixed actions');
    }
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
