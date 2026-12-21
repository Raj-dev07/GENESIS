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
const assertFits = async () =>
  assert.deepEqual(
    await p.evaluate(() =>
      Array.from(
        document.querySelectorAll("#hud button, #system button, #menu button"),
      )
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.width &&
            (r.left < -1 ||
              r.right > innerWidth + 1 ||
              r.bottom > innerHeight + 1 ||
              r.width < 43.98 ||
              r.height < 43.98)
          );
        })
        .map((b) => b.outerHTML.slice(0, 100)),
    ),
    [],
  );
try {
  await p.goto(process.env.URL || "http://localhost:4173/");
  await p.waitForSelector("#logo");
  await p.evaluate(() => document.fonts.ready);
  await assertFits();
  await click("create");
  await click("begin");
  await p.waitForSelector("#info strong");
  await click("speed");
  await click("rate:-1");
  await p.waitForFunction(() =>
    document.querySelector("#speed").innerText.startsWith("Real time"),
  );
  await click("modes");
  await click("human");
  await p.fill('[name="name"]', "Lina Lake");
  await shot("creator");
  await click("startLife");
  await p.waitForFunction(() =>
    document.querySelector("#vitals").innerText.includes("Lina Lake"),
  );
  await click("full");
  await wait(500);
  await shot("human");
  await click("life:Pack");
  await click("life:Work");
  await click("act:Apply2");
  await p.waitForFunction(() =>
    document.querySelector("#form").innerText.includes("Employed"),
  );
  await click("act:Work");
  await p.waitForFunction(
    () =>
      document.querySelector("#form").innerText.includes("Shifts") &&
      document.querySelector("#form .row:nth-of-type(3) strong")?.innerText ===
        "1",
  );
  await shot("work");
  await click("close");
  await click("act:Buy");
  await click("act:Eat");
  await click("life:Home");
  await click("act:Timber");
  await p.waitForSelector(".wallet:text('4 wood')");
  await click("act:Timber");
  await p.waitForSelector(".wallet:text('8 wood')");
  await click("act:Stone");
  await p.waitForSelector(".wallet:text('4 stone')");
  await shot("housing");
  await click("close");
  await p.touchscreen.tap(180, 352);
  await wait(1150);
  await click("life:Home");
  await click("act:Claim");
  for (let stage = 1; stage <= 5; stage++) {
    await click("act:Build");
    await p.waitForFunction(
      (i) => document.querySelector("#form").innerText.includes(i + "/5"),
      stage,
    );
  }
  await click("act:Enter");
  await click("act:+Bed");
  await click("act:!Bed");
  await click("act:+Chair");
  await p.waitForSelector('[data-do="act:!Chair"]');
  await click("act:Arrange 0");
  await p.waitForSelector(".floor .moving");
  await click("act:Floor 4");
  await p.waitForSelector(".floor button:nth-child(5)[title=Bed]");
  await click("act:Floor 9");
  await p.waitForSelector(".floor button:nth-child(10)[title=You]");
  await wait(400);
  await p.locator("#modal section").evaluate((e) => (e.scrollTop = 0));
  await wait(250);
  await shot("interior");
  await click("act:Leave");
  await p.waitForSelector('[data-do="act:Enter"]');
  await click("close");
  await click("release");
  await click("modes");
  await p.getByRole("button", { name: "Resume Lina Lake" }).tap();
  await p.waitForSelector("#pilot:visible");
  await p.setViewportSize({ width: 800, height: 360 });
  await wait(300);
  await shot("life-landscape");
  await assertFits();
  await click("release");
  assert.deepEqual(errors, []);
  console.log(
    "Real time, fullscreen, creator, work, shopping, walking, construction, furnishings, re-entry and orientation passed",
  );
} catch (e) {
  await shot("failedHuman");
  console.error(errors);
  throw e;
} finally {
  await b.close();
}
