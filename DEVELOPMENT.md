# Development log

Project Genesis is a playable local sandbox. This log distinguishes implemented systems from open work. Performance figures from a desktop Chromium process are not phone benchmarks.

## Reality Engine

The current review branch is `feature/civic-life`, based on merged PR #6 at `27055a5`. This is a partial implementation of the same 4.0 release. Use [the checklist](GENESIS_4_CHECKLIST.md) for coverage and [measurements](BENCHMARKS.md) for the exact scenarios. Prior review notes below describe earlier simulation rules.

### Latest implementation and verification

- `frontier.ts` now groups people by access and visibility. Existing explicit memberships survive loading. The previous expedition fixture assumed the default seed always produces two groups of 50. It now uses Eden, which actually has that distribution. The delayed knowledge test selects a real member of the same group. Additional tests cover impassable water, a peak and an isolated founder.
- `feeders.ts` and `services.ts` allocate branch capacity, store real water, process waste and pay for medical care and dry access roads. The clinic shortcut now requires the same power, payment and water as the counter. Test coverage includes a paid bypass around water.
- `venues.ts`, `interior.ts` and `lifeUI.ts` connect 18 public layouts and editable home partitions to worker actions. All public layouts pass reachability checks. `dealer.ts` carries vehicle wear across transfers. The first dealer run exposed a launch regression. Reserving inputs for eligible launches restored the autonomous industry test. A new test accounts for both the car and the launch.
- `digital.ts` adds terminal commands and a reporting server with bounded input, local ownership and power use. `surface.ts` handles crew orders, ore, site depletion and scientific cooperation. The clinic, terminal and orbital browser scenarios start with infrastructure fixtures. The separate Vemi visit uses an untouched long-run world.
- `slots.ts` writes the active payload and references unchanged archive pages. The checkpoint test intercepts only the test worker's IndexedDB put and aborts the transaction after writes have queued. The active generation and previous timeline IDs survive. Two primary failures both recovered all 2,050 records. Chromium accepted writes under a one-byte quota override, so the abort test does not establish behavior on a genuinely full device.
- TypeScript, production build, 102 simulation tests, bridge and two-minute clock checks passed. Production Chromium ran civic, digital, checkpoints, browser, mortality, universe, human, reality, quality, worker, persistence, memory and a long-run visit. See [screenshots](docs/screenshots/) and [measurements](BENCHMARKS.md). No physical Android device was available.

### Connected world changes

The [architecture notes](ARCHITECTURE.md#reality-engine-additions) cover the new systems. Homes now use navigable room plans and check appliance access against the road circuit. First and third person share the worker simulation with the overhead view. Two mesh buffers draw nearby geometry. Cash transfers, grants, deposits, estates and public contracts contribute to a bounded journal. Bridge cancellation now refunds all unpaid wages. An audit reconciles all wallets, bank balances, municipal funds and escrow with issuance in origin runs.

Scouts can found camps and take their families, provisions and some knowledge. A regional assembly can route emergency food. Connected towns can exchange published reports. Fault strain and ocean heat use climate cells. Wildlife can diverge into recorded lineages. Lumen needs a staffed advanced settlement and consumes research and supplies. The controlled tests in `tests/connected.test.ts` exercise these conditions. A particular 10,000-year world may never meet them.

History queries run against in-memory summaries and return up to 60 hits. Schema 2 retains old checkpoint blobs, stores one copy of each compressed root biography page and prunes unused pages in the insertion transaction. The production browser test uses a fresh browser context. It creates a schema 1 checkpoint, upgrades it, rewinds, deletes one shared page, verifies that the active world survives the failed rewind, regenerates the page, and verifies cleanup. Never run destructive storage fixtures against a personal profile.

The captured Atlas file contains 20,010 personal records. In Chromium, Cai Reed #19915 returned to the town center, earned a wage, bought and ate a meal and read Piro's latest election. That file predates the last intercity relay, astronomy, payment and causal logging changes. See [BENCHMARKS.md](BENCHMARKS.md) for the conditions and later audits.

### Earlier PR #5 work


- **Origins and knowledge.** `frontier.ts`, `sim.ts`, `mind.ts` and `society.ts` connect observation and exchange to survival, families, cultivation, shelter, a market, currency and political contact. The creation dialog exposes THE BEGINNING. Two groups are seeded with meeting points. Cohesion, seeds, terrain, resources and shared words matter. The societies use a finite set of rules and recipes.
- **Earth and infrastructure.** `planet.ts`, `climate.ts`, `services.ts`, `market.ts` and `industry.ts` model regional sun, soil, water retention, network access, wear, repairs, contracts and manufacturing inputs. `culture.ts` and the world panels expose causal links. `map.ts` projects the live map. `space.ts` derives travel time from changing orbital separation.
- **Playing a life.** `citizen.ts`, `human.ts`, `careers.ts` and `lifeUI.ts` support early gathering, swimming, crafting, interviews and appointments. `street.ts` adds two projected camera views. `digital.ts` runs a restricted instruction set with local files, data, public terminals, a history query and paid citizen programs. A terminal can fail when access, power or a required service is lost.
- **Persistence and browser.** `archive.ts` stores 128-person compressed pages after the active archive passes 2,048 biographies. `save.ts` reads older versions, checks compressed pages and validates new fields. `worker.ts` runs interruptible history batches. The register initially displays at most 60 records and supports name or ID filtering. Building and serving uses the existing Vite and service worker pipeline.

### Verification and issues found

TypeScript and production build passed. The final simulation suite passed 79 tests with zero failures. The bridge stress script passed all four brush cases. All six viewport sizes passed touch and layout checks.

Two 10,000-year runs reached a technologically advanced surviving town and one abandoned settlement each. A third capped population died out. During iteration, a town stored over 22 million units of water and municipal fees disappeared from circulation. Farm and foraging deposits now respect cistern capacity. Existing surplus remains usable. Contracts reserve actual treasury funds, and eligible workers receive payments. Both surviving worlds were generated again after the accounting changes. Their surviving settlements and demographic totals supersede earlier trials.

The long tests used the CLI with 30-tick steps. The browser generated 100 years from the menu and separately imported a completed 10,000-year Atlas. The export driver now pauses like the worker at completion. Otherwise market conditions change before the player can inspect the last day. The Atlas file was captured before adding the public terminal, licensed program metadata and the final allocation optimizations. Existing field reports without programs remain readable. The worker generates licensable reports on subsequent publication.

Production Chromium exercised a real citizen in Piro at Year 10001, retrieved election history and used a funded job to obtain food. A separate powered settlement fixture tests publishing and buying a citizen program. The mobile runs exercised fullscreen, touch gestures, offline reload, purchases, building, mode switches, independent universes, replay, legacy import, recovery, graphics settings and disaster mortality. All mobile runs used emulation. Browser scripts are individual checks in [README.md](README.md#check-and-deploy).

### Continue this 4.0 work

1. Run `npm install`, `npm run typecheck`, `npm test` and `npm run build`. Start `npm run preview` and run the browser scripts in README. Use a new export path for `npm run origins -- Delta 10000 100 1 Delta.json`, then run `ATLAS=Delta.json node tests/visit.mjs`. The driver expects a town with timber, an eligible resident, and enough currency to trade. Check actual stocks when a scenario fails. Preserve the V2 and V3 fixtures.
2. Improve disaster recovery in `slots.ts` and `timeline.ts`. Exercise a real low-storage device and cross-tab interruption. Corrupt one shared blob and recover from an external export. Only active-payload checks and per-page integrity are in place. Snapshot serialization, cold archive indexing, import memory and the 50 MB browser limit still need work.
3. Extend `frontier.ts` and `expansion.ts` beyond the single initial contact pass. Measure isolated-group survival and competing site claims. Cover partner separation, movement failure and group merging. Add explicit multi-party treaty and secession rules to `society.ts`. Test letters and rumor delay across transport interruptions.
4. In `feeders.ts`, support multiple routes when a preferred branch overloads, and track maintenance per building and segment. Add tunnels, transport queues and distinct water and electricity paths. Audit goods and components across freight, new manufacture, reuse, salvage and damage in `tests/origins.ts`. Keep currency and annual demographic assertions enabled.
5. In `explore.ts`, share obstruction queries with movement and address clipping at buildings and cliffs. Add 3D interiors and continuous travel. Extend `venues.ts` to cover repeated sites in the same town, transit cabins and multi-stage interviews. Extend `digital.ts` with multi-owner hosting and bounded competition. Keep all commands inside the simulated filesystem.
6. Extend `surface.ts` from one crew region per body to separate footholds and direct citizen travel. Preserve the independent clocks in `universe.ts`. Add planet-specific economies and trade conditions. Re-run all six browser sizes and measure sustained frame times, battery, orientation, memory and input delay on a physical Redmi before setting new defaults.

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

## The Awakening

3.0 is a playable review build on the existing engine. The 1.0 and 2.0 entries above are historical. See [measured results](BENCHMARKS.md#awakening-review-build) and [controls](README.md#the-awakening). New code is local TypeScript. There is no hosted simulation or external AI.

### Acceptance checklist

| # | Status | Evidence and boundary |
|---|---|---|
|1|Passed on tested roads|A river invalidates navigation. A funded resident builds and crosses the deck. Cargo and migration use the restored connection. Tests include rebuilding, a widening river, a submerged corner and a wide ferry. The default road sweep checks 240 cuts.|
|2|Passed for elapsed time|The two-minute monotonic test covers three callback schedules. Rollover, pause flags, local alignment, capped catch-up and backward device time have separate logic. This remains a 120-day fictional year.|
|3–4|Passed|Chromium creates a named resident in Haven and taps to walk. Tests check individual identity, movement and deep-water rejection.|
|5–6|Passed for staged homes|Chromium buys material, claims land, completes five stages, enters, installs and uses a bed, then adds a chair. The engine test checks actual restoration of energy.|
|7|Passed for a carpenter|Apply, craft goods, receive treasury pay, purchase and consume food. Other occupations use shared task rules and facility gates. Each career needs additional scenarios.|
|8|Passed for nearby conversation|The engine checks a real contact, opinion and memory. Local theory exchange has its own test.|
|9–10|Passed|Exit restores autonomy, Resume uses the same ID. Round trips compare the complete individual, opinions, history, inventory and room contents.|
|11|Partial|A separate stride command prevents a 30-tick batch from multiplying movement. Tests exercise accelerated needs and finite state. Multi-generation controlled play at every speed has not been tested.|
|12|Passed for independent snapshots|Tests restore a second world, change its power and weather and verify isolation. Browser tests restore and verify a recorded interval. Inactive timelines stay paused.|
|13|Passed for two levels|Tests remove and restore host power, verify separate clocks and stop a third child. A provisioned lab fixture in Chromium exercises entry, character creation, return and root export.|
|14|Passed on fixtures|Reader accepts v1–v4. Original v2 and v3 envelopes are stored under tests/fixtures. The v1 test reconstructs missing old fields. Browser tests check backup recovery and import/export.|
|15|Passed in Chromium emulation|Portrait and landscape HUD checks, touch, fullscreen and offline play. Physical Android validation remains open.|
|16|Passed for rendering workload|With adaptation disabled, the same paused world varied from 162,000 pixels and 625 sprites to 1,152,000 pixels and 706 sprites. Physical GPU timings remain open.|
|17–18|Passed|Production build and TypeScript check passed. All 40 Node tests passed, including the original suite.|

### Scope by area

- **Transport and clocks.** Road-based demand and one assigned worker per project. Nine material and route classes share three deck styles. Planning uses a bounded flooded alignment or axial bank search. It does not optimize every possible site across a watershed. Ferries transfer at landings. Initial seed roads can include existing bridges. Real time runs motion and metabolism more frequently than market and weather turns. Suspended play uses optional coarse simulation. Device matching is a one-time advance.
- **Human Mode.** Nine starting backgrounds, appearance, traits, survival, motion, jobs, documented public transport, shops, hospitals, property, building stages, nine furniture types, contact history and a technology-gated handset. The 17 career entries share seven autonomous professions. Some tasks are abstractions, including instant bus trips and service work on a town resident. The handset reads available contacts and opinions, news, local property and transactions. It reuses system audio controls. No separate music library or fully simulated social platform. Homes use a menu-driven cutaway with up to four rooms. There is no freeform floor planner, continuous indoor navigation, restaurant system, household management or full business staffing UI. Family formation and retirement mostly follow existing AI rules. The latest created living person gets a resume shortcut. Other lives remain accessible through the register.
- **Reflections.** Local witnesses can retain evidence, form competing interpretations, share ideas, found a gathering and remember dreams. Dialects have small generated vocabularies, word order, borrowing and drift. They lack extensive grammar, translation learning and a temple system. The bounded impact graph connects direct interventions to observed events. A later child or publication is an association, not proof of what an alternate history would have produced.
- **Graphics.** Procedural crossing and plot stages, player styling, walking and jump motion, cutaway art and existing PixiJS quality levels. A larger architectural set, navigable interiors, adjustable individual control positions and first- or third-person 3D are outstanding.
- **Universe.** World settings control atmospheric and seasonal approximations, regeneration, wildlife reproduction, power and discovery rates. Year duration stays fixed. Wildlife uses the earlier thermal inheritance and selection model. Plant lineage and full speciation remain open. The existing computing tree supports research and a funded AI laboratory. It lacks the complete computing sub-tree and labor displacement model. Virtual worlds are individual simulations even when run at a reduced frequency. Each level keeps its state in RAM. Four seeded planetary environments now have aggregate local science, languages, demographic clocks, contact and exchange when inhabited. Multiple star systems, visited planetary maps, detailed diplomacy and independent exploration fleets are outstanding.
- **Storage.** Commands and checksummed whole-world saves are serialized in the worker. Checkpoints are gzip compressed. Full saves still serialize all data. Long histories, quota monitoring and incremental archive writes remain open. Only the root manages checkpoints. Retention applies across branches. Active possession, open panels and the selected hierarchy view are transient.

### Population and mortality regression

- Reproduced at 115,464 residents in a 128² world. The prior meteor damaged only the 1,200 people with individual identities. The worker still counted them until the next economic step. The remaining 114,264 were age bands without exposure locations. Repeated brushes also duplicated fire tiles.
- Added shared exposure and death handling, immediate settlement and world counts, bounded fire lookup, grouped demographic accounting, v4 migration and live counters. The developer console's `check` command now verifies town, age band, district and active citizen totals.
- Run `npm test` for overlapping brushes, partial hits, immunity, off-world crew, frozen citizens, injuries, duplicate flames, demographic balance, save recovery and the extinction soak. Run `npm run mortality` against the production preview for touch input, HUD, statistics and worker speed tests. The test writes `.artifacts/meteor.png`.
- Group positions are statistical. Future work could model daytime movement between home and workplaces. Historical damage that left no ongoing fires or saved health loss cannot be inferred safely.

### External audit follow-up

The two submitted reports overlap. References below use BUG numbers from the 37-entry report and finding numbers from the 13-entry report.

|Report references|Resolution and checks|
|---|---|
|BUG-01, 02, 05, 06, 12, 13, 27 · finding 3|Escape both inspector columns, reject malformed envelopes, invalid IDs, transient control data and invalid numeric settings. Validate child totals after rebuilding districts. Serve Vercel security headers in the production preview and use Pixi's CSP-compatible fallback. The earlier build already checked the HUD census numbers.|
|BUG-03, 08, 09, 10, 25, 26, 29 · findings 1, 2, 6, 8, 12, 13|Bound elapsed time, use elapsed days for birth odds, computing and research costs, preserve shared food, persist audit effects and guard empty discovery sets. Repair single-parent links and release friendship slots. Disambiguate generated names and align the calendar.|
|BUG-04, 11, 21–24, 28 · finding 9|Maintenance preserves active plans and invalidates affected routes. Index crew assignments, retain recently used navigation fields, check map edges and truck crossings and charge for successful fridge transfers.|
|BUG-07, 16–18, 34, 37 · findings 5, 10|Guard async loads and rewinds, discard stale new-world frames, clear interpolation, restore pause and serialize writes. Benchmark saves skip snapshots. Checkpoints cover Real time. History pruning is transactional.|
|BUG-14, 15, 18–20, 30–33, 35, 36 · findings 4, 7, 11|Compress cold biographies, reduce static scene updates, reclaim excess sprites, reuse the sky backing store, batch the atlas, clamp coordinates, guard preferences and form input, update the service worker and release audio resources.|

Run `npm test` for simulation and migration regressions. Run `npm run worker` and `npm run persistence` against the production preview for concurrent world requests, snapshot isolation, malformed preferences and paused reloads. The worker still sends live town and crossing data each frame. Profile, building, bookmark and graph updates can lag by up to 300 ms between interventions. The archive test checks 2,050 biographies through a v4 round trip. Full archive exports and searches can still require substantial memory. Physical Android, iOS and Windows testing and a live Vercel deployment remain outstanding.

### Continuation order

1. In src/bridges.ts and src/path.ts add alternative site scoring and bounded reconnect searches for edits outside a road. Add parallel crossing, prolonged maintenance deficit, isolated worker and repeated shoreline change cases to tests/awakening.test.ts. Keep npm run crossings green on more seeds.
2. In src/human.ts, src/careers.ts and src/lifeUI.ts add room coordinates, valid door connections, furniture placement and indoor collisions. Version room data before changing the schema. Add per-job tests for stock, education, wages, retirement and failure. Cover succession, life after returning to autonomous control, housing destruction and ownership after migration.
3. Expand the real-time worker tests to cover background resume, pause and repeated speed transitions in actual Chrome. Cache static life-panel and phone data. Benchmark 1,200 agents on the target device before changing automatic quality thresholds.
4. Add compressed archive pages, quota reporting, transactional checkpoints per branch and bounded inactive-world summaries in src/save.ts, src/timeline.ts and src/universe.ts. Preserve the current v4 fixture before any schema change. Add a corruption test for a deeply nested save.
5. Expand communication and species lineage records, programmable reality parameters and planetary contact choices. Validate economic effects with paired seeds. Keep optional 3D behind completed top-down indoor movement and shared collision tests. Stream nearby chunks only.
6. Run the commands in README.md and repeat the six viewport checks. Record physical hardware, browser version and actual measurements separately from cloud results.
