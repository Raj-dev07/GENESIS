# Changelog

## 4.0 · Civic life and expeditions

- Formed foraging groups by local sight and access, and indexed repeated citizen choices.
- Added finite road utility capacity, water storage, wastewater treatment, maintenance detours and paid emergency care.
- Opened 18 public facility types to visits. Added home partitions and a resident sprite that follows appearance choices.
- Connected private vehicle wear, service, trade-ins and secondhand purchases to town inventories. Protected eligible launches against factories consuming their last inputs.
- Added a bounded Field OS terminal, scheduled reports, planetary surface orders, research pacts and ore shipments.
- Shared compressed biography pages between large local saves and their backups. Protected verified backups after recovery and tested transaction rollback.

## 4.0 · Reality Engine · connected world changes

- Added on-demand Three.js street cameras and editable home layouts. Household appliances check road access and supplies.
- Connected scouting to settlement founding, alliances to food shipments, and powered exchanges to delayed news.
- Added ocean heat transport, climate-driven wildlife branching, terrain fault stress, and a discoverable second star with asteroid mining.
- Added multiple causes to research history, currency reconciliation, payment records and monthly price, output and balance graphs. Corrected unpaid bridge wage refunds on cancellation.
- Indexed biographies and paged search in the worker. Preserved legacy checkpoint blobs and deduplicated immutable biography pages across retained snapshots. Added checks for damaged climate grids.

## 4.0 · Reality Engine · initial review build

- Introduce THE BEGINNING with 100 foragers, local discoveries, village and currency formation, and interruptible history generation.
- Trace recorded causes, inspect the rotating surface, edit tilt, view utility reach, and paint square or diamond areas.
- Connect service wear, worker repairs, storage capacity, public contracting, component production and orbital travel to world state.
- Add shallow swimming, pre-currency foraging, a craftable hatchet, career interviews and two perspective cameras. Field OS supports public terminals, local histories, a bounded interpreter, publishing and purchases of citizen-authored reports.
- Vary flames, smoke, lighting and vehicle glow. Include wildlife in impact damage.
- Reuse compressed biography pages on long saves. Keep versions 1–4 readable. Page the history register and validate new inputs.
- See [release evidence and open scope](GENESIS_4_CHECKLIST.md).

## Audit follow-up

- Normalize birth odds across time speeds, protect shared food stocks and account for funded research time.
- Preserve bridge repair plans and reject map-edge interactions across rows. Fix friendship cleanup, family links, local histories and calendar labels.
- Harden import, startup, worker transitions, checkpoint retention, benchmark isolation and offline updates. Restore paused saves.
- Compress older biographies while retaining the existing save format. Reduce repeated scene transfers and graphics allocations.

## Disaster mortality fix

- Apply impact and fire damage at current positions for individual citizens and occupied tiles for grouped residents. Lethal hits immediately remove residents from play, including during pause and Real time.
- Count grouped births and deaths in the world totals, reconcile town counts and keep archived records separate. Add live HUD and statistics counters for births, deaths and the subset killed by disasters.
- Preserve grouped wounds and locations in v4 saves. Reconstruct missing locations in earlier saves and remove legacy zero-health citizens. Repeated fire brushes share one active entry per tile.

## 3.0 · The Awakening · review build

- Fund, build, inspect and repair crossings. Travellers follow validated paths through the same terrain as cargo.
- Run Real time independently of accelerated turns, align to the device clock and opt in to bounded offline progress.
- Create a persistent citizen, switch modes, take shifts, buy supplies, build an expandable home and use its furnishings.
- Track observed events, dreams, cultural exchanges and local beliefs. Change climate and production multipliers.
- Run nested worlds under laboratory budgets, duplicate a timeline and observe first contact on inhabited planets.
- Write version 4 saves and migrate previous envelopes. Add browser journeys, migration fixtures and regression tests.

See DEVELOPMENT.md for the implementation boundaries and remaining work.

## 2.0 · The Living World Update

### Player experience

- Inspect ranked utility scores, moods, recent decisions, experiences, personal opinions and linked family members. Toggle local speech bubbles.
- Possess a citizen, move by touch or WASD, interact with neighbors, spend money, use transport and return to observation.
- Navigate with a tappable atlas, power wheel, search, pinned powers, quick slots, cinematic tour, screenshot capture and left-handed controls.
- Read location-linked reports in The Genesis Times. Search the encyclopedia and compare retained worlds. Replay recorded intervals or restore a fork.
- Added biome edge detail, weather and lighting effects, inherited character variation, new infrastructure and vehicle art, and a solar system view.

### Simulation

- Added memory consolidation, risk and routine weights, local knowledge sharing, meal gifts, stamina inheritance, mentoring and species temperature adaptation.
- Added deposit depletion, deposits of cash, hiring, pay and closure decisions, twelve local goods and resources, refining, assembly, priced deliveries, roads, highways and rail upgrades.
- Extended elections, policies, protests, international relations and city services. Added prerequisite discoveries, knowledge loss and staged space programs with off-world assignments.
- Linked atmospheric cells, groundwater, snow and pollution to crops and health. Added climate-driven sea rise and local intervention zones.
- Replaced the extra population counter's growth logic with age bands, fractional demographic flows and a shared food balance.

### Compatibility and engineering

- New saves use envelope version 3. Readers migrate versions 1 and 2, including a compressed pre-update fixture. Existing slots remain in the same database. Checkpoints use a separate database.
- Added incremental reverse navigation, reusable transferable actor buffers, frame pacing diagnostics, optional GPU timing, a read-only developer console, browser recovery checks and stress workloads.
- Fixed road gaps at buildings, vehicle stock overdrafts, interrupted shipments, stale inspector updates, accidental tile selection on cinema exit and incorrect event counts after history trimming.

See [development status](DEVELOPMENT.md) for simplifications and [measurements](BENCHMARKS.md) for test limits.

## 1.0 · Preserved baseline

Commit `c4d3c78` captures the working pre-update source, original art, simulation, IndexedDB saves, Vite/PWA build and eleven tests. The earlier release used envelope version 2.
