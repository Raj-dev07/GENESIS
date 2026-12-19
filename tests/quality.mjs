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
  deviceScaleFactor: 2,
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
const wait = (ms) => p.waitForTimeout(ms);
try {
  await p.goto(process.env.URL || "http://localhost:4173/");
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: ".artifacts/menu-awakening.png", scale: "css" });
  await click("create");
  await click("begin");
  await p.waitForSelector("#info strong");
  await click("pause");
  await p.waitForFunction(() =>
    document.querySelector("#speed").innerText.startsWith("0×"),
  );
  await click("debug");
  const counts = [];
  for (const [i, name] of [
    "Potato",
    "Low",
    "Medium",
    "High",
    "Cinematic",
  ].entries()) {
    await click("options");
    await click("graphics");
    await p.selectOption('[name="auto"]', "0");
    await p.selectOption('[name="quality"]', String(i));
    await click("applyGraphics");
    await p.waitForFunction(
      (name) => document.querySelector("pre").innerText.includes(name),
      name,
    );
    await wait(1200);
    const text = await p.locator("pre").innerText();
    const [, w, h] = text.match(/(\d+) × (\d+)/);
    const [, sprites] = text.match(/(\d+) sprites/);
    counts.push({ name, pixels: w * h, sprites: Number(sprites), w, h });
  }
  console.table(counts);
  assert.ok(counts.at(-1).pixels > counts[0].pixels * 3);
  assert.ok(counts.at(-1).sprites > counts[0].sprites);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
