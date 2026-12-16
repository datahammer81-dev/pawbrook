/** Original breeds, items, and contest tables for Pawbrook. */

export const GAME = {
  name: "Pawbrook",
  shop: "Bramble Market",
  kennel: "Clover Kennel",
  shelter: "Whisker Shelter",
  ring: "Meadow Ring",
};

export const PERSONALITIES = {
  sunny: {
    id: "sunny",
    label: "Sunny",
    blurb: "Warm, bouncy, and fond of belly rubs.",
    ear: 1.05,
    belly: 1.35,
    chin: 1,
    back: 1.12,
    bath: 0.85,
    learn: 1.15,
    play: 1.15,
    tidy: 0.9,
    social: 1.25,
    burn: 1.05,
  },
  velvet: {
    id: "velvet",
    label: "Velvet",
    blurb: "Quiet and tidy. Melts when you scratch their ears.",
    ear: 1.45,
    belly: 0.72,
    chin: 1.2,
    back: 1.05,
    bath: 1.12,
    learn: 1,
    play: 0.82,
    tidy: 1.25,
    social: 0.78,
    burn: 0.92,
  },
  spark: {
    id: "spark",
    label: "Spark",
    blurb: "Impatient and brilliant at games. Bored by baths.",
    ear: 0.9,
    belly: 0.84,
    chin: 1,
    back: 0.95,
    bath: 0.46,
    learn: 1.22,
    play: 1.45,
    tidy: 0.7,
    social: 1,
    burn: 1.12,
  },
  moss: {
    id: "moss",
    label: "Moss",
    blurb: "Stubborn and sweet. Trust arrives slowly.",
    ear: 1.1,
    belly: 0.62,
    chin: 1.28,
    back: 1.16,
    bath: 0.7,
    learn: 0.74,
    play: 0.88,
    tidy: 1,
    social: 0.68,
    burn: 0.95,
  },
  puff: {
    id: "puff",
    label: "Puff",
    blurb: "A soft clown. Loves company and hates being grubby.",
    ear: 1.08,
    belly: 1.16,
    chin: 1,
    back: 1.02,
    bath: 1.2,
    learn: 0.96,
    play: 1.02,
    tidy: 1.18,
    social: 1.22,
    burn: 0.98,
  },
};

const coat = (name, body, belly, ear, accent, nose, eye) => ({
  name, body, belly, ear, accent, nose, eye,
});

export const BREEDS = [
  {
    id: "butter",
    species: "dog",
    name: "Butter Mutt",
    persona: "sunny",
    blurb: "A sunny mixed breed with a curl in the tail and a talent for being underfoot.",
    ear: "floppy",
    tail: "curl",
    fluff: 0.18,
    leg: 1,
    size: 1,
    beard: false,
    stripes: false,
    coats: [
      coat("Honey", "#e2a84a", "#f6e2c4", "#c4843a", "#f4d7a2", "#5a382e", "#3a2a22"),
      coat("Cocoa", "#8d5a3c", "#e6c8a8", "#6e412c", "#d9a57a", "#3a241c", "#2a1c16"),
      coat("Gold", "#f0c56e", "#fff1d4", "#e0a84a", "#fff8ea", "#6a4632", "#3a2a22"),
    ],
  },
  {
    id: "pocket",
    species: "dog",
    name: "Pocket Herder",
    persona: "spark",
    blurb: "Small, sharp, and convinced the day should go faster.",
    ear: "point",
    tail: "short",
    fluff: 0.08,
    leg: 0.92,
    size: 0.78,
    beard: false,
    stripes: false,
    coats: [
      coat("Black-tan", "#2c2c2c", "#d7a15a", "#3a3a3a", "#d7a15a", "#1a1a1a", "#1a1a1a"),
      coat("Sable", "#c48a4a", "#f0ddc0", "#3a322c", "#2c2c2c", "#3a241c", "#2a1c16"),
      coat("Ash", "#8d97a0", "#e6eef2", "#5c6770", "#dfe7ee", "#3a4048", "#243038"),
    ],
  },
  {
    id: "cloud",
    species: "dog",
    name: "Cloud Hound",
    persona: "puff",
    blurb: "A large, quiet puff of dog. The ears are mostly rumor.",
    ear: "tiny",
    tail: "pom",
    fluff: 0.9,
    leg: 0.85,
    size: 1.14,
    beard: false,
    stripes: false,
    coats: [
      coat("Cloud", "#f7f4ee", "#ffffff", "#efe8dc", "#f0e2c8", "#c4a090", "#6a7a88"),
      coat("Apricot", "#f0c2a0", "#fff5ee", "#e8a888", "#e8a888", "#a86858", "#5a4038"),
      coat("Mist", "#b7bcc4", "#eef1f4", "#9aa3ad", "#8b939e", "#6a625e", "#3a4450"),
    ],
  },
  {
    id: "river",
    species: "dog",
    name: "River Retriever",
    persona: "velvet",
    blurb: "Wavy coat, soft mouth, and a patient way of watching the door.",
    ear: "floppy",
    tail: "feather",
    fluff: 0.28,
    leg: 1,
    size: 1.06,
    beard: false,
    stripes: false,
    coats: [
      coat("Chestnut", "#a85a32", "#f0d2b4", "#8a4424", "#d9a57a", "#4a2c22", "#2a1c16"),
      coat("Cream", "#f1ddb8", "#fff8ee", "#e2c49a", "#fff8ea", "#a87868", "#5a4038"),
      coat("Ink", "#2a2e32", "#c9b8a4", "#1e2226", "#3a4048", "#1a1a1a", "#111418"),
    ],
  },
  {
    id: "dusk",
    species: "dog",
    name: "Dusk Terrier",
    persona: "moss",
    blurb: "Short legs, a serious beard, and opinions about everything.",
    ear: "point",
    tail: "stub",
    fluff: 0.12,
    leg: 0.62,
    size: 0.86,
    beard: true,
    stripes: false,
    coats: [
      coat("Pepper", "#5c5a57", "#d9cbb8", "#3e3c3a", "#2e2c2a", "#2a2420", "#1a1614"),
      coat("Biscuit", "#c69a62", "#f3e2c4", "#a67c42", "#8a6240", "#5a382e", "#3a2a22"),
      coat("Piebald", "#2a2a2a", "#f4f1ea", "#1c1c1c", "#f7f4ee", "#1a1a1a", "#111"),
    ],
  },
  {
    id: "meadow",
    species: "dog",
    name: "Meadow Spaniel",
    persona: "sunny",
    blurb: "Long ears, a feathered chest, and a heart that lives in your lap.",
    ear: "long",
    tail: "feather",
    fluff: 0.38,
    leg: 0.95,
    size: 1,
    beard: false,
    stripes: false,
    coats: [
      coat("Liver", "#7a4a3a", "#f0d8c8", "#5e3428", "#a86a52", "#4a2c22", "#2a1c16"),
      coat("Gold", "#e2b15a", "#fff1d0", "#c48a3a", "#f6e2a8", "#6a4632", "#3a2a22"),
      coat("Black", "#242424", "#f0e6d8", "#161616", "#3a3a3a", "#111", "#111"),
    ],
  },
  {
    id: "lantern",
    species: "cat",
    name: "Lantern Shorthair",
    persona: "spark",
    blurb: "A sleek, curious cat who treats sunbeams as furniture.",
    ear: "point",
    tail: "question",
    fluff: 0.05,
    leg: 0.85,
    size: 0.9,
    beard: false,
    stripes: false,
    coats: [
      coat("Lantern", "#e07a32", "#f8d7b4", "#c45e22", "#f2c09a", "#c47878", "#d4a017"),
      coat("Cream", "#f3ddc4", "#fff8f2", "#e2c4a8", "#fff", "#d4a090", "#c4a060"),
      coat("Flame", "#d4552a", "#f6c8b0", "#b03e1c", "#e87848", "#a85a58", "#c48a18"),
    ],
  },
  {
    id: "ink",
    species: "cat",
    name: "Ink Spot",
    persona: "velvet",
    blurb: "Mostly shadow, with a neat white shirtfront and a private sense of humor.",
    ear: "point",
    tail: "slim",
    fluff: 0.05,
    leg: 0.85,
    size: 0.9,
    beard: false,
    stripes: false,
    coats: [
      coat("Tuxedo", "#2a2a2a", "#f7f4ee", "#1c1c1c", "#f7f4ee", "#c47878", "#c6a44a"),
      coat("Black", "#1c1c1c", "#2a2a2a", "#111", "#3a3a3a", "#1a1a1a", "#c6a44a"),
      coat("White", "#f7f4ee", "#ffffff", "#efe8dc", "#2a2a2a", "#d4a090", "#6a8a58"),
    ],
  },
  {
    id: "pebble",
    species: "cat",
    name: "Pebble Fold",
    persona: "puff",
    blurb: "Round, folded ears, and a talent for sleeping in the warmest square of floor.",
    ear: "fold",
    tail: "slim",
    fluff: 0.22,
    leg: 0.8,
    size: 0.92,
    beard: false,
    stripes: false,
    coats: [
      coat("Pebble", "#a9adb2", "#e6e8ea", "#8e949c", "#c5c8cc", "#c47878", "#7a8a98"),
      coat("Blue", "#8ea4b5", "#d5e4ee", "#6e8a9c", "#b7c9d4", "#c47878", "#6a8a58"),
      coat("Fawn", "#e0c2a4", "#fff3e6", "#c9a484", "#f0d8c0", "#c47878", "#c4a060"),
    ],
  },
  {
    id: "moss",
    species: "cat",
    name: "Moss Longhair",
    persona: "moss",
    blurb: "A plume of a cat. Affection is offered, never chased.",
    ear: "point",
    tail: "plume",
    fluff: 0.82,
    leg: 0.8,
    size: 0.98,
    beard: false,
    stripes: false,
    coats: [
      coat("Cream", "#f0e2c8", "#fff8ee", "#e2d0b0", "#fff", "#d4a090", "#c4a060"),
      coat("Smoke", "#8a847c", "#d9d3cc", "#6e6860", "#5c564e", "#a87870", "#8aaa70"),
      coat("Cocoa", "#a67c52", "#f0d8c0", "#8a5e3a", "#c49a72", "#a86858", "#c4a060"),
    ],
  },
  {
    id: "stripe",
    species: "cat",
    name: "Stripe Alley",
    persona: "spark",
    blurb: "Mackerel stripes and a mischievous step. Nothing on a shelf is safe.",
    ear: "point",
    tail: "question",
    fluff: 0.1,
    leg: 0.85,
    size: 0.9,
    beard: false,
    stripes: true,
    coats: [
      coat("Tabby", "#c48a4a", "#f0ddc0", "#a86a32", "#6a4a2a", "#c47878", "#7aaa48"),
      coat("Gray tabby", "#a3a8ae", "#e4e7ea", "#7a828a", "#5c646c", "#c47878", "#7aaa48"),
      coat("Orange tabby", "#e09048", "#f8dcc0", "#c47030", "#b85a20", "#c47878", "#d4a017"),
    ],
  },
];

const breedMap = Object.fromEntries(BREEDS.map((b) => [b.id, b]));

export function breedById(id) {
  return breedMap[id] || BREEDS[0];
}

export function coatOf(pet) {
  const b = breedById(pet.breed);
  const i = Math.max(0, Math.min(b.coats.length - 1, pet.coat | 0));
  return b.coats[i];
}

export const TRICKS = [
  { id: "sit", label: "Sit", gesture: "swipe-down", hint: "A short swipe down their back." },
  { id: "down", label: "Lie down", gesture: "swipe-down-long", hint: "A longer swipe downward." },
  { id: "shake", label: "Shake", gesture: "tap-paw", hint: "Tap a front paw." },
  { id: "spin", label: "Spin", gesture: "circle", hint: "Draw a circle around them." },
  { id: "beg", label: "Beg", gesture: "swipe-up", hint: "Swipe upward." },
  { id: "roll", label: "Roll over", gesture: "swipe-side", hint: "Swipe sideways across them." },
];

export const TRICK_WORDS = ["Sit", "Down", "Paw", "Spin", "Please", "Over", "Biscuit", "Moon", "Banana", "Twirl"];

export const NAMES = [
  "Miso", "Bramble", "Pip", "Noodle", "Cinder", "Pebble", "Juniper", "Otter",
  "Biscuit", "Plum", "Hickory", "Moth", "Marlow", "Fig", "Wren", "Barley",
  "Maple", "Nimbus", "Thistle", "Pudding", "Cobble", "Inkwell", "Clover", "Sable", "Posy",
];

export const PALS = [
  { name: "Otter", breed: "Pocket Herder" },
  { name: "Fig", breed: "Butter Mutt" },
  { name: "Wren", breed: "Meadow Spaniel" },
  { name: "Cobble", breed: "Dusk Terrier" },
  { name: "Nimbus", breed: "Cloud Hound" },
  { name: "Posy", breed: "River Retriever" },
];

export const ITEMS = {
  kibble: { id: "kibble", name: "Clover kibble", kind: "food", price: 8, stack: true, hunger: 36, happy: 2, blurb: "Everyday crunch. Cats eat it, and hope for fish." },
  stew: { id: "stew", name: "Garden stew", kind: "food", price: 16, stack: true, hunger: 56, happy: 6, energy: 6, blurb: "A warm bowl. Fills them up and perks them a little." },
  fish: { id: "fish", name: "River fish", kind: "food", price: 14, stack: true, hunger: 44, happy: 2, catHappy: 12, blurb: "Cats light up. Dogs are politely confused." },
  biscuit: { id: "biscuit", name: "Training biscuit", kind: "food", price: 10, stack: true, hunger: 14, happy: 10, energy: 2, train: true, blurb: "Small, loud, and very persuasive." },
  broth: { id: "broth", name: "Warm broth", kind: "food", price: 9, stack: true, hunger: 8, thirst: 48, happy: 3, energy: 4, blurb: "A drink and a snack in one bowl." },
  ball: { id: "ball", name: "Garden ball", kind: "toy", price: 0, unique: true, blurb: "Scuffed, green, and always underfoot." },
  rope: { id: "rope", name: "Tug rope", kind: "toy", price: 0, unique: true, blurb: "A braided rope with a knot at each end." },
  feather: { id: "feather", name: "Feather wand", kind: "toy", price: 0, unique: true, blurb: "A wand with a soft feather. Cats take this personally." },
  pointer: { id: "pointer", name: "Light pointer", kind: "toy", price: 0, unique: true, blurb: "A dot of light. Nothing to catch, which is the fun." },
  disc: { id: "disc", name: "Meadow disc", kind: "toy", price: 24, unique: true, blurb: "For long throws in the yard and at the Meadow Ring." },
  moth: { id: "moth", name: "Soft moth", kind: "toy", price: 18, unique: true, blurb: "A stuffed moth that squeaks when you tap it." },
  collar_clay: { id: "collar_clay", name: "Clay collar", kind: "wear", slot: "collar", look: "collar", price: 20, unique: true, color: "#d4784a", blurb: "A warm band with a tiny brass tag." },
  collar_ink: { id: "collar_ink", name: "Ink collar", kind: "wear", slot: "collar", look: "collar", price: 22, unique: true, color: "#24312c", blurb: "A dark band and a pale tag." },
  bandana: { id: "bandana", name: "Berry bandana", kind: "wear", slot: "collar", look: "bandana", price: 16, unique: true, color: "#c44b5a", blurb: "Tied loose at the neck." },
  bow_berry: { id: "bow_berry", name: "Berry bow", kind: "wear", slot: "bow", look: "bow", price: 18, unique: true, color: "#c44b5a", blurb: "A small bow that sits by an ear." },
  bow_cream: { id: "bow_cream", name: "Cream bow", kind: "wear", slot: "bow", look: "bow", price: 18, unique: true, color: "#fff8ef", blurb: "Pale ribbon. Shows up best on dark fur." },
  hat_knit: { id: "hat_knit", name: "Moss cap", kind: "wear", slot: "hat", look: "knit", price: 32, unique: true, color: "#2f4a3c", blurb: "A knit cap with a pom. Ears find a way out." },
  hat_sun: { id: "hat_sun", name: "Sun hat", kind: "wear", slot: "hat", look: "sun", price: 34, unique: true, color: "#f2d48a", blurb: "A brim for bright walks and bright windows." },
  rug_plain: { id: "rug_plain", name: "Plain oval rug", kind: "decor", slot: "rug", look: "plain", price: 0, unique: true, blurb: "The rug that came with the room." },
  rug_leaf: { id: "rug_leaf", name: "Leaf rug", kind: "decor", slot: "rug", look: "leaf", price: 26, unique: true, blurb: "A sage oval for the middle of the floor." },
  rug_stripe: { id: "rug_stripe", name: "Stripe rug", kind: "decor", slot: "rug", look: "stripe", price: 26, unique: true, blurb: "Clay and cream bands." },
  plant: { id: "plant", name: "Window fern", kind: "decor", slot: "plant", price: 22, unique: true, blurb: "A fern that forgives missed waterings. You might not." },
  lamp: { id: "lamp", name: "Clay lamp", kind: "decor", slot: "lamp", price: 30, unique: true, blurb: "A short lamp for dusk in the room." },
  poster: { id: "poster", name: "Clover print", kind: "decor", slot: "poster", price: 18, unique: true, blurb: "A print of a clover. Nothing famous. Just nice." },
  bed: { id: "bed", name: "Round bed", kind: "decor", slot: "bed", price: 36, unique: true, blurb: "A donut of a bed. Sleepy pets drift toward it." },
  perch: { id: "perch", name: "Willow perch", kind: "decor", slot: "perch", price: 28, unique: true, blurb: "A high shelf. Cats relax when the room has one." },
  wall_dawn: { id: "wall_dawn", name: "Dawn walls", kind: "decor", slot: "wall", look: "dawn", price: 24, unique: true, blurb: "Warm clay-pink walls." },
  wall_moss: { id: "wall_moss", name: "Moss walls", kind: "decor", slot: "wall", look: "moss", price: 24, unique: true, blurb: "A quiet green room." },
};

export function itemsForSale() {
  return Object.values(ITEMS).filter((item) => item.price > 0);
}

export const RANKS = [
  { id: "new", name: "Unranked", prize: 0 },
  { id: "participant", name: "Participant", prize: 8 },
  { id: "bronze", name: "Bronze", prize: 18 },
  { id: "silver", name: "Silver", prize: 32 },
  { id: "gold", name: "Gold", prize: 50 },
  { id: "rosette", name: "Rosette", prize: 72 },
];

/** Score cutoffs for ranks 1 through 5. */
export const RANK_SCORE = {
  disc: [1, 70, 140, 220, 320],
  agility: [1, 240, 400, 560, 720],
  obedience: [1, 120, 220, 330, 440],
};

export const ENTRY_FEE = 4;
export const ADOPT_COST = 80;
export const MAX_PETS = 4;
export const MAX_AWAY_MS = 72 * 60 * 60 * 1000;

export const METER_LABELS = [
  ["hunger", "Fed"],
  ["thirst", "Water"],
  ["clean", "Clean"],
  ["happy", "Happy"],
  ["energy", "Energy"],
];
