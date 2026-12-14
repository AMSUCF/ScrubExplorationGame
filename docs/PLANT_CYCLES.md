# A year in the scrub

A sand live oak can feed a jay in its first fall of flowering. A myrtle oak takes
a second fall to ripen its acorns. In the field guide, open **Scrub oak**, choose
**Look in 3D** and switch trees while keeping the same angle. Compare the green
acorns in summer. On the myrtle oak, look for a small cup beside the larger acorn.
The smaller crop stays through winter and swells the following year.

[Print the Florida scrub plant calendar](../public/Scrub-Bot-Plant-Calendar.pdf)
to compare the plants side by side. The [wildflower notes](ART_DIRECTION.md#wildflowers-of-the-florida-scrub)
describe beggarticks, Florida greeneyes, Chapman’s goldenrod and giant orchid.

## Field marks and sources

The game uses original geometry and painted textures. The botanical descriptions
and photographs in these profiles informed the silhouettes, fruit and timing.
The models enlarge small features such as catkins, bristles and leaf teeth.

| Plant | Details to follow | Botanical references |
| --- | --- | --- |
| Sand live oak (*Quercus geminata*) | Low crooked branches, narrow evergreen leaves with curled margins and pale undersides. Dangling catkins in spring. Capped acorns often hang together and ripen that fall. | [Florida Native Plant Society](https://www.fnps.org/plant/quercus-geminata) · [NC State Extension](https://plants.ces.ncsu.edu/plants/quercus-geminata/) |
| Myrtle oak (*Quercus myrtifolia*) | Shorter, rounded, glossy leaves. Two ages of acorn can share a bough. Small cups overwinter. | [Florida Native Plant Society](https://www.fnps.org/plant/quercus-myrtifolia) · [Institute for Regional Conservation](https://www.regionalconservation.org/beta/nfyn/plantdetail.asp?tx=Quermyrt) |
| Scrub hickory (*Carya floridana*) | Florida endemic. Green catkins and toothed leaflets along a common stalk. Thick husks open around the nuts in fall. Rusty buds remain after the leaves fall. | [Florida Native Plant Society](https://www.fnps.org/plant/carya-floridana) · [Institute for Regional Conservation](https://www.regionalconservation.org/beta/nfyn/plantdetail.asp?tx=Caryflor) |
| Sand pine (*Pinus clausa*) | Paired needles, small pollen cones, fresh shoots and green cones. Some older woody cones stay closed on a branch for years. Cone retention varies between populations. | [Florida Native Plant Society](https://www.fnps.org/plant/pinus-clausa) · [NC State Extension](https://plants.ces.ncsu.edu/plants/pinus-clausa/) |
| Saw palmetto (*Serenoa repens*) | Creeping stems, pleated fans on toothed stalks and older straw-colored fronds. Branched sprays of creamy flowers give way to yellow fruit ripening nearly black. | [UF/IFAS Gardening Solutions](https://gardeningsolutions.ifas.ufl.edu/plants/trees-and-shrubs/palms-and-cycads/saw-palmetto/) · [Florida Native Plant Society](https://www.fnps.org/plant/serenoa-repens) |
| Florida rosemary (*Ceratiola ericoides*) | Upright sprays of short, needle-like leaves. Small reddish flowers sit in the leaf axils. Fruit on female plants can be yellowish or red. | [Institute for Regional Conservation](https://www.regionalconservation.org/beta/nfyn/plantdetail.asp?tx=Ceraeric) |
| Wiregrass (*Aristida* species) | Fine rolled blades grow in a bunch. Fire during the growing season favors seed production. Three bristles extend from each spikelet. The model represents the wiregrass group. | [Institute for Regional Conservation](https://www.regionalconservation.org/beta/nfyn/plantdetail.asp?tx=Arisstri) · [NC State Extension](https://plants.ces.ncsu.edu/plants/aristida-stricta/) |
| Oak thicket | This is a habitat condition. The game shows densely overlapping evergreen oak branches, with fewer stems after trimming. | [Myrtle oak growth habit](https://www.fnps.org/plant/quercus-myrtifolia) |
| Cogongrass (*Imperata cylindrica*) | Off-center pale stripe, compact silvery plumes and silky, windblown seeds. The heads thin while the blades can stay green until frost. | [UF/IFAS Center for Aquatic and Invasive Plants](https://plant-directory.ifas.ufl.edu/plant-directory/imperata-cylindrica/) |
| Natal grass (*Melinis repens*) | A more open, branching head. Feathery pink flowers fade to gray and leave a network of dry stems. | [UF/IFAS](https://plant-directory.ifas.ufl.edu/plant-directory/melinis-repens/) |
| Brazilian pepper (*Schinus terebinthifolia*) | Glossy paired leaflets plus a terminal leaflet. Clusters of small five-petaled flowers in fall. Fruit turns from green to red in winter. | [UF/IFAS](https://plant-directory.ifas.ufl.edu/plant-directory/schinus-terebinthifolia/) |
| Air potato (*Dioscorea bulbifera*) | Alternating heart-shaped leaves with veins radiating from the leaf base. Bulbils form where leaves meet the vine and drop as growth dies back. These aerial tubers are a key way the vine spreads in Florida. | [UF/IFAS](https://plant-directory.ifas.ufl.edu/plant-directory/dioscorea-bulbifera/) · [Gardening Solutions](https://gardeningsolutions.ifas.ufl.edu/care/weeds-and-invasive-plants/air-potato/) |

## How the calendar works

- Four seven-day seasons make one game year. Each plant has four **growth stages**.
  A species can spend several stages in one season. The dates in
  [plantCycles.ts](../src/data/plantCycles.ts) compress broad Florida patterns for play.
  Local weather, latitude, site and individual plants affect real timing.
- The day and plant ID set the stage. Most start up to one morning early or late.
  The two invasive grasses show their identifying plumes on the first morning to match
  the jay’s clue. Frost dries cogongrass and the air potato vine.
- Both oaks share the existing seed inventory and scan. Each tree keeps its identity.
  On mature 3D myrtle oaks the two sides of a twig trade roles each spring. The
  illustrated view shows both acorn sizes together in the same four fixed pictures.
- A newly planted native spends its first four growth days as a shoot. Rain can speed
  that up. After a fire a surviving plant spends three mornings in early recovery.
  Palmettos can then show extra flower sprays during the existing bloom bonus.
  A wiregrass patch needs a recent spring or summer fire in the game to show seeds.
- The cycle shows possible growth on a representative plant. It compresses years of
  juvenile growth, flowering, pollination and fruit development. Existing game rules
  still determine when seeds can be collected. Choosing a stage in the guide only
  changes the specimen on that page.
- The four wildflowers retain their shorter cycles. Low background grass, fallen
  fronds, litter and lichen fill the gaps between the individually modeled plants.

## Maintaining the models

[branches.ts](../src/three/branches.ts) builds the woody crowns and
[flora.ts](../src/three/flora.ts) builds the other plants. Each specimen shares one
mesh and material, including its flowers or fruit. The mobile version reduces small
details while keeping diagnostic shapes. Both views share the same calendar.

The habitat edge page holds sand pine and the fire page holds wiregrass. Thickets
have their own page. These choices preserve existing collections and saves.
For each new growth clue in [lines.ts](../src/data/lines.ts), render its matching
`jay-grow-` recording using the [voice instructions](../README.md#recording-new-lines).
Refresh the artwork with `npm run art:render`, then run `npm run art:guide` and
`npm run art:check`. The printable guide links to the source profiles above.
