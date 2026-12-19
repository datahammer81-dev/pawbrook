/** Rules, decay, and save sanitizing. No DOM. */

import {
  ADOPT_COST,
  BREEDS,
  ENTRY_FEE,
  ITEMS,
  MAX_AWAY_MS,
  MAX_PETS,
  PERSONALITIES,
  RANK_SCORE,
  RANKS,
  TRICKS,
  breedById,
} from "./data.js";

export function clamp(v, a = 0, b = 100) {
  v = Number(v);
  if (!Number.isFinite(v)) v = a;
  return Math.max(a, Math.min(b, v));
}

export function clamp01(v) {
  return clamp(v, 0, 1);
}

function num(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function hash(s) {
  let h = 2166136261;
  const str = String(s);
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed) {
  let x = seed || 1;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

export function cleanName(s) {
  const cleaned = String(s || "")
    .replace(/[^\p{L}\p{N} '\-]/gu, "")
    .trim()
    .slice(0, 14);
  return cleaned;
}

export function normalizeWord(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 16);
}

const ZONE_KEYS = ["ear", "belly", "chin", "back", "bath", "learn", "play", "tidy", "social", "burn"];

function personalityFor(breed, raw, seed) {
  const base = PERSONALITIES[breed.persona] || PERSONALITIES.sunny;
  const p = {
    id: base.id,
    label: base.label,
    blurb: base.blurb,
    ear: base.ear,
    belly: base.belly,
    chin: base.chin,
    back: base.back,
    bath: base.bath,
    learn: base.learn,
    play: base.play,
    tidy: base.tidy,
    social: base.social,
    burn: base.burn || 1,
  };
  if (raw && typeof raw === "object") {
    for (const key of ZONE_KEYS) {
      if (typeof raw[key] === "number") p[key] = clamp(raw[key], 0.35, 1.9);
    }
    if (typeof raw.label === "string") p.label = raw.label.slice(0, 24);
    if (typeof raw.blurb === "string") p.blurb = raw.blurb.slice(0, 160);
    if (typeof raw.id === "string") p.id = raw.id.slice(0, 24);
    return p;
  }
  const roll = rng(seed);
  p.ear = clamp(p.ear + (roll() - 0.5) * 0.16, 0.4, 1.8);
  p.belly = clamp(p.belly + (roll() - 0.5) * 0.16, 0.4, 1.8);
  p.learn = clamp(p.learn + (roll() - 0.5) * 0.1, 0.6, 1.5);
  p.burn = clamp((p.burn || 1) + (roll() - 0.5) * 0.1, 0.85, 1.15);
  return p;
}

function makeMarkings(pet) {
  const breed = breedById(pet.breed);
  const roll = rng(pet.seed || 1);
  const marks = [];
  if (breed.stripes) {
    for (let i = 0; i < 4; i++) {
      marks.push({
        x: Math.round(-18 + roll() * 36),
        y: Math.round(-18 + roll() * 26),
        r: Math.round(6 + roll() * 5),
        stripe: 1,
      });
    }
  } else {
    const count = breed.species === "cat" ? 2 : 3;
    for (let i = 0; i < count; i++) {
      if (roll() < 0.3) continue;
      marks.push({
        x: Math.round(-22 + roll() * 44),
        y: Math.round(-14 + roll() * 26),
        r: Math.round(5 + roll() * 6),
        stripe: 0,
      });
    }
  }
  return marks;
}

export function blankState() {
  return {
    version: 1,
    money: 40,
    lastSeen: Date.now(),
    tutorialStep: 0,
    sound: true,
    activeId: null,
    pets: [],
    owned: { kibble: 3, biscuit: 1, ball: 1, rope: 1, feather: 1, pointer: 1, rug_plain: 1 },
    decor: {
      rug: "rug_plain",
      plant: null,
      lamp: null,
      poster: null,
      bed: null,
      perch: null,
      wall: null,
    },
    records: {
      disc: { best: 0, rank: 0, played: 0 },
      agility: { best: 0, rank: 0, played: 0 },
      obedience: { best: 0, rank: 0, played: 0 },
    },
    walkCount: 0,
  };
}

export function createPet({ breed, name, coat }) {
  const b = breedById(breed);
  const id = "p" + Math.random().toString(36).slice(2, 10);
  const seed = hash(id + ":" + b.id + ":" + (coat || 0));
  const pet = {
    id,
    species: b.species,
    breed: b.id,
    name: cleanName(name) || "Friend",
    coat: clamp(coat | 0, 0, b.coats.length - 1),
    seed,
    personality: personalityFor(b, null, seed),
    markings: [],
    needs: { hunger: 84, thirst: 80, clean: 93, happy: 70, energy: 78 },
    bond: 12,
    tricks: [],
    practice: {},
    accessories: { collar: null, bow: null, hat: null },
    fetch: 8,
    bladder: b.species === "dog" ? 0.2 : 0,
    lastPlayReward: 0,
    lastGift: 0,
    lastNap: 0,
  };
  pet.markings = makeMarkings(pet);
  return pet;
}

function copyNeeds(needs, fallback) {
  const src = needs && typeof needs === "object" ? needs : {};
  return {
    hunger: clamp(num(src.hunger, fallback.hunger)),
    thirst: clamp(num(src.thirst, fallback.thirst)),
    clean: clamp(num(src.clean, fallback.clean)),
    happy: clamp(num(src.happy, fallback.happy)),
    energy: clamp(num(src.energy, fallback.energy)),
  };
}

function sanitizePet(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (typeof raw.id !== "string" || !raw.id) return null;
  const breed = BREEDS.some((b) => b.id === raw.breed) ? breedById(raw.breed) : breedById("butter");
  const seed = num(raw.seed, hash(raw.id)) >>> 0;
  const pet = {
    id: raw.id.slice(0, 24),
    species: breed.species,
    breed: breed.id,
    name: cleanName(raw.name) || "Friend",
    coat: clamp(raw.coat | 0, 0, breed.coats.length - 1),
    seed,
    personality: personalityFor(breed, raw.personality, seed),
    markings: [],
    needs: copyNeeds(raw.needs, { hunger: 70, thirst: 70, clean: 80, happy: 60, energy: 60 }),
    bond: clamp(num(raw.bond, 10)),
    tricks: [],
    practice: {},
    accessories: { collar: null, bow: null, hat: null },
    fetch: clamp(num(raw.fetch, 8)),
    bladder: clamp01(num(raw.bladder, 0)),
    lastPlayReward: num(raw.lastPlayReward, 0),
    lastGift: num(raw.lastGift, 0),
    lastNap: num(raw.lastNap, 0),
  };
  if (Array.isArray(raw.markings) && raw.markings.length) {
    for (const mark of raw.markings.slice(0, 6)) {
      if (!mark || typeof mark !== "object") continue;
      pet.markings.push({
        x: clamp(num(mark.x, 0), -40, 40),
        y: clamp(num(mark.y, 0), -40, 40),
        r: clamp(num(mark.r, 6), 2, 16),
        stripe: mark.stripe ? 1 : 0,
      });
    }
  }
  if (!pet.markings.length) pet.markings = makeMarkings(pet);
  const seen = new Set();
  if (Array.isArray(raw.tricks)) {
    for (const trick of raw.tricks.slice(0, 6)) {
      if (!trick || !TRICKS.some((t) => t.id === trick.action)) continue;
      if (seen.has(trick.action)) continue;
      const word = normalizeWord(trick.word);
      if (word.length < 2) continue;
      seen.add(trick.action);
      pet.tricks.push({
        action: trick.action,
        word,
        mastery: clamp(num(trick.mastery, 30)),
      });
    }
  }
  if (raw.practice && typeof raw.practice === "object") {
    for (const trick of TRICKS) {
      const value = raw.practice[trick.id];
      if (typeof value === "number" && value > 0) pet.practice[trick.id] = clamp(value, 0, 8);
    }
  }
  return pet;
}

function sanitizeOwned(raw) {
  const owned = {};
  if (!raw || typeof raw !== "object") return { ...blankState().owned };
  for (const id of Object.keys(ITEMS)) {
    const n = raw[id];
    if (typeof n === "number" && n > 0) owned[id] = Math.min(30, Math.floor(n));
  }
  if (!owned.ball) owned.ball = 1;
  if (!owned.rope) owned.rope = 1;
  if (!owned.feather) owned.feather = 1;
  if (!owned.pointer) owned.pointer = 1;
  if (!owned.rug_plain) owned.rug_plain = 1;
  return owned;
}

export function sanitize(raw) {
  if (!raw || typeof raw !== "object") return null;
  const state = blankState();
  state.money = clamp(num(raw.money, 40), 0, 999999);
  let lastSeen = num(raw.lastSeen, Date.now());
  const now = Date.now();
  if (lastSeen > now + 60 * 1000) lastSeen = now;
  if (lastSeen < now - 1000 * 60 * 60 * 24 * 400) lastSeen = now;
  state.lastSeen = lastSeen;
  state.tutorialStep = raw.tutorialStep === -1 ? -1 : clamp(num(raw.tutorialStep, 0), 0, 5);
  state.sound = raw.sound !== false;
  state.walkCount = clamp(num(raw.walkCount, 0), 0, 99999);
  state.owned = sanitizeOwned(raw.owned);
  const decor = raw.decor && typeof raw.decor === "object" ? raw.decor : {};
  for (const slot of ["rug", "plant", "lamp", "poster", "bed", "perch", "wall"]) {
    const id = decor[slot];
    if (typeof id === "string" && ITEMS[id] && ITEMS[id].slot === slot && state.owned[id]) state.decor[slot] = id;
  }
  if (!state.decor.rug) state.decor.rug = "rug_plain";
  for (const kind of ["disc", "agility", "obedience"]) {
    const rec = raw.records && raw.records[kind] ? raw.records[kind] : {};
    state.records[kind] = {
      best: clamp(num(rec.best, 0), 0, 9999),
      rank: clamp(num(rec.rank, 0), 0, 5),
      played: clamp(num(rec.played, 0), 0, 9999),
    };
  }
  if (Array.isArray(raw.pets)) {
    for (const entry of raw.pets.slice(0, MAX_PETS)) {
      const pet = sanitizePet(entry);
      if (pet) state.pets.push(pet);
    }
  }
  for (const pet of state.pets) {
    for (const slot of ["collar", "bow", "hat"]) {
      const id = pet && entryAccessory(entryOf(raw, pet.id), slot);
      if (id && ITEMS[id] && ITEMS[id].slot === slot && state.owned[id]) pet.accessories[slot] = id;
    }
  }
  state.activeId = state.pets.some((p) => p.id === raw.activeId) ? raw.activeId : (state.pets[0] ? state.pets[0].id : null);
  state.version = 1;
  return state;
}

function entryOf(raw, id) {
  if (!raw || !Array.isArray(raw.pets)) return null;
  return raw.pets.find((p) => p && p.id === id) || null;
}

function entryAccessory(entry, slot) {
  if (!entry || !entry.accessories) return null;
  return entry.accessories[slot];
}

export function activePet(state) {
  if (!state || !state.pets.length) return null;
  return state.pets.find((p) => p.id === state.activeId) || state.pets[0];
}

export function adoptCost(state) {
  return state.pets.length === 0 ? 0 : ADOPT_COST;
}

export function preferenceLine(pet) {
  const p = pet.personality;
  const zones = [
    ["ear scratches", p.ear],
    ["belly rubs", p.belly],
    ["chin scritches", p.chin],
    ["long strokes", p.back],
  ].sort((a, b) => b[1] - a[1]);
  const bath = p.bath < 0.7 ? "Not keen on baths." : p.bath > 1.05 ? "Loves a bath." : "Puts up with baths.";
  return `Loves ${zones[0][0]}. ${bath}`;
}

export function applyDue(state, now = Date.now()) {
  let dt = now - state.lastSeen;
  if (!Number.isFinite(dt) || dt < 0) {
    state.lastSeen = now;
    return { dt: 0, sim: 0, capped: false, pets: [] };
  }
  const capped = dt > MAX_AWAY_MS;
  const sim = Math.min(dt, MAX_AWAY_MS);
  const pets = [];
  if (sim >= 5000) {
    for (const pet of state.pets) pets.push(decayPet(state, pet, sim));
  }
  state.lastSeen = now;
  return { dt, sim, capped, pets };
}

function decayPet(state, pet, sim) {
  const before = { ...pet.needs, bond: pet.bond, bladder: pet.bladder };
  const hours = sim / 3600000;
  const burn = pet.personality.burn || 1;
  pet.needs.hunger = clamp(pet.needs.hunger - 9 * burn * hours);
  pet.needs.thirst = clamp(pet.needs.thirst - 11 * burn * hours);
  pet.needs.clean = clamp(pet.needs.clean - 3.2 * hours);
  let happyRate = 4.5;
  if (pet.needs.hunger < 25 || pet.needs.thirst < 25) happyRate += 4;
  if (pet.needs.clean < 22) happyRate += 2;
  if (pet.species === "cat" && state.decor.perch) happyRate *= 0.72;
  pet.needs.happy = clamp(pet.needs.happy - happyRate * hours);
  pet.needs.energy = clamp(pet.needs.energy - 5 * burn * hours);
  if (hours > 8 && pet.needs.happy < 35) pet.bond = clamp(pet.bond - hours * 0.35);
  if (pet.species === "dog") pet.bladder = clamp01((pet.bladder || 0) + hours * 0.05);
  return {
    id: pet.id,
    name: pet.name,
    species: pet.species,
    before,
    after: { ...pet.needs, bond: pet.bond, bladder: pet.bladder },
  };
}

export function useFood(state, pet, id) {
  const item = ITEMS[id];
  if (!item || item.kind !== "food") return { ok: false, reason: "That is not food." };
  if (!state.owned[id]) return { ok: false, reason: "None left in the cupboard." };
  const fillsHunger = (item.hunger || 0) > 0 && pet.needs.hunger < 94;
  const fillsThirst = (item.thirst || 0) > 0 && pet.needs.thirst < 90;
  if (!fillsHunger && !fillsThirst) return { ok: false, reason: `${pet.name} is full.` };
  state.owned[id] -= 1;
  if (state.owned[id] <= 0) delete state.owned[id];
  pet.needs.hunger = clamp(pet.needs.hunger + (item.hunger || 0));
  pet.needs.thirst = clamp(pet.needs.thirst + (item.thirst || 0));
  pet.needs.energy = clamp(pet.needs.energy + (item.energy || 0));
  let happy = item.happy || 0;
  let note = `${pet.name} eats.`;
  if (pet.species === "cat" && item.catHappy) {
    happy += item.catHappy;
    note = `${pet.name} is delighted by the fish.`;
  } else if (pet.species === "cat" && id === "kibble") {
    happy = 0;
    note = `${pet.name} eats the kibble, and looks betrayed.`;
  } else if (pet.species === "dog" && id === "fish") {
    happy = 1;
    note = `${pet.name} eats the fish, a little puzzled.`;
  } else if (item.train) {
    note = `${pet.name} crunches a biscuit, eyes bright.`;
  }
  pet.needs.happy = clamp(pet.needs.happy + happy);
  pet.bond = clamp(pet.bond + 1.2);
  return { ok: true, note };
}

export function drink(pet) {
  if (pet.needs.thirst > 95) return { ok: false, reason: `${pet.name} is not thirsty.` };
  pet.needs.thirst = clamp(pet.needs.thirst + 68);
  if (pet.species === "dog") pet.bladder = clamp01((pet.bladder || 0) + 0.28);
  pet.bond = clamp(pet.bond + 0.4);
  return { ok: true, note: `${pet.name} drinks.` };
}

export function brushAmount(pet, amount) {
  const before = pet.needs.clean;
  pet.needs.clean = clamp(before + amount);
  const gained = pet.needs.clean - before;
  if (gained > 0) {
    pet.needs.happy = clamp(pet.needs.happy + gained * 0.12 * (pet.personality.tidy || 1));
    pet.bond = clamp(pet.bond + gained * 0.015);
  }
  return gained;
}

export function finishBath(pet) {
  pet.needs.clean = 100;
  const love = pet.personality.bath || 1;
  const happyDelta = love >= 1 ? 8 : love >= 0.7 ? 3 : 1;
  pet.needs.happy = clamp(pet.needs.happy + happyDelta);
  pet.bond = clamp(pet.bond + 2);
  pet.needs.energy = clamp(pet.needs.energy - 4);
  return love >= 0.7
    ? `${pet.name} shakes dry, pleased.`
    : `${pet.name} is clean, and only a little offended.`;
}

export function nap(pet, now) {
  if (now - (pet.lastNap || 0) < 20000) return { ok: false, reason: "Give them a moment." };
  if (pet.needs.energy > 92) return { ok: false, reason: `${pet.name} is wide awake.` };
  pet.lastNap = now;
  pet.needs.energy = clamp(pet.needs.energy + 36);
  pet.needs.hunger = clamp(pet.needs.hunger - 3);
  pet.needs.happy = clamp(pet.needs.happy + 2);
  return { ok: true, note: `${pet.name} curls up for a short nap.` };
}

export function buy(state, id) {
  const item = ITEMS[id];
  if (!item || !(item.price > 0)) return { ok: false, reason: "That is not for sale." };
  if (item.unique && state.owned[id]) return { ok: false, reason: "You already have that." };
  if (item.stack && (state.owned[id] || 0) >= 20) return { ok: false, reason: "The cupboard is full." };
  if (state.money < item.price) return { ok: false, reason: "Not enough clovers." };
  state.money -= item.price;
  state.owned[id] = (state.owned[id] || 0) + 1;
  return { ok: true };
}

export function equipWear(state, pet, id) {
  const item = ITEMS[id];
  if (!item || item.kind !== "wear") return { ok: false, reason: "That cannot be worn." };
  if (!state.owned[id]) return { ok: false, reason: "You do not own that." };
  const slot = item.slot;
  pet.accessories[slot] = pet.accessories[slot] === id ? null : id;
  return { ok: true, on: pet.accessories[slot] === id };
}

export function toggleDecor(state, id) {
  const item = ITEMS[id];
  if (!item || item.kind !== "decor") return { ok: false, reason: "That stays in the shop." };
  if (!state.owned[id]) return { ok: false, reason: "You do not own that." };
  const slot = item.slot;
  if (state.decor[slot] === id) {
    state.decor[slot] = slot === "rug" ? "rug_plain" : null;
    return { ok: true, on: false };
  }
  state.decor[slot] = id;
  return { ok: true, on: true };
}

export function rehome(state, id) {
  const index = state.pets.findIndex((p) => p.id === id);
  if (index < 0) return null;
  const [pet] = state.pets.splice(index, 1);
  if (state.activeId === id) state.activeId = state.pets[0] ? state.pets[0].id : null;
  return pet;
}

export function practiceNeed(pet) {
  return pet.personality.learn >= 1 ? 3 : 4;
}

export function addPractice(pet, action) {
  if (!pet.practice) pet.practice = {};
  pet.practice[action] = Math.min(8, (pet.practice[action] || 0) + 1);
  const trick = pet.tricks.find((t) => t.action === action);
  if (trick) trick.mastery = clamp(trick.mastery + 4);
  const needed = practiceNeed(pet);
  return { progress: pet.practice[action], needed, ready: pet.practice[action] >= needed };
}

export function nameTrick(pet, action, rawWord) {
  if (!TRICKS.some((t) => t.id === action)) return { ok: false, reason: "Unknown trick." };
  const word = normalizeWord(rawWord);
  if (word.length < 2) return { ok: false, reason: "Use at least two letters." };
  if (pet.tricks.some((t) => t.word === word && t.action !== action)) {
    return { ok: false, reason: "That word is already a different trick." };
  }
  let trick = pet.tricks.find((t) => t.action === action);
  if (trick) trick.word = word;
  else pet.tricks.push({ action, word, mastery: 36 });
  return { ok: true, word };
}

export function matchWord(pet, raw) {
  const word = normalizeWord(raw);
  if (!word) return null;
  const exact = pet.tricks.find((t) => t.word === word);
  if (exact) return exact;
  return pet.tricks.find((t) => word.includes(t.word)) || null;
}

export function canPerform(pet, trick) {
  if (!trick) return "They do not know that word.";
  if (pet.needs.energy < 12) return "Too tired to listen.";
  if (pet.needs.hunger < 10) return "Too hungry to focus.";
  if (pet.needs.happy < 12) return "Too glum to perform.";
  if (pet.personality.learn < 0.9 && pet.bond < 18) return "They are not sure they trust this yet.";
  if (trick.mastery < 15) return "That trick is still shaky.";
  return null;
}

export function rewardRecall(pet, trick) {
  trick.mastery = clamp(trick.mastery + 6);
  pet.bond = clamp(pet.bond + 1.5);
  pet.needs.happy = clamp(pet.needs.happy + 3);
  pet.needs.energy = clamp(pet.needs.energy - 3);
}

export function judgeThrow(pet, distNorm, loft) {
  const skill = pet.fetch || 0;
  const energy = pet.needs.energy;
  let maxCatch = 0.4 + skill * 0.0055 + energy * 0.0018;
  if (pet.species === "cat") maxCatch -= 0.1;
  const out = distNorm > 0.96;
  const caught = !out && distNorm > 0.08 && distNorm < maxCatch;
  let score = 0;
  if (!out && caught) {
    score = Math.round(16 + distNorm * 78);
    if (loft > 0.75 && skill > 18) score += 16;
  } else if (!out) score = 6;
  return { caught, out, score };
}

export function noteCatch(pet, caught) {
  pet.fetch = clamp((pet.fetch || 0) + (caught ? 5 : 1));
}

export function entryFee(state, kind) {
  const rec = state.records[kind];
  if (!rec || rec.played === 0) return 0;
  return ENTRY_FEE;
}

export function payEntry(state, kind) {
  const fee = entryFee(state, kind);
  if (state.money < fee) return { ok: false, fee };
  state.money -= fee;
  return { ok: true, fee };
}

export function rankFor(kind, score) {
  const cuts = RANK_SCORE[kind] || RANK_SCORE.disc;
  if (!(score > 0)) return 0;
  let rank = 0;
  for (let i = 0; i < cuts.length; i++) if (score >= cuts[i]) rank = i + 1;
  return rank;
}

export function finishContest(state, kind, score, rival) {
  const rank = rankFor(kind, score);
  const info = RANKS[rank];
  const rec = state.records[kind];
  rec.played += 1;
  if (score > rec.best) rec.best = Math.round(score);
  if (rank > rec.rank) rec.rank = rank;
  const beat = score > (rival || 0) && score > 0;
  const bonus = beat ? 6 : 0;
  const prize = info.prize + bonus;
  state.money += prize;
  return {
    kind,
    rank,
    name: info.name,
    prize,
    bonus,
    score: Math.round(score),
    rival: Math.round(rival || 0),
    beat,
  };
}

export function grantGift(state, gift) {
  if (!gift) return "";
  if (gift.clovers) {
    state.money += gift.clovers;
    return `${gift.clovers} clovers`;
  }
  if (gift.item && ITEMS[gift.item]) {
    const item = ITEMS[gift.item];
    if (item.unique && state.owned[gift.item]) {
      state.money += 6;
      return "6 clovers";
    }
    state.owned[gift.item] = (state.owned[gift.item] || 0) + 1;
    return item.name;
  }
  return "";
}

export function rollGift(rnd) {
  const r = rnd();
  if (r < 0.58) return { clovers: 4 + Math.floor(rnd() * 9) };
  if (r < 0.78) return { item: "biscuit" };
  if (r < 0.9) return { item: "kibble" };
  const wear = ["bow_cream", "bandana", "collar_clay"].filter((id) => ITEMS[id]);
  return { item: wear[Math.floor(rnd() * wear.length)] || "biscuit" };
}

export function zoneMul(pet, zone) {
  const p = pet.personality;
  if (zone === "ear") return p.ear;
  if (zone === "belly") return p.belly;
  if (zone === "chin") return p.chin;
  if (zone === "back") return p.back;
  if (zone === "head") return (p.ear + p.chin) / 2;
  if (zone === "paw") return p.play;
  return 1;
}

export function formatDuration(ms) {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 48) {
    return rest ? `${hours} hour${hours === 1 ? "" : "s"} ${rest} minute${rest === 1 ? "" : "s"}` : `${hours} hour${hours === 1 ? "" : "s"}`;
  }
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}

export function awayLines(report) {
  const lines = [];
  for (const pet of report.pets) {
    const b = pet.before;
    const a = pet.after;
    if (b.hunger - a.hunger > 8) lines.push(`${pet.name} got hungry.`);
    if (b.thirst - a.thirst > 8) lines.push(`${pet.name} got thirsty.`);
    if (b.clean - a.clean > 6) lines.push(`${pet.name} could use a brush.`);
    if (b.happy - a.happy > 8) lines.push(`${pet.name} missed you.`);
    if (b.energy - a.energy > 8) lines.push(`${pet.name} is sleepy.`);
    if (a.hunger < 22 && b.hunger - a.hunger <= 8) lines.push(`${pet.name} could really eat.`);
  }
  if (!lines.length) lines.push("Everyone is much the same.");
  return lines;
}
