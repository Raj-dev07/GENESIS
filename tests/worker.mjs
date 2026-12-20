import { chromium } from "playwright";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import { defaults } from "../src/world.ts";

const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.URL || "http://localhost:4173/");
  await page.waitForSelector("#logo");
  const result = await page.evaluate(
    async ({ url, o }) => {
      const worker = new Worker(url, { type: "module" });
      const send = (type, fields = {}) =>
        worker.postMessage({ type, ...fields });
      function until(matches) {
        return new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => reject(Error("Worker timed out")),
            7000,
          );
          function receive({ data }) {
            if (matches(data)) {
              clearTimeout(timer);
              worker.removeEventListener("message", receive);
              resolve(data);
            }
          }
          worker.addEventListener("message", receive);
        });
      }
      try {
        send("new", { o: { ...o, name: "First" } });
        send("speed", { value: 0 });
        send("write", { slot: "snapshot" });
        send("write", { slot: "race" });
        await until((m) => m.message?.includes("race"));
        // The pending IndexedDB request must not overwrite the following world.
        send("read", { slot: "race" });
        send("new", { o: { ...o, name: "Second" }, worldRevision: 2 });
        await until((m) => m.worldRevision === 2);
        send("write", { slot: "barrier" });
        await until((m) => m.message?.includes("barrier"));
        send("write", { slot: "export" });
        const current = await until((m) => m.file);
        send("bench", { o: { ...o, name: "Benchmark" } });
        send("snapshot");
        send("end");
        send("read", { slot: "snapshot" });
        const restored = await until(
          (m) => m.full && m.o.name !== "Benchmark" && m.o.name !== "Second",
        );
        return [
          JSON.parse(JSON.parse(current.file).payload).o.name,
          restored.o.name,
          restored.rate,
        ];
      } finally {
        worker.terminate();
      }
    },
    { url: page.workers()[0].url(), o: defaults },
  );
  assert.deepEqual(result, ["Second", "First", 0]);
  assert.deepEqual(errors, []);
  console.log(
    "Overlapping loads, queued saves, benchmark snapshot isolation and pause restoration passed",
  );
} finally {
  await browser.close();
}
