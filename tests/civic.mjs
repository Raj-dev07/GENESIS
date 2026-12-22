import { chromium } from "playwright";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { Sim } from "../src/sim.ts";
import { save } from "../src/save.ts";
import { defaults } from "../src/world.ts";
import { road } from "../src/market.ts";
import { develop } from "../src/industry.ts";

import { applyCommand } from "../src/replay.ts";

// Infrastructure fixture, then use the actual production import and worker.
const s = new Sim({ ...defaults, population: 24, era: 8 });
const t = s.towns[0],
  a = s.citizens[0];
for (const type of [7, 11, 4, 9, 18, 3]) {
  assert.ok(s.build(0, type));
  road(s, t.p, t.sites.at(-1));
}
const clinic = s.houses.find((h) => h.type === 4);
a.p = a.target = clinic.p;
a.health = 23;
a.money = 50;
s.player = a.id;
applyCommand(s, { type: "possess", id: a.id });
s.clock.real = true;
s.clock.paused = true;
t.stock.fill(30);
develop(s, t, s.citizens, 1);
const astronaut = s.citizens[4];
astronaut.age = 25;
s.relocate(astronaut, 0, 1);
t.agency.workers.push(astronaut.id);
t.agency.stage = 6;
s.planets[1].crew = 1;
s.planets[1].stores = 22;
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
  await tap("speed");
  await tap("rate:-1");
  await tap("life:Pack");
  await tap("life:Town");
  await tap("act:Visit " + clinic.p);
  await p.waitForSelector(".floor");
  await tap("act:Floor 13");
  await p.waitForSelector(".floor button:nth-child(14)[title=You]");
  await p.waitForSelector(".floor svg.resident");
  await tap("act:Service");
  await p.waitForSelector(".wallet:text('$37')");
  await p.waitForTimeout(300);
  await p.screenshot({ path: ".artifacts/civic-clinic.png" });
  await tap("act:Leave");
  await tap("close");
  await tap("release");
  await tap("modes");
  await tap("universes");
  await tap("solar");
  await tap("surface:1");
  const map = p.locator("#expedition");
  await map.waitFor();
  const bbox = await map.boundingBox();
  await p.touchscreen.tap(
    bbox.x + (bbox.width * 18.5) / 32,
    bbox.y + (bbox.height * 16.5) / 32,
  );
  await p.waitForSelector(".survey:has-text('18, 16')");
  await p.waitForTimeout(400);
  await p.screenshot({ path: ".artifacts/civic-expedition.png" });
  await tap("surface:1 mine");
  await p.waitForSelector(".survey:has-text('Open terrain')");
  await p.getByRole("button", { name: "Visit settlement" }).tap();
  await p.waitForSelector(".survey:has-text('16, 14')");
  await p.getByRole("button", { name: "Nearest iron" }).tap();
  await p.waitForSelector(".survey:has-text('Iron deposit')");
  await tap("solar");
  await p.waitForSelector("#form:has-text('4 iron inbound')");
  assert.deepEqual(errors, []);
  console.log(
    "Production import, clinic visit, counter payment, remote crew travel and ore dispatch passed",
  );
} catch (e) {
  console.log(
    await b
      .contexts()[0]
      .pages()[0]
      .locator("#form")
      .innerText()
      .catch(() => ""),
  );
  await b
    .contexts()[0]
    .pages()[0]
    .screenshot({ path: ".artifacts/civic-error.png" });
  throw e;
} finally {
  await b.close();
}
