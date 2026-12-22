import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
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
  p.setDefaultTimeout(60000);
  await p.goto(process.env.URL || "http://localhost:4173/");
  await click("load");
  const input = process.env.ATLAS || ".artifacts/Atlas-paused.json";
  const save = JSON.parse(JSON.parse(readFileSync(input, "utf8")).payload);
  const a = save.citizens.find((a) => {
    const t = save.towns[a.town];
    const pay =
      Math.round((2 + 3 * a.mind.skills[3]) * (1 - t.tax) * 100) / 100;
    return (
      a.age >= 20 &&
      a.age < 50 &&
      a.energy > 15 &&
      !a.frozen &&
      a.post < 0 &&
      t.stock[0] >= 2 &&
      (t.budget >= pay ||
        (a.money >= t.prices[2] && t.budget + t.prices[2] >= pay)) &&
      a.money + pay >= t.prices[2] &&
      !a.food
    );
  });
  assert.ok(
    a,
    "Visit requires a working-age resident with a funded carpentry shift",
  );
  const town = save.towns[a.town];
  const buyFirst =
    town.budget <
    Math.round((2 + 3 * a.mind.skills[3]) * (1 - town.tax) * 100) / 100;
  await p.setInputFiles("#file", input);
  await p.waitForFunction(() =>
    document.querySelector("#info")?.innerText.includes("Year 10001"),
  );
  await click("speed");
  await click("rate:-1");
  await click("history");
  await p.locator("summary:text('Individual records')").tap();
  assert.ok((await p.locator("#personList button").count()) <= 60);
  await p.fill("#personFilter", a.name);
  await click("person:" + a.id);
  await click("possess");
  await p.waitForSelector("#vitals b");
  assert.equal(await p.locator("#vitals b").innerText(), a.name);
  await p.waitForTimeout(1800);
  await shot("reality-ten-millennia");
  await click("life:Pack");
  await click("act:Walk " + save.towns[a.town].p);
  await wait(10500);
  if (buyFirst) await shop();
  await click("life:Pack");
  await click("life:Work");
  await tapJob();
  async function tapJob() {
    await click("act:Apply2");
    await p.waitForFunction(() =>
      document.querySelector("#form")?.innerText.includes("Employed"),
    );
    await click("act:Work");
    await p.waitForFunction(
      () =>
        document.querySelector("#form .row:nth-of-type(3) strong")
          ?.innerText === "1",
      null,
      { timeout: 10000 },
    );
    await wait(500);
    await shot("reality-occupation");
    await click("close");
    if (!buyFirst) await shop();
  }
  async function shop() {
    await click("act:Buy");
    await p.waitForFunction(
      () => document.querySelector("#vitals")?.innerText.includes("Meals 1"),
      null,
      { timeout: 6000 },
    );
    await click("act:Eat");
    await p.waitForFunction(
      () => document.querySelector("#vitals")?.innerText.includes("Meals 0"),
      null,
      { timeout: 6000 },
    );
  }
  await click("life:Pack");
  await click("life:Phone");
  const online = town.city.grid && town.city.works?.exchange;
  if (online) {
    await click("life:Desktop");
    await p.fill("#filename", "townlog");
    await p.fill(
      "#script",
      "PRINT Local population\nREAD people\nSHOW\nHISTORY",
    );
    await click("os:Run");
    await p.waitForFunction(
      ([count, log]) => {
        const output = document.querySelector(".os samp")?.innerText || "";
        return output.includes(count) && output.includes(log);
      },
      [town.pop.toFixed(2), town.city.log[0]],
    );
    await p.locator(".os samp").scrollIntoViewIfNeeded();
    await wait(350);
    await shot("reality-public-terminal");
  } else {
    assert.equal(await p.locator('[data-do="life:Desktop"]').count(), 0);
    await click("life:Story");
    await p.waitForSelector("#form:has-text('Hired as Carpenter')");
    await shot("civic-history");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Imported 10,000 years, searched, worked and ate",
    online ? "with grid access" : "during a grid outage",
    a.name,
    a.id,
    save.towns[a.town].name,
  );
} catch (e) {
  console.error(await p.locator("output").textContent());
  await shot("reality-visit-failure");
  console.error(errors);
  throw e;
} finally {
  await b.close();
}
