import { chromium } from "playwright";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { Sim } from "../src/sim.ts";
import { save } from "../src/save.ts";
import { defaults } from "../src/world.ts";
import { road } from "../src/market.ts";
import { develop } from "../src/industry.ts";
import { perform } from "../src/citizen.ts";
import { applyCommand } from "../src/replay.ts";

// Infrastructure fixture, then use the actual production import and worker.
const s = new Sim({ ...defaults, population: 24, era: 8 });
const t = s.towns[0],
  a = s.citizens[0];
for (const kind of [7, 18, 3]) {
  assert.ok(s.build(0, kind));
  road(s, t.p, t.sites.at(-1));
}
s.clock.real = true;
t.stock[8] = 25;
a.p = t.p;
a.money = 22;
applyCommand(s, { type: "possess", id: a.id });
s.player = a.id;
s.citizens[1].business = true;
develop(s, t, s.citizens, 1);
assert.ok(t.city.grid && t.city.works.exchange);
perform(s, a, "Phone");
assert.ok(s.lives[a.id].phone);
const b = await chromium.launch({
  executablePath:
    process.env.CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 393, height: 873 },
  });
  p.setDefaultTimeout(16000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const tap = (cmd) =>
    p
      .locator('[data-do="' + cmd + '"]:visible')
      .first()
      .tap();
  await p.goto(process.env.URL || "http://localhost:4173/");
  await tap("load");
  await p.setInputFiles("#file", {
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(save(s)),
  });
  await tap("modes");
  await tap("be:" + a.id);
  await tap("life:Pack");
  await tap("life:Phone");
  await tap("life:Desktop");
  await p.fill("#filename", "census");
  await p.fill("#script", "PRINT People in town\nREAD people\nSHOW");
  await tap("os:Run");
  await p.waitForFunction(() =>
    document.querySelector(".os samp")?.innerText.includes("24.00"),
  );
  await p.waitForTimeout(350);
  await p.screenshot({ path: ".artifacts/reality-desktop.png" });
  await tap("os:Publish");
  await p.waitForSelector("#pages h3:text('census')");
  await p.fill("#webQuery", "market");
  assert.equal(await p.locator("#pages article:visible").count(), 1);
  await p.locator('[data-do^="act:OS License"]:visible').first().tap();
  await p.waitForFunction(() =>
    document.querySelector(".os samp")?.innerText.includes("Purchased"),
  );
  await tap("os:Run");
  await p.waitForFunction(() =>
    document.querySelector(".os samp")?.innerText.includes("seven meals"),
  );
  await p.locator("#editor summary").tap();
  await tap("pane:console");
  await p.fill("#shell", "RENAME census ledger");
  await p.press("#shell", "Enter");
  await p.waitForSelector(".os samp:has-text('Renamed ledger')");
  assert.equal(await p.locator("#editor").evaluate((d) => d.open), false);
  await p.fill("#shell", "RUN ledger");
  await tap("shell");
  await p.waitForSelector(".os samp:has-text('People in town')");
  await p.locator("#console").scrollIntoViewIfNeeded();
  await p.waitForTimeout(400);
  await p.screenshot({ path: ".artifacts/civic-terminal.png" });
  await tap("pane:editor");
  await p.waitForSelector("#filename:visible");
  assert.equal(await p.inputValue("#filename"), "ledger");
  assert.deepEqual(errors, []);
  console.log(
    "Field OS executed, published, filtered, purchased and ran an NPC program",
  );
} finally {
  await b.close();
}
