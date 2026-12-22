# Reality Engine work in progress

For the active 4.0 scope, use the [implementation checklist](GENESIS_4_CHECKLIST.md) and [continuation steps](DEVELOPMENT.md#reality-engine).

The active tasks are in [Continue this 4.0 work](DEVELOPMENT.md#continue-this-40-work). The list below records earlier priorities. Local 3D exploration, editable room grids, a biography index, paged search and checkpoint page sharing have since landed on the review branch. The current branch adds public interiors, feeder capacity and incremental biography storage for local slots. Active-state serialization, site-specific wear, wider diplomacy, spatial collision handling and physical phone validation remain open.

## Earlier Awakening roadmap

Follow the ordered continuation tasks in [DEVELOPMENT.md](DEVELOPMENT.md#the-awakening). Prioritize reliable human survival, editable interiors, larger crossing networks and bounded storage before optional 3D exploration.

The current game runs entirely in the browser. These are open engineering tasks, ordered by impact on longer play.

1. **Bound archive growth.** Separate deceased biographies from active state. Preserve names, lineage edges, bookmarks and important figures in a compact index. Store compressed, immutable generation pages by world and branch. Make export self-contained and support importing large archives in chunks. Check interrupted writes and the existing version 1–4 fixtures.
2. **Measure the target phone.** Profile physically installed Chrome and standalone PWA on the Redmi 15C 5G. Record cold and sustained CPU, GPU, frame-time, input latency, heap and battery observations for every preset, portrait and landscape. Exercise cutouts, gesture navigation, suspend, resume and fullscreen lock. Tune thresholds only from measurements.
3. **Scale the complete world.** Run different seeds with all four map sizes, heavy brush edits, 1,200 individuals, large cohorts and many towns. Measure worker message copies and long autosaves. Add dirty-page storage, batched archive lookup, an explicit checkpoint byte quota and per-origin quota recovery. Repeat full-world endurance beyond 1,000 years after bounding archive growth.
4. **Deepen families and communities.** Replace the short plan strings with funded, multi-stage household goals. Track how groups, languages and traditions originate and spread. Add inheritance checks beyond close relatives and traceable teacher and author networks. Expand species beyond temperature-adapted variants.
5. **Simulate network capacity.** Add explicit power, water and internet lines, service failures, land parcels, offers, loans and business ledgers. Route scheduled bus passengers and finite fleets through multileg freight transfers, harbor approaches and road closures. Price delays and route changes.
6. **Develop national and ecological histories.** Model multi-city governments, contested territory, treaties and cabinet spending, habitat connectivity and watershed transport. Add a spatial index for historical reporting, richer articles and comparisons of the same family across forks.
7. **Expand space play after terrestrial profiling.** Maintain independent program ownership, life-support and return manifests for colonies. Stream seeded surface chunks on demand and test inactive planet balances. Interactive planetary maps and floating terrain need separate rendering and pathfinding support.
8. **Polish presentation.** Improve material-specific shaders, animated reflections, citizen interactions, urban sound layers, responsive HUD placement and a guided first session. Exercise keyboard navigation, screen readers, high text scales and additional browser engines.
