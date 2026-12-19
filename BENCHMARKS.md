# Project Genesis measurements

The cloud workspace ran Node 24.22.3 and headless Chromium. The render test used touch emulation and enabled SwiftShader. There was no Redmi 15C 5G or Mali hardware in this test. The quality presets set limits. Sustained FPS, thermal throttling, battery drain, orientation lock and 120 Hz behavior on the target phone remain unmeasured.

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
