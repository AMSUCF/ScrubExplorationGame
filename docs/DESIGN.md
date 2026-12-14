# Scrub Bot 3D — Game Design

## Pitch
A small, round robot drops by pod into a neglected patch of Florida scrub to be its new caretaker. Through curiosity, expressive reactions, and short readable tool labels, the robot works out what doesn't belong, grows back what does, and turns its landed pod into a cozy home full of seedlings, sprigs and keepsakes. Meanwhile, the wildlife slowly comes back. Seasons turn, summer storms spark fires that may renew the scrub or need holding back, and the world beyond the edge keeps sending new seeds, pets and litter: caring for a wild place is never finished. The game is cozy, has no failure state, and is suitable for all ages.

## Pillars
- **Show, then explain just enough.** Pictures, icons, animation and the robot's reactions carry the mood. Short text explains tools, costs, plant care and habitat needs; the field guide keeps written natural-history facts.
- **Learning through doing.** The first time you meet anything, you scan it, and the field guide fills in.
- **Ecology as mechanics.** Wildlife arrives, grows and dips according to real relationships: tortoises need open, unfenced sand; mice live in tortoise burrows; jays need low oaks and no cats; indigo snakes need burrows and no tegus.
- **Gentle stewardship.** Invasive animals are crated and relocated, never harmed. Cats get adopted.
- **A home that grows with you.** In the spirit of Wall-E's collection and Animal Crossing's house, the pod fills up with things you've grown and found, and it expands as the scrub recovers.
- **Fire is part of the scrub.** Fire renews overdue scrub and harms ground that burned only days ago. The player reads each area's burn history to decide whether to contain a fire or let it burn.
- **Never quite done.** Seasons repeat, fuel builds back up, and invaders keep arriving from the edges. There is always a next small job, and always a next level.

## Moving the original game into 3D

The overhead game made it easy to see several tasks at once. A low camera brings a player close enough to notice seed heads, a jay’s throat or a climbing stem, but it can put a whole oak between the camera and the robot. The normal play view looks down at the clearing. The closer view puts the horizon in sight, and the overhead view helps with planning. Obstructing foliage becomes translucent. A generous selection area around thin stems and small animals makes them easier to tap.

The first outing starts with a visible difference between two grasses. The player can turn a specimen, compare white cogon plumes with pink natal grass, clear both clumps by the pod and uncover the rosemary. Next the marker points to an air potato vine. Players can leave this sequence at any time. The guide keeps the paintings and short natural-history entries. Each of the 16 plants and animals that live above ground in the simulation has a matching 3D study model and an identifying feature to find.

The illustrated close-ups keep the same large touch targets and keyboard alternatives as the original. The restoration rules, nursery, population needs, day cycle, synthesized sound and save format are shared across both views. The days and seasons run on a game clock. Fire and wildlife decisions in the game are simplified for play.

## Look

- Scrub Bot has a cream shell, mint body, glossy eyes, peach-tipped antennas and little treads. The same model appears on the title screen, in the scrub and inside the pod.
- The pod has a rounded roof, an arched doorway and portholes. Greenhouse domes appear as the room expands. Seedlings, sprigs, photos and returning species change the room.
- The sandy slopes use the painted quartz texture. Look for open white sand with lichen on the rosemary bald, deeper litter in the oak scrub, and saw palmetto fans at the edges of clearings.
- The title shows a possible future for the habitat. Players bring the native animals back through their care for the scrub.

## Controls

- Tap the ground to follow a path. Hold and drag to steer. WASD and the arrow keys move relative to the current view.
- Tap an object or press E or Space nearby to see actions and costs. Select by tapping or using 1–9. Press Esc to close.
- Tap the robot to plant a seedling or head home. Open the field guide with G.
- Outdoors, tap the camera buttons or use Q, R and V to turn and cycle camera distances. Right-drag to orbit and scroll to zoom.

## Core loop (one day = one battery)
Wake in the cradle → read the morning card (weather, forecast, arrivals, fire report, today's three goals) → tend hydroponics → head out → scan, clear, rescue, collect seeds and sprigs, crate invaders, decide about fires, play the close-up activities → recycle (or sort) and drop off → come home, arrange vases, check the monitor and spend parts → sleep.

Over weeks: seasons cycle (spring, summer, fall, winter), each zone's fuel builds back up after a fire, overdue scrub closes in with thickets, edge pressure slowly rises, and stewardship levels unlock new tools.

## Systems

| System | Rules (tuning in `src/config.ts`, `src/systems/home.ts`, `src/systems/population.ts`) |
| --- | --- |
| Battery | Starts at 100. Actions cost 1–5 and driving drains slowly. At 0 the robot crawls. |
| Scanning | The first interaction with any unscanned species is a Scan (🔍, 1 🔋). |
| Invasive plants | Cogon (pull; **spreads nightly**, up to 4 new patches), Brazilian pepper (cut ×3 with visible work, blocks movement), air potato (safe snips → bag 3 bulbils → unwind; 4 energy at completion), natal grass (pull). |
| Hazards | Tires and bottles go in the bag (6 slots). Fences (×2) block movement and keep tortoises out. Overgrown thickets (trim ×2) stand in for missing fire. |
| Native plants | *Choked* while any invasive is within 2 tiles. Once freed, each gives seeds (🌰) and a sprig (💐) once per day. |
| Hydroponics | Starts with 4 jars. Sow (pick the species) → top up water daily → 2 watered nights → pot up a seedling. |
| Planting | From the robot's own menu, on the empty tile ahead (not at base). Planted natives boost zone health. |
| Invasive animals | Cats, tegus and iguanas go in the crate (one at a time; it slows you down). Brown anoles go in the jar (5 slots). Drop them at the pad for overnight pickup, and postcards arrive. |
| Zone health | `good / (good + bad)`. Natives, burrows and wildlife count as good. Invasives, hazards and invasive animals count as bad. |
| Populations | See **Wildlife** below. |
| Sightings | Driving near a native animal logs one sighting per species per day. The first ever sighting pins a photo to the corkboard. |
| Home upgrades (workbench) | 🔋 +25 battery (4 ⚙️, ×3); 🌱 +2 jars (3 ⚙️); 🏺 +1 vase (2 ⚙️); 🏡 room expansion (6 ⚙️); 🪣 +2 water tank (3 ⚙️, ×3). Expansion 1 needs the tortoise and expansion 2 needs the scrub-jay. Jars and vases are capped by room size. |
| Night | Pad pickups → hydroponics → remaining fires burn out → wildlife responds to the evening's scrub (burrows, populations) → rain soaks young plantings → day advances → seedbank sprouts (rosemary after fire, stubborn roots) → cogon spreads → arrivals from the edge → overgrowth in overdue scrub → new weather → recharge → three new goals → save. |
| Seasons | 7 days each: spring (dry, fires run), summer (wet season: storms and lightning, faster cogon), fall (acorn crop: oaks give +2 seeds; rare hurricanes), winter (calm burn weather, rare frosty mornings). Years repeat forever. |
| Weather | Rolled from the save's seed per day, so it is stable and forecastable. Clear, breezy (wind pushes fire and seeds), hot and dry (+30% driving drain, fierce fire), rain (damps fire; young plantings grow a day faster), thunderstorm (2–3 lightning strikes; litter blows in), hurricane (lots of litter and seeds), fog (spot wildlife from farther), frosty morning (a rare, calm cold snap: frost on low plants and lichens melts by mid-morning; iguanas go stiff: capture costs 2; cogongrass stays frost-browned until spring). |
| Fire | Every tile remembers the day it last burned. Fuel builds back over ~24 days; bare-sand gaps and recently burned ground act as firebreaks. A flame catches neighbors based on fuel × weather × wind. Ground burned 20+ days ago is renewed (thickets clear, invasives burn but may resprout from roots, oaks/hickories/palmettos resprout, palmettos bloom with double berries, rosemary dies but reseeds). Ground burned under 8 days ago is harmed: its young plants are lost. Burrows shelter wildlife. Overdue ground (40+ days) counts against zone health and grows new thickets. |
| Containment | Tap a flame: **Contain the fire** (the fire-line close-up, using the water tank and raked firebreaks), **Let it burn**, or read the guide. The tank holds 6 (+3 at level 6 and 10, +2 per workbench upgrade) and refills overnight. |
| Prescribed burns | With the drip torch (level 4): only on ground ready for fire and on calm days (clear, fog or cold). |
| The edges | Each night, 0.8 + 0.04×day newcomers (max 3.5, plus storms) try to settle near the map edge: cogon, natal grass, pepper and air potato by zone; anoles, cats, tegus and iguanas now and then; litter after storms. Healthy natives within 2 tiles stop 65% of plant arrivals. Soft caps keep a neglected scrub bounded. |
| Levels | Care points for everything: clearing, rescues, planting, captures, scans, mini-game stars, renewal by fire, wildlife growth (+5) and arrivals (+25), and goals (+10 each, +15 for all three). Level 2 camera, 3 rhizome probe, 4 drip torch, 5 burrow scope, 6–10 perks (tank, seed pouch, battery, sharp eyes, rain barrel), then +3 parts every level forever. |
| Goals | Three small goals each morning, chosen from what is relevant today (clear, litter, capture, seeds, water, sow, plant, greet, portrait, dig, scope, sort, thicket, prescribed burn). Each pays 1–3 parts; finishing all three pays 2 more. |

### Wildlife
| Species | Arrives when | Grows toward | Thought-bubble worries |
| --- | --- | --- | --- |
| Gopher tortoise | Sand Scrub ≥ 65% and no fences there | Up to 6, rising with Sand Scrub health | Fence, the worst problem in the Sand Scrub, tegus |
| Florida mouse | A night after the first burrow | 2 per burrow | Burrows, cats |
| Eastern indigo snake | 2+ burrows and no tegus | 1 per 2 burrows | Burrows, tegus |
| Florida scrub-jay | Oak Scrub ≥ 60%, 6+ healthy oaks (so you must plant some), no thickets in the Oak Scrub, no cats | 1 family per 3 oaks | The worst problem in the Oak Scrub, oaks, thickets, cats |

Each night, a species' population grows by 1 if all its needs are met and it's below what the habitat can support. It drops by 1 if any need is unmet, but never below 1. Recently burned, open ground raises capacity: tortoises (Sand Scrub) and scrub-jays (Oak Scrub) can each support one more when 20% of their zone burned in the last 20 days. The wildlife monitor graphs populations over time and pictures each species' unmet needs. Before a species arrives, the monitor and the guide show its arrival needs as hints. The scrub counts as restored when all four species are home; play continues afterward, with new arrivals from the edges, overdue scrub and fire seasons to manage.

## Mini-games
Close-up activities share one layout (play area plus notebook), work with touch, mouse and keyboard, and can be left at any time.

| Activity | Where | How it plays | Outcome |
| --- | --- | --- | --- |
| Vine care | Air potato on a native | Safe snips, drag 3 bulbils to the bag, pull downward | Frees the host; +1 part if no branch was brushed |
| Hold the line | Tap a flame → Contain | A 9×9 close-up of the real ground: fire begins spreading after the first spray or rake. Tap flames to spray (water tank), tap dry ground to rake firebreaks (1 energy each) | Stars for protecting natives; the world keeps whatever happened |
| Portrait | Native animal (camera, level 2) | Drag the viewfinder to frame the animal, wait for the lens to focus, catch a signature pose (tortoise munching, mouse sitting up, jay on sentinel watch, indigo raising its head). 3 shots | Best stars per species on the corkboard; first 3-star portrait: +2 parts |
| Roots and all | Cogon (rhizome probe, level 3) | Trace every pale runner outward from the clump to each green shoot within 50 s; runners only count when connected to the clump | Complete: the clump and joined cogon (up to 7) lifted with no resprouting. Partial: clump lifted, runners may resprout |
| Burrow scope | Burrow (level 5, once a day each) | Lower a light down the tunnel; tap neighbors in the light before shy ones scoot deeper | Gopher frog, scarab beetle and camel cricket join the guide (+1 part each) |
| Sort it out | Recycler, 2+ items | Items ride a belt; drag or tap each into glass, metal, plastic, rubber or the sealed bag (bulbils and foil balloons) | All items recycle; +1 part per 2 sorted right, +1 for a perfect sort |

## Home (pod interior)
| Level | Room | Max jars / vases | Unlocked by |
| --- | --- | --- | --- |
| 0 | 12×8 | 6 / 2 | — |
| 1 | 15×9, with a window | 8 / 3 | Tortoise |
| 2 | 18×10 | 10 / 4 | Scrub-jay |

The room holds:
- **Charging cradle** for sleeping.
- **Wildlife monitor**: a green-screen display of populations, trends, needs, sightings, zone health and totals.
- **Corkboard**: photos and postcards, also pinned in miniature on the board itself.
- **Collection shelf**: little figures of every species that has come home.
- **Vases** of arranged sprigs (3 each).
- **Workbench** for upgrades.
- **Door** back outside.

## Opening and weather

A Florida scrub-jay spots a little oak where it buried lunch. Cogongrass is taking over the clearing, so the jay calls for a spare beak. Scrub Bot lands and offers two hands. The jay points out where its family once nested. Scrub Bot wants to meet them. When the scrub-jays return during play, the jay invites the player to meet its family and bring acorns.

The five scenes take just under 29 seconds. Captions, sound cues and both renderers follow the same clock. Players can pause, advance one scene at a time or skip to the first day. Reduced motion holds a still for each line. Choosing **Story** at the title plays the opening and returns to the title without touching the save.

Wind bends the vegetation and carries smoke. Rain leaves puddles. Storms darken the sky, and fog shortens the view. Frost silvers low plants and melts as the day warms. Dusk changes the light as the battery drains. A small flame points to a fire beyond the camera. Scorched ground fades over time and recovering plants resprout.

## Tutorial (optional)
Every new game, whether from the title or ⏸ → Start fresh, asks **How would you like to begin?**
- **Show me around**: the guided tutorial below.
- **I know the way**: straight in, with the original gentle hints line and the first-day pointer. Back returns to the title (or the game) without starting anything.

The tutorial follows the first rescue by the pod and teaches the daily rhythm over the first three days. Players can explore between steps.
- **The coach card** sits under the HUD: the robot, the chapter, the step (`3/20`), a short goal and one or two sentences of how. Each finished step gets a quick cheer and chime. It can be tucked into a slim pill (⌃), skipped (two taps), and turned back on from ⏸ → Tutorial. It steps back behind cards and close-ups, keeping its space so nothing jumps.
- **Pointing**: a tapping hand with ripples sits on the next thing to tap. Off screen, or under the HUD, a badge at the view's edge points the way. The button to press glows gold with a tapping finger: HUD buttons, the pod's navigation, the jar's button in the nursery, and the action tray's button.
- **Progress**: steps finish on what the player has actually done, judged from the game state or from moments the scenes report. They can be done in any order, and a step that is already done is passed at once. Nothing is locked, so free play always works.
- **Adapting**: the coach sends the robot outdoors or home first when a step happens elsewhere, counts down the invaders left, asks to empty a full bag before the vine, names the nearest invasive animal, points at open sand beyond the clearing for planting, warns about low energy, and waits while a fire burns.
- **Calm days**: a tutorial game picks its seed so that days 2 and 3 are clear, breezy, rainy or foggy, never stormy or hot. (Day 1 is always clear.)
- **The end**: the last card thanks the player with 3 parts for the workshop. The tutorial's progress is part of the save, so Continue picks it up mid-way.

| Chapter | Steps |
| --- | --- |
| First steps (day 1) | Roll around · Scan the white-plumed cogon · Pull every invader crowding the first rosemary |
| Rescue and gather | Collect the rosemary's seeds · Pick up the bottle · Free the vine-covered oak (vine care) · Recycle the bag |
| Home sweet pod | Go inside · Sow a seed and water it · Open the wildlife monitor · Sleep |
| A new morning (day 2) | Open Today's goals · Water again · Capture an invasive animal · Drop it at the pad · Open the field guide · Sleep again |
| Grow it back (day 3) | Pot up the seedling · Plant it on open sand · "The scrub is yours" |

## Sound
- **Web Audio** mixes the spoken story and field guidance with synthesized music, ambience and effects. Music and ambient sounds soften during speech.
  - Audio starts on the first tap (a browser requirement) and pauses when the tab is hidden.
  - The game remembers the player's music and effects settings.
- **Music:** generative.
  - Each theme is a chord loop with an improvised pentatonic melody that breathes every fourth bar.
  - `scrub`: D major, guitar-like plucks, a soft shaker, little bird-like grace notes.
  - `home`: F major, music box.
  - `intro`: spacious and hopeful.
  - Themes crossfade between scenes, and the music rests at night with a lullaby.
- **Ambience:**
  - Outdoors: cicada swells (fading as the battery runs down), crickets (rising at dusk), wind, and occasional cardinals, mourning doves, eastern towhees and woodpeckers.
  - Indoors: muffled, with bubbling jars.
- **Voices:**
  - Five recordings follow the opening captions. Only the speaker’s beak or smile moves with the syllables. Scrub Bot nods while the jay talks about the nest. Reduced motion keeps the stills and plays the same dialogue. Advancing stops the current voice, and the game can still play with captions if a clip is unavailable.
  - Scrub Bot reads the coach card, daily goals and activity directions. The jay reads discoveries, extra facts and the 3D field marks. Use the speaker to stop or replay a reading. A new page replaces any unfinished line. The Voices switch in Pause is separate from music and effects.
  - The first sorting item waits for a bin, digging starts on the first trace and fire spread in the close-up starts on the first successful move. Players can listen at their own pace. Selecting an animal pauses its wandering while the tray is open. It can still flee a fire.
  - The robot bleeps by mood: happy, love, sad, surprise, proud, question, curious, yawn, wake.
  - Each animal has a stylized call. Calls are panned and attenuated by distance, and play on sightings, thought bubbles, scans, greetings and captures.
  - Invasive critters occasionally make themselves heard from the brush.
- **Weather and fire:** rain hiss, wind that follows the day's wind speed, insects that hush in rain and cold, thunder delayed and panned by distance, and a fire roar with crackles that grows as the robot gets close.
- **Effects:** every action has its own sound, as do rescues, gains, photos, discoveries, the morning card, upgrades and room expansions, spraying, raking, igniting, the camera shutter, digging, sorting, goals and level-ups (and the gopher frog's snore). The robot's motor hum follows its speed.
- `npm run audio` renders everything offline in a real browser to check levels and write WAV previews.

## Tech
- Three.js renders the 3D views. Phaser 3 manages input, physics and scene changes. Both use TypeScript and Vite.
- Game logic is pure TS in `src/systems` and unit-tested, including a scripted full playthrough.
- The HUD, radial menu and cards are DOM, so they stay crisp and accessible (aria labels on icon buttons).
- Each tile maps to one 3D unit. The game’s x and y coordinates map to x and z in Three.js. Height comes from the terrain. Objects share IDs with their counterparts in the simulation, and taps are projected through the active camera.
- Three.js combines colored geometry for each moving part and culls distant landscape patches. Devices reporting 4 GB or less and software renderers get lighter vegetation and contact shadows. Browsers without WebGL 2 use the illustrated game.
- The downloadable HTML embeds art, fonts and scripts. It plays without a network connection.
- Saves go to localStorage and are versioned with migrations (v1 → v2 adds the home, populations and collections; v2 → v3 adds weather, per-tile burn history, fires, the seedbank, levels, goals, portraits, burrow guests and bag contents, crediting earlier progress as care points).
- The tutorial logic in `src/systems/tutorial.ts` drives both cameras. Run `npm run tutorial:smoke` for the three-day route with real taps.
- The interface scales up on larger screens. Run `npm run readability:smoke` to check type sizes from small phones to large desktops.

## Next up
- Optional art polish from [ART_ASSET_BRIEF_2.md](ART_ASSET_BRIEF_2.md): extra wildfire frames, burnt plants and robot tool poses.
- More zones (pond edge, flatwoods) and a gopher frog breeding pond.
- Native wildflowers and pollinators; scrub lizards and native green anoles returning once brown anoles are scarce.
- More collectibles for the shelf (found trinkets) and decorations from milestones and levels.
- Installable PWA with offline play.
