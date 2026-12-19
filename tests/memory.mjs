import { chromium } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 393, height: 873 } });
  const session = await page.context().newCDPSession(page);
  const snapshots = [];
  await page.goto("http://localhost:4173/");
  const click = (id) =>
    page
      .locator('[data-do="' + id + '"]:visible')
      .first()
      .click();
  for (let j = 0; j < 6; j++) {
    await click("create");
    await page.fill("[name=name]", "Test " + j);
    await click("begin");
    await page.waitForFunction(
      (j) =>
        document.querySelector("#info strong")?.textContent === "Test " + j,
      j,
    );
    await click("out");
    await page.waitForTimeout(400);
    await click("zoom");
    await click("options");
    await click("home");
    await page.waitForTimeout(350);
    await session.send("HeapProfiler.collectGarbage");
    snapshots.push((await session.send("Runtime.getHeapUsage")).usedSize);
  }
  console.log("Main frame post-GC heap bytes", snapshots);
  assert.ok(
    snapshots.at(-1) < snapshots[1] + 8000000,
    "large retained heap increase after repeated worlds",
  );
} finally {
  await browser.close();
}
