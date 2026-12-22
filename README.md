# PROJECT GENESIS 4.0 · Reality Engine

*Create the laws. Let reality unfold.*

A single-player local sandbox for modern browsers. This is a playable review build. The [4.0 checklist](GENESIS_4_CHECKLIST.md) separates the implemented simulation from the open work in all 17 requested areas.

[Vemi in year 10,001](docs/screenshots/civic-vemi.png) · [Carpentry shift](docs/screenshots/civic-work.png) · [Town records](docs/screenshots/civic-election.png)

To reproduce this visit, choose **THE BEGINNING**, seed `Delta`, small map, **Balanced** difficulty, a population limit of 100 and 10,000 years of history. You can also import the paused **GENESIS-Vemi-10000.json** through **Load World**. Set **Real time**, then search for Kai Shore (ID 12418) under **History → Individual records**. Choose **Possess** and **Pack → To center**. Apply for the carpenter job, craft goods, buy a meal and eat. The public terminal at the center can retrieve the local history.

## Try a world without institutions

1. Choose **Create World → Origins → THE BEGINNING**. Enter seed `Atlas`, keep the small map and choose **Relaxed** and a population cap of **160**. The cap limits growth. Every run starts with 100 people.
2. Start now or simulate 100, 1,000 or 10,000 years before playing. The worker progresses through actual turns. **Enter now** stops early. Long runs can take several minutes, especially on a phone. Keep the tab visible. The game pauses at the end of the run.
3. Open **History → Individual records**, search by name and choose a living person. **Possess** puts you in their life even at the population cap. Open **Pack** to switch cameras. Drag the street scene to turn. Use the stick or WASD to move. Select **Top-down** or press Escape to return.
4. Inspect the local civilization. Select **Modes → Universe → Why did this happen?** to follow recorded events or **Planetary view** to rotate the globe and visit another region. A region can lose all its residents.
5. Once a town has computers, a market and a powered internet exchange, use **Pack → To center**. After arriving, select **Pack → Phone → Public terminal**. Type `READ people`, `SHOW` and `HISTORY` on separate lines and choose **Run**. You can also use a smartphone or powered home computer. Publishing, courses and history need a live exchange.
6. To replay the earlier PR #6 visit in **GENESIS-Connected-Atlas.json**, use **Load World** to import the file. Set **Real time**, search for **19915** under **History → Individual records** and possess Cai Reed. Walk to the center of Piro, apply as a carpenter under **Pack → Work** and choose **Craft goods**. Close the panel, buy a meal and eat it. This file is a development snapshot. Fresh runs may produce different residents and outcomes. The automated visit selects an eligible resident from the imported data.

[Year 10001 in Piro](docs/screenshots/connected-reality-ten-millennia.png) · [Cai’s paid shift](docs/screenshots/connected-reality-occupation.png) · [Town records](docs/screenshots/connected-reality-public-terminal.png)

[Early development](docs/screenshots/reality-beginning.png) · [Planet](docs/screenshots/connected-reality-orbit.png) · [Causal history](docs/screenshots/reality-record.png) · [Third person](docs/screenshots/connected-reality-street.png) · [First person](docs/screenshots/connected-reality-eye.png) · [Field OS](docs/screenshots/reality-desktop.png)

## Civic life in 4.0

- **The Beginning** places 100 people around two areas. Who can see and reach whom determines which people pool supplies. A lone person can remain isolated. Existing saves keep their communities. Starting again from an old seed can give different results.
- In Human Mode, use **Pack → Town · public buildings** to walk to a facility. Reopen Town when you arrive and choose **Enter**. Tap a tile to walk inside or choose the service to approach the counter. In your own home, **Home → Edit partitions** costs one timber per new wall.
- Use the **Feeder load** overlay to investigate an outage. A road cut, overloaded line, lack of fuel or neglected repairs can interrupt services. A working hospital charges $3 and needs both electricity and water.
- With a transit hub in town, visit a market or the hub on foot. A used vehicle keeps its condition and build quality. Driving wears it down. Service restores up to 60 points for $2 and a manufactured part.
- Field OS has three collapsible windows. Save a file called `census` containing `READ people` and `SHOW` on separate lines. Send `RUN census` in the terminal. At a working exchange, `HOST census` installs a reporting server for $4, two goods and one steel. Use `STATUS`, `FIND census` and `STOP` to manage it. Each report draws 0.5 power. Only simulated data is accessible.
- Open **Settings → Solar system → Explore** to inspect a surface. With an active outpost, direct a crew to a deposit or a local settlement. A research pact needs first contact, positive relations and food. Ore goes home with a travel delay and uses a vehicle and fuel.

[Hospital](docs/screenshots/civic-clinic.png) · [Planetary expedition](docs/screenshots/civic-expedition.png) · [Terminal](docs/screenshots/civic-terminal.png)

## What to look for

- **Human Mode** loads nearby streets as 3D geometry on supported browsers. Your worker-controlled position, needs and inventory stay shared across cameras. If WebGL cannot start the 3D view, a lightweight perspective camera remains available.
- In an owned home, tap the floor to walk, then select a furnishing and a new position. Doorways and appliances must stay accessible. Follow a road back to a working power plant or waterworks if an appliance stops working.
- Tap the world name to inspect currency including reserves, species ancestry and town ledgers. Each town keeps 32 recent transfers and charts for the last 48 monthly samples. The cause inspector follows multiple contributors when known.
- Scouts can recruit households to found another settlement. Existing allies can organize famine relief. Connected exchanges can relay published reports. In advanced worlds, a staffed observatory can discover Lumen. These events depend on the world's conditions.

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

The game supports a 2D map and local 3D street views. See the [implementation checklist](DEVELOPMENT.md#the-awakening) for the scope of this update.

### Start a life

1. Open **Modes → Human**. Choose a settlement, scenario and appearance, or use **Possess** in an existing citizen’s inspector. For a first run, choose Middle class and switch the clock to **Real time** while exploring.
2. Tap nearby land, use the joystick or press WASD. Use **Run** to toggle running. **Jump** or Space hops two dry tiles in the last direction of travel. Use **Pack** or I for supplies, rest, transport and condition. Zoom with pinch or wheel.
3. At a town center, choose **Pack → Work → Carpenter → Apply**, then craft goods. Each shift uses municipal timber, adds goods and pays you from the treasury. **Buy** takes a meal from the market. **Eat** consumes it. Talk to people within a few tiles.
4. Open **Home**. Buy timber twice and stone once, or gather at forests and mineral deposits. Walk off the road to an unoccupied plot within 14 tiles of town. Claim it, then build the foundation, walls, door, windows and roof. Leave at least $4 for a bed. Stand next to the house, enter and furnish it. Rooms have three slots each. Use **Go outside** to walk again.
5. **Exit** restores autonomy. **Modes → Resume** returns to the most recently created living character. Save through **Pack → Quick save** or exit and use the world save menu. Returning to a save starts in God Mode. Inspect other residents through the history register.
6. In a powered town with internet, buy a smartphone at the market under **Pack → Phone**. Check contacts, property, notes and recent transactions, order food or take a screenshot.

[Character creator](docs/screenshots/creator.png) · [Human Mode](docs/screenshots/human.png) · [Furnished home](docs/screenshots/connected-interior.png) · [Landscape](docs/screenshots/life-landscape.png)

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

Large local slots share compressed biography pages with their own previous generation. Export JSON separately to protect against browser data loss. The reader accepts versions 1–5. New saves use version 4 for small archives and version 5 for compressed biography pages. Keep a separate 3.0 backup before updating. Export older worlds before updating if you want to keep a copy readable by 1.0. Exports contain one root world and its nested worlds. They exclude checkpoint history, app preferences and active possession. Automatic checkpoints run once per simulated year at accelerated speeds and every five simulated minutes in Real time. The checkpoint retention setting covers all worlds on this origin. Secure browsers with Web Crypto can share immutable biography pages between checkpoints. Exported JSON files remain self-contained. Replay requires both ends of a recorded interval.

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
# Optional long test, with an unused filename for the output
npm run origins -- Delta 10000 100 1 Delta.json
npm run build
npm run preview
```

With the preview running on port 4173, use a second terminal for the Chromium checks.

```sh
# Install the browser if local Chromium is unavailable
npx playwright install chromium
npm run browser
npm run reality
npm run digital
# With the optional Delta export generated above
ATLAS=Delta.json node tests/visit.mjs
npm run mortality
npm run human
npm run quality
npm run universe
npm run persistence
npm run checkpoints
npm run civic
npm run worker
npm run memory
```

Set CHROMIUM to a custom browser executable if needed. The tests write screenshots to the ignored .artifacts directory. Browser checks use touch emulation and software WebGL where necessary.

Deploy **dist/** at the root of an HTTPS origin, or import the repository into Vercel with the included vercel.json. The production build generates a precaching service worker. Wait for the first online load and service worker installation before going offline. Development mode does not register the service worker. Install from Chrome's browser menu when available.

See [ARCHITECTURE.md](ARCHITECTURE.md) for engine details and [DEVELOPMENT.md](DEVELOPMENT.md) for test coverage and limitations.

## Art and licensing

The game uses original procedural pixel sprites, hand-authored title lettering, two title landscapes generated for this project with OpenAI image generation, and synthesized audio. PixiJS renders the map and Three.js renders the optional 3D views using original procedural geometry. Lucide provides interface icons. Fontsource packages provide Pixelify Sans, Silkscreen and Space Grotesk locally. The repository license is Apache 2.0. Third-party packages retain their respective licenses.
