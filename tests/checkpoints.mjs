import { Sim } from "../src/sim.ts";
import { save } from "../src/save.ts";
import { compactArchive } from "../src/archive.ts";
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
  const page = await browser.newPage({ serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.URL || "http://localhost:4173/");
  await page.waitForSelector("#logo");
  const archived = new Sim({ ...defaults, population: 0 });
  for (let i = 0; i < 2050; i++) {
    const a = archived.spawn(0, archived.towns[0].p, 35);
    a.name = "Record " + i;
    a.health = 0;
    archived.reap();
  }
  compactArchive(archived);
  archived.clock.paused = true;
  const small = new Sim({ ...defaults, population: 3 });
  small.clock.paused = true;
  small.retention = 2;
  // Cancel after the last put, with real page writes and deletes queued.
  // Loading the worker through its own URL preserves its normal origin.
  const workerURL = page.workers()[0].url();
  await page.route(workerURL, async (route) => {
    const response = await route.fetch();
    const harness = `        let abortStore = "";
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function(...args) {
          const request = put.apply(this,args);
          if (abortStore === this.name && (this.name === "history" || args[1] === "Archive")) {
            abortStore = "";
            this.transaction.abort();
          }
          return request;
        };
        self.addEventListener("message", e=>{
          if(e.data.failNext){
            abortStore=e.data.failNext;
            e.stopImmediatePropagation();
          }
        });
`;
    await route.fulfill({ response, body: harness + (await response.text()) });
  });
  const result = await page.evaluate(
    async ({ url, o, raw, legacy }) => {
      const dbName = "genesis-checkpoints";
      function request(r) {
        return new Promise((resolve, reject) => {
          r.onsuccess = () => resolve(r.result);
          r.onerror = () => reject(r.error);
        });
      }
      const v1 = indexedDB.open(dbName, 1);
      v1.onupgradeneeded = () =>
        v1.result.createObjectStore("history", { keyPath: "id" });
      const old = await request(v1);
      const blob = await new Response(
        new Blob([legacy]).stream().pipeThrough(new CompressionStream("gzip")),
      ).blob();
      await request(
        old
          .transaction("history", "readwrite")
          .objectStore("history")
          .put({ id: "0", world: "old", blob }),
      );
      old.close();
      const w = new Worker(url, { type: "module" });
      const ask = (type, field, fields = {}) =>
        new Promise((resolve, reject) => {
          const timer = setTimeout(
            () => reject(Error("Timed out on " + type)),
            25000,
          );
          w.onmessage = ({ data: m }) => {
            if (field in m || m.message) {
              clearTimeout(timer);
              w.onmessage = null;
              if (m.message && field !== "message") reject(Error(m.message));
              else resolve(m[field]);
            }
          };
          w.postMessage({ type, ...fields });
        });
      try {
        w.postMessage({ type: "new", o });
        await ask("rewind", "loaded", { id: "0" });
        const migrated = await ask("history", "totalRecords");
        await ask("read", "loaded", { source: raw });
        await ask("checkpoint", "entries");
        const entries = await ask("checkpoint", "entries");
        // Dedicated slot database must share only immutable pages, keep a
        // recoverable previous generation and prune after both rotate out.
        const slot = "Archive";
        await ask("write", "message", { slot });
        await ask("write", "message", { slot });
        const saved = await request(indexedDB.open("genesis", 1));
        const table = () =>
          saved.transaction("slots", "readwrite").objectStore("slots");
        const countChunks = () =>
          request(table().count(IDBKeyRange.bound([slot], [slot, []])));
        const chunks = await countChunks();
        await ask("read", "loaded", { source: legacy });
        await ask("read", "loaded", { slot });
        const records = await ask("history", "totalRecords");
        await request(table().put("damaged", slot));
        const recovery = await ask("read", "message", { slot });
        const restored = await ask("history", "totalRecords");
        await ask("read", "loaded", { source: legacy });
        await ask("write", "message", { slot });
        const retainedBackup = await countChunks();
        await request(table().put("damaged again", slot));
        await ask("read", "message", { slot });
        const secondRecovery = await ask("history", "totalRecords");
        await ask("read", "loaded", { source: legacy });
        await ask("write", "message", { slot });
        await ask("write", "message", { slot });
        const pruned = await countChunks();
        saved.close();
        await ask("read", "loaded", { source: raw });
        const db = await request(indexedDB.open(dbName, 2));
        const pages = () =>
          db.transaction("pages", "readwrite").objectStore("pages");
        const shared = await request(pages().count());
        await ask("rewind", "loaded", { id: entries[1].id });
        const count = await ask("history", "totalRecords");
        const { hits } = await ask("lookup", "searchResult", {
          query: "Record 0",
          start: 0,
        });
        await request(pages().clear());
        const warning = await ask("rewind", "message", { id: entries[0].id });
        const retained = await ask("history", "totalRecords");
        await ask("checkpoint", "entries");
        const recovered = await request(pages().count());
        await ask("read", "loaded", { source: legacy });
        await ask("checkpoint", "entries");
        const left = await ask("checkpoint", "entries");
        const unused = await request(pages().count());
        const before = left.map((e) => e.id).join();
        await ask("read", "loaded", { source: raw });
        db.close();
        w.postMessage({ failNext: "slots" });
        const slotFailure = await ask("write", "message", { slot });
        w.postMessage({ failNext: "history" });
        let checkpointFailure;
        try {
          await ask("checkpoint", "entries");
        } catch (e) {
          checkpointFailure = e.message;
        }
        if (
          slotFailure !== "Save transaction aborted" ||
          checkpointFailure !== "Checkpoint transaction aborted"
        )
          throw Error(
            "Expected aborts: " +
              JSON.stringify([slotFailure, checkpointFailure]),
          );
        const after = await ask("timeline", "entries");
        await ask("read", "loaded", { slot });
        const unchanged = await ask("history", "totalRecords");
        return {
          unchanged,
          atomic: before === after.map((e) => e.id).join(),
          secondRecovery,
          retainedBackup,
          migrated,
          chunks,
          records,
          recovery,
          restored,
          pruned,
          shared,
          count,
          name: hits[0][1],
          warning,
          retained,
          recovered,
          kept: left.length,
          unused,
        };
      } finally {
        w.terminate();
      }
    },
    {
      url: page.workers()[0].url(),
      o: defaults,
      raw: save(archived, 0),
      legacy: save(small, 0),
    },
  );
  assert.deepEqual(result, {
    unchanged: 3,
    atomic: true,
    secondRecovery: 2050,
    retainedBackup: 1,
    migrated: 3,
    chunks: 1,
    records: 2050,
    recovery: "Recovered previous backup",
    restored: 2050,
    pruned: 0,
    shared: 1,
    count: 2050,
    name: "Record 0",
    warning: "Missing checkpoint biography page",
    retained: 2050,
    recovered: 1,
    kept: 2,
    unused: 0,
  });
  assert.deepEqual(errors, []);
  console.log(result);
} finally {
  await browser.close();
}
