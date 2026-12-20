# Project Genesis 3.0 · The Awakening

*Create a world. Live inside it. Watch it create another.*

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
- Use the pause button or Space outside Human Mode. Tap the speed readout for time controls. The second number is measured effective speed. At high speeds the worker batches decisions and may fall behind the requested speed.
- The top-left counters show births, all deaths and disaster deaths since tracking began. Disaster deaths are included in all deaths. Tap the world name for the live census. **Population** on the map includes grouped residents. **History** separates living individual records from the deceased.
- A meteor strikes people inside the brush immediately, even during pause. Fire continues damaging people on or near burning tiles when time runs. Rain suppresses burning and **Restore** clears fire. A world with no survivors stays empty until you explicitly introduce people or load an earlier world. [See a local strike on mobile](docs/screenshots/meteor.png).
- For an experiment, pause, save a slot, inspect the local food price, then choose **Nature → Drought**. Advance time and check prices, migration and approval. Reload the slot for comparison.
- Use the top-right activity icon for performance measurements. Settings includes graphics, audio, world rules and saving. In a benchmark use Settings to return to the menu.
- Save slots, the latest intervention snapshot and autosaves live in this browser's IndexedDB. Autosave runs every 30 seconds in play and when leaving the world. Export a JSON file before clearing site data or changing origin. Import from **Load World**. Optional elapsed-time catch-up on load is capped at ten simulated years. Keep backups of important worlds.

## The Awakening

The game is playable in 2D. See the [implementation checklist](DEVELOPMENT.md#the-awakening) for the scope of this update.

### Start a life

1. Open **Modes → Human**. Choose a settlement, scenario and appearance, or use **Possess** in an existing citizen’s inspector. For a first run, choose Middle class and switch the clock to **Real time** while exploring.
2. Tap nearby land, use the joystick or press WASD. Use **Run** to toggle running. **Jump** or Space hops two dry tiles in the last direction of travel. Use **Pack** or I for supplies, rest, transport and condition. Zoom with pinch or wheel.
3. At a town center, choose **Pack → Work → Carpenter → Apply**, then craft goods. Each shift uses municipal timber, adds goods and pays you from the treasury. **Buy** takes a meal from the market. **Eat** consumes it. Talk to people within a few tiles.
4. Open **Home**. Buy timber twice and stone once, or gather at forests and mineral deposits. Walk off the road to an unoccupied plot within 14 tiles of town. Claim it, then build the foundation, walls, door, windows and roof. Leave at least $4 for a bed. Stand next to the house, enter and furnish it. Rooms have three slots each. Use **Go outside** to walk again.
5. **Exit** restores autonomy. **Modes → Resume** returns to the most recently created living character. Save through **Pack → Quick save** or exit and use the world save menu. Returning to a save starts in God Mode. Inspect other residents through the history register.
6. In a powered town with internet, buy a smartphone at the market under **Pack → Phone**. Check contacts, property, notes and recent transactions, order food or take a screenshot.

[Character creator](docs/screenshots/creator.png) · [Human Mode](docs/screenshots/human.png) · [Furnished home](docs/screenshots/interior.png) · [Landscape](docs/screenshots/life-landscape.png)

### Change the world

- Paint **Creation → River** over a road between towns. Inspect the site and watch a crew travel, build and test the crossing. Construction needs a willing worker, town funds and material. A ferry may replace an expensive span. **Creation → Bridge** requests a crossing manually. In Human Mode stand at a bank and use **Pack → Bridge** or **Ferry**.
- **Real time** advances one second per elapsed second. The original **1×** still advances one day per wall second. The light cycle slider affects accelerated speeds. **Match local time** advances to the next occurrence of the device time once. Enable offline progress in Graphics for bounded catch-up, up to seven days in Real time.
- **Modes → Spectator** starts a camera tour. Tap to exit. **Modes → Universe** includes local intervention history, planetary populations, reality controls and timelines. Use **Duplicate & enter** to save the previous state as a checkpoint and name the live branch. Unused branches stay paused. Export each important outcome before retention removes older checkpoints.
- Advanced settlements can create a virtual world. **Universe → Hierarchy** shows the host laboratory and lets you enter or return. A funded lab needs AI, manufactured goods, grid power and an educated working scholar. Entered worlds use the same God and Human controls. Saving from inside includes the entire hierarchy.

## Living World controls

- **Inspect** a citizen. The filled bars rank the last utility calculation, with the winner highlighted. Scores are measured in utility points. Bar widths are relative to the highest score. Scroll for emotions, experiences, decisions, job knowledge and family links. A new citizen needs a turn before a score appears.
- Choose **Possess**. Use the stick or WASD, then try **Buy** near the town center, **Talk** near a neighbor, **Study** at a school or **Work** in your occupation. **Own** buys an available house for $15. **Drive** uses a vehicle on roads. The simulation keeps running. **Exit** releases control.
- Open the sparkle icon for the power wheel. Search for a power, pin it or adjust its settings. **Oasis** and **Winter** last until cleared. **Stasis** and **Haste** affect local individual turns. The compass opens a tappable atlas. The layers icon shows climate, wealth, traffic and other overlays.
- Open **History** for **The Genesis Times**, the encyclopedia and timelines. Tap reports to visit their locations. Checkpoints live in a separate local database. Make a checkpoint, change the world and save a second checkpoint. **Replay interval** follows the recorded steps, then checks the result and returns you to your live world. **Restore & branch** replaces the active world with a fork. Save the current outcome first.
- Settings includes **Quick save**, **Quick load**, **Notifications**, **Cinema**, **Screenshot**, **Solar system** and **Developer**. Tap the scene or press Escape to leave Cinema. The developer console accepts `check`, `paths`, `freight`, `events` and `person 1`. Graphics includes text size, left-handed controls, speech bubbles, battery saver and optional orientation lock.

To try a space program, create a **Futuristic** world with **Abundant** resources. Advance several years. Check laboratory and airport construction, steel, power, fuel, food and the agency's progress. Settlements can run short of supplies. Missions depend on those balances and available engineers.

### Saves and scale

The reader accepts versions 1–4. New saves use version 4. Export older worlds before updating if you want to keep a copy readable by 1.0. Exports contain one root world and its nested worlds. They exclude checkpoint history, app preferences and active possession. Automatic checkpoints run once per simulated year at accelerated speeds and every five simulated minutes in Real time. The checkpoint retention setting covers all worlds on this origin. Replay requires both ends of a recorded interval.

Up to 1,200 living people have individual records. Higher populations use additional age groups with food balances and demographic flows. Large maps, high speed and long family histories can be demanding. See [measured workloads](BENCHMARKS.md), [scope and gaps](DEVELOPMENT.md) and [next steps](ROADMAP.md).

[Mobile world](docs/screenshots/world-393.png) · [Live decisions](docs/screenshots/brain.png) · [Citizen mode](docs/screenshots/citizen.png) · [Newspaper](docs/screenshots/times.png) · [Solar system](docs/screenshots/solar.png) · [Advanced settlement](docs/screenshots/city.png)

## Check and deploy

```sh
npm run typecheck
npm test
npm run crossings
npm run realtime  # takes two minutes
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
npm run mortality
npm run human
npm run quality
npm run universe
npm run persistence
npm run worker
npm run memory
```

Set CHROMIUM to a custom browser executable if needed. The tests write screenshots to the ignored .artifacts directory. Browser checks use touch emulation and software WebGL where necessary.

Deploy **dist/** at the root of an HTTPS origin, or import the repository into Vercel with the included vercel.json. The production build generates a precaching service worker. Wait for the first online load and service worker installation before going offline. Development mode does not register the service worker. Install from Chrome's browser menu when available.

See [ARCHITECTURE.md](ARCHITECTURE.md) for engine details and [DEVELOPMENT.md](DEVELOPMENT.md) for test coverage and limitations.

## Art and licensing

The game uses original procedural pixel sprites, hand-authored title lettering, two title landscapes generated for this project with OpenAI image generation, and synthesized audio. Lucide provides interface icons. Fontsource packages provide Pixelify Sans, Silkscreen and Space Grotesk locally. The repository license is Apache 2.0. Third-party packages retain their respective licenses.
