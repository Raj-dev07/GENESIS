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
  await shot("menu-phone");
  await click("mute");
  await click("full");
  if (await p.evaluate(() => !!document.fullscreenElement))
    console.log("Fullscreen entered");
  else
    assert.ok(
      await p.evaluate(() =>
        document.documentElement.classList.contains("immersive"),
      ),
    );
  await click("full");
  await p.waitForFunction(() => !document.fullscreenElement);
  for (let cmd of ["rules", "graphics", "credits", "benchmark", "load"]) {
    await click(cmd);
    await click("close");
  }
  await click("create");
  await wait(350);
  await shot("create");
  await click("begin");
  await p.waitForSelector("#info strong");
  await click("pause");
  await p.waitForFunction(() =>
    document.querySelector("#speed").innerText.startsWith("0×"),
  );
  await wait(350);
  for (const [width, height] of [
    [360, 800],
    [393, 873],
    [412, 915],
    [800, 360],
    [915, 412],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    await wait(260);
    await assertFits();
    await shot("world-" + width);
    console.log("Layout", width, height);
  }
  await p.setViewportSize({ width: 393, height: 873 });
  await p.touchscreen.tap(195, 421);
  await p.waitForSelector("aside:visible");
  await click("unselect");
  const session = await p.context().newCDPSession(p);
  const touch = (type, pts) =>
    session.send("Input.dispatchTouchEvent", {
      type: "touch" + type,
      touchPoints: pts.map(([x, y], id) => ({ x, y, id })),
    });
  await touch("Start", [
    [140, 390],
    [240, 390],
  ]);
  await touch("Move", [
    [80, 390],
    [310, 390],
  ]);
  await touch("End", []);
  await touch("Start", [[110, 440]]);
  await touch("Move", [[160, 440]]);
  await touch("End", []);
  await wait(450);
  await shot("zoom");
  await click("group:Creation");
  await click("power:Human");
  await shot("powers");
  const count = () =>
    p
      .locator("#info span")
      .innerText()
      .then((x) => parseInt(x));
  const before = await count();
  await p.touchscreen.tap(195, 421);
  await p.waitForFunction(
    (n) => parseInt(document.querySelector("#info span").innerText) > n,
    before,
  );
  assert.equal(await count(), before + 1);
  await click("group:Inspect");
  await p.touchscreen.tap(195, 421);
  await click("modify");
  await click("applyCitizen");
  await click("follow");
  await click("mark");
  await click("pause");
  await p.waitForSelector("aside .winner");
  await wait(3300);
  await shot("brain");
  await p.locator("aside .winner").scrollIntoViewIfNeeded();
  assert.equal(
    await p.locator("aside .utility").first().getAttribute("class"),
    "utility winner",
  );
  await p.locator("aside .scroll").evaluate((e) => (e.scrollTop = 140));
  await shot("choices");
  await p.locator("aside .scroll").evaluate((e) => (e.scrollTop = 0));
  await click("possess");
  await p.waitForFunction(() =>
    document.querySelector("#vitals").textContent.includes("Health"),
  );
  await touch("Start", [[88, 810]]);
  await wait(240);
  await touch("End", []);
  await click("act:Eat");
  await wait(3400);
  await shot("citizen");
  await click("release");
  await click("library");
  await p.fill("#findPower", "Oasis");
  await click("fav:Oasis");
  await click("close");
  await click("atlas");
  await click("close");
  await click("layers");
  await click("layer:Fertility");
  await click("layers");
  await click("layer:Natural");
  await click("history");
  await click("archive");
  await p.fill("#lookup", "Haven");
  await click("close");
  await click("history");
  await click("news");
  await wait(350);
  await shot("times");
  await click("timeline");
  await click("checkpoint");
  await p.waitForSelector('[data-do^="rewind:"]');
  await click("close");
  await click("group:Nature");
  await click("power:Rain");
  await p.touchscreen.tap(195, 421);
  await click("group:Inspect");
  await click("history");
  await click("timeline");
  await click("checkpoint");
  await p.locator('[data-do^="replay:"]:visible').first().tap();
  await p.waitForFunction(() =>
    document.querySelector("output").textContent.includes("Replay verified"),
  );
  console.log("Checkpoint interval replay verified");
  await click("history");
  await click("timeline");
  await p.locator('[data-do^="rewind:"]:visible').first().tap();
  await p.waitForSelector("#modal", { state: "hidden" });
  await click("history");
  await click("timeline");
  await p.waitForSelector("text=Fork", { timeout: 5000 });
  await click("close");
  await click("options");
  await click("console");
  await p.waitForFunction(() =>
    document
      .querySelector("#diagnostics")
      ?.textContent.includes("markets checked"),
  );
  await p.fill("#command", "paths");
  await click("diagnose");
  await p.waitForFunction(() =>
    document
      .querySelector("#diagnostics")
      ?.textContent.includes("reverse fields"),
  );
  await click("close");
  await click("options");
  await click("solar");
  await wait(350);
  await shot("solar");
  await click("close");
  await click("stats");
  await click("close");
  await click("options");
  await click("save");
  await click("write:Slot 1");
  await wait(500);
  await click("speed");
  await click("rate:10");
  await click("options");
  await click("load");
  await click("read:Slot 1");
  await p.waitForSelector("#modal", { state: "hidden" });
  await click("debug");
  await p.waitForFunction(() =>
    document.querySelector("pre").textContent.includes("FPS"),
  );
  await wait(5300);
  console.log("Measured overlay", await p.locator("pre").innerText());
  await click("options");
  await click("home");
  await p.setViewportSize({ width: 1920, height: 1080 });
  await wait(400);
  await assertFits();
  await shot("menu-desktop");
  await click("benchmark");
  await click("bench:100");
  await wait(1100);
  await click("options");
  await click("home");
  if (await p.evaluate(() => !!navigator.serviceWorker.controller)) {
    await p.context().setOffline(true);
    await p.reload();
    await p.waitForSelector("#logo");
    await click("continue");
    await p.waitForSelector("#info strong");
    console.log("Offline reload and continue succeeded");
  } else if (!process.env.URL) throw Error("Service worker missing");
  assert.deepEqual(errors, []);
  console.log("Browser checks passed");
} finally {
  if (errors.length) console.log(errors);
  await shot("last").catch(() => {});
  await b.close();
}
