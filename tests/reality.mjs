import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, existsSync } from "node:fs";
mkdirSync(".artifacts", { recursive: true });
const b = await chromium.launch({
  executablePath:
    process.env.CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 360, height: 800 },
});
p.setDefaultTimeout(9000);
const errors = [];
p.on("console", (e) => {
  if (e.type() === "error") errors.push(e.text());
});
p.on("pageerror", (e) => errors.push(e.message));
const click = (id) =>
  p
    .locator('[data-do="' + id + '"]:visible')
    .first()
    .tap();
const shot = (name) => p.screenshot({ path: ".artifacts/" + name + ".png" });
const wait = (ms) => p.waitForTimeout(ms);
try {
  p.setDefaultTimeout(18000);
  await p.goto(process.env.URL || "http://localhost:4173/");
  await click("create");
  await p.selectOption("[name=beginning]", "1");
  await p.fill("[name=seed]", "Delta");
  assert.ok(await p.locator("[name=era]").isDisabled());
  await click("begin");
  await p.waitForSelector("#info strong");
  await click("speed");
  await click("rate:10");
  await wait(4200);
  await click("speed");
  await click("rate:-1");
  await wait(2100);
  await shot("reality-beginning");
  await click("modes");
  await click("universes");
  await click("globe");
  await p.waitForSelector("#orb");
  await wait(300);
  await shot("reality-orbit");
  await click("close");
  await click("modes");
  await click("universes");
  await click("effects");
  await p.locator('[data-do^="why:"]').first().tap();
  await p.waitForSelector("h2:text('Why did this happen?')");
  await shot("reality-record");
  await click("close");
  await click("modes");
  await click("human");
  await p.fill("[name=name]", "Ari");
  await click("startLife");
  await p.waitForSelector("#vitals b:text('Ari')");
  await click("life:Pack");
  await click("camera:third");
  await p.waitForSelector("#street[data-renderer=mesh]");
  await wait(650);
  await shot("reality-street");
  await p.setViewportSize({ width: 915, height: 412 });
  await click("life:Pack");
  await click("camera:first");
  await p.waitForSelector("#street[data-renderer=mesh]");
  await p.keyboard.down("w");
  await wait(450);
  await p.keyboard.up("w");
  await p.keyboard.press("ArrowLeft");
  await wait(550);
  assert.equal(await p.locator("#street").count(), 1);
  await shot("reality-eye");
  await click("life:Pack");
  await click("camera:top");
  await wait(500);
  assert.equal(await p.locator("#street").count(), 0);
  await click("release");
  await p.waitForSelector("#info");
  await p.reload();
  await click("create");
  await p.selectOption("[name=beginning]", "1");
  await p.selectOption("[name=historyYears]", "100");
  await p.fill("[name=frontierLimit]", "160");
  await p.fill("[name=seed]", "Atlas");
  await p.selectOption("[name=difficulty]", "0.65");
  await click("begin");
  await p.waitForSelector("#historyRun");
  await shot("reality-progress");
  await p.waitForSelector("#historyRun", { state: "detached", timeout: 65000 });
  await p.waitForFunction(() =>
    document.querySelector("#info")?.innerText.includes("Year 101"),
  );
  await p.waitForTimeout(700);
  await shot("reality-century");
  assert.deepEqual(errors, []);
  console.log("Origins, globe, history, Human cameras and release passed");
} catch (e) {
  await shot("reality-failure");
  console.error(errors);
  throw e;
} finally {
  await b.close();
}
