# Measurements

Node 24.22.3 in the cloud workspace. Single samples of elapsed milliseconds for 100 sequential base ticks after world setup. Run npx tsx tests/profile.ts. Seed GENESIS-BENCH, 256². No rendering or save encoding in the timing window. Scenarios have different ages, occupations and workloads. These are diagnostics, not handset performance or confidence intervals.

|Scenario|1.0 baseline|After navigation change|
|---|---:|---:|
|Empty|5.7|7.4|
|Forest|5.9|9.9|
|500|2152.0|111.1|
|1200|380.0|97.8|
|Modern 10000|202.1|132.3|
|Rain|1547.4|65.7|
|Three disasters|662.8|97.6|
|20000|147.1|99.0|

Navigation used to expand 2600 nodes per cache miss, with excessive churn at 500 people. Incremental typed reverse fields retain a frontier and stop at the requesting citizen. A different reachability boundary can change outcomes. Forest timing here only measures simulation.
