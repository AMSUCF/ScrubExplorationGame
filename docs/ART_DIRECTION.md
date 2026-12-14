# Scrub Bot — finished art direction

Scrub Bot wears a coral checkered scarf over a mint chassis, with a little sprig tucked under
the left antenna. The helmet lights show the remaining charge when the player drives away
from the camera. The home pod takes its green roof from a scrub oak acorn cap. The sprout
on its lamp repeats on the rug and in the wallpaper. These designs carry through the title,
the opening story, the playable preserve and the field guide.

## Painting the 3D models

`src/three/paint.ts` draws a single 1024×1024 texture atlas from seeded brushwork. Use
`shapes.paint('wood')` before adding boards or `shapes.paint('bark')` before building a trunk.
Call `shapes.paint()` for plain vertex color. A face can supply three local UV pairs to orient
a leaf vein, roof shingle or section of scarf. The atlas packs each pair into two normalized
16-bit values. Parts with different finishes can share one mesh and one material.

Keep the atlas alive when disposing of a specimen or changing scenes. All the models share
it. Check the identifying marks at both field and guide scale. Scrub oaks have low twisting
branches, hickories have paired leaflets, and Brazilian pepper carries clusters of red fruit.

## Trees, shrubs, vines and grasses

Follow the [botanical references and plant calendar](PLANT_CYCLES.md) when revising a plant.
Keep the main stem, branch forks and roots in place between stages. Give each species a
distinct leaf shape or branching habit that players can recognize even before they see fruit.
Keep fruit and seed heads large enough to resolve beside the robot.

Run `npm run art:render` after changing the geometry. The illustrated view shares the
same four growth stages, including a separate sheet for young plants. Run `npm run art:guide`
to update the printable calendar, then `npm run art:check` to check the edges of every frame.

## Wildflowers of the Florida scrub

`src/three/wildflowers.ts` builds the stems, leaves and flowers in a shared mesh.
The cover and opening story show the folds, buds and pollen up close. At trail distance
the smaller models keep each plant's silhouette. The illustrated game uses a single sheet
of 16 frames rendered from those same models. The flowers are habitat details that players can pass
through, so a rare plant never needs to be picked to finish a mission.

| Plant and field reference | What to look for in the game |
| --- | --- |
| [Beggarticks (*Bidens alba*)](https://www.flawildflowers.org/flower-friday-bidens-alba/) | Pairs of leaves, branching stems and white rays around a golden center. Common on disturbed ground near the pod. |
| [Florida greeneyes (*Berlandiera subacaulis*)](https://www.flawildflowers.org/flower-friday-berlandiera-subacaulis/) | A single green disk dotted with maroon, yellow rays with notched tips and a rosette of lobed leaves. Look in sunny sand. |
| [Chapman’s goldenrod (*Solidago odora* var. *chapmanii*)](https://www.flawildflowers.org/flower-friday-solidago-odora-chapmanii/) | Rows of tiny yellow heads along one side of arching branches, above narrow alternate leaves. Look along oak scrub edges. |
| [Giant orchid (*Orthochilus ecristatus*)](https://www.fnai.org/PDFs/FieldGuides/Orthochilus_ecristatus.pdf) | This native ground orchid has pleated leaves at the base and pale hoods over maroon lips. Occasional single plants grow in gaps in sand and oak scrub. |

The Florida Wildflower Foundation and the Florida Natural Areas Inventory supplied
the botanical references. Look for dark two-pronged fruits on beggarticks, a shallow
cup on greeneyes, pale tufts on goldenrod and upright capsules on the giant orchid.
[From bud to seed](../public/Scrub-Bot-From-Bud-to-Seed.pdf) shows all four stages side by side.

The game compresses the cycle into seven mornings so players can follow a patch.
Greeneyes stays in flower longer in spring, the orchid in summer and goldenrod in fall.
Beggarticks flowers readily all year. To make the stages easy to compare, the game
allows all four species to bloom outside their usual windows.
`flowerStage` uses the saved day, tile and stem number. The same plant keeps
its place and appearance when the player goes indoors or reloads. In the illustrated
view the flower layer is separate from the permanent sand canvas so it can change
each morning. The title and opening story use a fixed mix of stages.

Keep open rosemary balds sparse. Preserve the pink plumes of invasive natal grass so
players can tell them apart from the white plumes of cogongrass.

## Delivery and integration

`public/art/` contains **212 PNGs** at 4× logical resolution, plus WebP portraits, the loading scene and responsive title stills.
The set includes all **66 required texture keys** in [the brief](ART_ASSET_BRIEF.md) plus a
separate `antenna_leaf` sprite for the left antenna. It also includes **80 UI
pictograms**, four shelf figurines, a future green anole, an edge bush, and small habitat decorations.
The brief's optional additional robot animation frames and dedicated choked-plant variants remain
optional future work: the game already animates the antennas, blinks, swaps happy eyes, and tints
choked plants.

- Species are isolated against true transparency. Plant canvases now use ecological world sizes:
  a mature scrub oak is 148×142, hickory 132×172, palmetto 92×82, and rosemary 84×78, compared with
  the 36×36 robot. Plants vary modestly in size without changing their proportions. Wildlife has
  separate high-resolution delivery canvases for close inspection and smaller ecological world
  sizes in `src/data/visuals.ts`. Inventory and field-guide views fit the full illustrations into
  their own thumbnail boxes. Roots and feet share consistent ground anchors; no painted soil plates.
  The tortoise burrow uses a wider 76×50 ground footprint so its entrance accommodates the shell
  and its loose sand apron extends beyond the opening.
- Robot expressions share the same head position and tread baseline. Pod upgrades use a common body scale.
- Wet/dry hydroponic jars use identical geometry; water level, seeds, roots, and leaves show state.
- Opaque room shells preserve the existing furniture layout and collision grid. Wood grain,
  woven rugs, botanical wallpaper, warm trim, sunbeams, hanging plants, and an upper-level skylight
  make the space feel lived in without introducing painted-on interactive furniture.
- Twelve tileable ground surfaces (three per habitat) show quartz grains, tiny mineral fragments,
  curled oak leaves and acorn caps, branching reindeer lichen, or packed sand. Cosine overlap blends
  the edges without reflected motifs. Rotated, feathered patches break up the repeated tiles;
  feathered zone masks preserve distinct habitats. Fallen wood and fans vary in angle, grass stays
  upright, and the boundary scrub has an uneven outline. Three soft litter mats and six shadows
  projected from the actual canopy silhouettes connect plants to the ground.
- Canopies overlap using ground-depth sorting; narrow trunk collisions preserve paths underneath.
  Canopies fade when the robot passes behind them. Climbing stems, heart-shaped leaves and bulbils
  visibly connect air potato to the native host selected by the same radius as the choking rules.
  Thin climbing stems carry many small, veined leaves and a few warty bulbils, preserving the host's
  structure rather than covering it with oversized leaf symbols.
  Clearing the threat removes the climbing layer, restores the native's color, and lets small flowers
  and butterflies appear when the native is free. Young planted natives grow over several mornings.
- Pictograms retain the existing accessible button names and keyboard controls. Semantic tokens
  stay separate from their DOM and Phaser representations. The title offers continue/new-game
  actions, sound controls, save reassurance, and a two-tap safeguard before starting over.
- Short text now accompanies icons: stable action trays explain costs and blocked tools; the nursery
  shows plant names, daily water status and growth; the monitor names species and spells out their
  habitat requirements. A whole-room overview and home toolbar keep indoor stations accessible.
- The title adapts to phone portrait, landscape, and desktop layouts. Motion honors the system's
  reduced-motion preference. Nunito and Fraunces are bundled locally, including their SIL Open
  Font License notices; the game makes no Google Fonts requests.

## Seasons, weather, fire and mini-games

The six activities use the preserve's WebGL canvas. The player works directly
on a model, with a small field notebook alongside it or below it. Keep the
gold gesture marks legible at phone size. The touch coordinates also locate
the snips, the three bulbils and the satchel on the 3D air potato vine.
The host follows its botanical growth stage. A completed cut stays visible
in the field when the player leaves the rescue halfway through.

Use the same game data for the other close-ups. Trace the actual cogon
runners, build the fire patch from the surrounding nine rows of ground,
lower the lamp along the burrow path and put the contents of the bag onto
the rollers. The portrait camera crops the scene before the HUD is drawn.
The illustrated versions remain playable without WebGL 2.

All **48 required second-brief keys** in [art-requests.json](art-requests.json) are delivered.
The set adds 15 fire/weather effects, three storm-litter objects, three burrow neighbors,
three guide cards, two mini-game backdrops and 22 pictograms. Painted species retain the
frog's mottled pale warty skin and golden eyes, the scarab's ridged covers and digging legs,
and the wingless cricket's hump and long antennae. All face right.

`scripts/art/source/seasons/` retains the original paintings and reviewed crops. The guide
cards have opaque interiors and transparent rounded corners. The low-contrast quartz sand
keeps the dig's faint runner furrows and lit cream runners legible; the empty burrow follows the exact scope path
and chamber coordinates. `seasons.mjs` supplies matching vector pictograms and effects,
including translucent smoke, soft mist/glows, feathered ground decals and fresh resprouts.
`npm run art:build` regenerates these with the rest of the set and writes
`screenshots/seasons-catalog.png` for review. `art:check` requires every second-brief key,
checks its requested dimensions, and verifies card/backdrop corner and interior alpha.
The optional extra animation frames, burnt plants and robot tool poses remain future polish.

## Natural-history decisions

Field marks come from the species-specific requirements in the illustration brief. Accuracy takes
priority over decorative motifs: palmetto fans and creeping bases; needle-whorled Florida rosemary
without culinary-rosemary flowers; small unlobed scrub-oak leaves; pinnately compound hickory
leaflets with rusty undersides; white cogon versus pink natal plumes; red pepper berry clusters;
and heart-leaved air potato with brown bulbils.

Wildlife keeps the tortoise's high dome and digging legs, the cinnamon mouse's white belly and large
ears, the scrub-jay's smooth crestless head and pale throat, and the indigo snake's dark iridescent
body and warm chin. Tegu banding, the iguana's spines and round cheek scale, and the brown anole's
orange dewlap distinguish the lizards. Wildlife keeps natural body proportions and a gentle expression;
the little robot supplies the stronger character exaggeration. These are painted learning aids,
not identification photographs.

## Sources and regeneration

The first title, species, and major furniture were generated as original illustrations for this
project. The current cover uses the live scene or a still from it. No downloaded wildlife photography or third-party game sprites are included. Retained
production sheets are in `scripts/art/source/`. The eleven rebuilt sheets in `source/nature/` supply
the scannable plants, the main wildlife, cuttings and ground materials. The folder
`source/seasons/` supplies the burrow neighbors, storm litter, guide cards and dig sand. Earlier species sheets
are retained as original development sources. `sources.json` maps every delivered PNG to its source.
Furniture props, room shells, effects, figurines, and pictograms use the original vector constructions
in `shapes.mjs`, `icons.mjs` and `seasons.mjs`; `nature.mjs` imports the paintings, preserves disconnected foliage,
and builds the ground transitions, projected shadows, and vine root knot.

Run `npm run art:build` to separate the retained silhouettes, pad and size their canvases, rasterize
the vector artwork, and regenerate the manifest and catalog. This requires the pinned `sharp`
development dependency and no image-generation service. The contact sheet is written to the
ignored `screenshots/art-catalog.png`. `screenshots/nature-scale.png` places native and invasive
plants, wildlife, the robot, and pod at a shared 2× gameplay scale for proportion review. Run
`npm run art:render` with Playwright and Chromium after changing the models. It captures the loading
scene, tab icon, flower, character and pod portraits, animated player frames, and three views of the title.
The first two rows of the original home sheet stay in the source archive. The illustration build
keeps the rendered wildflowers, robot frames, both antennae and all four pod states intact.

Run `npm run art:check` for required-key coverage, dimensions, sprite alpha, matching ground edges, opaque backgrounds,
font signatures, and splash resolution. Then run `npm test`, `npm run build`, and `npm run smoke`.
`npm run art:smoke` checks five title layouts, sound, all sprite textures, all three room levels,
continue/new-game behavior, local fonts, and absence of external HTTP requests, with screenshots.
The existing smoke test exercises the phone-view intro, scanning, removal, movement, home entry,
the wildlife monitor, sleep, landscape resize, save, and reload. `npm run audio` checks the browser
audio path. Browser checks require Playwright and its Chromium runtime, as before.

`npm run restoration:smoke` drives actual phone touch events through safe cuts, protected-branch
feedback, bulbil dragging, and pulling. It also verifies partial-work save/reload, keyboard alternatives,
one-time care rewards, sowing/watering in the nursery, and readable monitor requirements. Partial care
and daily thank-you records are optional additions to v2 saves, so existing progress remains usable.
