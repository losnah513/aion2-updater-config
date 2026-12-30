const { test } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { isolatePlaywrightPage } = require("./helpers/visitor-traffic");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
test("library: fixed header, persistent publication toggle, class and music tags", async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
  });
  try {
    for (const width of [1280, 390, 320]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 320 ? 540 : 720 },
        isMobile: width < 800,
        hasTouch: width < 800,
      });
      page.setDefaultTimeout(3500);
      await isolatePlaywrightPage(page);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(
        pathToFileURL(path.resolve(__dirname, "../admin/bgm/library.html"))
          .href,
      );
      await page.evaluate(async () => {
        const tracks = Array.from({ length: 13 }, (_, i) => ({
          id: "song" + i,
          title: "노래 " + i,
          state: "READY",
          sort_order: i,
          created_at: new Date(2026, 0, 13 - i).toISOString(),
          play_count: i,
          like_count: 0,
          extension: "mp3",
        }));
        let library = {
          cats: [
            { id: "a", name: "아이온2", public: true },
            { id: "g", name: "일반", public: true },
          ],
          settings: {
            main: "a",
            all: true,
            choose: true,
            remember: true,
            shuffle: true,
          },
          tracks: Object.fromEntries(
            tracks.map((t) => [
              t.id,
              { cat: "a", tags: [], classes: [], public: true, skip: false },
            ]),
          ),
        };
        let rev = 1;
        const api = {
          read: async () => ({
            library: structuredClone(library),
            revision: rev,
            base: "https://example.invalid",
            covers: {},
          }),
          update: async () => {},
          refresh: () => mountLibrary(api, tracks),
          save: async (r, d) => {
            if (rev !== r || window.rejectSave) throw Error("저장 오류");
            library = structuredClone(d);
            return ++rev;
          },
        };
        await api.refresh();
      });
      assert.deepEqual(errors, []);
      const button = page.locator(".publish").first();
      const click = async (el) => (width < 800 ? el.tap() : el.click());
      const action = (a) => click(page.locator('[data-a="' + a + '"]').first());
      const pick = (key, value) =>
        click(
          page.locator('[data-choice="' + key + '"][value="' + value + '"]'),
        );
      await pick("sort", "plays");
      assert.match(await page.locator(".song").first().innerText(), /노래 12/);
      await pick("sort", "order");
      assert.match(await page.locator(".song").first().innerText(), /노래 12/);
      await pick("sort", "recent");
      assert.match(await page.locator(".song").first().innerText(), /노래 0/);
      await pick("sort", "order");
      await action("new");
      assert.equal(await page.locator("#order").inputValue(), "13");
      assert.equal(await page.locator("dialog select").count(), 0);
      assert.ok(
        await page.evaluate(
          () =>
            document.getElementById("audiofile").getBoundingClientRect().top <
            document
              .querySelector("[data-choice=category]")
              .getBoundingClientRect().top,
        ),
      );
      await page
        .locator("#audiofile")
        .setInputFiles({
          name: "demo.mp3",
          mimeType: "audio/mpeg",
          buffer: Buffer.alloc(20),
        });
      if (process.env.BGM_SHOTS)
        await page.screenshot({
          path: path.join(process.env.BGM_SHOTS, "add" + width + ".png"),
          animations: "disabled",
        });
      await pick("category", "g");
      assert.equal(await page.locator("#category").inputValue(), "g");
      assert.equal(await page.locator("#name").inputValue(), "demo");
      assert.equal(
        await page.locator("#audiofile").evaluate((e) => e.files.length),
        1,
      );
      assert.ok(
        await page
          .locator(".sheetbody")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      );
      await action("close");
      await action("filters");
      await pick("state", "hidden");
      await action("clearFilters");
      assert.equal(await page.locator("#state").inputValue(), "");
      await action("close");
      await page.evaluate(()=>localStorage.removeItem("kinojo-bgm-changed"));
      await click(button);
      await page.waitForFunction(()=>!!localStorage.getItem("kinojo-bgm-changed"));
      assert.equal(await button.getAttribute("aria-pressed"), "false");
      await action("reload");
      assert.equal(await button.textContent(), "비공개");
      await click(button);
      assert.equal(await button.textContent(), "공개");
      await page.evaluate(() => (window.rejectSave = true));
      await click(button);
      assert.equal(await button.textContent(), "공개");
      await page.evaluate(() => (window.rejectSave = false));
      await click(page.locator(".edit").first());
      assert.equal(await page.locator('#audiofile').isVisible(),true);
      assert.equal(await page.locator('#audiofile').evaluate(e=>e.required),false);
      assert.equal(await page.locator('#instfile').isVisible(),true);
      await page.locator('#audiofile').setInputFiles({name:'replace.ogg',mimeType:'audio/ogg',buffer:Buffer.from('fixture')});
      assert.equal(await page.locator('#audiolabel').textContent(),'replace.ogg');
      await action("job:8");
      await action("pickType:스타일");
      await click(
        page
          .locator("#suggestions button")
          .filter({ hasText: "딥하우스" })
          .first(),
      );
      await click(page.locator("dialog button[type=submit]"));
      await page.locator("dialog").waitFor({ state: "hidden" });
      assert.match(await page.locator(".song").first().innerText(), /권성/);
      assert.match(await page.locator(".song").first().innerText(), /딥하우스/);
      const pos = () =>
        page.evaluate(() =>
          [...document.querySelectorAll("#hero,nav,.top,.thead")].map(
            (e) => e.getBoundingClientRect().top,
          ),
        );
      const before = await pos();
      await page
        .locator("#songlist")
        .evaluate((el) => (el.scrollTop = el.scrollHeight));
      assert.deepEqual(await pos(), before);
      assert.ok(
        await page
          .locator("#songlist")
          .evaluate(
            (el) =>
              el.scrollTop > 0 &&
              el.clientHeight > 100 &&
              el.scrollWidth <= el.clientWidth + 1,
          ),
      );
      assert.deepEqual(errors, []);
      if (process.env.BGM_SHOTS)
        await page.screenshot({
          path: path.join(process.env.BGM_SHOTS, "web" + width + ".png"),
        });
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
