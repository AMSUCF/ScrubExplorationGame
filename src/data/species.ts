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
      'See the seeds in that white fluff? One good gust and off they go!',
      'It travels underground, too. Hidden stems called rhizomes send up new shoots.',
      'A thick patch can make a fire burn hotter.',
    ],
    helped: 'Pull the grass so native plants have room.',
  },
  {
    id: 'pepper',
    name: 'Brazilian pepper',
    sci: 'Schinus terebinthifolia',
    category: 'invasivePlant',
    facts: [
      'We birds eat the red berries. Guess where the seeds come out!',
      'People brought this shrub from South America for their gardens.',
      'Watch out. Its sap can make you itch.',
    ],
    helped: 'Cut the stems so sunlight can reach the sand.',
  },
  {
    id: 'airpotato',
    name: 'Air potato',
    sci: 'Dioscorea bulbifera',
    category: 'invasivePlant',
    facts: [
      'A potato in a tree? This vine can grow eight inches in a day and shade a whole branch.',
      'Those little potatoes have a fancy name. Bulbils!',
      'Drop one on the ground and you might get a brand new vine.',
    ],
    helped: 'Free the tree and collect the little air potatoes.',
  },
  {
    id: 'natal',
    name: 'Natal grass',
    sci: 'Melinis repens',
    category: 'invasivePlant',
    facts: [
      'Pink fluff on a stick! This grass spreads fast across bare sand.',
      'Its home is in southern Africa.',
      'Here it can crowd out the flowers that feed our bees and butterflies.',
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
      'A fan with teeth? Look along the leaf stem. Tiny teeth, just like a saw!',
      'Some patches have been growing here for thousands of years.',
      'Even after a fire, fresh green fans can poke up through the ash.',
    ],
    helped: 'Grow more palmettos to feed birds and bears.',
  },
  {
    id: 'rosemary',
    name: 'Florida rosemary',
    sci: 'Ceratiola ericoides',
    category: 'nativePlant',
    facts: [
      'See that patch of bare sand? Looks empty. To a tiny sun-loving plant, it’s perfect.',
      'These sunny gaps are called rosemary balds.',
      'After a fire, a new generation of shrubs grows from seeds hidden in the sand.',
    ],
    helped: 'Collect seeds to grow more rosemary in the nursery.',
  },
  {
    id: 'oak',
    name: 'Scrub oak',
    sci: 'Quercus geminata & Q. myrtifolia',
    category: 'nativePlant',
    facts: [
      'Acorns for lunch, branches for a nest. I love a tree that does both!',
      'Sand live oaks and myrtle oaks grow low and bushy here.',
      'Even if a fire burns the branches, the roots can send up new stems.',
    ],
    helped: 'Plant an acorn so more scrub-jays can nest here.',
  },
  {
    id: 'hickory',
    name: 'Scrub hickory',
    sci: 'Carya floridana',
    category: 'nativePlant',
    facts: [
      'You could fly all over the world and only find this tree growing wild in Florida.',
      'Try cracking one of those nuts. Actually, leave that to the squirrels.',
      'A hard shell protects the seed. After a fire, the tree can grow back from its roots.',
    ],
    helped: 'Grow a new hickory to feed hungry squirrels.',
  },

  // --- Hazards ---------------------------------------------------------------
  {
    id: 'tire',
    name: 'Old tire',
    category: 'hazard',
    facts: [
      'Somebody left a swimming pool for mosquitoes. Rain collects inside the tire.',
      'Rubber lasts a long time.',
      'That old tire might get a second life as a soft playground floor.',
    ],
    helped: 'Take the tire to the recycler to earn parts.',
  },
  {
    id: 'bottle',
    name: 'Bottle',
    category: 'hazard',
    facts: [
      'A mouse can squeeze into a bottle. Getting back out is the tricky part.',
      'People can melt old glass and make new jars. I vote for a jar of acorns.',
    ],
    helped: 'Pick up the bottle to keep little animals safe.',
  },
  {
    id: 'fence',
    name: 'Old fence',
    category: 'hazard',
    facts: [
      'Imagine walking to lunch and getting your feet tangled in rusty wire.',
      'A low wire fence can cut a tortoise off from its food.',
      'See the gap under a raised wooden rail? A tortoise can walk right under it.',
    ],
    helped: 'Remove the old wire so animals can get through.',
  },
  {
    id: 'thicket',
    name: 'Overgrown thicket',
    category: 'hazard',
    facts: [
      'I like a good bush. A whole wall of them? That shuts out the sun.',
      'A thick tangle of bushes is called a thicket.',
      'Trained crews sometimes use carefully planned fires to keep the scrub open.',
    ],
    helped: 'Trim the branches to open a path for wildlife.',
  },
  {
    id: 'balloon',
    name: 'Stray balloon',
    category: 'hazard',
    facts: [
      'Somebody had a party. We got the ribbon. It can tangle up a bird’s feet.',
      'A shiny scrap can look like food.',
      'A balloon can drift for miles. Keeping it tied down helps wildlife far away.',
    ],
    helped: 'Pick it up before an animal finds it.',
  },
  {
    id: 'plastic',
    name: 'Plastic bag',
    category: 'hazard',
    facts: [
      'I see a bag. A hungry tortoise might see a leaf.',
      'Wind can blow a bag from a street right into my favorite oak.',
      'A bag you use again and again helps keep the scrub clean.',
    ],
    helped: 'Pick it up and put it with the plastics at the recycler.',
  },
  {
    id: 'can',
    name: 'Soda can',
    category: 'hazard',
    facts: [
      'How many times can you recycle an aluminum can? I ran out of toes counting!',
      'A factory can melt the metal and make a new can.',
      'It could be back on a shelf in just two months.',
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
      'A full belly won’t stop a cat from hunting. That worries a bird who eats on the ground.',
      'A feral cat lives away from people.',
      'Keeping pet cats indoors protects the cats and my family, too.',
    ],
    helped: 'Help Scrub Bot bring the cat to wildlife pickup.',
  },
  {
    id: 'tegu',
    name: 'Argentine tegu',
    sci: 'Salvator merianae',
    category: 'invasiveAnimal',
    facts: [
      'Buried eggs are hard to see. A tegu can sniff them out, even under the sand.',
      'Tegus come from South America.',
      'Some grow four feet long. That’s a lot of lizard!',
      'In real life, watch wild lizards from a safe distance.',
    ],
    helped: 'Use the wildlife pickup to help protect nests.',
  },
  {
    id: 'iguana',
    name: 'Green iguana',
    sci: 'Iguana iguana',
    category: 'invasiveAnimal',
    facts: [
      'An iguana eats flowers and leaves. See that long tail? It helps with balance.',
      'In Florida, it can rain lizards! Cold air can make iguanas so stiff they fall out of trees.',
      'Give them space. They can move again when they warm up.',
    ],
    helped: 'Help Scrub Bot protect the plants by using wildlife pickup.',
  },
  {
    id: 'anole',
    name: 'Cuban brown anole',
    sci: 'Anolis sagrei',
    category: 'invasiveAnimal',
    facts: [
      'There goes another one! This little lizard competes with green anoles for space.',
      'Brown anoles came from Cuba and the Bahamas.',
      'Some green anoles now live higher in trees. Over generations, their toe pads got bigger.',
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
      'One tortoise digs a tunnel called a burrow. Hundreds of kinds of animals use burrows like these!',
      'One of those tunnels can be fifteen feet long.',
      'The digger eats grasses, flowers and fruit. Some live for over sixty years!',
    ],
    helped: 'Keep the sand open so tortoises can dig.',
  },
  {
    id: 'mouse',
    name: 'Florida mouse',
    sci: 'Podomys floridanus',
    category: 'nativeAnimal',
    facts: [
      'Look who moved in next door! A Florida mouse digs side tunnels off a tortoise burrow.',
      'Wild Florida mice live only in Florida.',
      'At night, big feet and long whiskers help them find their way.',
    ],
    helped: 'Protect the tortoise and you help the mouse, too.',
  },
  {
    id: 'jay',
    name: 'Florida scrub-jay',
    sci: 'Aphelocoma coerulescens',
    category: 'nativeAnimal',
    facts: [
      'That’s me! In my family even the older kids help feed the chicks.',
      'Florida is the only place in the world we live.',
      'One of us can hide thousands of acorns a year. I remember almost all of mine.',
    ],
    helped: 'Keep the oaks low and the sand open for us.',
  },
  {
    id: 'indigo',
    name: 'Eastern indigo snake',
    sci: 'Drymarchon couperi',
    category: 'nativeAnimal',
    facts: [
      'See that blue-black tail? It can be eight feet from the nose!',
      'It’s the longest snake native to the United States.',
      'It has no venom. It can even eat rattlesnakes!',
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
      'Who’s snoring down there? That deep rumble might be a gopher frog calling!',
      'Gopher frogs hop to ponds to lay eggs.',
      'They spend much of the rest of the year tucked away underground.',
    ],
    helped: 'Keep tortoise burrows safe so frogs can hide there.',
  },
  {
    id: 'beetle',
    name: 'Gopher tortoise scarab',
    sci: 'Onthophagus polyphemi',
    category: 'burrowGuest',
    facts: [
      'Guess what’s for dinner. Tortoise poop! This beetle helps clean the burrow.',
      'This beetle lives deep inside a tortoise burrow.',
      'The tortoise supplies the roof. And the food!',
    ],
    helped: 'Protect the burrow and you protect its tiny cleanup crew.',
  },
  {
    id: 'cricket',
    name: 'Camel cricket',
    sci: 'Ceuthophilus sp.',
    category: 'burrowGuest',
    facts: [
      'No windows. No lights. How does a cricket get around? With those long feelers!',
      'Those feelers are called antennae.',
      'Look for springy legs and a back shaped like a camel’s hump.',
    ],
    helped: 'Save the burrow to keep its cool hiding place safe.',
  },

  // --- Forces of the scrub ---------------------------------------------------
  {
    id: 'fire',
    name: 'Fire',
    category: 'scrubForce',
    facts: [
      'Look closely at the ashes. Oaks can sprout from roots, and rosemary grows from seeds.',
      'Lightning can start fires in the scrub.',
      'Young plants need time to grow before the next fire.',
      'In our game, twenty days stand for years in the wild.',
    ],
    helped: 'Give young plants time to grow back. Only trained crews plan real burns.',
  },
  {
    id: 'storm',
    name: 'Summer storms',
    category: 'scrubForce',
    facts: [
      'Florida in summer! A shower waters the seedlings, but one bolt of lightning can start a fire.',
      'A strong wind can carry seeds from somebody’s yard into the scrub.',
      'A hurricane can fling them even farther.',
    ],
    helped: 'Look for litter the wind blew into the scrub.',
  },
  {
    id: 'edge',
    name: 'The habitat edge',
    category: 'scrubForce',
    facts: [
      'Where a yard or road meets the scrub, seeds can blow in from next door.',
      'Seeds hitch rides on pets, shoes and, well, birds like me.',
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
