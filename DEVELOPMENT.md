# Development log

Project Genesis is a playable local sandbox. This log distinguishes implemented systems from open work. Performance figures from a desktop Chromium process are not phone benchmarks.

## Preserved 1.0 engineering notes

The following six entries describe the pre-update build. For current behavior and open work see the [2.0 report](#living-world-implementation-report).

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

### Scope and remaining work at 1.0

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

# Living World implementation report

The engine, title, original worlds, core controls, save database and offline build were retained. Commit `c4d3c78` establishes the comparison point. The table maps the 2.0 brief to playable behavior and outstanding work. Each phase delivered a working increment. Several of the requested systems remain approximations.

|Phase and request areas|Implemented and exercised|Partial or outstanding|
|---|---|---|
|1 · Audit, graphics, mobile, baseline|Reviewed the 1.0 systems above and profiled seeded workloads. Added cached incremental flow fields, blended terrain edges, wave glints, waterfalls on steep rivers, cloud layers, lamp glows, seasonal effects, cinematic tour, interactive atlas and quick slots.|Rendering uses a sprite atlas and tinted layers. Reflections, clouds, lighting and fog are approximations. The title uses its own animated illustration. More close-up animation, regional detail at continent scale, material shaders and city ambience remain.|
|2 · Brain and visualizer|Eleven emotion values, routines, confidence and route avoidance modify task scores. Inspect a living person to see the actual ranked scores, target, needs, plans, experiences, opinions and decisions. Short and consolidated memories carry weight, place, time and emotional tone.|The planner compares immediate tasks. Ambitions and the displayed next plan summarize current needs and traits. Long-horizon household planning and independent moral reasoning remain limited.|
|2 · Social intelligence and inheritance|Spatial encounters produce opinions, rivalries, trust, meal sharing, gossip with delay, friendships, belief changes and family links. Spring encourages market visits. Children inherit appearance, stamina, temperament, skills and group with variation. Follow parent and child IDs into the archive.|Conversation uses context-sensitive templates. Groups start as three affiliations. Festivals are seasonal changes in behavior. New languages, evolving traditions and group governance remain open.|
|3 · Economy|Cash and deposits, family estates, shop ownership, hiring thresholds and salary transfers, shop failure, competition, taxes, rent, stock-sensitive prices, recession signals, trade, Gini and public funds. Depletable mines, forestry, refining, power, goods and vehicles have inputs. Cargo, payment and reserved vehicles persist in transit.|Negotiation is a wage offer and acceptance rule. Housing is capacity, rent and purchases. No credit clearing, land auction, complete firm accounting or general ledger proof. Agriculture, extraction regeneration, arrivals, god powers and public spending are explicit model sources or sinks.|
|3 · Cities and mobility|District-based siting, twenty building types, service coverage, utilities, waste, parks and commercial price effects. Local riders use bikes, motorcycles, cars or bus access. Vehicles and fuel constrain movement. Truck and train freight follows roads and bridges. Terminals upgrade corridors using stone and steel. Water and air routes require facilities.|Districts are siting preferences. Utilities are settlement balances. Buses use shared capacity conditions. Traffic uses cell occupancy and alternating signals for freight. Fleet ownership, passenger schedules, explicit pipes, cables and multileg routing are incomplete.|
|4 · Government and learning|Each settlement has its own leader, budget, history, government, approval, policy and relationships. Two voting blocs, campaigning, succession, diverted tax money, protests, conflict, peace and alliances change behavior. Schools, educated peers, research accumulation and prerequisite discoveries unlock production, healthcare, computing and space flight. Knowledge can decay.|Towns function as independent states. Political borders show nearest-town influence. Conflicts have health and budget costs. Multi-city control, negotiated treaties, conquest, party organizations, teacher careers and publication networks remain simplified.|
|4 · Ecology and evolution|Weather cells estimate heat, moisture, pressure, wind, precipitation, snow, water, runoff and smog. Soil and groundwater influence production. Heat and pollution can prompt migration. Warming raises sea level. Temperature tolerance mutates across animal generations and changes survival and migration.|Flow uses neighboring elevations and erosion samples. Predator-prey behavior is strongest for land animals. Birds and fish have simpler energy models. Species creation introduces a named herbivore lineage. No arbitrary body definitions or full hydrologic solver.|
|5 · Possession and powers|Joystick and WASD control a single citizen while others continue. Eat, buy, rest, talk, work, study, purchase housing and drive. Exiting returns autonomy. A searchable quadrant wheel supports pins, descriptions, brush parameters, elevation, climate zones, local time changes, flight, leadership, attributes and memory clearing.|Some actions check nearby facilities and return guidance. Local time effects govern individual turns. Clearing memories leaves biography records. Custom memory authoring, arbitrary biome rules, floating islands and whole regional time domains remain open.|
|6 · News, time and search|Event-linked newspaper, market reports, anniversaries, search across people, cities, leaders and discoveries, notifications, bookmarks, compressed checkpoints and independent forks. Replay re-executes recorded inputs and step widths against a retained base, verifies the outcome and restores the live world.|Reports are concise templates. Comparison shows population deltas, town summaries and recent events. Replay requires two linked snapshots, compatible code and at most 4,096 commands per interval. There is no frame scrubber or arbitrary time rewind.|
|7 · Space|A funded sequence advances through launch complex, satellites, station, lunar settlement and interplanetary activity. Seeded planet records have gravity, climate, atmosphere, terrain, ore and provisions. Real engineers go off-world. Returned ore is debited at dispatch. A solar overview displays progress.|Inactive bodies have aggregate state. Launch facilities and stations are program stages. Individual surface maps, selectable landing sites and autonomous off-world nations remain open.|
|8 · Mobile, performance and diagnostics|Safe areas, fullscreen fallback, optional orientation lock, text scale, handedness, bottom sheets, quick slots, guidance, overlays, adaptive resolution and battery mode. Recycled actor streams, bounded local navigation and cached chunks. Console commands, frame graph, worker and path counters, draw instrumentation and optional GPU queries.|Atlas is opened on demand. The HUD has limited layout customization. No hardware thermal telemetry or full ECS conversion. Worker saves still serialize a complete JSON string. Individual archives grow. Physical Android validation remains necessary.|

## Verification

- The build uses TypeScript, Vite, PixiJS WebGL, a dedicated simulation worker, local assets, IndexedDB and a production service worker. Dependency installation, type checking and the production build succeeded.
- 25 Node tests cover seed generation, individual behavior, scarcity, family continuity, intervention effects, genuine pre-update migration, corrupt payload rejection, same-future replay, journal inputs, local information propagation, conservation in extraction and transit, travel cache invalidation, education, climate, large cohorts and off-world resource return.
- `npm run browser` exercises the six requested CSS viewports, HUD target bounds, touch pan, pinch, pause, fullscreen entry and exit, editing, bookmarks, decision rankings, possession controls, pinned powers, atlas, map layers, news, search, checkpoint replay, branching, developer console, slot restore, benchmarks and offline reload. The tested paths completed without console errors.
- `npm run persistence` uses an isolated Chromium context. It imports the original version 2 file, exports and reimports version 3, damages the test quick slot, recovers its previous value and exercises PNG capture, cinema exit, article navigation, the wheel and an advanced start. The first pass caught an unpaired pointer-up selecting terrain when closing Cinema. The camera now checks that it received the original press.
- `npm run profile`, `npm run endurance`, `npm run aggregate` and `npm run memory` have separate scopes. See [BENCHMARKS.md](BENCHMARKS.md) for workloads, actual timings and the cost of archive growth. Screenshots under [docs/screenshots](docs/screenshots) come from production browser runs.

## Files and deployment

The source map is in [ARCHITECTURE.md](ARCHITECTURE.md). Added modules include mind, citizen, controls, industry, cohorts, climate, coast, space, press, timeline, replay, diagnostics and map. Existing simulation, markets, world generation, navigation, politics, worker, saves, renderer, art, camera, HUD, menu, panels and CSS were extended. Scripts and versions are in package.json and package-lock.json. Tests, the legacy fixture, screenshots and six project documents accompany the implementation. Use `git diff --stat c4d3c78..HEAD` to review the complete update.

Use Node 22.12+ or 24. Run `npm install`, `npm run dev` for development or `npm run build` and `npm run preview` for a production check. Serve dist at an HTTPS origin root, or use the existing vercel.json with Vite, npm run build and dist. Saves are local to each browser origin. Export before switching domains. No external deployment is needed for tests.

## Exact next implementation steps

1. In sim.ts and save.ts, split immutable deceased biographies into generation pages while retaining ID, parent, descendant, office and bookmark indexes. Preserve the current archive reader. Add a migration fixture that crosses two generations and verifies every family edge.
2. In timeline.ts and worker.ts, share those pages between branches, write dirty pages in atomic IndexedDB transactions and count actual bytes before pruning. Simulate failed writes, a full quota and a missing page in isolated browser tests. Stream large exports before raising the import limit.
3. In tests/endurance.ts, run a seed matrix with automatic checkpoint and restore cycles and deliberate extinction. Track worker heap as well as the main frame. Extend the full engine to 10,000 years only after the archive bound is demonstrated.
4. Repeat the measured scenarios on the target Android device and record sustained frame intervals, input delay, orientation behavior and battery cost. Use those readings to tune resolution and background work. Continue with the network, household and space work in [ROADMAP.md](ROADMAP.md).
