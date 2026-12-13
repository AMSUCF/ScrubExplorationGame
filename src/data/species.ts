// Field-guide content and per-species gameplay stats.
// Facts are written for a general, all-ages audience: short, friendly, and true.

export type InvasivePlantId = 'cogon' | 'pepper' | 'airpotato' | 'natal';
export type NativePlantId = 'palmetto' | 'rosemary' | 'oak' | 'hickory';
export type HazardId = 'tire' | 'bottle' | 'fence' | 'thicket' | 'balloon' | 'plastic' | 'can';
export type InvasiveAnimalId = 'cat' | 'tegu' | 'iguana' | 'anole';
export type NativeAnimalId = 'tortoise' | 'mouse' | 'jay' | 'indigo';
/** Small neighbours met only through the burrow scope. */
export type GuestId = 'frog' | 'beetle' | 'cricket';
/** Forces that shape the scrub: written up in the guide, never tapped as things. */
export type ForceId = 'fire' | 'storm' | 'edge';
export type TrashId = Exclude<HazardId, 'fence' | 'thicket'>;

export type SpeciesId = InvasivePlantId | NativePlantId | HazardId | InvasiveAnimalId | NativeAnimalId | GuestId | ForceId;

export type Category = 'invasivePlant' | 'nativePlant' | 'hazard' | 'invasiveAnimal' | 'nativeAnimal' | 'burrowGuest' | 'scrubForce';

export interface GuideEntry {
  id: SpeciesId;
  name: string;
  sci?: string;
  category: Category;
  facts: string[];
  /** Shown once discovered: what the player's actions do for the scrub. */
  helped: string;
}

export const CATEGORY_LABEL: Record<Category, string> = {
  invasivePlant: 'Invasive plants',
  nativePlant: 'Native plants',
  hazard: 'Hazards',
  invasiveAnimal: 'Invasive animals',
  nativeAnimal: 'Native wildlife',
  burrowGuest: 'Burrow neighbors',
  scrubForce: 'Forces of the scrub',
};

export const GUIDE: GuideEntry[] = [
  // --- Invasive plants -------------------------------------------------------
  {
    id: 'cogon',
    name: 'Cogon grass',
    sci: 'Imperata cylindrica',
    category: 'invasivePlant',
    facts: [
      'See those fluffy white tops? The wind carries seeds away from them.',
      'Hidden stems called rhizomes can grow new shoots.',
      'Thick patches of this grass can make fires burn hotter.',
    ],
    helped: 'Pull this grass to give native plants room to grow.',
  },
  {
    id: 'pepper',
    name: 'Brazilian pepper',
    sci: 'Schinus terebinthifolia',
    category: 'invasivePlant',
    facts: [
      'Birds eat the red berries and spread the seeds in their droppings.',
      'People brought this shrub from South America to grow in gardens.',
      'Its sap can make your skin itch.',
    ],
    helped: 'Cut the stems to let sunlight reach the sand.',
  },
  {
    id: 'airpotato',
    name: 'Air potato',
    sci: 'Dioscorea bulbifera',
    category: 'invasivePlant',
    facts: [
      'This vine can grow eight inches in one day! Its leaves block the sun.',
      'Those little lumps are called bulbils.',
      'Each one can sprout a new vine when it falls to the ground.',
    ],
    helped: 'Free the tree and collect the little air potatoes.',
  },
  {
    id: 'natal',
    name: 'Natal grass',
    sci: 'Melinis repens',
    category: 'invasivePlant',
    facts: [
      'Look for pink, fluffy seed heads. This grass spreads quickly on bare sand.',
      'This grass comes from southern Africa.',
      'When it takes over, bees and butterflies find fewer flowers.',
    ],
    helped: 'Clear a patch so wildflowers can grow there.',
  },

  // --- Native plants ---------------------------------------------------------
  {
    id: 'palmetto',
    name: 'Saw palmetto',
    sci: 'Serenoa repens',
    category: 'nativePlant',
    facts: [
      'Look at the leaf stems. Each one has tiny teeth like a saw!',
      'Some patches have grown for thousands of years.',
      'After a fire, fresh fans of leaves can sprout again.',
    ],
    helped: 'Grow more palmettos to feed birds and bears.',
  },
  {
    id: 'rosemary',
    name: 'Florida rosemary',
    sci: 'Ceratiola ericoides',
    category: 'nativePlant',
    facts: [
      'See the pale sand around this shrub? Tiny plants need those sunny gaps.',
      'We call these open patches rosemary balds.',
      'After a fire, seeds in the sand grow into new shrubs.',
    ],
    helped: 'Collect seeds to grow more rosemary in the nursery.',
  },
  {
    id: 'oak',
    name: 'Scrub oak',
    sci: 'Quercus geminata & Q. myrtifolia',
    category: 'nativePlant',
    facts: [
      'This little oak makes a favorite snack of mine. Acorns!',
      'Sand live oaks and myrtle oaks stay low and bushy.',
      'After fire, new stems grow from their roots.',
    ],
    helped: 'Plant an acorn so more scrub-jays can nest here.',
  },
  {
    id: 'hickory',
    name: 'Scrub hickory',
    sci: 'Carya floridana',
    category: 'nativePlant',
    facts: [
      'This tree grows wild only in Florida. Can you spot its nuts?',
      'A hard shell protects the seed inside each nut.',
      'The tree can grow back from its roots after a fire.',
    ],
    helped: 'Grow a new hickory to feed hungry squirrels.',
  },

  // --- Hazards ---------------------------------------------------------------
  {
    id: 'tire',
    name: 'Old tire',
    category: 'hazard',
    facts: [
      'Rain fills old tires with tiny pools where mosquitoes can grow.',
      'Rubber lasts a long time.',
      'People can turn old tires into soft playground floors.',
    ],
    helped: 'Take the tire to the recycler to earn parts.',
  },
  {
    id: 'bottle',
    name: 'Bottle',
    category: 'hazard',
    facts: [
      'A mouse can squeeze into a bottle and get stuck inside.',
      'People can melt old glass to make new jars and bottles.',
    ],
    helped: 'Pick up the bottle to keep little animals safe.',
  },
  {
    id: 'fence',
    name: 'Old fence',
    category: 'hazard',
    facts: [
      'A tortoise looking for food can get tangled in old wire.',
      'A low wire fence can cut a tortoise off from its food.',
      'A tortoise can walk under a wooden rail if the gap is big enough.',
    ],
    helped: 'Remove the fence so animals can walk through.',
  },
  {
    id: 'thicket',
    name: 'Overgrown thicket',
    category: 'hazard',
    facts: [
      'When bushes grow into a thick wall, they shade the sunny sand.',
      'A thick group of bushes is called a thicket.',
      'Trained crews sometimes use carefully planned fires to keep scrub open.',
    ],
    helped: 'Trim the branches to open a path for wildlife.',
  },
  {
    id: 'balloon',
    name: 'Stray balloon',
    category: 'hazard',
    facts: [
      'A balloon can land far from the party. Birds can get tangled in its ribbon.',
      'A shiny scrap of balloon can look like food.',
      'Keeping balloons tied down helps wildlife far away.',
    ],
    helped: 'Pick it up before an animal finds it.',
  },
  {
    id: 'plastic',
    name: 'Plastic bag',
    category: 'hazard',
    facts: [
      'A tortoise might mistake this bag for a tasty leaf.',
      'Wind can carry a bag all the way from a street to a shrub.',
      'A reusable bag can help keep the scrub clean.',
    ],
    helped: 'Pick it up and put it with the plastics at the recycler.',
  },
  {
    id: 'can',
    name: 'Soda can',
    category: 'hazard',
    facts: [
      'This can is made of aluminum. We can use that metal again and again.',
      'A factory can melt an old can and make a new one.',
      'It could be back on a shelf in just two months!',
    ],
    helped: 'Sort the can into the metal bin.',
  },

  // --- Invasive animals ------------------------------------------------------
  {
    id: 'cat',
    name: 'Feral cat',
    sci: 'Felis catus',
    category: 'invasiveAnimal',
    facts: [
      'Even a well-fed cat likes to hunt. Birds on the ground need a safe place.',
      'A feral cat lives away from people.',
      'Keeping pet cats indoors protects both cats and wildlife.',
    ],
    helped: 'Help Scrub Bot bring the cat to wildlife pickup.',
  },
  {
    id: 'tegu',
    name: 'Argentine tegu',
    sci: 'Salvator merianae',
    category: 'invasiveAnimal',
    facts: [
      'This spotted lizard can sniff out tortoise eggs buried in the sand.',
      'Tegus come from South America.',
      'Some grow four feet long!',
      'In real life, give wild lizards plenty of space.',
    ],
    helped: 'Use the wildlife pickup to help protect nests.',
  },
  {
    id: 'iguana',
    name: 'Green iguana',
    sci: 'Iguana iguana',
    category: 'invasiveAnimal',
    facts: [
      'Green iguanas munch on flowers and leaves. Their long tails help them balance.',
      'Cold can make an iguana so stiff that it falls from a tree.',
      'It may move again when it warms up.',
    ],
    helped: 'Help Scrub Bot protect the plants by using wildlife pickup.',
  },
  {
    id: 'anole',
    name: 'Cuban brown anole',
    sci: 'Anolis sagrei',
    category: 'invasiveAnimal',
    facts: [
      'Watch this tiny lizard dash up a tree! It competes with green anoles for space.',
      'Brown anoles came from Cuba and the Bahamas.',
      'Some green anoles now live higher in trees and have bigger toe pads.',
    ],
    helped: 'Scrub Bot can carry it to the pickup pad in a jar.',
  },

  // --- Native wildlife -------------------------------------------------------
  {
    id: 'tortoise',
    name: 'Gopher tortoise',
    sci: 'Gopherus polyphemus',
    category: 'nativeAnimal',
    facts: [
      'One tortoise digs a tunnel called a burrow. Hundreds of other kinds of animals use these tunnels!',
      'A burrow can be fifteen feet long.',
      'Its maker eats grasses, flowers and fruit, and can live for over sixty years.',
    ],
    helped: 'Keep the sand open so tortoises can dig.',
  },
  {
    id: 'mouse',
    name: 'Florida mouse',
    sci: 'Podomys floridanus',
    category: 'nativeAnimal',
    facts: [
      'This big-eared mouse digs little side tunnels in a tortoise burrow.',
      'The Florida mouse lives only in Florida.',
      'Its big feet and long whiskers help it explore at night.',
    ],
    helped: 'Protect the tortoise and you help the mouse, too.',
  },
  {
    id: 'jay',
    name: 'Florida scrub-jay',
    sci: 'Aphelocoma coerulescens',
    category: 'nativeAnimal',
    facts: [
      'My whole family helps raise the chicks. Even my older brothers and sisters help!',
      'We live only in Florida.',
      'Each year, one scrub-jay can hide thousands of acorns to eat later.',
    ],
    helped: 'Keep the oaks low and the sand open for us.',
  },
  {
    id: 'indigo',
    name: 'Eastern indigo snake',
    sci: 'Drymarchon couperi',
    category: 'nativeAnimal',
    facts: [
      'This shiny blue-black snake can grow longer than eight feet!',
      'The eastern indigo is the longest snake native to the United States.',
      'It has no venom and can even eat rattlesnakes.',
    ],
    helped: 'Protect tortoise burrows so snakes have winter shelter.',
  },

  // --- Burrow neighbors ------------------------------------------------------
  {
    id: 'frog',
    name: 'Florida gopher frog',
    sci: 'Lithobates capito',
    category: 'burrowGuest',
    facts: [
      'Hear a deep snore? That might be a gopher frog calling!',
      'Gopher frogs hop to ponds to lay eggs.',
      'They spend much of the rest of the year sheltering underground.',
    ],
    helped: 'Keep tortoise burrows safe so frogs can hide there.',
  },
  {
    id: 'beetle',
    name: 'Gopher tortoise scarab',
    sci: 'Onthophagus polyphemi',
    category: 'burrowGuest',
    facts: [
      'This little beetle eats tortoise poop. That helps clean the burrow!',
      'This kind of scarab makes its home in gopher tortoise burrows.',
      'It depends on the tortoise for food and shelter.',
    ],
    helped: 'Protect the burrow and you protect its tiny cleanup crew.',
  },
  {
    id: 'cricket',
    name: 'Camel cricket',
    sci: 'Ceuthophilus sp.',
    category: 'burrowGuest',
    facts: [
      'Long feelers help this cricket find its way through a dark tunnel.',
      'Those feelers are called antennae.',
      'Look for long jumping legs and a back shaped like a camel’s hump.',
    ],
    helped: 'Save the burrow to keep its cool hiding place safe.',
  },

  // --- Forces of the scrub ---------------------------------------------------
  {
    id: 'fire',
    name: 'Fire',
    category: 'scrubForce',
    facts: [
      'After a fire, oaks can sprout from roots and rosemary can grow from seeds.',
      'Lightning can start fires.',
      'Scrub needs time between fires.',
      'In this game, about twenty days stand for years in the wild.',
    ],
    helped: 'Give young plants time to grow back. Only trained crews plan real burns.',
  },
  {
    id: 'storm',
    name: 'Summer storms',
    category: 'scrubForce',
    facts: [
      'Summer rain helps young plants grow. Lightning can also start a fire.',
      'Strong winds can carry seeds from a yard to the scrub.',
      'A hurricane can scatter them even farther.',
    ],
    helped: 'Look for litter the wind blew into the scrub.',
  },
  {
    id: 'edge',
    name: 'The habitat edge',
    category: 'scrubForce',
    facts: [
      'Where the scrub meets a road or yard, new seeds can blow in.',
      'Birds, pets and people can bring seeds here, too.',
      'Check the edge again after a windy day.',
    ],
    helped: 'Plant native shrubs near the edge to give weeds less room.',
  },
];

export const GUIDE_BY_ID = Object.fromEntries(GUIDE.map((g) => [g.id, g])) as Record<SpeciesId, GuideEntry>;

export function speciesName(id: SpeciesId): string {
  return GUIDE_BY_ID[id].name;
}

export interface InvasivePlantStats {
  hp: number;
  verb: string;
  cost: number;
  blocks: boolean;
  /** Bulbils dropped into the bag when removed. */
  bulbils: number;
}

export const INVASIVE_PLANTS: Record<InvasivePlantId, InvasivePlantStats> = {
  cogon: { hp: 1, verb: 'Pull', cost: 4, blocks: false, bulbils: 0 },
  pepper: { hp: 3, verb: 'Cut', cost: 3, blocks: true, bulbils: 0 },
  airpotato: { hp: 1, verb: 'Untangle vines', cost: 4, blocks: false, bulbils: 3 },
  natal: { hp: 1, verb: 'Pull', cost: 3, blocks: false, bulbils: 0 },
};

export const HAZARDS: Record<HazardId, { hp: number; verb: string; cost: number; blocks: boolean; trash: number }> = {
  tire: { hp: 1, verb: 'Pick up', cost: 3, blocks: false, trash: 1 },
  bottle: { hp: 1, verb: 'Pick up', cost: 2, blocks: false, trash: 1 },
  fence: { hp: 2, verb: 'Remove', cost: 4, blocks: true, trash: 1 },
  thicket: { hp: 2, verb: 'Trim', cost: 4, blocks: false, trash: 0 },
  balloon: { hp: 1, verb: 'Pick up', cost: 2, blocks: false, trash: 1 },
  plastic: { hp: 1, verb: 'Pick up', cost: 2, blocks: false, trash: 1 },
  can: { hp: 1, verb: 'Pick up', cost: 1, blocks: false, trash: 1 },
};

export const GUESTS: GuestId[] = ['frog', 'beetle', 'cricket'];

/** Seeds collected from one healthy native plant per day. */
export const SEED_YIELD: Record<NativePlantId, number> = {
  palmetto: 1,
  rosemary: 2,
  oak: 2,
  hickory: 1,
};

export const SEED_NOUN: Record<NativePlantId, string> = {
  palmetto: 'palmetto berry',
  rosemary: 'rosemary seed',
  oak: 'acorn',
  hickory: 'hickory nut',
};

export const INVASIVE_ANIMALS: Record<InvasiveAnimalId, { container: 'crate' | 'jar'; cost: number; speed: number }> = {
  cat: { container: 'crate', cost: 5, speed: 38 },
  tegu: { container: 'crate', cost: 5, speed: 30 },
  iguana: { container: 'crate', cost: 5, speed: 26 },
  anole: { container: 'jar', cost: 2, speed: 55 },
};

export const CAT_NAMES = ['Biscuit', 'Mango', 'Pepper', 'Socks', 'Luna', 'Tater', 'Clementine', 'Gizmo'];
