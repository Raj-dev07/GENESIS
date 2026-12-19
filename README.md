# Project Genesis 2.0 · The Living World Update

*You create the world. They decide its fate.*

A single-player, local sandbox for modern browsers. Watch a village grow, inspect the people who live there, intervene in their environment and follow the consequences across generations.

![A fourth-year settlement with a highway and citizens talking near a market](docs/screenshots/city.png)

## Run

Use Node.js 22.12+ or 24 and npm. From the repository root run

```sh
npm install
npm run dev
```

Open the address Vite prints. No server-side simulation, account, API keys or external asset requests are required.

## Play

- **Create World** opens the seed, size, era and population controls. **Continue** resumes the current game or restores the autosave. On the first visit it starts the default world.
- Drag to pan. Pinch, scroll or use the zoom buttons. Tap a tile or person to inspect it. Hold for a tile menu. A crowded tile selects the first matching citizen. The history book also has a register for direct selection by ID.
- Use **Follow**, **Edit** and the bookmark button in the inspector. Tap the world name for population history, the calendar, town budgets, research and local prices.
- Pick a category and power, adjust the radius, then tap or paint. Return to **Inspect** to pan. Weather affects the whole world. Research affects the nearest town. Freeze and other individual effects use the brush footprint. The day length slider controls visual lighting independently of the calendar.
- Use the pause button or Space. Tap the speed readout for time controls. The second number is measured effective speed. At high speeds the worker batches decisions and may fall behind the requested speed.
- For an experiment, pause, save a slot, inspect the local food price, then choose **Nature → Drought**. Advance time and check prices, migration and approval. Reload the slot for comparison.
- Use the top-right activity icon for performance measurements. Settings includes graphics, audio, world rules and saving. In a benchmark use Settings to return to the menu.
- Save slots, the latest intervention snapshot and autosaves live in this browser's IndexedDB. Autosave runs every 30 seconds in play and when leaving the world. Export a JSON file before clearing site data or changing origin. Import from **Load World**. Optional elapsed-time catch-up on load is capped at ten simulated years. Keep backups of important worlds.

## Living World controls

- **Inspect** a citizen. The filled bars rank the last utility calculation, with the winner highlighted. Scores are measured in utility points. Bar widths are relative to the highest score. Scroll for emotions, experiences, decisions, job knowledge and family links. A new citizen needs a turn before a score appears.
- Choose **Possess**. Use the stick or WASD, then try **Buy** near the town center, **Talk** near a neighbor, **Study** at a school or **Work** in your occupation. **Own** buys an available house for $15. **Drive** uses a vehicle on roads. The simulation keeps running. **Exit** releases control.
- Open the sparkle icon for the power wheel. Search for a power, pin it or adjust its settings. **Oasis** and **Winter** last until cleared. **Stasis** and **Haste** affect local individual turns. The compass opens a tappable atlas. The layers icon shows climate, wealth, traffic and other overlays.
- Open **History** for **The Genesis Times**, the encyclopedia and timelines. Tap reports to visit their locations. Checkpoints live in a separate local database. Make a checkpoint, change the world and save a second checkpoint. **Replay interval** follows the recorded steps, then checks the result and returns you to your live world. **Restore & branch** replaces the active world with a fork. Save the current outcome first.
- Settings includes **Quick save**, **Quick load**, **Notifications**, **Cinema**, **Screenshot**, **Solar system** and **Developer**. Tap the scene or press Escape to leave Cinema. The developer console accepts `check`, `paths`, `freight`, `events` and `person 1`. Graphics includes text size, left-handed controls, speech bubbles, battery saver and optional orientation lock.

To try a space program, create a **Futuristic** world with **Abundant** resources. Advance several years. Check laboratory and airport construction, steel, power, fuel, food and the agency's progress. Settlements can run short of supplies. Missions depend on those balances and available engineers.

### Saves and scale

The reader accepts versions 1, 2 and 3. New saves use version 3. Export older worlds before updating if you want to keep a copy readable by 1.0. Exports contain one world. They exclude checkpoint history, app preferences and active possession. The automatic checkpoint interval is one simulated year. The checkpoint retention setting covers all worlds on this origin. Replay requires both ends of a recorded interval.

Up to 1,200 living people have individual records. Higher populations use additional age groups with food balances and demographic flows. Large maps, high speed and long family histories can be demanding. See [measured workloads](BENCHMARKS.md), [scope and gaps](DEVELOPMENT.md) and [next steps](ROADMAP.md).

[Mobile world](docs/screenshots/world-393.png) · [Live decisions](docs/screenshots/brain.png) · [Citizen mode](docs/screenshots/citizen.png) · [Newspaper](docs/screenshots/times.png) · [Solar system](docs/screenshots/solar.png) · [Advanced settlement](docs/screenshots/city.png)

## Check and deploy

```sh
npm run typecheck
npm test
npm run profile
npm run endurance
npm run aggregate
npm run build
npm run preview
```

With the preview running on port 4173, use a second terminal for the Chromium checks.

```sh
# Install the browser if local Chromium is unavailable
npx playwright install chromium
npm run browser
npm run persistence
npm run memory
```

Set CHROMIUM to a custom browser executable if needed. The tests write screenshots to the ignored .artifacts directory. Browser checks use touch emulation and software WebGL where necessary.

Deploy **dist/** at the root of an HTTPS origin, or import the repository into Vercel with the included vercel.json. The production build generates a precaching service worker. Wait for the first online load and service worker installation before going offline. Development mode does not register the service worker. Install from Chrome's browser menu when available.

See [ARCHITECTURE.md](ARCHITECTURE.md) for engine details and [DEVELOPMENT.md](DEVELOPMENT.md) for test coverage and limitations.

## Art and licensing

The game uses original procedural pixel sprites, hand-authored title lettering, two title landscapes generated for this project with OpenAI image generation, and synthesized audio. Lucide provides interface icons. Fontsource packages provide Pixelify Sans, Silkscreen and Space Grotesk locally. The repository license is Apache 2.0. Third-party packages retain their respective licenses.
