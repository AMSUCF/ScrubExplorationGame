# Scrub Bot 3D

Drive a little robot through the sandy ridges, oak thickets and rosemary balds of Florida scrub. Start with the white plumes near the pod. Scan the grass, compare its seed heads with the field guide, then pull it and see which native plants you can free. Over time, a healthier habitat brings back gopher tortoises, Florida mice, Florida scrub-jays and eastern indigo snakes.

Three.js draws the preserve, pod interior, characters, field specimens and six close-up activities. Phaser runs the simulation, input and scene transitions. Progress and wildlife photos stay in your browser. The game compresses years into days and simplifies wildlife care and fire management for play.

## Play

[Play Scrub Bot 3D in your browser](https://anastasiasalter.net/ScrubExplorationGame/).

Take the [one-page wildflower guide](https://anastasiasalter.net/ScrubExplorationGame/Scrub-Bot-Wildflower-Guide.pdf) along for a scavenger hunt. Look for beggarticks near the pod, Florida greeneyes on sunny sand, Chapman’s goldenrod along the oaks and an occasional giant orchid. Check them off on the sheet as you explore. The four flowers are scenery and need no scanning or picking.

Follow a favorite stem [from bud to seed](https://anastasiasalter.net/ScrubExplorationGame/Scrub-Bot-From-Bud-to-Seed.pdf). Look beside the pod steps before you go inside. After each sleep, check the same spot for changes. A stem cycles through budding, blooming, fading and going to seed in seven game days. Neighboring stems start on different days. Real plants take longer.

Use the [Florida scrub plant calendar](https://anastasiasalter.net/ScrubExplorationGame/Scrub-Bot-Plant-Calendar.pdf) to compare four stages of each plant. In the **Field guide**, open a plant you’ve scanned and choose **Look in 3D**. Turn it, then tap a stage to see what changes. The jay reads one clue while you compare. Try **See myrtle oak** on the scrub oak page. The habitat edge page features sand pine, and the fire page features wiregrass. On devices using the illustrated view, choose **Watch it change**.

Take the [Cypress Pond discovery guide (PDF)](https://anastasiasalter.net/ScrubExplorationGame/Scrub-Bot-Cypress-Pond.pdf) onto the boardwalk, or use the [accessible HTML edition](https://anastasiasalter.net/ScrubExplorationGame/Scrub-Bot-Cypress-Pond.html) to enlarge the pictures and save your notes. Pick a post and return after a shower or a change of season. Look for cypress knees, pickerelweed and floating lily pads, then check the pod’s fire map. Which parts of the crossing can burn in the game?

Open a hosted build in a current browser, or open the self-contained **Scrub-Bot-3D.html** created with `npm run standalone`. The 3D view requires WebGL 2. Devices without it automatically get the illustrated overhead game. Add `?flat` to the URL to choose that version explicitly.

Before you press **Play**, try tapping Scrub Bot, the jay, the gopher tortoise and the butterfly. They each have a surprise. You can play with them without starting a game or changing your save.

Each new game opens with a Florida scrub-jay, an acorn and a call for help. Watch for the white plumes of cogongrass. You’ll see them again near the pod. Pause the story to read, use the gold arrow to move ahead, or choose **Skip**. Keyboard players can use **Space**, **Right Arrow** and **Esc**. Choose **Story** on the title screen to watch again without changing your save.

New players can choose **Show me around** for a guided first three days. Follow the tapping hand and highlighted buttons to restore the rosemary, care for seedlings and meet the neighbors. You can tuck away the coach, skip it, or resume it from **Menu**. Choose **I know the way** to explore with short hints instead.

- Tap or click the ground to drive. Hold and drag to steer. Keyboard players can use WASD or the arrow keys.
- Tap any plant, animal or object to approach and see its actions. In free play, the yellow **!** guides your first few discoveries. **E** or **Space** selects a nearby object, **1–9** picks an action, and **Esc** closes the tray.
- Outside in 3D, pinch to zoom and slide two fingers sideways to turn. The curved arrows turn the camera and the magnifier cycles between the normal, close and overhead views. You can also right-drag and scroll, or use **Q** and **R** to turn and **V** to change view.
- In 3D, roll right from the pod and tap the **Cypress Pond** sign beside the wildlife pad. Scrub Bot will drive onto the boardwalk. Try the same view during a shower, at dusk, and after the cypress trees turn copper. The [field photos](docs/FIELD_REFERENCES.md) show what inspired the sand, plants, and water.
- Choose **Scan** to add a page to the field guide (**G**). Choose **Guide page** beside a find to go straight to its entry. Use **My finds** to filter the guide. In the hosted game, scroll to **Field activities** for the Cypress Pond notebook and four printable guides. Open **Look in 3D** on a discovery or guide page, then drag to turn and tilt the model. Pinch or scroll to zoom, and slide two fingers or Shift-drag to pan. The center button resets the view. With the model focused you can use the arrows, **+**, **−** and **Home**. Use **See illustration** to return to the page.
- Spread two fingers on a guide page to enlarge the text. Pinch back to normal size before using the 3D camera or rotating a specimen.
- Choose **Listen** or the small speaker on a card to hear it again. Press **Stop** to keep reading at your own pace. The **Voices** switch under **Menu** works independently of music and sounds.
- The backpack shows what you’re carrying, how much of the habitat you’ve restored, the weather and your level. Its counter shows how full the litter bag is. Tap the leaf with a question mark to reopen a field hint.
- For a clear view, choose **Menu** and **Hide controls**, or press **H**. Tap the eye or press **H** again to bring the tools back. Choosing an action also brings them back.
- Tap **Today** to see three daily goals. Tap Scrub Bot to plant a seedling or head home. Use **Rest** in the pod to start a new day.

The game saves automatically in your browser using the original save format. Keep the same site and browser profile to continue an existing game. A downloaded copy has separate local storage. Browser support for saving on local files varies.

### The loop

1. **Arrival.** A pod drops into the neglected scrub and a small robot rolls out. The pod becomes its home.
2. **Explore.** Scan anything new (🔍) to fill the field guide. Pull, cut, and pick up invasive plants and trash.
3. **Rescue native plants** that invasives are choking. Each day you can **collect seeds** (🌰) and **snip a sprig** (💐) from each one.
4. **Hydroponics at home.** Open **Nursery** for large, labelled jars. Sow seeds and top up their water (💧) daily. After 2 watered nights, **pot up** (🪴) the seedling and plant it outside. Young plants gradually grow into their full canopy.
5. **Invasive animals.** **Crate** (📦) feral cats, tegus, and iguanas, and **jar** (🫙) brown anoles. Drop them at the **pad** (🚚). Cats get adopted, and postcards arrive.
6. **Wildlife returns** once its needs are met. Each species' population grows when the habitat supports it and dips (never below 1) when it doesn't. The wildlife monitor explains each need. Say hello to a native neighbor for a cute encounter and a small thank-you, once per species each day. Rescued plants attract passing butterflies.
7. **Seasons and weather.** Spring, summer, fall and winter last a week each. The morning card shows today's weather and tomorrow's forecast. Rain helps young plantings grow; storms bring lightning and blow in litter; breezes push fire and seeds; a rare frosty morning silvers the low plants until the sun melts it, leaves iguanas stiff and easy to catch, and browns the cogongrass; fall brings an acorn crop; hurricanes are rare but messy.
8. **Fire.** Every patch of ground remembers when it last burned. After about 20 days it's **ready**: a fire there clears thickets, wakes rosemary seeds, and makes palmettos bloom, and oaks resprout from their roots. Ground that burned less than 8 days ago is **recovering**: a fire there kills its sprouts. Past 40 days it's **overdue**: thickets creep in and the habitat suffers. The monitor's fire map shows it all. At level 4 the drip torch lets you light careful prescribed burns on calm days.
9. **The edges.** Every night something new arrives from outside: cogon, natal grass, pepper, air potato, anoles, roaming cats, storm litter. Pressure grows slowly over time. Healthy natives near the edge stop most seeds from taking root.
10. **Levels and goals.** Everything you do earns care points. Levels unlock new tools and activities: a wildlife camera (2), a rhizome probe (3), a drip torch (4) and a burrow scope (5), then lasting perks and, after that, a gift of parts every level. Three daily goals pay extra parts.
11. **Close-up activities.** The camera moves in for each job. Use touch, mouse or the keyboard. The game keeps your place in the preserve. Devices without WebGL 2 use the illustrated controls for the same tasks.

    | Activity | What you do |
    | --- | --- |
    | Vine care | Swipe across each gold mark, drag the three air potatoes (bulbils) into the satchel and pull down to loosen the vine. You can also Tab to a mark and press Enter. **Save & leave** remembers each cut and each bulbil. |
    | Hold the line | Spray flames and rake firebreaks on a close-up of the burning ground. |
    | Portrait | Drag or use the arrow keys to frame a native animal. Wait for sharp focus and a special pose to earn up to three stars. Your best 3D photo of each species goes on the corkboard. |
    | Roots and all | Trace cogon's hidden runners to every shoot so the patch never comes back. |
    | Burrow scope | Lower a light into a tortoise burrow and meet the gopher frog, scarab beetle and camel cricket. |
    | Sort it out | Drag each object from the rollers to its bin or tap the bin. Seal air potato bulbils so they can’t sprout. |

12. **Inside the pod:**

    | Item | What it's for |
    | --- | --- |
    | Wildlife monitor | Populations, trends, needs, and sightings |
    | Corkboard | First-sighting photos and postcards |
    | Vases | Arranging your sprigs |
    | Shelf | Figures of every species that has come home |
    | Workbench | Spending recycled ⚙️ parts on a bigger battery, more jars, more vases, a bigger water tank, and room expansions (unlocked by the tortoise and the scrub-jay) |

    The monitor also shows a fire-history map, each zone's time since fire, edge pressure, and your collection progress. The corkboard holds your portraits and burrow neighbors.

13. **End the day** by sleeping in the **charging cradle**. A labelled morning card shows the weather, what grew, who arrived, what the fire did, what blew in from the edge, and today's goals.

### Sound
Scrub Bot talks you through the tutorial, nursery, tools, daily goals and activities. The Florida scrub-jay reads each discovery, shares extra field guide facts and points out features when you choose **Look in 3D**. Unopened pages give clues. You can close a card at any time. Sorting, digging and fire care wait for your first move.

Scrub Bot and the jay use two English voices from [Pocket TTS](https://huggingface.co/kyutai/pocket-tts-without-voice-cloning) by Kyutai. Scrub Bot has a light electronic chorus. The game preloads the five opening lines and fetches the other recordings as needed. All 226 MP3s are included in the downloadable HTML. Captions stay available with sound off or if audio can’t load. See [voice credits and licenses](public/voices/CREDITS.txt).

- **Music:** a generative, Florida-afternoon soundtrack. Outdoors it's warm pentatonic guitar-like plucks over seventh chords; inside the pod it's a slower music-box theme; the intro has its own hopeful theme.
- **Ambience:** swelling cicadas, crickets that rise at dusk, wind, and passing cardinals, mourning doves, towhees and woodpeckers. Rain hisses, wind follows the weather, thunder rolls in after lightning, and fires roar and crackle as you get close. Inside the pod it's muffled, with bubbling hydroponic jars.
- **Robot:** wordless bleeps for each mood.
- **Animals:** a call for every animal (the scrub-jay's raspy *shreep*, a meow, tegu hiss, mouse squeaks…), played on sightings, scans, thought bubbles and captures.
- **Actions:** each one has its own sound.

The **Sound** button mutes all three channels and restores the individual choices when you unmute. Choosing **Listen** while voices are off turns them back on.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173 (also exposed on your LAN for phone testing)
npm test           # unit + full-playthrough tests for the game systems
npm run build      # typecheck + production build into dist/
npm run standalone # also creates dist/Scrub-Bot-3D.html with scripts, art and fonts embedded
npm run standalone:smoke # after standalone: offline launch, camera controls, specimens and saves
npm run smoke      # after build: Playwright drives the game in a phone viewport, screenshots → screenshots/
npm run field:smoke # after build: multi-touch driving, camera, guide, specimen controls and pod on a rotating phone
npm run profile    # after build: title requests, frame times and render work across five repeatable views
npm run profile -- --phone # repeat at 390 × 844 CSS pixels, DPR 2
npm run audio      # renders every sound offline, checks none is silent or clipping, writes WAV previews
npm run art:render # renders the loading scene, portraits, icons, robot frames and covers from Three.js
npm run art:build  # rebuilds the other PNGs from retained illustration and vector sources
npm run art:guide  # uses the rendered plant sheets and game calendar to print the three-page PDF
npm run art:check  # checks plant stages, brief coverage, 4× sizes, transparency, fonts, and splash
npm run art:smoke  # after build: illustrated fallback, Canvas rendering and responsive guide checks
npm run restoration:smoke # after build: touch vine care, pause/reload, keyboard care, nursery and monitor
npm run seasons:smoke     # after build: storms, lightning fire, fire line, portrait, dig, burrow scope, sorting, goals, morning card, fire map; phone, small phone and landscape
npm run reading:smoke     # after build: on-demand voice playback, mute, interrupted pages, goals and target selection
FLAT=1 npm run restoration:smoke # run the same gestures on the illustrated version
FLAT=1 npm run seasons:smoke
npm run mission:smoke     # after build: loading, character portraits, story controls, replay and saved progress
npm run tutorial:smoke    # after build: plays the whole tutorial with real taps on a phone, then desktop, landscape and small-phone layouts, tuck/skip/resume, reload and Start fresh
npm run readability:smoke # after build: measures every visible text on 18 screens at 8 window sizes (320px phone to 1920px desktop); --report prints every size
```

The browser checks require Playwright and Chromium. When using a managed browser that blocks local file URLs, run `NO_FILE_URLS=1 npm run standalone:smoke` to test the exported HTML from memory in an offline tab. Run `npm run build` again after the standalone export to restore the split bundles used by the website.

Add `?debug` to inspect `window.__game`, `window.__stage()` and `window.__systems` in the console. The stage is undefined in the illustrated view.

### Performance checks

Compare profiles on the same device with the same driver and viewport. The profiler samples actual submissions to Three.js after moving the camera. Counts include shadow and water passes. A software WebGL driver can help compare geometry and startup costs, but its frame times do not predict speed on a physical phone. On a phone, [open the game with `?fps`](https://anastasiasalter.net/ScrubExplorationGame/?fps) and tap the backpack to see the current 3D submission rate and render resolution. This readout stays local. With `?debug`, the console also exposes `__stage().frames.fps` and `__stage().frames.scale` while driving.

The 3D game skips the illustrated sprite pack at startup and keeps its input canvas at one pixel per CSS pixel. The title targets 30 fps at rest and the field targets 60. Under sustained load the renderer steps down the 3D buffer resolution, then restores it gradually when frame times improve. Touch coordinates and text stay at the same size. Simulation uses bounded steps to keep driving responsive on slow frames.

### Recording new lines

Edit the captions in `src/systems/mission.ts`, `src/data/lines.ts` or `src/data/species.ts`. Run `node --experimental-strip-types scripts/dialogue.mjs` to list the clip IDs, speakers and scripts. The game plays prerecorded audio, so these optional tools are only needed to make new recordings.

With Node 22.18+, Python 3.12 in a virtual environment, and FFmpeg with libmp3lame on your path, you can render a few takes to a separate folder.

```bash
python -m pip install pocket-tts==4.0.1
python scripts/render-voices.py --output takes acorn nest waterFirst
```

The first run downloads English weights and voice presets. Use `--seed 128` to try a different take. Omit `--output` to write the selected lines directly to `public/voices/` or use `all` in place of the IDs to regenerate the full set. Check pronunciations and run `npm run audio` to catch missing clips, clipping or lines that run past a scene.

## Deploy

`.github/workflows/deploy.yml` tests and builds pushes to `main` and `claude/**`. The `github-pages` environment currently allows **`claude/jolly-johnson-1fqqhh`** to publish the [live game](https://anastasiasalter.net/ScrubExplorationGame/). Merge changes into that branch to release them. A successful build on `main` alone leaves the live game unchanged.

To check the publishing configuration, see **Settings → Pages → Source** for the GitHub Actions source and **Settings → Environments → github-pages** for the allowed branches.

If the live page is blank and the console shows a 404 for `/src/main.ts`, check whether Pages is serving the unbuilt source. Set the source to **GitHub Actions** to serve the built files in `dist/`.

## Project layout

| Path | What lives there |
| --- | --- |
| `src/data/` | Species facts and stats, the map/zones, the home layouts, the action icons, and the colour palette. This is the content to edit. |
| `src/systems/` | Pure game logic with no Phaser dependency: state, actions, battery, nursery, habitat, populations, home upgrades, pathfinding, calendar, weather, fire, edge arrivals, levels and goals, the tutorial's steps (`tutorial.ts`), night tick, and saving (with migration). `minigames/` holds the rules of each close-up activity. Fully unit-tested. |
| `src/art/` | Texture assembly, fallback art, feathered habitat surfaces and the delivered-asset catalog. `effects.ts` draws the placeholders for weather, fire, new litter, burrow neighbors, backdrops and pictograms. `src/data/visuals.ts` defines ecological world proportions, tree growth, and vine attachment. |
| `src/three/` | Three.js renderer and cameras, terrain and weather, animated robot and wildlife, plant models, pod and field guide viewer. |
| `src/three/activities/` | Close-up cameras, models, lighting and animation on the shared renderer. The scenes read the same gesture coordinates and simulation state as the accessible controls. |
| `src/scenes/` | Phaser scenes: `Boot`, `Intro` (the opening story), `World` (the scrub), and `Home` (the pod interior). Both play scenes extend `PlayScene` (tap-to-go, radial menus, mini-games, feedback, and the tutorial's hand, drawn by `tutorialPointer.ts`). `world/` holds the weather and fire effects. |
| `src/entities/` | The robot (path following, antennas, emotes) and critter wander AI. |
| `src/ui/` | Labelled action tray, HUD, the tutorial coach (`coach.ts`) and begin card, touch/keyboard vine-care encounter, nursery dashboard, guide, morning summary, wildlife monitor, level-up card, and `minigames/` (fire line, portrait, rhizome dig, burrow scope, sorting). |
| `src/systems/mission.ts`, `src/data/lines.ts`, `src/data/species.ts` | Captions for `public/voices/`. Update the matching recording when changing spoken text. Each discovery reads the name, first fact and action. Each extended reading uses the remaining facts. |
| `src/audio/` | Web Audio synth, sound effects, robot and animal voices, the generative music and the ambience. |
| `public/art/` | Drop-in folder for finished illustrations (listed in `manifest.json`); each replaces the placeholder with the same key. |
| `docs/DESIGN.md` | The game design doc. |
| [Plant calendar and botanical sources](docs/PLANT_CYCLES.md) | Field marks, seasonal timing, seedling growth, and fire responses in the 3D and illustrated views. |
| `docs/ART_ASSET_BRIEF.md` | The illustration brief: style guide, every asset with sizes and anchors, and the field marks for each species. |
| `docs/ART_ASSET_BRIEF_2.md`, `docs/art-requests.json` | The delivered seasons, weather, fire and mini-game art specifications, with one prompt per asset. |
