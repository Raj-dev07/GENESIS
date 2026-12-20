import { relative, join, sep } from "node:path";
import { readdirSync, writeFileSync } from "node:fs";
const urls = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile() && x.name !== "sw.js")
  .map(
    (x) =>
      "/" + relative("dist", join(x.parentPath, x.name)).split(sep).join("/"),
  );
writeFileSync(
  "dist/sw.js",
  `
const cache='genesis-${Date.now()}'
self.oninstall=e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(${JSON.stringify(urls)})).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(Promise.all([self.clients.claim(),caches.keys().then(list=>Promise.all(list.filter(k=>k.startsWith('genesis-')&&k!==cache).map(k=>caches.delete(k))))]))
self.onfetch=e=>{if(e.request.method==="GET" && new URL(e.request.url).origin===location.origin)e.respondWith(caches.match(e.request.mode==='navigate'?'/index.html':e.request,{ignoreVary:true}).then(hit=>hit||fetch(e.request)))}
`,
);
