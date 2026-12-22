# Project Genesis measurements

The cloud workspace ran Node 24.22.3 and headless Chromium. The render test used touch emulation and enabled SwiftShader. There was no Redmi 15C 5G or Mali hardware in this test. The quality presets set limits. Sustained FPS, thermal throttling, battery drain, orientation lock and 120 Hz behavior on the target phone remain unmeasured.

## 4.0 · Civic life review

### Unattended worlds

The CLI started with 100 people, natural terrain, a 128×128 map and no constructed infrastructure. Each year used 40 calls of `step(30)`. The driver checked the clock, total population against births and deaths, outstanding money against cumulative issuance, and finite nonnegative stocks, prices, budgets and research balances every year. All listed runs passed these checks and restored their exports. The money check covers the modeled sources and sinks. It does not prove conservation of every item.

| Seed and configuration | Years | Alive | Births | Deaths | Elapsed seconds |
|---|---:|---:|---:|---:|---:|
| Delta · difficulty 1 · cap 100 | 100 | 37 | 38 | 101 | 2.299 |
| Delta | 500 | 100 | 534 | 534 | 13.421 |
| Delta | 1,000 | 100 | 1,159 | 1,159 | 26.367 |
| Delta | 10,000 | 100 | 12,376 | 12,376 | 318.910 |
| Atlas · difficulty 0.65 · cap 160 | 100 | 160 | 223 | 163 | 4.942 |
| Atlas | 1,000 | 160 | 2,016 | 1,956 | 58.123 |
| Atlas | 10,000 | 160 | 19,921 | 19,861 | 600.079 |

Delta used the vehicle and launch rules in 83294d3. Vemi had all 100 survivors across 32 sites. Pika and Lulu had no survivors. The other three groups never established villages. The paused export measured 21,270,223 bytes. The last pre-export heap sample was 128 MiB. The CLI entered Ada Brook and moved one tile after loading. In Chromium, Kai Shore #12418 earned $1.54 as a carpenter, bought and ate a meal, and read Vemi’s census, election and famine history in Real time.

Atlas was measured earlier on this branch, after local group formation and before vehicle maintenance. Naro held all survivors. The other village emptied. The 31,113,711-byte file contained 19,861 biographies. The earlier Delta run on those rules had 12,371 births and deaths. Chromium imported that save and tested employment, shopping and public terminal access as Kai Reed in Vemi. The original merged build and an earlier fixed-group run of Delta lost everyone. This is evidence of sensitivity to rules, seeds and options. Wall times include other workspace activity and are unsuitable for comparing seeds or builds directly.

Reproduce the current scenario using an unused export filename. Run the visit with a local production preview running.

```sh
npm run origins -- Delta 10000 100 1 Delta.json
ATLAS=Delta.json node tests/visit.mjs
node --import tsx tests/founders.ts
```

The one-year founder check uses default difficulty and cap 1,200. In seed order Atlas, Delta, Eden, Hearth, Piro, Spring and Eldoria-07, the groups numbered 2, 6, 2, 5, 10, 2 and 5. After one year, 2, 3, 2, 2, 3, 1 and 2 groups respectively had founded villages. Only two of the three villages in the long Delta run were still inhabited at year 100.

### Chromium and worker checks

- The 120.00007-second wall test measured 120 game seconds with each of the 30, 60 and 120 Hz scheduling targets. The polling loop made 3,483, 6,635 and 12,672 advances respectively. Those are scheduling counts, separate from render frames.
- Across four brush radii and 60 cut locations on a 70-tile road, every route reconnected within the 60-tick observation window. A single touch meteor took the test population from 115,464 to 110,795. Full worker sweeps killed all 115,464 at pause, Real time, each preset from 1× through 1000× and a 3.75× custom rate.
- Production mobile emulation passed touch, fullscreen, orientation changes, replay and offline reload at the suite's six sizes. A short final Medium overlay sample showed 50 FPS average, 20 FPS 1% low, 917 sprites, 9 chunks and one draw at 267×594. The independent quality sweep at 360×800 produced 162,000 pixels on Potato and 1,152,000 on Cinematic. Browser rendering used software WebGL. No hardware target can be inferred.
- Main-frame heap samples after collection were 6,754,868, 6,933,292, 6,986,268, 6,989,012, 7,013,920 and 7,033,904 bytes. This short test does not rule out leaks in long sessions, workers or GPU storage.
- Checkpoint and slot tests wrote 2,050 archived people. Each store reused one compressed page across generations and released it after the last reference disappeared. Aborting the final write retained existing checkpoints and a three-person slot. Two successive damaged primaries recovered 2,050 records each. A one-byte browser quota override failed to force a write error. Actual device storage exhaustion remains untested.

### Paired simulation comparison

On Node 24.22.3 the same process alternated running the merged engine at `27055a5` and the working engine at `f695601`. Each 256² world used seed GENESIS-BENCH, era 4 and the same initial population and limit. The first 100 ticks warmed the code. The table reports the median wall time of seven further consecutive 100-tick batches. Every ending population balanced. The new rules and saved fields produce different world states. This compares workloads, not exact replay. The grouped rows include at most 1,200 individuals.

| Starting population | Merged ms | Current ms | Change in elapsed time |
|---:|---:|---:|---:|
| 500 | 102.5 | 83.7 | −18.4% |
| 1,200 | 163.4 | 112.0 | −31.4% |
| 100,000 | 157.8 | 91.2 | −42.2% |
| 1,000,000 | 148.5 | 91.2 | −38.6% |

Use a fresh directory within the installed project so the baseline can resolve dependencies.

```sh
mkdir -p .artifacts/base6
git archive 27055a5 src package.json | tar -x -C .artifacts/base6
node --import tsx tests/paired.mjs .artifacts/base6
```

## 4.0 · Connected world review (PR #6)

### Unattended origins and return to play

The following small worlds used 100 people, 40 calls of `step(30)` per year and no player intervention before export. Each CLI run checked population accounting every year and restored the save. The two most recent runs also checked that wallets, deposits, budgets, relief, contracts, undelivered freight payments and unpaid bridge wages summed to currency issued by settlements.

| Run | Years | Cap | Difficulty | Living | Births | Deaths | Time to last year |
|---|---:|---:|---:|---:|---:|---:|---:|
| Atlas captured during development | 10,000 | 160 | 0.65 | 160 | 19,910 | 19,850 | 543.27 s |
| Atlas with annual currency audit | 1,000 | 160 | 0.65 | 160 | 2,015 | 1,955 | 66.90 s |
| Delta with annual currency audit | 10,000 | 100 | 1 | 0 | 7 | 107 | 61.25 s |

Delta had five residents at year 100, zero by year 500 and none at years 1,000 and 10,000. Atlas with the audit had 11 residents in Piro and 149 in Karo at year 1,000. Conditions differ, so this comparison cannot isolate a seed effect. The audits ran before the journal changed to a circular buffer. A separate 50-year unit test checks the money supply at every step, then applies a wealth grant, kills the remaining people and checks the reloaded balances.

The captured 10,000-year Atlas world predates the intercity relay, second star and last accounting changes. Its paused file was 33,019,241 bytes. The year-end Node heap sample before export was 72 MiB. Piro had 160 inhabitants and 41 sites. Karo had none living. Six wildlife splits were recorded. In production Chromium, `tests/visit.mjs` imported the file, searched for Cai Reed #19915, possessed the character, walked to town, earned a carpenter's wage, bought and ate a meal, and read Piro’s election report at a powered terminal. The pictures in [README](README.md) come from that run. The export is a separate download. The repository does not ship a precomputed world.

A Node readback of this file took 2.64 s to load from an in-memory string. Three directory constructions and searches for Cai Reed took 18.5, 4.9 and 7.3 ms, with 60 returned rows per query. For context, projecting the entire 20,010-person register by decoding compressed pages took 1,219, 1,060 and 1,277 ms. The two operations return different amounts of data. No browser or storage latency is included.

### Simulation profile

Node 24.22.3 ran five pairs of `tests/profile.ts`, alternating merged main (`f98cf31`) and this branch in separate processes, with the same seed and options. Values are medians in milliseconds for 100 steps on a 256×256 map, excluding creation, export and rendering. Population labels give the initial total. The engine creates up to 1,200 individuals and simulates additional residents in groups.

| Scenario | Merged main | Connected world |
|---|---:|---:|
| Empty | 12.0 | 11.5 |
| Forest | 14.9 | 10.5 |
| 500 people | 216.0 | 242.6 |
| 1,200 individuals | 217.2 | 268.3 |
| 10,000 metropolitan | 267.2 | 260.8 |
| Rain | 153.5 | 122.9 |
| Disasters | 161.6 | 159.1 |
| 20,000 | 235.5 | 191.1 |
| 100,000 | 216.9 | 187.8 |
| 1,000,000 | 193.8 | 185.3 |

The 500 and 1,200 person medians were slower by 12% and 24% respectively. The last two grouped scenarios were faster by 13% and 4%. Profile the individual decision and payment paths before raising any population budget.

An earlier three-pair pass before journal record reuse took 312.2 ms for 100,000 and 327.8 ms for 1,000,000, against 240.0 and 251.1 ms on main. After 32 payments, the new journal overwrites the oldest entry and reorders only for display. Timing varied between runs and the cloud host was shared. These measurements cannot attribute an improvement to a single change.

### Browser coverage

Production Chromium ran the browser, worker, persistence, checkpoints, human, reality, digital, universe, mortality, quality, memory and imported-world scripts during this review. Browser, checkpoint and reality checks were repeated after the accounting and history updates. A short Medium overlay sample showed 58.54 FPS, 30.03 FPS for the 1% low, 134 individuals and 9 visible chunks. This was an emulated browser snapshot. No sustained 3D or physical Android frame rate was measured.

At 360×800 the presets drew 162,000, 288,000, 450,000, 737,280 and 1,152,000 internal pixels from Potato to Cinematic. The lazy Three.js exploration chunk measured 123.60 kB gzip. Six main-frame post-GC heap samples were 6,670,936, 6,881,952, 6,955,776, 6,980,944, 7,023,000 and 7,039,820 bytes. This short rising sequence does not rule out leaks and excludes worker heap and GPU memory.

A touch meteor reduced 115,464 residents to 110,812. A full sweep in the worker recorded 115,464 disaster deaths with zero survivors at pause, Real time, 1×, 2×, 5×, 10×, 50×, 100×, 1000× and custom 3.75×. The monotonic clock check advanced 120 game seconds over 120.0003 elapsed seconds at each target callback rate of 30, 60 and 120 Hz. Those are timer targets, independent of screen refresh.

## 4.0 initial review build (PR #5)

### THE BEGINNING

All three 128×128 runs started with 100 people. No player commands were sent during the simulated years. The two founding bands each begin with 50 people. Every year the driver checks the timestamp, the identity `population = 100 + births − deaths`, and finite, nonnegative town prices, science, stocks and budgets to floating-point tolerance. It uses 40 calls to `step(30)` per year and round-trips the final save. This is the same batch width as in-game prehistory. A different speed can produce a different history.

| Seed | Difficulty | Cap | Year | Alive | Births | Deaths | Cumulative wall time |
|---|---|---|---|---|---|---|---|
| Atlas | 0.65 | 160 | 100 | 160 | 225 | 165 | 4.49 s |
| Atlas | 0.65 | 160 | 1,000 | 160 | 2,000 | 1,940 | 45.15 s |
| Atlas | 0.65 | 160 | 10,000 | 160 | 19,936 | 19,876 | 584.86 s |
| Delta | 1 | 160 | 100 | 160 | 222 | 162 | 4.18 s |
| Delta | 1 | 160 | 1,000 | 160 | 2,005 | 1,945 | 40.99 s |
| Delta | 1 | 160 | 10,000 | 160 | 19,762 | 19,702 | 481.56 s |
| Delta | 1 | 100 | 100 | 8 | 9 | 101 | 2.55 s |
| Delta | 1 | 100 | 500 | 0 | 9 | 109 | 4.60 s |
| Delta | 1 | 100 | 10,000 | 0 | 9 | 109 | 46.34 s |

Atlas ended with 160 residents in Piro and none in Karo. Delta at cap 160 had 159 in Zepi, Sol Reed on a mission and none in Hapi. Both surviving towns reached era 8. They had 40 and 42 building sites. Combined personal cash, bank deposits, treasuries and public contract funds matched local issuance to rounding error at the two endpoints (315 and 263). This is an endpoint check on these worlds. Transactions in every scenario have not been audited. Cistern balances in the surviving towns were 1,747 and 1,756 units. The lower-cap Delta run demonstrates that restricting births can lead to extinction even without a disaster. Runs differ in more than seed. They cannot establish the effect of seed alone.

Atlas and Delta retained 19,876 and 19,702 biographies after reloading. Paused exports occupied 33,703,937 and 31,093,105 bytes. Node heap samples at year 10,000 before export were 175 and 200 MiB. Peak memory during import was not measured. These timings exclude export and include competing cloud workloads. The results describe small populations with long histories. They do not establish long-run performance at 100,000 people.

Reproduce from a clean output directory or choose unused filenames. The CLI will not overwrite an existing world.

```sh
npm run origins -- Atlas 10000 160 0.65 Atlas.json
npm run origins -- Delta 10000 160 1 Delta.json
npm run origins -- Delta 10000 100 1
# With a production preview running in another terminal
ATLAS=Atlas.json node tests/visit.mjs
```

In Chromium, the paused Atlas export opened at Year 10001. Rin Moss walked to the town center in Real time, worked for $1.56, bought and ate a meal, then used the public terminal to read the census and local election record. [Street](docs/screenshots/reality-ten-millennia.png) · [Shift](docs/screenshots/reality-occupation.png) · [Election record](docs/screenshots/reality-public-terminal.png).

### CPU comparison before and after optimization

Median milliseconds over five fresh, interleaved Node processes per build, using `tests/profile.ts` with seed GENESIS-BENCH, 256², 100 ticks. Each pair starts with the unmodified pre-4.0 main at a5cac9d. To reproduce, install the locked dependencies in each checkout and alternate `npm run profile`. The harness times stepping only. Later rows can benefit from JIT warmup. Different trajectories and GC affect results.

| Initial scenario | Main | 4.0 |
|---|---:|---:|
| Empty | 11.0 | 10.4 |
| Forest | 11.1 | 10.5 |
| 500 | 219.7 | 188.8 |
| 1,200 | 228.3 | 274.4 |
| Metro 10,000 | 304.8 | 330.8 |
| Rain | 102.5 | 96.7 |
| Disasters | 154.9 | 174.3 |
| 20,000 | 224.1 | 300.0 |
| 100,000 | 222.1 | 216.7 |
| 1,000,000 | 214.5 | 221.3 |

This initial comparison exposed slowdowns of about 34% at 20,000 and 20% at 1,200. A CPU profile identified repeated home scans, garbage collection and citizen stepping. The revised code stops at housing capacity, avoids temporary filter arrays, pools cleared spatial buckets per world and skips the per-citizen region search when no time-control zones exist.

A new set of five interleaved pairs after optimization gave the following medians. Compare each run to the matching main column. The cloud environment varied across sessions.

| Initial scenario | Main rerun | Optimized 4.0 |
|---|---:|---:|
| Empty | 10.8 | 11.8 |
| Forest | 12.9 | 11.4 |
| 500 | 271.3 | 220.9 |
| 1,200 | 255.9 | 211.3 |
| Metro 10,000 | 348.8 | 286.9 |
| Rain | 112.6 | 117.2 |
| Disasters | 165.1 | 167.3 |
| 20,000 | 250.0 | 191.1 |
| 100,000 | 221.5 | 181.0 |
| 1,000,000 | 246.4 | 188.1 |

The optimized and preceding 4.0 builds produced byte-identical timestamp-zero saves at 250 ticks in the 1,200 and 20,000 scenarios and 100 years in Atlas and Delta. No 10,000-year CPU timing was repeated after this allocation change. The 1,000,000 case starts with 1,200 individual citizens and 998,800 grouped people. More profiling is needed before claiming performance parity.

### Regression measurements

- A 120,005.47 ms monotonic clock run advanced 120 whole simulated seconds at nominal 30, 60 and 120 Hz scheduling. There were 3,510, 6,733 and 13,088 callbacks. These measure clock independence from callback count.
- A production Chromium sample on Medium under concurrent simulation load measured 41.28 FPS average, 24.23 ms frame time and 19.96 FPS 1% low at an adaptive 220×489 drawing buffer with 136 individuals, nine chunks and 926 sprites. A repeat measured 59.26 FPS, 16.87 ms and 30.03 FPS 1% low at 267×594 with 133 individuals. The final optimized production sample measured 57.83 FPS, 17.29 ms, and 29.94 FPS 1% low at 236×524 with 131 individuals and 904 sprites. Preset testing separately measured 162,000, 288,000, 450,000, 737,280 and 1,152,000 pixels from Potato through Cinematic.
- Six menu and world cycles left 6,734,584, 6,880,260, 6,930,956, 6,982,972, 7,014,152 and 7,050,840 main-frame heap bytes after garbage collection. The optimized rerun measured 6,766,604, 6,908,048, 6,953,120, 6,951,376, 6,979,076 and 7,012,524 bytes. There is retained growth. The check does not measure GPU or worker retention.
- A touch meteor reduced the HUD count from 115,464 to 110,785. An optimized repeat ended at 110,812 after a local strike. Positions can change before the tap. The worker's global tests ended with 115,464 disaster deaths and zero survivors in each of ten speed settings including pause and Real time.
- The established-world endurance scenario reached 100, 500 and 1,000 years in 3.93, 13.94 and 23.63 s with 100 living individuals and 97, 590 and 1,208 deceased. Separate 10,000-year cohort-only calculations for 100,000 and 1,000,000 initial residents took 66 and 54 ms. Those two timings omit terrain, individuals, buildings, trade and rendering.

## Earlier measurements

### Disaster mortality regression

A seeded 128×128 world with 115,464 humans used 1,200 individual records and 114,264 grouped residents. The simulation test covered all 16,384 tiles with 64 overlapping radius-12 meteor brushes and checked each impact against its pre-impact occupants. All 115,464 died. No births occurred after reloading the extinct world and advancing 120 Real time seconds and one accelerated year.

The production Chromium worker test ran a global strike during pause, at 1×, 2×, 5×, 10×, 50×, 100×, 1000× and custom 3.75×. It used continuing wildfire during Real time. All ten cases reported zero survivors. The mobile-sized touch test also checked a partial hit against the HUD and statistics. Moving citizens can change the local result between runs.

For a separate Node stress check, each fresh world started with the same population, weather frequency zero and every tile burning. One `step(10)` took a median 493.3 ms on the previous build and 30.3 ms with the fix across three measured trials after one warmup per build. This measures a single extreme simulation step. The new run also retires the casualties earlier. Browser rendering, save writes and physical Android performance are outside the timing window.

## Simulation profile

Run `npm run profile`. Each cell is elapsed milliseconds for **100 sequential base ticks** on a seeded 256×256 world after generation. Rendering and save serialization are outside the timing window. These single samples include JIT and scheduling noise. Compare like workloads only. The navigation algorithm, resource rules and population trajectories changed between revisions.

|Scenario, initial population|1.0 baseline|After navigation change|2.0 final|Final population|
|---|---:|---:|---:|---:|
|No citizens|5.7|7.4|7.5|0|
|Forest, no citizens|5.9|9.9|12.0|0|
|500|2152.0|111.1|170.3|501|
|1,200|380.0|97.8|206.7|1,200|
|Digital era, 10,000|202.1|132.3|215.5|9,999|
|Rain, 500|1547.4|65.7|92.5|501|
|Earthquake, flood and wildfire, 500|662.8|97.6|102.3|431|
|20,000|147.1|99.0|202.5|19,999|
|100,000|—|—|187.5|99,999|
|1,000,000|—|—|181.2|997,744|

Seed `GENESIS-BENCH`, Medieval era except for Digital. Even zero-citizen scenarios contain wildlife and initial buildings. Forest replaces the tile plane. The Digital case starts with five settlements and the specified technology. It does not measure drawing a fully built city. The browser menu offers separate live population scenarios at 10×.

The original navigation eagerly expanded about 2,600 nodes on cache misses. The 500-citizen run was particularly sensitive to repeated local searches. Cached reverse fields now stop on reaching the requesting citizen and can continue for another request. A regression test checks that 500 queries to the same target need no further expansion and that a blocking edit invalidates the field. The final heavier economy, climate and logistics costs are visible in several rows. No general speedup is inferred.

## Endurance and population

Run `npm run endurance`. The full engine used Eldoria-07, 128², 50 initial people, a limit of 100 and 40 updates of 30 ticks per year. The test samples every year, checks identity, ancestry, living partnerships, bounds on events, population, working memories and finite economic values, and reopens each listed save. Time is cumulative and includes test checks.

|Simulated years|Elapsed ms|Living|Cumulative deaths|Save bytes|
|---:|---:|---:|---:|---:|
|100|1,137|100|100|837,948|
|500|4,889|100|586|2,385,483|
|1,000|9,964|100|1,210|4,212,125|

The individual archive grows across generations. Very long timelines can exceed browser quota or the 50 MB file import limit. The test covers a small population and one seed.

The mixed-population test in `npm test` ran one accelerated year with up to 1,200 detailed citizens plus settlement cohorts. At 100,000 initial residents it measured 743 ms and ended at 99,996. At 1,000,000 it measured 613 ms and ended at 999,961. Both reopened with matching population totals. These samples ran under the Node test runner with other tests active. They establish basic correctness for these scenarios only.

Run `npm run aggregate` to exercise the **standalone age-band and food-balance calculation** for 40,000 seasons, equivalent to 10,000 years. The 100,000 and 1,000,000 starts finished with 99,692 and 996,923 residents in 26 and 33 ms. This microbenchmark excludes individuals, markets, terrain, rendering, history and saves. Full-world testing stops at 1,000 years.

## Browser observations

Run the production preview at port 4173, then `npm run browser` and `npm run memory`. The integration test covers 360×800, 393×873, 412×915, 800×360, 915×412 and 1920×1080 CSS pixels.

One short readout during the 2.0 browser checks after a slot restore at 393×873 on Medium showed 124 individuals, 9 visible chunks, 888 sprite submissions, one WebGL draw and 283×629 internal pixels. The rolling sample showed 59.26 FPS, 16.88 ms per frame, a 30.12 FPS low-percentile estimate and 10.58 simulation ticks/s (1.06×). The most recent render took 0.5 ms of main-thread submission time and the worker reported 0.1 ms. No GPU timer result was exposed in that sample. The overlay uses up to 240 frame intervals and reports the reciprocal of the 99th-percentile interval as 1% low. These readings change throughout a run. Two earlier short samples in development measured 51.99 and 54.14 FPS after restoring a slot. Differences in resolution, world activity and host load limit comparison.

Main-frame JavaScript heap sizes in bytes after forced garbage collection across six create, zoom and menu cycles were 6,601,448 / 6,727,096 / 6,750,768 / 6,759,524 / 6,791,584 / 6,814,876. Growth from sample two to six was 87,780 bytes, within the test's 8 MB regression threshold. The check excludes worker heap, GPU resources and long-session memory growth.

## Awakening review build

Node 24.22.3, Linux cloud workspace, no mobile hardware. The comparison uses the same profile script with seed GENESIS-BENCH, 256², 100 ticks, generation and serialization excluded. Single runs include runtime warm-up and scheduling noise. The 500- and 1,200-person workloads took longer in these samples. This warrants multi-run profiling before claiming a performance improvement.

|Scenario|2.0 before, ms|3.0, ms|3.0 end population|
|---|---:|---:|---:|
|Empty|9.5|11.6|0|
|Dense forest|8.3|8.7|0|
|500 individuals|255.4|284.8|501|
|1,200 individuals|274.7|356.6|1,200|
|10,000 metro|236.6|263.5|9,999|
|500 in rain|131.1|111.1|501|
|Disasters|114.0|147.4|422|
|20,000 mixed|287.3|280.0|19,999|
|100,000 mixed|206.0|187.6|99,999|
|1,000,000 mixed|237.1|198.8|997,744|

- **Real time**. The final two-minute Node trial requested 30, 60 and 120 updates per second. Actual callback counts were 3,529, 6,848 and 13,376. Each world advanced 120 whole seconds in 120,000.356 ms. This exercises elapsed-time independence. These numbers do not measure GPU frame rates.
- **River sweep**. Each of 60 interior positions on the 70-cell default corridor was cut at radii 0, 1, 2 and 3. All 240 worlds had a connected route at tick 60. Separate tests exercise a blocked path, cargo, active migration, an interrupted project, ferry service, rebuilding and a saved in-progress trip.
- **Chromium**. One Medium overlay sample using software WebGL reported 57.6 average FPS, 29.94 one-percent low, 17.36 ms average frame, 10.58 ticks/s, 124 tracked people, nine chunks and 925 sprites at 267×594 internal resolution. Adaptive quality was enabled. This observation is specific to the browser workload.
- **Retained memory**. Main-frame post-GC samples after six create/zoom/leave cycles were 6,582,356, 6,778,992, 6,844,792, 6,842,456, 6,867,900 and 6,893,904 bytes. This passes the 8 MB regression threshold. It excludes worker and GPU allocations and cannot rule out leaks.
- **Endurance**. A 50-person start capped at 100, with 30-tick batches, reached years 100, 500 and 1,000 in cumulative 2,147, 7,073 and 13,215 ms. Living populations were 100, 100 and 98. Save sizes grew from 1,225,622 to 2,878,205 and 4,802,734 bytes with retained genealogy. Separate 10,000-year age-band calculations took 36 ms and 45 ms for initial populations of 100,000 and one million. Only those aggregate calculations ran for 10,000 years.

### Graphics workload

Run `npm run quality` against the production preview. Chromium used a 360×800 CSS viewport, device scale factor 2, a paused world at a fixed camera and adaptive scaling off. These are actual render surface sizes and sprite counts. They do not predict physical GPU timings.

|Preset|Internal resolution|Pixels|Sprites|
|---|---:|---:|---:|
|Potato|270×600|162,000|625|
|Low|360×800|288,000|679|
|Medium|450×1,000|450,000|688|
|High|576×1,280|737,280|697|
|Cinematic|720×1,600|1,152,000|706|
