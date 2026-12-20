import { chromium } from "playwright";
import { gunzipSync } from "node:zlib";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync(".artifacts", { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 800, height: 360 },
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (e) => {
  if (e.type() === "error") errors.push(e.text());
});
page.setDefaultTimeout(12000);
const click = (cmd) =>
  page
    .locator('[data-do="' + cmd + '"]:visible')
    .first()
    .tap();
const toast = (text) =>
  page.waitForFunction(
    (text) => document.querySelector("output").innerText.includes(text),
    text,
  );
const upload = async (buffer) => {
  await page
    .locator("#file")
    .setInputFiles({ name: "save.json", mimeType: "application/json", buffer });
  await page.locator("#modal").waitFor({ state: "hidden" });
  await page.waitForSelector("#info strong");
};
async function download(cmd) {
  const file = page.waitForEvent("download");
  await click(cmd);
  return readFileSync(await (await file).path());
}
try {
  await page.addInitScript(() => {
    localStorage.setItem("favorites", "{");
    localStorage.setItem("graphics", "invalid JSON");
  });
  await page.goto(process.env.URL || "http://localhost:4173/");
  await click("load");
  await upload(gunzipSync(readFileSync("tests/fixtures/genesis-1.json.gz")));
  await click("pause");
  await page.waitForFunction(() =>
    document.querySelector("#speed").innerText.startsWith("0×"),
  );
  await click("options");
  await click("save");
  const save = await download("export");
  assert.equal(JSON.parse(save).version, 4);
  const data = JSON.parse(JSON.parse(save).payload);
  assert.ok(data.tick >= 64 && data.citizens[0].mind);
  await click("options");
  await click("load");
  await upload(save);
  await page.waitForFunction(() =>
    document.querySelector("#speed").innerText.startsWith("0×"),
  );
  console.log(
    "Imported original V2 and reimported exported V4",
    save.length,
    "bytes",
  );
  for (let j = 0; j < 2; j++) {
    await click("options");
    await click("quick");
    await toast("World saved · Quick");
    await page.waitForTimeout(500);
  }
  // Damage only this isolated Playwright context's primary slot.
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const r = indexedDB.open("genesis", 1);
        r.onsuccess = () => {
          const db = r.result,
            tx = db.transaction("slots", "readwrite");
          tx.objectStore("slots").put("broken", "Quick");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await click("options");
  await click("quickLoad");
  await toast("Recovered previous backup");
  await page.locator("#modal").waitFor({ state: "hidden" });
  console.log("Recovered Quick from the previous IndexedDB generation");
  await click("options");
  const image = await download("shot");
  assert.equal(image.subarray(1, 4).toString(), "PNG");
  await click("options");
  await click("tour");
  await page.waitForSelector("body.cinema");
  await page.touchscreen.tap(357, 168);
  await page.waitForSelector("body:not(.cinema)");
  await click("history");
  await click("news");
  await page.locator(".article").first().tap();
  await page.waitForSelector("aside:visible");
  await click("unselect");
  await click("library");
  await page.waitForTimeout(250);
  await page.screenshot({ path: ".artifacts/wheel.png" });
  await click("wheel:Reality");
  await page.waitForSelector(".powers");
  await click("group:Inspect");
  await click("options");
  await click("home");
  await click("create");
  await page.fill("[name=name]", "Skyport");
  await page.selectOption("[name=era]", "8");
  await page.selectOption("[name=stock]", "6");
  await click("begin");
  await page.waitForFunction(
    () => document.querySelector("#info strong")?.textContent === "Skyport",
  );
  await click("speed");
  await click("rate:100");
  await page.waitForTimeout(4200);
  await click("pause");
  await page.waitForTimeout(650);
  await page.screenshot({ path: ".artifacts/city.png" });
  assert.deepEqual(errors, []);
  console.log(
    "Screenshot, cinema, linked reports, wheel and advanced start passed",
  );
} finally {
  await page.screenshot({ path: ".artifacts/persistence.png" }).catch(() => {});
  await browser.close();
}
