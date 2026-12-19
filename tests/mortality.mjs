import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { defaults } from "../src/world.ts";

const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  mkdirSync(".artifacts", { recursive: true });
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const tap = (cmd) =>
    page
      .locator('[data-do="' + cmd + '"]:visible')
      .first()
      .tap();
  await page.goto(process.env.URL || "http://localhost:4173/");
  await tap("create");
  await page.fill('[name="population"]', "115464");
  await tap("begin");
  await page.waitForSelector("#info strong");
  await tap("pause");
  await page.waitForFunction(() =>
    document.querySelector("#speed").innerText.startsWith("0×"),
  );
  const counters = () =>
    page.evaluate(() => [
      parseInt(document.querySelector("#info span").innerText),
      ...Array.from(document.querySelectorAll("#info .vitals b"), (b) =>
        Number(b.innerText),
      ),
    ]);
  const [before, births, deaths, casualties] = await counters();
  assert.equal(before, 115464 + births - deaths);
  assert.equal(casualties, 0);
  await tap("group:Nature");
  await tap("power:Meteor");
  await page.touchscreen.tap(180, 400);
  await page.waitForFunction(
    () =>
      Number(document.querySelector("#info .vitals b:last-child").innerText) >
      0,
  );
  const [after, b, d, lost] = await counters();
  assert.equal(before - after, lost);
  assert.equal(d - deaths, lost);
  assert.equal(b, births);
  assert.ok(lost > 1000 && after > 0);
  console.log("Touch meteor", { before, after, lost });
  await page.screenshot({ path: ".artifacts/meteor.png" });
  await tap("stats");
  const rows = await page.locator("#census .row strong").allTextContents();
  const [total, individual, grouped, born, dead, disasters] = rows.map((x) =>
    Number(x.replaceAll(",", "")),
  );
  assert.equal(total, individual + grouped);
  assert.deepEqual([total, born, dead, disasters], [after, b, d, lost]);
  await tap("close");

  // Run the shipped worker and scheduler, without waiting on WebGL for each frame.
  const cases = await page.evaluate(
    async ({ url, o }) => {
      const results = [];
      for (const rate of [0, -1, 1, 2, 5, 10, 50, 100, 1000, 3.75]) {
        const worker = new Worker(url, { type: "module" });
        try {
          const report = await new Promise((resolve, reject) => {
            const timer = setTimeout(
              () => reject(Error("No final census at " + rate)),
              12000,
            );
            worker.onerror = (e) => reject(Error(e.message));
            worker.onmessage = ({ data: m }) => {
              if (m.message) reject(Error(m.message));
              if (
                !m.scene ||
                m.rate !== rate ||
                !m.disasterDeaths ||
                m.total !== 0
              )
                return;
              clearTimeout(timer);
              resolve([
                rate,
                m.count,
                m.total,
                m.births,
                m.deaths,
                m.disasterDeaths,
                m.towns.reduce((sum, t) => sum + t.pop, 0),
              ]);
            };
            worker.postMessage({ type: "new", o });
            worker.postMessage({ type: "speed", value: rate });
            worker.postMessage({
              type: "power",
              name: rate === -1 ? "Wildfire" : "Meteor",
              r: 92,
              p: 8256,
              value: 1,
            });
          });
          results.push(report);
        } finally {
          worker.terminate();
        }
      }
      return results;
    },
    {
      url: page.workers()[0].url(),
      o: { ...defaults, population: 115464, limit: 115464 },
    },
  );
  for (const [rate, count, total, born, dead, lost, local] of cases) {
    assert.deepEqual([count, total, local], [0, 0, 0]);
    assert.equal(dead, 115464 + born);
    assert.equal(lost, dead);
    console.log("Worker", rate, "survivors", total, "disaster deaths", lost);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
