# Project Genesis 4.0 architecture

## Ownership and clocks

The browser thread owns input, dialogs, audio, rendering and frame timing. A dedicated module worker owns the authoritative `Sim` hierarchy. Only the selected world receives player input. Benchmarks and historical replay suspend the live view. The PWA service worker caches static assets. There are no hosted simulation services.

At 1× the worker requests ten base ticks per second. Ten ticks make a day, ten days a month, three months a season and 1,200 ticks a year. A 16 ms timer accumulates elapsed time, limits backlog and yields after a processing slice. At 100× and 1,000× it can batch up to 5 and 30 ticks respectively. The render loop runs independently on requestAnimationFrame. Camera focus and batch widths affect decisions and travel. Reproducibility requires the same engine, starting state, commands, focus changes and step widths.

Real time uses a separate monotonic accumulator. One legacy turn equals 8,640,000 in-game milliseconds. The persisted remainder drives the clock face, lighting, 500 ms motion pulses and minute-level metabolism. Major economic, demographic and weather changes remain discrete. Input and advances are journal commands. Accelerated Human Mode schedules movement separately from batches above 1×. A hidden tab drops movement backlog. Opt-in elapsed time uses a bounded timestamp difference on resume or load. Synchronizing to device time advances the simulation once and never subtracts time.

## Module map

|Source under src|Responsibilities|
|---|---|
|world.ts, path.ts|Seed hashing, value noise, priority-flood drainage, typed terrain, local navigation and intercity corridors|
|sim.ts, mind.ts|Clocks, identities, family, survival, utility choices, memory consolidation, opinions and speech|
|industry.ts, market.ts, cohorts.ts, population.ts|Employment, prices, manufacturing, infrastructure, transport, discovery graph and grouped residents|
|society.ts, climate.ts, coast.ts|Politics, intertown exchange, wildlife, hazards, atmospheric cells, sea level and destruction|
|bridges.ts|Flooded alignments, proposals, crews, maintenance, ferries and migration journeys|
|human.ts, careers.ts, lifeUI.ts|Resident inventories, staged plots, interior cutaways, transactions, career tasks and character controls|
|clock.ts, culture.ts|Elapsed time, local observations, hypothesis transmission, dialects, dreams and event links|
|universe.ts, galaxy.ts|Laboratory compute budgets, parent and child clocks, aggregate planetary populations and contact|
|space.ts|Agency progression, off-world assignments, resource costs and delayed cargo|
|powers.ts, citizen.ts|Interventions, map overlays, direct movement and citizen actions|
|worker.ts, replay.ts|Scheduling, inspection, transferable snapshots, command recording and replay|
|save.ts, timeline.ts|Version migration, checksums, IndexedDB, compression, checkpoint retention and forks|
|art.ts, render.ts, camera.ts|Procedural pixel atlas and terrain, PixiJS rendering, sprite pool, viewport culling and touch gestures|
|main.ts, panels.ts, controls.ts, press.ts, map.ts|HUD, settings, citizen controls, power library, history, encyclopedia, solar view and atlas|
|diagnostics.ts|Read-only simulation checks and optional WebGL2 timer queries|
|menu.ts, title.ts, icons.ts, style.css, audio.ts|Title effects, icons, layout, sound synthesis and preferences|

The root `cache.mjs` enumerates built files and generates a versioned service worker. Vite emits the simulation worker separately.

## A simulation turn

1. Expire timed zones, advance shipments and index available residents in four-tile spatial buckets. Each person carries a stable ID. The ID map, spatial buckets and navigation cache are derived state.
2. Apply local time modifiers, off-world consumption, ageing, needs and mortality. Inheritance transfers cash and deposits to heirs or the treasury. Stored food, goods and private vehicles return to town stocks. The genealogy keeps archived records.
3. On a decision turn, generate candidate tasks with destinations. Needs, age, scarcity, traits, emotions, schedules, skill, recent hazards and past route failures contribute to utility. The largest score selects the task. The inspector reads these same scores. A possessed citizen receives movement and interaction commands in place of autonomous choices.
4. Movement uses 81×81 reverse breadth-first fields centered on destinations with retained frontiers. At most 48 fields are retained and reused. At base speed people beyond 32 tiles can take a movement/decision turn every fourth tick. Their identity, age and needs remain individual. Blocked local destinations can be abandoned. Intercity freight uses up to 64 cached corridor searches with an 8,192-cell search bound. Terrain edits invalidate affected navigation.
5. Daily work includes markets, government, environment and space programs. Weather and climate affect water, crops, migration and health. The 16×16 or 32×32 climate grid updates every 60 ticks. Temperature, humidity and pressure drive approximate winds, evaporation, precipitation, snow, runoff and dry ground. Warming feeds back into local temperature and sea level.

Local conversations transfer earlier experiences with reduced importance. They change trust and opinions and can transmit beliefs. Six recent experiences can consolidate into eight important memories. The mind keeps six choice transitions and twelve opinions. A separate personal log holds up to 64 milestones for new lives. The world keeps up to 2,000 dated events, 600 population samples, 240 linked reports and 16 recent national entries per town. The simulation keeps at most 2,048 deceased citizens as active record objects. Older biographies are compressed in 128-record pages by fflate. Inspections decode one page on demand. Exports, diagnostics and full history searches temporarily materialize the complete archive. Total compressed storage still grows with recorded history.

## Economic boundaries

Towns hold twelve resource balances, local prices, budgets and infrastructure counts. Prices move with the stock-to-demand ratio. Wages draw on budgets or owners' balances. Purchases, licenses, rent and taxes move money back. A shop may close for lack of cash. GDP is gross priced output per game day and inflation compares unit-price sums between market updates. Gini uses cash and deposits of the local individual population.

A felled tree yields six wood. Mineral deposits start with a deterministic capacity. Only partially depleted deposits need a stored reserve. Extraction splits available mass between stone and ore and removes exhausted deposits. Regeneration and player resource powers can create new deposits. Two units of iron and one coal make two steel. Assembly uses two steel, one electricity and one goods unit per vehicle. Purchases and missions withdraw vehicles. A freight trip withdraws cargo, reserves a vehicle when needed, burns fuel or power and holds the buyer's payment. Delivery releases payment to the seller. A broken route returns goods, payment and the carrier. Trucks and trains share a right of way with funded highway and rail upgrades. Boats search water and aircraft use a direct route. Occupancy and alternating intersection turns limit land freight. Private transport and buses accelerate individual movement on roads.

Age bands represent residents above the individual allocation. Each town tracks children, workers, elders and fractional flow remainders. Cohorts harvest and eat from the same granary as tracked people. Their jobs, family ties and votes are not individually modeled. Births and deaths count both populations. Lifespan and personal wellbeing statistics cover individuals. Earth settlement counts exclude off-world crew. The global count includes them exactly once.

### Population and disasters

A qualifying individual couple has a three-day birth chance of 3%. Over D elapsed days the probability is 1 − 0.97^(D/3). Individual outcomes can differ because batching changes movement and decisions. The granary reserves at most eight units per grouped resident for cohort consumption and returns unused stock.

Each town's grouped population has two partitions. Age bands determine births, ageing and deaths. Occupied districts track headcount and shared health at a tile. A new world or an older save distributes groups over the town center and existing residential tiles. These locations approximate where residents live. Grouped residents have no individual movement. Explicit spawns at the individual limit use the selected tile. Losses remove the district and apportion the survivors among age bands with cumulative rounding. Natural demographic changes resize occupied sites only. A grouped birth requires two or more workers, housing, food and headroom below the population limit. The market never recreates an empty cohort from a target population.

The worker applies impact before displacement, using the same selected brush footprint as the terrain edit. A default meteor delivers 100 damage throughout the crater. Other direct damage starts at 38 and decreases by up to 25% toward the edge. Brush intensity multiplies the dose. Fire delivers 15 on a burning tile or 4 adjacent once per accelerated tick or 500 ms of Real time. A batch samples the position before its movement and scales damage by elapsed pulses. Rain suppresses exposure. Exposure excludes people stationed off-world and preserves the immortality blessing. A set indexes burning tiles, and the renderer receives a changed bit mask and draws visible flames only.

Death removes identities from the live index before resolving inheritance. The chronological archive remains inspectable. Direct lethal hits and burns increment the disaster subset. Later famine, conflict and natural deaths contribute to total deaths only. The loader imports historical grouped flows once, deduplicates fire tiles, checks both population partitions and rebuilds settlement totals. Missing historical exposure and causes cannot be reconstructed from old counters. Previously recorded replays that include changed decisions or disaster rules can diverge. Their saved world states remain loadable.

Construction and policy operate at town scale. Discoveries use era and prerequisite gates, materials and accumulated education or studies. Space agencies use launch stages, engineers, fuel, steel, vehicles, power and food. Four seeded bodies store aggregate environmental and resource data. Posted people keep their IDs and return when recalled, retired or out of supplies. Mines transfer finite ore with a travel delay. No off-world tile maps are allocated.

## Crossing and travel rules

Edits invalidate cached local fields and road corridors. At most 512 cut tiles are queued. Up to eight per turn are examined, with a 64-tile crossing limit and a 128-project limit. A bounded search traces the submerged alignment around bends. An intact alternative corridor suppresses automatic work. Technology, slope, depth, demand, traffic and width determine a proposal. Each project reserves materials and payroll before assigning a working-age resident. The deck becomes passable only on completion. Failed maintenance and later edits can close it. Walk-only spans exclude road vehicles. Ferries preserve water tiles. A migrant retains a path and cursor, validates each edge and changes town only on arrival.

## Human and universe state

A resident uses the same citizen ID, skills, family and accounts as autonomous peers. Extra state is allocated on first possession or creation. Plots and interiors are keyed by tile. Completing a roof adds a normal building to the owning town. Exiting restores agency. The event graph keeps 160 entries. Interpersonal links can outlive their source entries. Publications and descendants are historical associations, while construction and delivery links follow actual project dependencies.

Each parent can hold one child, up to two nested levels. Children use separate seeded 128² maps and clocks, start with 24 people and cap population at 80. A host charges electricity and treasury funds, with reserves for existing space programs. Inactive children take a coarse turn per parent daily update. When entered, the worker steps each ancestor once per active child day and skips recursive double-stepping. Lab failure suspends execution. Limits on child archive, animals and settlements stop further execution. Children stay resident in memory. Native populations on the four distant bodies use separate demographic and scientific counters and local histories. No additional tile maps are allocated for those populations.

## Rendering and measurements

The worker sends full terrain at reset and for large edits. Each small patch carries index, biome, deposit, fertility, elevation and transport bits. Each actor uses eight floats in a transferable stream. The main thread returns the previous buffer for reuse. At most two returned buffers are retained. Buildings, selected records and settlement summaries still use structured cloning.

The renderer caches 16×16 tile chunks with 16 pixels per tile and retains at most 48 additional chunks beyond the viewport. A procedural 512² atlas supplies 32² frames. Pooled Pixi sprites batch visible draws. Zoom and quality gate vegetation, waves, shadows and particles. Packed climate cells supply snow and haze. A 240-frame rolling sample changes resolution and details based on average frame rate and slow intervals. The overlay counts WebGL submissions and reads heap and asynchronous GPU queries when available. The frame metrics are session measurements.

## Saves and history

The versioned JSON envelope contains a timestamp, payload and checksum for accidental damage. The loader checks envelope shape, unique identities, the next ID, settings and reconciled nested population. Import files from trusted sources. A checksum does not authenticate a save. Typed planes are packed into base64. The loader accepts versions 1–5, initializes missing bookmarks, minds, accounts, institutions, atmospheric cells, planets and route data and rebuilds derived caches. Stable numeric indices preserve the meaning of earlier worlds. Serializing the root recursively embeds child envelopes with stable inner timestamps. Active control is transient. The `genesis` database writes the previous generation to a backup key in the same slot transaction.

When archived biographies exceed 2,048, groups of 128 are stored as immutable compressed pages. The version 5 envelope reuses those pages, so saving skips inflation and serialization of the cold archive. Imports cap a page at 4 MiB of decoded data and the entire cold archive at 384 MiB, validate identities across all pages and retain their compressed bytes. The worker projects the history register one page at a time. The UI initially shows at most 60 people and 80 events. The main save envelope and active world are still serialized as a unit.

The separate `genesis-checkpoints` database holds gzip snapshots and summary metadata. The worker attempts periodic checkpoints every 1,200 accelerated ticks or 300 elapsed Real time seconds. Slot writes and checkpoints use one ordered queue. Retention runs inside the checkpoint insertion transaction. Retention is global across worlds, with a selectable 3, 6, 12 or 24 entries and an approximate 64 MB pruning budget. Compression uses streams. Snapshot JSON is still built in one worker pass.

An interval records at most 4,096 step widths and commands, including focus, edits, possession and actions. Both endpoints must remain available. Overflow discards the interval journal while preserving snapshots. Replay loads the start in isolation, applies commands in order, presents resulting events, compares the payload checksum and returns to the suspended world. Branching loads an independent copy with a new branch ID. State changes between code versions may cause replay divergence.

## Reality Engine additions

The citizen proximity map reuses cleared arrays from a pool local to each simulation. Reaping clears occupant references and serialization omits the pool. Daily housing queries stop at capacity and select a property in simulation order.

The preset flag is optional on old worlds. New origin worlds allocate two meeting points in the existing town array. Each holds a group of 50 foragers and a zeroed store. These are bookkeeping records. No buildings, roads, borders, shared lexicon, taxes or government exist at start. A surviving group can remain without a village indefinitely.

- `frontier.ts` samples 13 candidate tiles at a time. Forests, peaks and volcanic ground block sight. Rain and snow reduce range. Each personal report keeps location, kind, timestamp, source and confidence. A peer can pass on an older observation with degraded confidence. A failed visit reduces trust. Children inherit a subset. Water and heat affect the same citizen health used by the mortality code.
- Local conversations generate shared words after five participants. Food gathering consumes fertility and builds cultivation experience. A village needs communication, cooperation, available people, three wood, two stone, four food and a buildable site. A market and surplus permit the first currency issue. Discovery rates depend on the existing institutional model and accumulated study. Broad ages and the prerequisite graph are still defined in code.
- `planet.ts` maps cell centers to latitude and longitude. Declination follows a sinusoid over 120 calendar days. The daylight hour angle handles polar day and night. Real time keeps a 24-hour solar rotation. Accelerated lighting uses the configured cycle. Origins and worlds with explicit rotation or tilt use regional solar geometry. Older unmodified saves retain their original climate profile. `map.ts` uses inverse orthographic projection for both terrain sampling and travel. Surface navigation remains planar.
- `services.ts` follows at most about 1,024 contiguous road tiles within 24 tiles of the center. Utility facilities need an adjacent connected tile. Terrain and construction changes invalidate network reach. Service condition declines with pollution. Repairs spend stone and transfer money to a working builder or engineer. Natural collection stops at cistern capacity. Imports and existing surpluses are preserved. Public fees move into an earmarked contract account. Eligible work draws only available funds.
- The causal log records directed dependencies with a monotonic identifier, a predecessor and a tile. When older records expire the inspector states that the ancestor is missing. Causality includes downstream contributions observed by the rules. It cannot establish how much an outcome would have changed under a different intervention.
- Field OS stores at most eight files per owner, each up to 640 characters. Local posts are capped at twelve per settlement. The interpreter accepts at most 16 lines of PRINT, READ, ADD, MUL, SHOW and HISTORY. It reads four town indicators and up to five recent local records. A public terminal works within two tiles of a market town center while the exchange is connected. The worker checks access and power on each command. Files belong to the individual. There is no host execution path, recursion, networking or filesystem access. A citizen's published script can be licensed for a transfer to that author's bank account. Running it consumes electricity.
- `street.ts` loads on demand, projects a short ground plane and draws depth-sorted frames from the sprite atlas. It samples the current actor, building, vehicle and terrain streams. It replaces the drawing pass while active. Movement continues through the worker and uses cardinal tile collisions. Exiting removes the canvas. This is a perspective sprite renderer with a flat floor.
- The history run uses 30-tick steps and 12 ms worker slices. It suppresses manual commands, camera-based simulation detail and automatic historical checkpoints until stopped. It keeps ordinary slot autosaving. Progress is posted about twice per second. A finished or interrupted run pauses for inspection. Different step widths or camera inputs can change decisions. Seed reproducibility requires the same options, build and command sequence.
- Cargo travel time depends on separation at launch. Circular planetary periods scale with orbital radius to the power 1.5. Selene follows the home world on a 28-day orbit. Distances are abstract, with a larger satellite offset on the diagram for visibility.

## Extension rules

Append new building, resource, discovery and species indices. Supply migration defaults in save.ts, a behavioral effect in the appropriate simulation module, art and inspection output, and a regression test. Route changes that affect simulation through replay.ts. Keep UI timing, sound and procedural decorative randomness out of the seeded simulation.
