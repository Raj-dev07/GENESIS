# Engine architecture

## State and clocks

The browser thread owns input, panels, sound, rendering and frame timing. A single dedicated module worker owns the authoritative Sim. Messages carry commands, render snapshots, summaries and inspection results. No background service stores the simulation. The PWA service worker only caches application assets.

One base simulation tick represents 100 ms at 1×. Ten ticks make a day, ten days make a month, and three months make a season. A year contains 1,200 ticks. The worker accumulates elapsed time, limits backlog and yields between processing slices. At 100× and 1,000× it can coalesce up to 5 and 30 ticks respectively. Survival costs, age and production use elapsed ticks. Path steps and choices are coarser, so a high-speed history can diverge from one played tick by tick. The renderer uses requestAnimationFrame and its own limit. There is no promise of running at the requested rate.

## Modules

| Source under src | Responsibility |
| --- | --- |
| world.ts | Seed hashing, value noise, radial elevation, temperature, moisture and priority-flood drainage. Tile, height, fertility and deposit planes use bytes. |
| sim.ts, path.ts | IDs, households, age, survival, utility scoring, task transitions, spatial buckets, movement and reverse breadth-first flow fields. |
| market.ts | Employment, inventory, wages, taxes, food purchases, resource consumption, production chains, technology requirements and road construction. |
| society.ts | Government, intertown exchange, migration, political events, weather, animals, fire and fertility. |
| powers.ts | Brush and world-rule changes plus spatial overlays. |
| worker.ts | Command processing, simulation scheduling, snapshots, benchmark isolation, persistence and elapsed-time catch-up. |
| save.ts | Save envelope, typed-array packing, corruption checks, migration and IndexedDB transactions. |
| art.ts, render.ts | Generated sprite atlas, terrain chunk textures, pooled Pixi sprites, camera culling, weather and lighting. |
| camera.ts | Pointer capture, pinch and wheel controls, inertial pan, long press and fullscreen. |
| menu.ts, title.ts, panels.ts, icons.ts, main.ts | Title scene, procedural effects, accessibility labels, inspection, world actions and preferences. |
| audio.ts | Filtered noise, musical intervals, oscillator envelopes and interaction cues. |
| cache.mjs | Enumerates built files and generates a versioned service worker for the static app. |

## Decisions and consequences

Agents score possible tasks using need, age, temperament, food reserves, income and danger. A goal selects a destination. Residents travel on walkable cells and act when they arrive. Nearby relationships use four-tile buckets. Shared reverse fields are limited to 48 destinations with about 2,600 visited cells per field. Agents beyond 32 tiles from the reported camera focus can evaluate less often. A distant or disconnected destination can be abandoned. Town-to-town relocation and commerce settle directly.

Harvest yield uses agricultural fertility, water, weather, season, temperature, farm count and era. Grain spoils. Prices respond to the ratio between desired and available local stock. Work produces output, wages draw on a town budget, and purchases and taxes replenish funds. The displayed GDP is gross priced output per simulated day. Inflation is the percentage change in the sum of unit prices since the last market update. These are game measures. They do not implement national accounts. Additional residents over the 1,200 individual allocation are per-town counts with estimated food production, consumption and demographic change. They have no invented identities or biographies. Wellbeing, jobs, life expectancy, births and deaths describe tracked individuals.

## Rendering and budgets

The worker sends complete terrain on reset and large edits, and small tile patches otherwise. A 16×16 tile chunk is rasterized once at 16 pixels per tile. The renderer invalidates changed chunks and retains at most 48 beyond the visible set. Details switch off at distant zoom. A generated 512² sprite sheet supplies 32² frames. PixiJS batches visible sprites with WebGL and reuses display objects. A rolling frame-time window adjusts internal resolution and decoration density within preset limits. The overlay counts WebGL draw submissions where exposed and reports JS heap only on supporting browsers. Frame measurements reflect the current session and device.

## Persistence and extension

The version 2 envelope holds a timestamp, payload and non-security checksum. The payload includes the random stream position, terrain, social state, traffic and history. Derived navigation, lookup and rendering caches are rebuilt. Version 1 can omit bookmarks. Each write retains one prior generation in the same IndexedDB transaction. Keep imported files from trusted sources. A checksum detects accidental damage and does not authenticate files.

To add a biome, extend the name and palette tables, generation and sprite rules, and review walkability, power and resource logic. For a species, add its population behavior and food relationships in society.ts, its atlas entry and its save validation. New eras require names, prerequisites, production and atlas variants. Existing saves rely on stable numeric indices. Version changes need explicit migration and replay tests.
