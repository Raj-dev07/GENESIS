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
  await page.goto(process.env.URL || "http://localhost:4173/");
  const { execFileSync } = await import("node:child_process");
  await click("load");
  await upload(
    execFileSync(process.execPath, ["--import", "tsx", "tests/laboratory.ts"], {
      maxBuffer: 5000000,
    }),
  );
  const tree = async () => {
    await click("modes");
    await click("universes");
    await click("tree");
  };
  await tree();
  await click("descend");
  await page.waitForFunction(() =>
    document.querySelector("#info").innerText.includes("Virtual"),
  );
  await click("modes");
  await click("human");
  await page.fill('[name="name"]', "Child resident");
  await click("startLife");
  await page.waitForFunction(() =>
    document.querySelector("#vitals").innerText.includes("Child resident"),
  );
  await click("release");
  await tree();
  await page.screenshot({ path: ".artifacts/hierarchy.png" });
  await click("ascend");
  await page.waitForFunction(() =>
    document.querySelector("#info").innerText.includes("Eldoria"),
  );
  await click("options");
  await click("save");
  const outer = JSON.parse(JSON.parse(await download("export")).payload);
  const inner = JSON.parse(JSON.parse(outer.virtual.world).payload);
  assert.ok(inner.citizens.some((a) => a.name === "Child resident"));
  assert.ok(!outer.citizens.some((a) => a.name === "Child resident"));
  assert.deepEqual(errors, []);
  console.log(
    "Entered child, created citizen, returned to root, exported independent worlds",
  );
} finally {
  await browser.close();
}
