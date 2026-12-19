# Development log

Project Genesis is a playable local sandbox. This log distinguishes implemented systems from open work. Performance figures from a desktop Chromium process are not phone benchmarks.

## 1 · Terrain and camera

Implemented seeded 128² through 1024² worlds, depressions, downstream drainage, shoreline detail, seasonal terrain textures, vegetation and resource deposits. PixiJS uses WebGL, a generated sprite atlas, a reusable sprite pool and a bounded chunk cache. The camera supports pointer capture, two-finger pinch, inertia, wheel zoom, tap, hold and painting. Fullscreen requests landscape lock when supported and falls back to an immersive CSS layout.

Checked reproducibility, alternate seeds and all four sizes. In Chromium, rendered WebGL terrain, exercised zoom and entered fullscreen from a touch event. The first visual pass exposed repetitive vegetation. Added offset variation, pines, mountain silhouettes and additional house palettes.

## 2 · Individuals

Added names, IDs, traits, need scoring, survival, movement, occupations, education, partnerships, friends, parent/child links, inherited traits and assets, memories and an archive. Fixed-tick tests cover actual travel, eating, housing construction, partnerships and births. Long runs cover mortality and later generations. Walking is interpolated visually.

## 3 · Economy and technology

Added local price and stock calculations, consumption, housing capacity, rent, wage and tax flows, production chains, shops, construction, roads, bridges and nine eras. A paired same-seed drought test checks the impact on food prices. An early job allocation tied each profession to a town by ID parity. Occupations are now assigned across towns. Research requires education, materials and population. A late-game orbital milestone checks for a laboratory, goods, power and accumulated research.

## 4 · Society and environment

Added leadership, political preferences, taxation, approval, rebellion, relations, trade, conflict costs, town growth, migration and collapse. Animals move, feed and reproduce. Fire, temperature, weather, soil depletion, growth and industrial emissions affect the world. Tests exercise leadership, event recording, wildlife and development in multiple towns.

## 5 · Interaction and persistence

Added category brushes, world controls, citizen editing, following, inspection, overlays, statistics, a register, bookmarks and a chronological event book. History holds 2,000 recent events with periodic trimming and 600 population samples. Individual records remain in the save. Added time controls, elapsed-time catch-up on restore, IndexedDB slots, manual export/import, autosave and a rolling snapshot. The worker serializes major brush snapshots before applying their edits. A backup slot supports recovery from a damaged primary save.

Checked save/load and future replay, checksum rejection, migration, distance-dependent update cadence, frozen citizens, all brush commands in sequence, and housing loss and mortality after a meteor. A health update used to reverse lethal damage. Zero health now stays at zero unless explicitly healed or immortal.

## 6 · Presentation and validation

Added original landscape and portrait art with procedural birds, sparks and reflections, pixel lettering, synthesized sound, adaptive resolution, graphics controls, the performance overlay, seeded benchmark scenarios and an offline production build. Phone screenshots revealed crowding in the power list. Its buttons now keep their width and scroll horizontally.

The first accelerated runs exposed starvation despite available reserves and soil exhaustion. Added emergency rations, emergency cultivation and farm-dependent recovery. A regression test advances 120,000 ticks in batches of 30 and checks descendants, deaths, bounded histories, navigation cache limits and stocks. A 10,000-person scenario checks individual and grouped counts separately.

### Checks performed

- npm install, TypeScript type checking and Vite production build.
- Eleven automated Node tests in tests/*.test.ts.
- Playwright Chromium tests at 360×800, 393×873, 412×915, 800×360, 915×412 and 1920×1080. Inspected menu, creation, gameplay, zoom and power screenshots. The test checks on-screen HUD targets, fullscreen entry and exit, touch pan/pinch input, pause, spawning, citizen editing, bookmarks, map layers, statistics, speed controls, manual slot save/load, performance overlay, benchmark entry and return, and offline reload with Continue. The tested paths completed without console errors.
- The first offline reload failed because request Vary headers differed from precached assets. The service worker now matches same-origin static files with ignoreVary. The offline test runs on the production preview.
- Six repeated new-world, zoom and menu cycles with Chromium garbage collection. In one run, the retained main-frame heap rose from 6,636,356 bytes after cycle two to 6,723,980 after cycle six. This short regression check detects large retained growth. It cannot exclude worker, GPU or long-session leaks.

### Scope and remaining work

- No physical Redmi 15C 5G, Mali GPU, 120 Hz panel, thermal or battery measurements. Benchmark settings are scenarios and limits, not guaranteed results. Android orientation locking, navigation cutouts, system gestures and installed PWA behavior need real-device testing. Test more browsers and extended play at maximum population and map size together.
- Simulation uses utility scores and states, bounded local flow fields and spatial buckets. Memories record milestones. Danger, family ties, need and reputation influence decisions. There is no language model or unrestricted long-horizon planner. Education and job experience are scalar skills. Exact histories can differ with camera position and speed.
- There are at most 1,200 individually tracked living people. Grouped residents contribute simplified settlement demographics and food flows. They do not have individual families, paths or jobs. Offline catch-up summarizes population and event counts. It does not reconstruct every personal change.
- Towns use compact inventories, simplified political blocs, a leadership score, a welfare policy and tax law. Diplomacy uses a primary counterpart and one current relation per town. Borders indicate the nearest town. Conflict affects budgets and health. Detailed campaigns, legislatures, physical freight logistics, territorial conquest, independent business balance sheets and full space exploration remain future work.
- Floods and storms use tile edits, local damage or world weather. Gravity affects travel. Sea level uses elevation thresholds. Climate, soil, animal movement and predator-prey behavior are approximations. Lighting and shadows use sprite passes. The illustrated menu animates separately from the playfield. Audio uses synthesized cues and filtered ambience, without detailed city soundscapes.
- Large maps can take time to generate, save and overlay. Individual archives grow with generations. Consider paging old biographies and reducing worker snapshot allocations. More automated coverage is needed for export/import through Android file pickers, recovery after storage failure, every combination of powers, long offline resumes and balance across seeds.

# 2.0 audit against the first brief

|Original sections|Observed at c4d3c78|Gap|
|---|---|---|
|1, 2, 18|Pixi WebGL, Vite, worker, PWA, pooled sprites, dynamic resolution, frame overlay|Full worker clones, repeated BFS, no on-device thermal test|
|3, 4|Seeded drainage, four sizes, sprites, weather, light, animated waves|Cloud and biome boundaries mostly flat, seasonal color independent of local snow|
|5, 6|Traits, utility selection, ages, family IDs, danger flag, milestone strings|No recorded scores, bounded learning, personal opinions or inherited looks|
|7, 8|Stock, prices, wages and era counter|Free extraction, instant trade, no vehicles, no tech graph, orbital flight a flag|
|9, 10|Government selection, food trade, wildlife, fire, soil|One counterpart, no campaigns, local atmospheric state or genetic selection|
|11, 12|Brush commands, reality sliders, clock, coarse catch-up|No local time zones, checkpoint branches or individual control|
|13, 14, 15|Touch, panels, overlay maps, recent events|Limited navigation and discovery, no search or linked newspaper|
|16, 17|Synthesized cues, IndexedDB backups, v1 migration|No sustained city mix, save string built in one pass|
|19, 20, 21|Illustrated animated title, setup forms, documentation and 11 tests|Menu animation separate from the game. No millennial stability or legacy binary fixture|

Phase 1 retained the engine and saved a compressed unmodified 1.0 world after 64 ticks. Added interactive atlas, tour, quick slots, controls and terrain/lighting detail. Baseline and revised navigation measurements are in BENCHMARKS.md.
