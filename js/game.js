/** Pawbrook scene controller. The loop sleeps unless something is moving. */

import { play, unlock } from "./audio.js";
import {
  BREEDS,
  ITEMS,
  NAMES,
  PALS,
  PERSONALITIES,
  RANKS,
  TRICKS,
  TRICK_WORDS,
  MAX_PETS,
  breedById,
  itemsForSale,
} from "./data.js";
import { artGeneration, loadArt, petSrc } from "./art.js";
import { hourBucket, paintWorld, stageAnchor, zoneAt } from "./draw.js";
import { fromCode, loadBest, persist, toCode } from "./save.js";
import {
  activePet,
  addPractice,
  adoptCost,
  applyDue,
  awayLines,
  blankState,
  brushAmount,
  buy,
  canPerform,
  clamp,
  cleanName,
  createPet,
  drink,
  entryFee,
  equipWear,
  finishBath,
  finishContest,
  formatDuration,
  grantGift,
  judgeThrow,
  matchWord,
  nameTrick,
  nap,
  noteCatch,
  payEntry,
  preferenceLine,
  rehome,
  rewardRecall,
  rollGift,
  toggleDecor,
  useFood,
  zoneMul,
} from "./state.js";
import {
  closeModal,
  closeSheet,
  el,
  mount,
  openModal,
  openSheet,
  say,
  setDock,
  setHud,
  setTutorial,
} from "./ui.js";

const TUTORIAL = [
  { title: "Welcome to Pawbrook", body: "This is your room. The bars up top are how your pet is doing. They keep changing while the app is closed.", next: "Next" },
  { title: "A real hello", body: "Drag along their back. Scratch the ears. If they flop over, try a belly rub.", next: "I said hello", wait: "stroke" },
  { title: "Bowls", body: "Tap the food bowl, or the button here. The water bowl is a free drink.", next: "Next", wait: "feed", extra: "Feed" },
  { title: "Brush and bath", body: "Open Care to brush dirt away, or run a bath: soap, scrub, then rinse the suds.", next: "Next" },
  { title: "Tricks, toys, the lane", body: "Teach a trick by repeating the gesture, then name it. Swipe to throw a toy. Dogs walk a route you draw. Cats chase a feather or a light.", next: "Next" },
  { title: "The Meadow Ring", body: "Contests pay clovers for Bramble Market. Pets stay saved on this phone. Export a backup code from More.", next: "Start living" },
];

const suds = Array.from({ length: 36 }, () => ({ on: false, x: 0, y: 0, r: 12, life: 1 }));
const drops = Array.from({ length: 28 }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0.4 }));
const sparkles = Array.from({ length: 14 }, () => ({ on: false, x: 0, y: 0, age: 0, life: 0.45 }));
const confetti = Array.from({ length: 18 }, () => ({ on: false, x: 0, y: 0, age: 0, life: 1.2, color: "#d4784a", vy: 40 }));
const view = { fx: {} };
const ballFx = { x: 0, y: 0, kind: "ball" };
const laser = { on: false, x: 0, y: 0, tx: 0, ty: 0 };
const feather = { on: false, x: 0, y: 0, tx: 0, ty: 0, hx: 0, hy: 0 };
const rope = { on: false, x1: 0, y1: 0, x2: 0, y2: 0 };
const brushFx = { x: 0, y: 0 };
const token = { x: 0, y: 0 };
const layout = { w: 360, h: 560, scale: 1, petX: 180, petY: 400, food: { x: 70, y: 400, r: 36 }, water: { x: 290, y: 400, r: 36 } };

let dom = null;
let state = null;
let anim = null;
let action = null;
let bath = null;
let preview = null;
let route = [];
let draft = { species: "dog", breed: "butter", coat: 0, name: "" };
let mode = freshMode();
let ready = false;
let hiddenOnce = false;
let awayStamp = 0;
let deferredPrompt = null;
let pointerId = null;
let pointerDown = false;
let downTarget = null;
let gesture = [];
let strokeCarry = 0;
let pokeTimes = [];
let stageRect = null;
let lastNow = 0;
let raf = 0;
let timer = 0;
let running = false;
let activeUntil = 0;
let idleInterval = 520;
let decayTimer = 0;
let dirtyTimer = 0;
let hudAt = 0;
let soundAt = 0;
let statusAt = 0;
let drawMs = 0;
let engage = 0;
let mothCount = 0;
let tugScore = 0;
let tugPrev = null;
let lastMove = 0;
const timers = new Set();
const params = new URLSearchParams(location.search);
const debug = params.has("debug");
const debugZones = params.has("zones");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function freshMode() {
  return {
    name: "boot",
    kind: null,
    toy: null,
    prowl: false,
    running: false,
    lesson: null,
    walk: null,
    score: 0,
    throwsLeft: 0,
    rival: 0,
    index: 0,
    cues: null,
    ag: null,
    waiting: false,
    cueStart: 0,
    drawing: false,
  };
}

export async function start() {
  dom = mount();
  state = (await loadBest()) || blankState();
  const awayFor = Date.now() - state.lastSeen;
  const report = applyDue(state);
  persistNow();
  ready = true;
  buildNav();
  bind();
  measure();
  resetAnim();
  loadArt(() => {
    drawFrame(performance.now());
    wake(500);
  });
  if (!state.pets.length) enterKennel();
  else {
    enterHome(false);
    if (awayFor >= 120000) showAway(awayFor, report);
  }
  startDecay();
  const now = performance.now();
  step(now);
  drawFrame(now);
  startIdle();
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
  });
  if (debug) attachDebug();
}

function bind() {
  dom.fg.addEventListener("pointerdown", onPointerDown, { passive: false });
  dom.fg.addEventListener("pointermove", onPointerMove, { passive: false });
  dom.fg.addEventListener("pointerup", onPointerUp, { passive: false });
  dom.fg.addEventListener("pointercancel", onPointerUp, { passive: false });
  dom.sheetClose.addEventListener("click", () => { closeSheet(); afterSheet(); });
  const soundChip = document.getElementById("sound-chip");
  if (soundChip) soundChip.addEventListener("click", () => {
    state.sound = !state.sound;
    syncSoundChip();
    markDirty();
    if (state.sound) chirp("tap");
  });
  dom.tutNext.addEventListener("click", tutorialNext);
  dom.tutSkip.addEventListener("click", tutorialSkip);
  dom.tutExtra.addEventListener("click", () => showSheet("Cupboard", foodSheet()));
  document.addEventListener("visibilitychange", () => (document.hidden ? onHide() : onShow()));
  window.addEventListener("pagehide", onHide);
  window.addEventListener("pageshow", onShow);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !dom.sheet.hidden && dom.modal.hidden) {
      closeSheet();
      afterSheet();
    }
  });
  if ("ResizeObserver" in window) new ResizeObserver(onResize).observe(dom.stage);
  else window.addEventListener("resize", onResize);
}

function onResize() {
  stageRect = dom.fg.getBoundingClientRect();
  measure();
  if (anim && !action) {
    anim.tx = layout.petX;
    anim.ty = layout.petY;
  }
  drawFrame(performance.now());
}

function buildNav() {
  dom.nav.replaceChildren();
  for (const [id, label] of [["home", "Home"], ["care", "Care"], ["play", "Play"], ["out", "Walk"], ["more", "More"]]) {
    dom.nav.append(el("button", { type: "button", "data-nav": id, text: label, onclick: () => onNav(id) }));
  }
  markNav("home");
}

function onNav(id) {
  unlock();
  if (!activePet(state) && id !== "home") {
    enterKennel();
    return;
  }
  if (id === "home") enterHome(false);
  else if (id === "care") openCare();
  else if (id === "play") openPlayPicker(false);
  else if (id === "out") {
    const pet = activePet(state);
    if (pet && pet.species === "cat") openPlayPicker(true);
    else enterWalk();
  } else openMore();
  markNav(id === "out" ? "out" : id === "play" ? "play" : id === "care" ? "care" : id === "more" ? "more" : "home");
}

function markNav(id) {
  for (const button of dom.nav.querySelectorAll("button")) {
    button.setAttribute("aria-current", button.dataset.nav === id ? "true" : "false");
  }
}

function focusPet() {
  return mode.name === "kennel" ? preview : activePet(state);
}

function resetAnim() {
  anim = {
    pose: "stand",
    x: layout.petX,
    y: layout.petY,
    tx: layout.petX,
    ty: layout.petY,
    melt: 0,
    wagSpeed: 1,
    happyEyes: 0,
    blink: 0,
    blinkUntil: 0,
    nextBlink: performance.now() + 1400,
    lean: 0,
    lookX: 0,
    lookY: -30,
    holdUntil: 0,
    spinAngle: 0,
    blush: 0,
    tilt: 0,
    pant: 0,
    wet: 0,
    face: 1,
  };
}

function measure() {
  const w = dom.stage.clientWidth || 360;
  const h = dom.stage.clientHeight || 520;
  layout.w = w;
  layout.h = h;
  const docked = !dom.dock.hidden;
  const tutoring = !dom.tutorial.hidden;
  layout.scale = Math.max(0.62, Math.min(1.18, Math.min(w / 390, h / 560)));
  const scene = mode.name === "walk" && mode.walk?.running ? "yard" : backdrop();
  const anchor = stageAnchor(scene === "kennel" ? "room" : scene, w, h);
  let petX = anchor.petX;
  let petY = anchor.petY;
  if (mode.name === "play" || (mode.name === "contest" && mode.kind === "disc")) petX = Math.min(petX, w * 0.38);
  if (scene === "bath") {
    const pet = focusPet();
    const breed = pet ? breedById(pet.breed) : null;
    const spriteH = 198 * layout.scale * (breed ? breed.size : 1);
    petY = anchor.rimY + spriteH * 0.42;
  } else if (docked) petY = Math.min(petY, h - 148);
  else if (tutoring) petY = Math.min(petY, h * 0.68);
  if (mode.name === "kennel") petY = Math.min(Math.max(petY, h * 0.72), h * 0.9);
  layout.petX = petX;
  layout.petY = petY;
  layout.food = { x: anchor.foodX || w * 0.18, y: Math.min(h - 18, (anchor.foodY || petY + 10)), r: 42 };
  layout.water = { x: anchor.waterX || w * 0.82, y: Math.min(h - 18, (anchor.waterY || petY + 10)), r: 42 };
}

function positionPet(snap) {
  measure();
  if (!anim) resetAnim();
  if (snap) {
    anim.x = layout.petX;
    anim.y = layout.petY;
    anim.tx = layout.petX;
    anim.ty = layout.petY;
    anim.pose = "stand";
    anim.holdUntil = 0;
    anim.spinAngle = 0;
  } else if (!action) {
    anim.tx = layout.petX;
    anim.ty = layout.petY;
  }
}

function clearTimers() {
  for (const id of timers) clearTimeout(id);
  timers.clear();
}

function clearFx() {
  action = null;
  bath = null;
  laser.on = false;
  feather.on = false;
  rope.on = false;
  for (const sud of suds) sud.on = false;
  for (const drop of drops) drop.on = false;
}

function later(fn, ms) {
  const id = setTimeout(() => {
    timers.delete(id);
    if (!document.hidden) fn();
  }, ms);
  timers.add(id);
}

function enterHome(greet) {
  const quitContest = mode.running && mode.name === "contest";
  clearTimers();
  clearFx();
  mode = freshMode();
  mode.name = "home";
  dom.app.classList.remove("kennel");
  dom.kennel.hidden = true;
  setDock(null);
  closeSheet();
  syncAll();
  syncTutorial();
  positionPet(true);
  considerSleep();
  if (quitContest) say("You left the ring.");
  else if (greet && state.tutorialStep < 0) greetPet();
  markNav("home");
  wake(500);
}

function greetPet() {
  const pet = activePet(state);
  if (!pet) return;
  if (pet.needs.hunger < 18) say(`${pet.name} noses the bowl.`);
  else if (pet.needs.energy < 18) say(`${pet.name} is sleepy.`);
  else say(`${pet.name} is glad you're here.`);
}

function enterKennel() {
  clearTimers();
  clearFx();
  mode = freshMode();
  mode.name = "kennel";
  dom.app.classList.add("kennel");
  dom.kennel.hidden = false;
  setDock(null);
  if (!preview || preview.breed !== draft.breed || preview.coat !== draft.coat) rebuildPreview();
  renderKennel();
  dom.kennel.scrollTop = 0;
  positionPet(true);
  syncAll();
  dom.nav.hidden = state.pets.length === 0;
  wake(400);
}

function syncAll() {
  const pet = activePet(state);
  const kennel = mode.name === "kennel";
  setHud({
    name: kennel ? (draft.species === "cat" ? "Whisker Shelter" : "Clover Kennel") : pet ? pet.name : "Pawbrook",
    sub: kennel ? "Choose a companion" : pet ? `${breedById(pet.breed).name} · ${pet.personality.label}` : "A quiet house",
    money: state.money | 0,
    bond: pet && !kennel ? pet.bond : null,
    needs: pet && !kennel ? pet.needs : null,
  });
  dom.app.dataset.scene = mode.name;
  const out = dom.nav.querySelector('[data-nav="out"]');
  if (out) out.textContent = pet && pet.species === "cat" ? "Prowl" : "Walk";
  if (!(kennel && state.pets.length === 0)) dom.nav.hidden = false;
  syncSoundChip();
}

function syncSoundChip() {
  const chip = document.getElementById("sound-chip");
  if (!chip) return;
  chip.textContent = state.sound ? "Sound" : "Muted";
  chip.setAttribute("aria-pressed", state.sound ? "true" : "false");
}

function syncHudSoon() {
  const now = performance.now();
  if (now - hudAt < 180) return;
  hudAt = now;
  syncAll();
}

function chirp(name) {
  const now = performance.now();
  if (now - soundAt < 420) return;
  soundAt = now;
  play(name, state.sound);
}

function showSheet(title, node) {
  openSheet(title, node);
  syncTutorial();
}

function afterSheet() {
  syncTutorial();
  if (mode.name === "contest" && mode.running && mode.kind === "agility") beginObstacle();
  if (mode.name === "contest" && mode.running && mode.kind === "obedience") mode.cueStart = performance.now();
}

function markDirty() {
  if (dirtyTimer) clearTimeout(dirtyTimer);
  dirtyTimer = setTimeout(() => {
    dirtyTimer = 0;
    persistNow();
  }, 700);
}

function persistNow() {
  if (dirtyTimer) {
    clearTimeout(dirtyTimer);
    dirtyTimer = 0;
  }
  persist(state);
}

function noteEvent(kind) {
  if (state.tutorialStep < 0) return;
  const step = TUTORIAL[state.tutorialStep];
  if (step && step.wait === kind) tutorialNext();
}

function syncTutorial() {
  const show = state.tutorialStep >= 0 && state.tutorialStep < TUTORIAL.length && state.pets.length > 0 && mode.name === "home" && dom.sheet.hidden;
  if (!show) {
    setTutorial(null);
    return;
  }
  const step = TUTORIAL[state.tutorialStep];
  setTutorial({
    count: `${state.tutorialStep + 1} / ${TUTORIAL.length}`,
    title: step.title,
    body: step.body,
    next: step.next,
    extra: step.extra || "",
  });
}

function tutorialNext() {
  if (state.tutorialStep < 0) return;
  state.tutorialStep += 1;
  if (state.tutorialStep >= TUTORIAL.length) state.tutorialStep = -1;
  markDirty();
  syncTutorial();
  if (mode.name === "home") {
    positionPet(false);
    wake(700);
  }
}

function tutorialSkip() {
  state.tutorialStep = -1;
  markDirty();
  syncTutorial();
  if (mode.name === "home") {
    positionPet(false);
    wake(700);
  }
}

function showAway(dt, report) {
  const intro = report.capped
    ? `You were away ${formatDuration(dt)}. The house settled after three days.`
    : `You were away ${formatDuration(dt)}.`;
  openModal({
    title: "Welcome back",
    body: intro,
    lines: awayLines(report),
    buttons: [{ id: "away-ok", label: "Hello again", primary: true }],
  });
}

function considerSleep() {
  const pet = activePet(state);
  if (!pet || mode.name !== "home" || pointerDown || !anim) return;
  if (anim.holdUntil && performance.now() < anim.holdUntil) return;
  if (pet.needs.energy < 20) {
    anim.pose = "sleep";
    anim.tx = state.decor.bed ? layout.w * 0.74 : layout.petX;
    anim.ty = layout.petY;
    wake(800);
  } else if (anim.pose === "sleep") {
    anim.pose = "stand";
    anim.tx = layout.petX;
  }
}

function rebuildPreview() {
  preview = createPet({ breed: draft.breed, coat: draft.coat, name: draft.name || "Friend" });
}

function renderKennel() {
  const root = el("div", { class: "kennel-body" });
  const tabs = el("div", { class: "row" });
  for (const [species, label] of [["dog", "Dogs"], ["cat", "Cats"]]) {
    tabs.append(el("button", {
      type: "button",
      class: draft.species === species ? "primary" : "ghost",
      "data-species": species,
      text: label,
      onclick: () => setSpecies(species),
    }));
  }
  tabs.classList.add("kennel-tabs");
  root.append(tabs);
  const list = el("div", { class: "breed-grid" });
  for (const breed of BREEDS) {
    if (breed.species !== draft.species) continue;
    const pick = el("button", {
      type: "button",
      class: "item breed-pick" + (breed.id === draft.breed ? " on" : ""),
      "data-breed": breed.id,
      onclick: () => {
        draft.breed = breed.id;
        draft.species = breed.species;
        draft.coat = 0;
        rebuildPreview();
        renderKennel();
        wake(300);
      },
    });
    const thumb = el("img", { class: "pet-thumb", src: petSrc(breed.id), alt: "" });
    pick.append(thumb, el("span", { text: breed.name }));
    list.append(pick);
  }
  root.append(list);
  const breed = breedById(draft.breed);
  root.append(el("p", { class: "hint", text: breed.blurb }));
  root.append(el("p", { class: "hint", text: PERSONALITIES[breed.persona].blurb }));
  const coats = el("div", { class: "chips" });
  breed.coats.forEach((coat, index) => {
    coats.append(el("button", {
      type: "button",
      class: "chip" + (index === draft.coat ? " on" : ""),
      "data-coat": String(index),
      text: coat.name,
      onclick: () => {
        draft.coat = index;
        rebuildPreview();
        renderKennel();
      },
    }));
  });
  root.append(coats);
  const input = el("input", { id: "pet-name", type: "text", maxlength: "14", placeholder: "Give them a name", value: draft.name });
  input.addEventListener("input", () => { draft.name = input.value; });
  root.append(input);
  const chips = el("div", { class: "chips" });
  const used = new Set(state.pets.map((pet) => pet.name.toLowerCase()));
  for (const name of NAMES) {
    if (used.has(name.toLowerCase())) continue;
    if (chips.childElementCount >= 8) break;
    chips.append(el("button", {
      type: "button",
      class: "chip",
      "data-name": name,
      text: name,
      onclick: () => { draft.name = name; renderKennel(); },
    }));
  }
  root.append(chips);
  const cost = adoptCost(state);
  const adopt = el("button", {
    id: "adopt",
    class: "primary",
    type: "button",
    text: state.pets.length >= MAX_PETS ? "The house is full" : cost ? `Adopt · ${cost} clovers` : `Adopt ${breed.name}`,
    onclick: doAdopt,
  });
  if (state.pets.length >= MAX_PETS || state.money < cost) adopt.disabled = true;
  root.append(adopt);
  if (state.pets.length) root.append(el("button", { class: "ghost", type: "button", text: "Back home", onclick: () => enterHome(false) }));
  dom.kennel.replaceChildren(root);
}

function setSpecies(species) {
  draft.species = species;
  if (breedById(draft.breed).species !== species) {
    const first = BREEDS.find((breed) => breed.species === species);
    draft.breed = first.id;
    draft.coat = 0;
  }
  rebuildPreview();
  renderKennel();
  dom.kennel.scrollTop = 0;
  syncAll();
  wake(300);
}

function doAdopt() {
  const name = cleanName(draft.name);
  if (!name) { say("Give them a name."); return; }
  if (state.pets.some((pet) => pet.name.toLowerCase() === name.toLowerCase())) {
    say("You already live with someone by that name.");
    return;
  }
  const cost = adoptCost(state);
  if (state.money < cost) { say("Not enough clovers."); return; }
  if (state.pets.length >= MAX_PETS) { say("The house is full."); return; }
  if (!preview) rebuildPreview();
  state.money -= cost;
  preview.name = name;
  state.pets.push(preview);
  state.activeId = preview.id;
  preview = null;
  draft.name = "";
  markDirty();
  play("chime", state.sound);
  enterHome(true);
}

function openCare() {
  const box = el("div", { class: "stack" });
  const actions = [
    ["feed", "Feed", () => showSheet("Cupboard", foodSheet())],
    ["water", "Water", () => { closeSheet(); afterSheet(); doDrink(); }],
    ["brush", "Brush", () => { closeSheet(); enterBrush(); }],
    ["bath", "Bath", () => { closeSheet(); enterBath(); }],
    ["nap", "Nap", () => { closeSheet(); doNap(); }],
  ];
  for (const [id, label, fn] of actions) {
    box.append(el("button", { class: "item", type: "button", "data-action": id, text: label, onclick: fn }));
  }
  showSheet("Care", box);
}

function foodSheet() {
  const foods = ["kibble", "stew", "fish", "biscuit", "broth"].filter((id) => state.owned[id]);
  const box = el("div", { class: "stack" });
  if (!foods.length) {
    box.append(el("p", { text: "The cupboard is empty." }));
    box.append(el("button", { class: "primary", type: "button", text: "Visit Bramble Market", onclick: () => openShop() }));
  } else {
    for (const id of foods) {
      const item = ITEMS[id];
      box.append(el("button", {
        class: "item",
        type: "button",
        "data-food": id,
        text: `${item.name} × ${state.owned[id]}`,
        onclick: () => doFeed(id),
      }));
    }
  }
  return box;
}

function doFeed(id) {
  const pet = activePet(state);
  if (!pet) return;
  const res = useFood(state, pet, id);
  if (!res.ok) { say(res.reason); return; }
  closeSheet();
  afterSheet();
  say(res.note);
  play("munch", state.sound);
  anim.tx = layout.food.x;
  anim.pose = "eat";
  anim.holdUntil = performance.now() + 1100;
  noteEvent("feed");
  markDirty();
  syncAll();
  wake(1400);
  later(() => {
    if (mode.name === "home" && anim) anim.tx = layout.petX;
  }, 1200);
}

function doDrink() {
  const pet = activePet(state);
  if (!pet) return;
  const res = drink(pet);
  if (!res.ok) { say(res.reason); return; }
  say(res.note);
  play("splash", state.sound);
  anim.tx = layout.water.x;
  anim.pose = "drink";
  anim.holdUntil = performance.now() + 900;
  markDirty();
  syncAll();
  wake(1200);
  later(() => {
    if (mode.name === "home" && anim) anim.tx = layout.petX;
  }, 1000);
}

function doNap() {
  const pet = activePet(state);
  if (!pet) return;
  const res = nap(pet, Date.now());
  if (!res.ok) { say(res.reason); return; }
  anim.pose = "sleep";
  anim.holdUntil = performance.now() + 2000;
  say(res.note);
  markDirty();
  syncAll();
  wake(2200);
}

function enterBrush() {
  const left = mode.name === "contest" && mode.running;
  clearTimers();
  clearFx();
  mode = freshMode();
  mode.name = "brush";
  setDock(el("div", { class: "dock-card stack" }, [
    el("p", { class: "hint", text: "Brush along the coat. Dirt lifts where you pass." }),
    el("button", { class: "primary", type: "button", text: "Done", onclick: () => enterHome(false) }),
  ]));
  positionPet(true);
  syncAll();
  syncTutorial();
  if (left) say("You left the ring.");
}

let lastBrush = 0;
function brushMove(p) {
  const pet = activePet(state);
  if (!pet) return;
  brushFx.x = p.x;
  brushFx.y = p.y;
  const local = toLocal(p.x, p.y);
  if (!zoneAt(local.x, local.y, anim.pose)) return;
  const now = performance.now();
  if (now - lastBrush < 90) return;
  lastBrush = now;
  if (pet.needs.clean > 98) { say("Already sleek."); return; }
  brushAmount(pet, 2.4);
  anim.happyEyes = Math.min(1, (anim.happyEyes || 0) + 0.12);
  chirp("brush");
  syncHudSoon();
  markDirty();
  wake(400);
}

function enterBath() {
  const left = mode.name === "contest" && mode.running;
  clearTimers();
  clearFx();
  mode = freshMode();
  mode.name = "bath";
  bath = {
    scrub: 0, rinsing: false, rinsed: false, nagged: false, drying: false, dry: 0,
    soapy: false, rinseT: 0, sparkled: false, px: null, py: null, prompt: "",
  };
  const pet = activePet(state);
  setDock(bathDock());
  positionPet(true);
  syncAll();
  syncTutorial();
  if (left) say("You left the ring.");
  else if (pet && pet.needs.clean >= 96) say(`${pet.name} is already clean. A bath is still fine.`);
  else if (pet && pet.personality.bath < 0.7) say(`${pet.name} is already suspicious. Tap Soap.`);
  else say("Tap Soap, then rub to lather up.");
  paintBathTools();
}

function bathDock() {
  return el("div", { class: "dock-card stack" }, [
    el("p", { id: "bath-status", class: "hint", text: "Tap Soap, then rub to lather up." }),
    el("div", { class: "row" }, [
      el("button", { id: "soap", class: "primary", type: "button", text: "Soap", onclick: onSoap }),
      el("button", { id: "rinse", type: "button", text: "Rinse", onclick: onRinse }),
      el("button", { id: "towel", type: "button", text: "Towel", onclick: onTowel }),
      el("button", { id: "bath-done", type: "button", text: "Done", onclick: onBathDone }),
      el("button", { class: "ghost", type: "button", text: "Back", onclick: () => enterHome(false) }),
    ]),
  ]);
}

function sudCount() {
  let count = 0;
  for (const sud of suds) if (sud.on) count += 1;
  return count;
}

function bathPrompt() {
  if (!bath) return "";
  if (!bath.soapy) return "Tap Soap, then rub to lather up.";
  if (bath.rinsing) return "Rinse off the suds.";
  if (!bath.rinsed && bath.scrub < 1) return `Rub to lather up · Scrub ${Math.round(bath.scrub * 100)}%`;
  if (!bath.rinsed) return `Rinse off the suds. · Scrub ${Math.round(bath.scrub * 100)}%`;
  if (!bath.drying) return "Towel dry!";
  if (bath.dry < 1) return `Towel dry! · Towel ${Math.round(bath.dry * 100)}%`;
  return "All clean. Tap Done.";
}

function paintBathTools() {
  if (!bath) return;
  const soap = document.getElementById("soap");
  const rinse = document.getElementById("rinse");
  const towel = document.getElementById("towel");
  const done = document.getElementById("bath-done");
  if (!soap || !rinse || !towel || !done) return;
  for (const btn of [soap, rinse, towel, done]) {
    btn.classList.remove("primary", "next");
  }
  let next = null;
  if (!bath.soapy) next = soap;
  else if (bath.dry >= 0.7 && bath.drying) next = done;
  else if (bath.rinsed) next = towel;
  else if (bath.scrub >= 0.7) next = rinse;
  if (next) next.classList.add("next");
  const status = document.getElementById("bath-status");
  const text = bathPrompt();
  if (status && status.textContent !== text) status.textContent = text;
}

function placeSuds(limit) {
  const rimY = stageAnchor("bath", layout.w, layout.h).rimY;
  let added = 0;
  for (const sud of suds) {
    if (sud.on) continue;
    sud.on = true;
    sud.x = layout.petX + (Math.random() * 88 - 44);
    sud.y = Math.min(rimY - 14, layout.petY - 78 + Math.random() * 52);
    sud.r = 7 + Math.random() * 7;
    sud.life = 1;
    added += 1;
    if (added >= limit) break;
  }
  return added;
}

function onSoap() {
  if (!bath || bath.rinsing || bath.rinsed) { say(bath && bath.rinsed ? "Already rinsed." : "Rinse is still going."); return; }
  const added = placeSuds(bath.soapy ? 4 : 12);
  bath.soapy = true;
  say(added ? "Rub to lather up." : "Plenty of soap already. Rub to lather up.");
  if (added) chirp("splash");
  paintBathTools();
  wake(500);
}

function onRinse() {
  if (!bath) return;
  if (!bath.soapy || sudCount() < 1) { say("Tap Soap, then rub to lather up."); return; }
  if (bath.scrub < 0.7) { say("Rub to lather up a little more."); paintBathTools(); return; }
  if (bath.rinsed) { say("Already rinsed. Towel dry!"); return; }
  bath.rinsing = true;
  bath.rinseT = 0;
  say("Rinse off the suds.");
  chirp("splash");
  spray(layout.petX, layout.petY - 110, 16);
  spray(layout.petX - 24, layout.petY - 70, 6);
  spray(layout.petX + 24, layout.petY - 70, 6);
  paintBathTools();
  wake(1600);
}

function onTowel() {
  if (!bath || bath.rinsing) { say("Rinse off the suds first."); return; }
  if (!bath.rinsed) { say("Rinse off the suds first."); return; }
  for (const sud of suds) sud.on = false;
  bath.drying = true;
  say("Towel dry!");
  chirp("towel");
  paintBathTools();
  wake(500);
}

function onBathDone() {
  if (!bath || bath.scrub < 0.7) { say("Rub to lather up a little more."); return; }
  if (!bath.rinsed || sudCount() > 0 || bath.rinsing) { say("Rinse off the suds first."); return; }
  if (!bath.drying || bath.dry < 0.7) { say("Towel dry first."); return; }
  const note = finishBath(activePet(state));
  for (const sud of suds) sud.on = false;
  play("chime", state.sound);
  markDirty();
  enterHome(false);
  say(note);
}

function bathHit(p) {
  const pet = focusPet();
  const breed = pet ? breedById(pet.breed) : null;
  const spriteH = 198 * (layout.scale || 1) * (breed ? breed.size : 1);
  const rimY = stageAnchor("bath", layout.w, layout.h).rimY;
  const reachX = Math.max(78, spriteH * 0.48);
  const top = layout.petY - spriteH * 0.92;
  const bottom = Math.max(layout.petY + 18, rimY + 16);
  if (p.y >= top && p.y <= bottom && Math.abs(p.x - layout.petX) <= reachX) return true;
  const tubX = (p.x - layout.w * 0.5) / (layout.w * 0.42);
  const tubY = (p.y - (rimY - 24)) / 70;
  return tubX * tubX + tubY * tubY <= 1;
}

function spray(x, y, n) {
  let made = 0;
  for (const drop of drops) {
    if (drop.on) continue;
    drop.on = true;
    drop.x = x + (Math.random() * 36 - 18);
    drop.y = y + (Math.random() * 16 - 8);
    drop.vx = Math.random() * 40 - 20;
    drop.vy = 50 + Math.random() * 70;
    drop.age = 0;
    drop.life = 0.35 + Math.random() * 0.25;
    made += 1;
    if (made >= n) break;
  }
}

function bathMove(p) {
  if (!bath) return;
  const moved = bath.px == null ? 0 : Math.hypot(p.x - bath.px, p.y - bath.py);
  bath.px = p.x;
  bath.py = p.y;
  if (!bathHit(p)) {
    wake(280);
    return;
  }
  if (bath.drying) {
    if (moved > 0) {
      bath.dry = Math.min(1, bath.dry + moved / 380);
      if (anim) anim.wet = Math.max(0, 1 - bath.dry);
      chirp("towel");
      if (bath.dry >= 1 && !bath.sparkled) finishDry();
      paintBathTools();
    }
    wake(400);
    return;
  }
  if (bath.rinsing) {
    bath.rinseT += moved / 260;
    spray(p.x, p.y, 2);
    chirp("splash");
    wake(400);
    return;
  }
  if (bath.rinsed) {
    if (!bath.nagged) {
      bath.nagged = true;
      say("Towel dry!");
    }
    wake(280);
    return;
  }
  if (!bath.soapy) {
    if (!bath.nagged) {
      bath.nagged = true;
      say("Tap Soap, then rub to lather up.");
    }
    wake(280);
    return;
  }
  if (moved > 0) {
    bath.scrub = Math.min(1, bath.scrub + moved / 420);
    if (bath.scrub > 0.35 && sudCount() < 16) placeSuds(2);
    for (const sud of suds) {
      if (!sud.on) continue;
      if (Math.hypot(sud.x - p.x, sud.y - p.y) < 78) {
        sud.x += (p.x - sud.x) * 0.22;
        sud.y += (p.y - sud.y) * 0.22;
      }
    }
    if (bath.scrub >= 1) paintBathTools();
  }
  wake(500);
}

function finishDry() {
  bath.sparkled = true;
  bath.dry = 1;
  if (anim) {
    anim.wet = 0;
    anim.pose = "shake";
    anim.holdUntil = performance.now() + 700;
    anim.happyEyes = 1;
  }
  for (let i = 0; i < 10; i++) {
    sparkle(layout.petX + (i - 5) * 12, layout.petY - 78 - (i % 3) * 10);
  }
  for (const bit of sparkles) if (bit.on) bit.life = 2.4;
  chirp("happy");
  paintBathTools();
}

function openPlayPicker(prowl) {
  const toys = [
    ["ball", "Garden ball", !!state.owned.ball],
    ["disc", "Meadow disc", !!state.owned.disc],
    ["rope", "Tug rope", !!state.owned.rope],
    ["feather", "Feather wand", !!state.owned.feather],
    ["laser", "Light pointer", !!state.owned.pointer],
    ["moth", "Soft moth", !!state.owned.moth],
  ];
  const box = el("div", { class: "stack" });
  box.append(el("p", {
    text: prowl
      ? "Cats would rather chase a feather or a dot of light than walk a leash. A good game sometimes turns up a gift."
      : "Swipe to throw. Drag a feather or a light. Tap the moth. Tug the rope.",
  }));
  for (const [id, label, owned] of toys) {
    if (prowl && id !== "feather" && id !== "laser") continue;
    box.append(el("button", {
      class: "item",
      type: "button",
      "data-toy": id,
      text: owned ? label : `${label} — at the market`,
      onclick: () => {
        if (!owned) { openShop(); return; }
        closeSheet();
        enterPlay(id, prowl);
      },
    }));
  }
  showSheet(prowl ? "Prowl" : "Play", box);
}

function enterPlay(toy, prowl) {
  const left = mode.name === "contest" && mode.running;
  clearTimers();
  clearFx();
  mode = freshMode();
  mode.name = "play";
  mode.toy = toy;
  mode.prowl = !!prowl;
  mode.running = true;
  engage = 0;
  mothCount = 0;
  tugScore = 0;
  tugPrev = null;
  laser.on = toy === "laser";
  feather.on = toy === "feather";
  rope.on = false;
  action = null;
  if (laser.on) {
    laser.x = laser.tx = layout.w * 0.7;
    laser.y = laser.ty = layout.h * 0.4;
  }
  if (feather.on) {
    feather.x = feather.tx = layout.w * 0.68;
    feather.y = feather.ty = layout.h * 0.4;
    feather.hx = feather.tx + 24;
    feather.hy = feather.ty + 36;
  }
  const hints = {
    ball: "Swipe to throw the ball.",
    disc: "Swipe to throw the disc.",
    rope: "Hold the rope and pull back and forth.",
    feather: "Drag the feather near their paws.",
    laser: "Drag the dot. Keep it moving.",
    moth: "Tap the moth.",
  };
  setDock(el("div", { class: "dock-card stack" }, [
    el("p", { id: "play-status", class: "hint", text: hints[toy] || "Play." }),
    el("div", { class: "row" }, [
      el("button", { id: "play-finish", class: "primary", type: "button", text: "Finish", onclick: finishPlay }),
      el("button", { class: "ghost", type: "button", text: "Back", onclick: () => enterHome(false) }),
    ]),
  ]));
  positionPet(true);
  syncAll();
  if (left) say("You left the ring.");
  wake(600);
}

function dragToy(p) {
  lastMove = performance.now();
  if (mode.toy === "laser") {
    laser.tx = p.x;
    laser.ty = p.y;
  } else if (mode.toy === "feather") {
    feather.tx = p.x;
    feather.ty = p.y;
    feather.hx = p.x + 24;
    feather.hy = p.y + 36;
  }
  wake(600);
}

function tugMove(p) {
  rope.on = true;
  rope.x1 = anim.x + 24;
  rope.y1 = anim.y - 36;
  rope.x2 = p.x;
  rope.y2 = p.y;
  if (tugPrev) {
    tugScore += Math.hypot(p.x - tugPrev.x, p.y - tugPrev.y);
    if (tugScore > 80) {
      tugScore = 0;
      engage += 0.7;
      anim.lean = anim.lean > 0 ? -7 : 7;
      chirp("tap");
      if (engage > 4.5) say("They pull back, delighted.");
    }
  }
  tugPrev = { x: p.x, y: p.y };
  wake(500);
}

function mothTap() {
  mothCount += 1;
  engage += 0.5;
  anim.pose = "swat";
  anim.holdUntil = performance.now() + 280;
  chirp("tap");
  const status = document.getElementById("play-status");
  if (status) status.textContent = `Squeaks ${Math.min(8, mothCount)} / 8`;
  if (mothCount >= 8) say("The moth has been thoroughly hunted.");
  wake(400);
}

function finishPlay() {
  const pet = activePet(state);
  if (!pet) { enterHome(false); return; }
  const cap = pet.species === "cat" && (mode.toy === "laser" || mode.toy === "feather") ? 22 : 14;
  const happy = Math.min(cap, engage * 2.1);
  const recent = Date.now() - (pet.lastPlayReward || 0) < 45000;
  const gain = recent ? happy * 0.35 : happy;
  if (gain > 0.4) {
    pet.needs.happy = clamp(pet.needs.happy + gain);
    pet.bond = clamp(pet.bond + (recent ? 0.5 : 1.8));
    pet.needs.energy = clamp(pet.needs.energy - Math.min(16, 4 + engage));
    pet.needs.hunger = clamp(pet.needs.hunger - 2);
    pet.lastPlayReward = Date.now();
  }
  let extra = "";
  if (mode.prowl && pet.species === "cat" && engage > 6 && Date.now() - (pet.lastGift || 0) > 8 * 60 * 1000 && Math.random() < 0.75) {
    extra = ` They found ${grantGift(state, rollGift(Math.random))}.`;
    pet.lastGift = Date.now();
    play("coin", state.sound);
  }
  const line = (gain > 1 ? `${pet.name} had a good game.` : `${pet.name} only half joined in.`) + extra;
  markDirty();
  enterHome(false);
  say(line);
}

function beginToss(g) {
  if (action) return;
  const pet = activePet(state);
  if (!pet) return;
  const distNorm = clamp(Math.hypot(g.dx, g.dy) / (layout.w * 0.55), 0.05, 1.15);
  const loft = clamp(-g.dy / (Math.abs(g.dx) + 30), 0, 1.3);
  const judged = judgeThrow(pet, distNorm, loft);
  noteCatch(pet, judged.caught);
  const contest = mode.name === "contest" && mode.kind === "disc";
  const fromX = anim.x + 28;
  const landingX = clamp(anim.x + distNorm * layout.w * 0.62, 48, layout.w - 24);
  if (contest) {
    mode.throwsLeft -= 1;
    mode.score += judged.score;
    const status = document.getElementById("disc-status");
    if (status) status.textContent = `Score ${Math.round(mode.score)} · ${mode.throwsLeft} left`;
  } else if (judged.caught) {
    pet.needs.happy = clamp(pet.needs.happy + 3);
    pet.bond = clamp(pet.bond + 0.4);
  }
  pet.needs.energy = clamp(pet.needs.energy - 2);
  action = {
    type: "toss",
    phase: "fly",
    u: 0,
    dur: 0.48 + distNorm * 0.42,
    fromX,
    fromY: anim.y - 76,
    travel: landingX - fromX,
    arc: 32 + loft * 84,
    landingX,
    landingY: layout.petY - Math.min(46, distNorm * 38),
    caught: judged.caught,
    out: judged.out,
    petSpeed: 150 + (pet.fetch || 0) * 1.6 + pet.needs.energy * 0.35,
    kind: contest || mode.toy === "disc" ? "disc" : "ball",
    after: contest && mode.throwsLeft <= 0 ? "disc-end" : "",
  };
  anim.holdUntil = performance.now() + (action.dur + 0.9) * 1000;
  markDirty();
  wake(1800);
}

function stepToss(dt) {
  if (!action || action.type !== "toss") return;
  action.u += dt / action.dur;
  const u = Math.min(1, action.u);
  if (action.phase === "fly") {
    ballFx.kind = action.kind;
    ballFx.x = action.fromX + action.travel * u;
    ballFx.y = action.fromY - Math.sin(u * Math.PI) * action.arc;
    const dx = action.landingX - anim.x;
    const maxStep = action.petSpeed * dt;
    anim.x += Math.abs(dx) <= maxStep ? dx : Math.sign(dx) * maxStep;
    const landY = action.landingY ?? layout.petY;
    anim.y += (landY - anim.y) * Math.min(1, dt * 4);
    if (action.u >= 1) {
      action.phase = "wait";
      action.u = 0;
      action.dur = 0.62;
      if (action.caught) say(activePet(state).species === "cat" ? "Pinned it." : "Caught.");
      else if (action.out) say("Too far. It left the grass.");
      else say("Not this time.");
      play(action.caught ? "chime" : "sad", state.sound);
    }
  } else {
    if (action.caught) {
      ballFx.x = anim.x + 22;
      ballFx.y = anim.y - 48;
      anim.x += (layout.petX - anim.x) * Math.min(1, dt * 3);
      anim.y += (layout.petY - anim.y) * Math.min(1, dt * 3);
    } else {
      const hop = Math.abs(Math.sin(action.u * Math.PI * 2)) * 16 * (1 - action.u);
      ballFx.x = action.landingX + action.u * 10;
      ballFx.y = (action.landingY ?? layout.petY) - 6 - hop;
    }
    if (action.u >= 1) {
      const end = action.after;
      action = null;
      anim.x = anim.tx = layout.petX;
      anim.y = anim.ty = layout.petY;
      if (end === "disc-end") finishDisc();
    }
  }
}

function stepPlay(now, dt) {
  if (mode.name !== "play") return;
  const pet = activePet(state);
  if (!pet || !anim) return;
  if (mode.toy === "laser" && laser.on) {
    laser.x += (laser.tx - laser.x) * Math.min(1, dt * 8);
    laser.y += (laser.ty - laser.y) * Math.min(1, dt * 8);
    if (pointerDown) {
      const dx = laser.x - anim.x;
      anim.x += clamp(dx, -160 * dt, 160 * dt);
      anim.x = clamp(anim.x, 36, layout.w - 36);
      if (now - lastMove < 280) engage = Math.min(18, engage + dt);
    }
    anim.y += (layout.petY - anim.y) * Math.min(1, dt * 4);
    anim.lookX = laser.x - anim.x;
    anim.lookY = laser.y - (anim.y - 80);
  } else if (mode.toy === "feather" && feather.on) {
    feather.x = feather.tx + Math.sin(now * 0.012) * 12;
    feather.y = feather.ty + Math.cos(now * 0.01) * 8;
    if (pointerDown) {
      const dx = feather.x - anim.x;
      anim.x += clamp(dx, -130 * dt, 130 * dt);
      anim.x = clamp(anim.x, 36, layout.w - 36);
    }
    const local = toLocal(feather.x, feather.y);
    if (pointerDown && local.y > -46 && Math.abs(local.x) < 54) {
      engage = Math.min(18, engage + dt);
      anim.pose = "swat";
      anim.holdUntil = now + 180;
    }
  }
}

function enterWalk() {
  const pet = activePet(state);
  if (!pet || pet.species !== "dog") { openPlayPicker(true); return; }
  const left = mode.name === "contest" && mode.running;
  clearTimers();
  clearFx();
  mode = freshMode();
  mode.name = "walk";
  route = [];
  closeSheet();
  setDock(null);
  positionPet(true);
  renderWalkDock();
  syncAll();
  syncTutorial();
  if (left) say("You left the ring.");
}

function renderWalkDock() {
  const box = el("div", { class: "dock-card stack" });
  if (!mode.walk || !mode.walk.running) {
    box.append(el("p", { class: "hint", text: "Draw a route on the lanes, then walk it. They may need the grass." }));
    box.append(el("div", { class: "row" }, [
      el("button", { id: "walk-go", class: "primary", type: "button", text: "Walk", onclick: startWalk }),
      el("button", { id: "walk-clear", type: "button", text: "Clear", onclick: () => { route = []; wake(200); } }),
      el("button", { class: "ghost", type: "button", text: "Home", onclick: () => enterHome(false) }),
    ]));
  } else {
    box.append(el("p", { class: "hint", text: "On the lane." }));
    box.append(el("button", { id: "walk-home", type: "button", text: "Head home", onclick: () => finishWalk(true) }));
  }
  setDock(box);
}

function startWalk() {
  if (route.length < 2) { say("Draw a route first."); return; }
  const pts = route.map((point) => ({ x: point.x, y: point.y }));
  const total = polyLength(pts);
  if (total < 90) { say("Draw a longer route."); return; }
  const events = [
    { dist: total * 0.28, type: "gift", done: false },
    { dist: total * 0.48, type: "pal", done: false, pal: PALS[Math.floor(Math.random() * PALS.length)] },
    { dist: total * 0.7, type: "pee", done: false },
  ];
  if (Math.random() < 0.4) events.push({ dist: total * 0.84, type: "gift", done: false });
  events.sort((a, b) => a.dist - b.dist);
  const pet = activePet(state);
  pet.bladder = clamp(pet.bladder + 0.15, 0, 1);
  mode.walk = {
    pts,
    total,
    dist: 0,
    events,
    running: true,
    paused: false,
    pauseUntil: 0,
    speed: total > 1100 ? total / 16 : 76,
    log: [],
    greeted: false,
  };
  measure();
  if (anim) {
    anim.x = layout.petX;
    anim.y = layout.petY;
    anim.tx = layout.petX;
    anim.ty = layout.petY;
    anim.face = 1;
  }
  renderWalkDock();
  wake(2000);
}

function stepWalk(now, dt) {
  const walk = mode.walk;
  if (!walk || !walk.running) return;
  if (walk.paused) {
    if (walk.pauseUntil && now >= walk.pauseUntil) {
      walk.paused = false;
      walk.pauseUntil = 0;
    } else return;
  }
  walk.dist += walk.speed * dt;
  if (anim) {
    const u = Math.min(1, walk.dist / Math.max(1, walk.total));
    anim.tx = layout.w * (0.28 + 0.42 * u);
    anim.ty = layout.petY - Math.abs(Math.sin(walk.dist * 0.08)) * 7;
    anim.face = 1;
    anim.pose = "stand";
  }
  const event = walk.events.find((item) => !item.done && walk.dist >= item.dist);
  if (event) {
    event.done = true;
    triggerWalkEvent(event);
  }
  pointAlong(walk.pts, Math.min(walk.dist, walk.total), token);
  if (walk.paused) return;
  if (walk.dist >= walk.total) finishWalk(false);
}

function triggerWalkEvent(event) {
  const walk = mode.walk;
  walk.paused = true;
  if (event.type === "gift") {
    const label = grantGift(state, rollGift(Math.random));
    walk.log.push(`Found ${label}.`);
    say(`Found ${label}.`);
    play("coin", state.sound);
    walk.pauseUntil = performance.now() + 800;
    markDirty();
    return;
  }
  if (event.type === "pal") {
    setDock(el("div", { class: "dock-card stack" }, [
      el("p", { text: `${event.pal.name} the ${event.pal.breed} trots up for a sniff.` }),
      el("button", { id: "event-yes", class: "primary", type: "button", text: "Say hello", onclick: () => {
        const pet = activePet(state);
        pet.bond = clamp(pet.bond + 2 * (pet.personality.social || 1));
        pet.needs.happy = clamp(pet.needs.happy + 4);
        walk.greeted = true;
        walk.log.push(`Greeted ${event.pal.name}.`);
        say(`${pet.name} wags hello.`);
        resumeWalk();
      } }),
    ]));
    return;
  }
  setDock(el("div", { class: "dock-card stack" }, [
    el("p", { text: `${activePet(state).name} needs a moment.` }),
    el("div", { class: "row" }, [
      el("button", { id: "event-yes", class: "primary", type: "button", text: "Find grass", onclick: () => {
        const pet = activePet(state);
        pet.bladder = 0.05;
        pet.needs.clean = clamp(pet.needs.clean - 2);
        pet.needs.happy = clamp(pet.needs.happy + 2);
        walk.log.push("A polite stop in the grass.");
        say("They feel better.");
        resumeWalk();
      } }),
      el("button", { id: "event-no", type: "button", text: "Keep walking", onclick: () => {
        const pet = activePet(state);
        pet.bladder = 0.08;
        pet.needs.clean = clamp(pet.needs.clean - 12);
        pet.needs.happy = clamp(pet.needs.happy - 4);
        walk.log.push("An accident on the lane.");
        say("Oh dear.");
        resumeWalk();
      } }),
    ]),
  ]));
}

function resumeWalk() {
  if (!mode.walk) return;
  mode.walk.paused = false;
  mode.walk.pauseUntil = 0;
  renderWalkDock();
  markDirty();
  wake(1600);
}

function finishWalk(early) {
  const walk = mode.walk;
  const pet = activePet(state);
  mode.walk = null;
  if (pet && walk) {
    pet.needs.happy = clamp(pet.needs.happy + (early ? 4 : 8));
    pet.needs.energy = clamp(pet.needs.energy - (early ? 6 : 12));
    pet.needs.hunger = clamp(pet.needs.hunger - 6);
    pet.needs.thirst = clamp(pet.needs.thirst - 7);
    pet.needs.clean = clamp(pet.needs.clean - 7);
    pet.bond = clamp(pet.bond + 2);
    state.walkCount += 1;
    markDirty();
  }
  openModal({
    title: "Back from the lanes",
    body: early ? "You turned around early." : "A good loop of Pawbrook.",
    lines: walk && walk.log.length ? walk.log : ["A quiet walk."],
    buttons: [{ id: "walk-done", label: "Home", primary: true, onClick: () => enterHome(false) }],
  });
  syncAll();
}

function enterTrain() {
  const left = mode.name === "contest" && mode.running;
  clearTimers();
  clearFx();
  mode = freshMode();
  mode.name = "train";
  closeSheet();
  positionPet(true);
  renderTrainHome();
  syncAll();
  syncTutorial();
  if (left) say("You left the ring.");
}

function renderTrainHome() {
  const pet = activePet(state);
  const box = el("div", { class: "dock-card stack" });
  box.append(el("p", { class: "hint", text: "Repeat the gesture, then give the trick a word." }));
  for (const trick of TRICKS) {
    const known = pet.tricks.find((item) => item.action === trick.id);
    box.append(el("button", {
      class: "item",
      type: "button",
      "data-trick": trick.id,
      text: known ? `${trick.label} · “${known.word}” · ${Math.round(known.mastery)}` : trick.label,
      onclick: () => startLesson(trick.id),
    }));
  }
  if (pet.tricks.length) box.append(el("button", { class: "primary", type: "button", text: "Ask a word", onclick: showRecall }));
  box.append(el("button", { class: "ghost", type: "button", text: "Back", onclick: () => enterHome(false) }));
  setDock(box);
}

function startLesson(actionId) {
  mode.lesson = { action: actionId, phase: "practice" };
  renderLessonDock();
}

function renderLessonDock() {
  const pet = activePet(state);
  const trick = TRICKS.find((item) => item.id === mode.lesson.action);
  const progress = pet.practice[trick.id] || 0;
  const needed = pet.personality.learn >= 1 ? 3 : 4;
  const box = el("div", { class: "dock-card stack" });
  box.append(el("p", { class: "hint", text: `${trick.label}: ${trick.hint}` }));
  box.append(el("p", { id: "lesson-progress", text: `${Math.min(progress, needed)} / ${needed}` }));
  const row = el("div", { class: "row" });
  if (state.owned.biscuit) row.append(el("button", { type: "button", text: "Give biscuit", onclick: giveBiscuit }));
  row.append(el("button", { class: "ghost", type: "button", text: "Back", onclick: () => { mode.lesson = null; renderTrainHome(); } }));
  box.append(row);
  setDock(box);
}

function renderNameDock() {
  const trick = TRICKS.find((item) => item.id === mode.lesson.action);
  const box = el("div", { class: "dock-card stack" });
  box.append(el("p", { class: "hint", text: `Name this ${trick.label.toLowerCase()}. Type, or tap a word.` }));
  const input = el("input", { id: "trick-word", type: "text", maxlength: "16", placeholder: "A word", value: trick.label });
  box.append(input);
  const chips = el("div", { class: "chips" });
  for (const word of TRICK_WORDS) {
    chips.append(el("button", { type: "button", class: "chip", "data-word": word, text: word, onclick: () => { input.value = word; } }));
  }
  box.append(chips);
  box.append(el("div", { class: "row" }, [
    el("button", { id: "trick-save", class: "primary", type: "button", text: "Save word", onclick: () => saveTrickName(input.value) }),
    el("button", { class: "ghost", type: "button", text: "Back", onclick: () => { mode.lesson = null; renderTrainHome(); } }),
  ]));
  setDock(box);
}

function saveTrickName(raw) {
  const pet = activePet(state);
  const res = nameTrick(pet, mode.lesson.action, raw);
  if (!res.ok) { say(res.reason); return; }
  say(`${pet.name} knows “${res.word}”.`);
  play("chime", state.sound);
  markDirty();
  mode.lesson = null;
  renderTrainHome();
  syncAll();
}

function giveBiscuit() {
  const pet = activePet(state);
  const res = useFood(state, pet, "biscuit");
  if (!res.ok) { say(res.reason); return; }
  say(res.note);
  if (mode.lesson && mode.lesson.phase === "practice") {
    const prog = addPractice(pet, mode.lesson.action);
    if (prog.ready) {
      mode.lesson.phase = "name";
      renderNameDock();
    } else renderLessonDock();
  }
  markDirty();
  syncAll();
}

function judgeLesson(g) {
  const pet = activePet(state);
  if (!pet || !mode.lesson) return;
  const local = toLocal(g.x, g.y);
  const zone = zoneAt(local.x, local.y, anim.pose);
  if (!matchGesture(mode.lesson.action, g, zone)) {
    say(gestureHint(g, mode.lesson.action));
    return;
  }
  const prog = addPractice(pet, mode.lesson.action);
  performPose(mode.lesson.action);
  chirp("chime");
  markDirty();
  if (prog.ready) {
    mode.lesson.phase = "name";
    renderNameDock();
  } else {
    say(`Yes. ${prog.progress} / ${prog.needed}`);
    const label = document.getElementById("lesson-progress");
    if (label) label.textContent = `${prog.progress} / ${prog.needed}`;
  }
}

function matchGesture(actionId, g, zone) {
  if (actionId === "sit") return g.type === "swipe-down";
  if (actionId === "down") return g.type === "swipe-down-long";
  if (actionId === "shake") return g.type === "tap" && (zone === "paw" || zone === "belly" || zone === "back");
  if (actionId === "spin") return g.type === "circle";
  if (actionId === "beg") return g.type === "swipe-up";
  if (actionId === "roll") return g.type === "swipe-side";
  return false;
}

function gestureHint(g, actionId) {
  if (actionId === "sit" && g.type === "swipe-down-long") return "Shorter swipe for sit. Save the long one for lie down.";
  if (actionId === "down" && g.type === "swipe-down") return "A longer downward swipe asks them to lie down.";
  if (actionId === "shake" && g.type === "tap") return "Tap lower, on a paw.";
  const seen = {
    tap: "a tap",
    "swipe-down": "a short downward swipe",
    "swipe-down-long": "a long downward swipe",
    "swipe-up": "an upward swipe",
    "swipe-side": "a sideways swipe",
    circle: "a circle",
    stroke: "a wiggle",
  }[g.type] || "something else";
  const trick = TRICKS.find((item) => item.id === actionId);
  return `That was ${seen}. ${trick.hint}`;
}

function showRecall() {
  const pet = activePet(state);
  const box = el("div", { class: "dock-card stack" });
  box.append(el("p", { class: "hint", text: "Say or type a word you taught." }));
  const input = el("input", { id: "recall-word", type: "text", maxlength: "16", placeholder: "Their word" });
  box.append(input);
  box.append(el("div", { class: "row" }, [
    el("button", { id: "recall-ask", class: "primary", type: "button", text: "Ask", onclick: () => askWord(input.value) }),
    el("button", { id: "recall-listen", type: "button", text: canListen() ? "Listen" : "No mic", onclick: () => listen((words) => { if (words && words[0]) askWord(words[0]); }) }),
    el("button", { class: "ghost", type: "button", text: "Back", onclick: renderTrainHome }),
  ]));
  const chips = el("div", { class: "chips" });
  for (const trick of pet.tricks) {
    chips.append(el("button", { type: "button", class: "chip", "data-word": trick.word, text: trick.word, onclick: () => askWord(trick.word) }));
  }
  box.append(chips);
  setDock(box);
}

function askWord(raw) {
  const pet = activePet(state);
  const trick = matchWord(pet, raw);
  if (!trick) { say("They do not know that word."); return; }
  const why = canPerform(pet, trick);
  if (why) {
    say(why);
    anim.pose = "swat";
    anim.holdUntil = performance.now() + 600;
    wake(700);
    return;
  }
  rewardRecall(pet, trick);
  performPose(trick.action);
  say(`${pet.name} does it.`);
  chirp("chime");
  markDirty();
  syncAll();
}

function canListen() {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

function listen(callback) {
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Ctor) { say("This browser has no speech recognition. Typing works."); return; }
  const rec = new Ctor();
  rec.lang = "en-US";
  rec.interimResults = false;
  rec.maxAlternatives = 4;
  rec.onresult = (event) => {
    const words = [];
    const result = event.results && event.results[0];
    if (result) for (let i = 0; i < result.length; i++) words.push(result[i].transcript);
    callback(words);
  };
  rec.onerror = () => say("Couldn't hear that. You can type the word.");
  try {
    rec.start();
    say("Listening…");
  } catch {
    say("The microphone is busy.");
  }
}

function performPose(actionId) {
  anim.pose = actionId === "down" ? "down" : actionId;
  anim.spinAngle = 0;
  anim.holdUntil = performance.now() + (actionId === "spin" ? 1200 : 1500);
  wake(1700);
}

function openContests() {
  const box = el("div", { class: "stack" });
  box.append(el("p", { text: "Three shows at the Meadow Ring. Your first entry in each is free. After that, 4 clovers." }));
  const cards = [
    ["disc", "Disc catch", "Swipe to throw. Distance and a clean catch score."],
    ["agility", "Agility", "Tap when the shrinking ring meets the target."],
    ["obedience", "Trick show", "The judge names a trick. Answer with your word."],
  ];
  for (const [kind, label, blurb] of cards) {
    const rec = state.records[kind];
    const card = el("div", { class: "shop-row" });
    const info = el("div");
    info.append(el("strong", { text: label }));
    info.append(el("p", { text: blurb }));
    info.append(el("p", { text: `Best ${rec.best} · ${RANKS[rec.rank].name}` }));
    card.append(info);
    card.append(el("button", {
      class: "primary",
      type: "button",
      "data-contest": kind,
      text: entryFee(state, kind) ? "Enter · 4" : "Enter · free",
      onclick: () => tryContest(kind),
    }));
    box.append(card);
  }
  showSheet("Meadow Ring", box);
}

function tryContest(kind) {
  const pet = activePet(state);
  if (!pet) return;
  if (kind === "obedience" && !pet.tricks.length) {
    closeSheet();
    say("Teach a trick first.");
    enterTrain();
    return;
  }
  if (pet.needs.energy < 12) { say("Let them nap before the ring."); return; }
  if (pet.needs.hunger < 10) { say("Feed them first. They will not focus."); return; }
  const paid = payEntry(state, kind);
  if (!paid.ok) { say("Not enough clovers for the entry."); return; }
  closeSheet();
  markDirty();
  if (kind === "disc") startDisc();
  else if (kind === "agility") startAgility();
  else startObedience();
}

function startDisc() {
  clearTimers();
  clearFx();
  mode = freshMode();
  mode.name = "contest";
  mode.kind = "disc";
  mode.running = true;
  mode.score = 0;
  mode.throwsLeft = 5;
  mode.rival = Math.round(60 + Math.random() * 150);
  action = null;
  setDock(el("div", { class: "dock-card stack" }, [
    el("p", { id: "disc-status", class: "hint", text: "Swipe to throw. 5 throws." }),
    el("button", { class: "ghost", type: "button", text: "Leave", onclick: () => enterHome(false) }),
  ]));
  positionPet(true);
  syncAll();
  wake(600);
}

function finishDisc() {
  if (mode.kind !== "disc" || !mode.running) return;
  mode.running = false;
  const pet = activePet(state);
  pet.needs.energy = clamp(pet.needs.energy - 8);
  pet.needs.hunger = clamp(pet.needs.hunger - 4);
  const result = finishContest(state, "disc", mode.score, mode.rival);
  pet.bond = clamp(pet.bond + (result.rank >= 3 ? 3 : 1));
  if (result.beat) pet.needs.happy = clamp(pet.needs.happy + 4);
  markDirty();
  showResult(result);
}

function startAgility() {
  clearTimers();
  clearFx();
  mode = freshMode();
  mode.name = "contest";
  mode.kind = "agility";
  mode.running = true;
  mode.score = 0;
  mode.index = 0;
  mode.rival = Math.round(180 + Math.random() * 280);
  mode.obstacles = ["Jump", "Weave", "Tunnel", "Steady", "Jump", "Hoop", "Weave", "Last jump"];
  setDock(el("div", { class: "dock-card stack" }, [
    el("p", { id: "ag-label", class: "hint", text: "Get ready" }),
    el("button", { id: "agility-now", class: "primary", type: "button", text: "Now", onclick: agilityTap }),
  ]));
  positionPet(true);
  syncAll();
  beginObstacle();
}

function beginObstacle() {
  if (mode.kind !== "agility" || !mode.running) return;
  const now = performance.now();
  const center = now + 1100;
  mode.ag = {
    i: mode.index,
    label: mode.obstacles[mode.index],
    start: now,
    center,
    early: center - 240,
    late: center + 240,
    p0: center - 100,
    p1: center + 100,
    resolved: false,
  };
  const label = document.getElementById("ag-label");
  if (label) label.textContent = mode.ag.label;
  wake(1600);
}

function agilityTap() {
  const ag = mode.ag;
  if (!ag || ag.resolved || mode.kind !== "agility") return;
  const now = performance.now();
  ag.resolved = true;
  let pts = 0;
  let word = "Miss";
  if (now < ag.early) word = "Too soon";
  else if (now > ag.late) word = "Too late";
  else if (now >= ag.p0 && now <= ag.p1) { pts = 100; word = "Perfect"; }
  else { pts = 60; word = "Good"; }
  mode.score += pts;
  say(word);
  if (pts === 100) chirp("chime");
  mode.index += 1;
  if (mode.index >= mode.obstacles.length) later(() => finishAgility(), 350);
  else later(() => beginObstacle(), 420);
}

function stepAgility(now) {
  const ag = mode.ag;
  if (mode.kind !== "agility" || !mode.running || !ag || ag.resolved) return;
  if (!dom.sheet.hidden || !dom.modal.hidden) return;
  if (now > ag.late + 80) agilityTap();
}

function finishAgility() {
  if (mode.kind !== "agility" || !mode.running) return;
  mode.running = false;
  mode.ag = null;
  const pet = activePet(state);
  pet.needs.energy = clamp(pet.needs.energy - 10);
  pet.needs.hunger = clamp(pet.needs.hunger - 4);
  const result = finishContest(state, "agility", mode.score, mode.rival);
  pet.bond = clamp(pet.bond + (result.rank >= 3 ? 3 : 1));
  markDirty();
  showResult(result);
}

function startObedience() {
  clearTimers();
  clearFx();
  const pet = activePet(state);
  const known = pet.tricks.filter((trick) => trick.mastery > 0);
  mode = freshMode();
  mode.name = "contest";
  mode.kind = "obedience";
  mode.running = true;
  mode.score = 0;
  mode.index = 0;
  mode.waiting = false;
  mode.cues = [];
  for (let i = 0; i < 5; i++) mode.cues.push(known[Math.floor(Math.random() * known.length)]);
  mode.rival = Math.round(80 + Math.random() * 180);
  positionPet(true);
  showCue();
  syncAll();
}

function showCue() {
  if (mode.kind !== "obedience" || !mode.running) return;
  const cue = mode.cues[mode.index];
  const trick = TRICKS.find((item) => item.id === cue.action);
  const box = el("div", { class: "dock-card stack" });
  box.append(el("p", { class: "hint", text: `Ask for: ${trick.label}. Use your word. ${mode.index + 1} / 5` }));
  const input = el("input", { id: "recall-word", type: "text", maxlength: "16", placeholder: "Their word" });
  box.append(input);
  box.append(el("div", { class: "row" }, [
    el("button", { id: "recall-ask", class: "primary", type: "button", text: "Ask", onclick: () => answerCue(input.value) }),
    el("button", { id: "recall-listen", type: "button", text: canListen() ? "Listen" : "No mic", onclick: () => listen((words) => { if (words && words[0]) answerCue(words[0]); }) }),
  ]));
  const chips = el("div", { class: "chips" });
  const words = shuffled(activePet(state).tricks.map((item) => item.word));
  for (const word of words) {
    chips.append(el("button", { type: "button", class: "chip", "data-word": word, text: word, onclick: () => answerCue(word) }));
  }
  box.append(chips);
  setDock(box);
  mode.waiting = false;
  mode.cueStart = performance.now();
  const cueIndex = mode.index;
  later(() => {
    if (mode.kind === "obedience" && mode.running && !mode.waiting && mode.index === cueIndex) answerCue("");
  }, 7000);
  wake(400);
}

function answerCue(raw) {
  if (mode.kind !== "obedience" || !mode.running || mode.waiting) return;
  mode.waiting = true;
  const cue = mode.cues[mode.index];
  const pet = activePet(state);
  const said = matchWord(pet, raw);
  let pts = 0;
  if (said && said.action === cue.action) {
    const why = canPerform(pet, said);
    if (why) {
      pts = 24;
      say(why);
    } else {
      const speed = Math.max(0, 1 - (performance.now() - mode.cueStart) / 7000);
      pts = Math.round((68 + speed * 32) * (0.62 + said.mastery / 260));
      rewardRecall(pet, said);
      performPose(said.action);
      say(`${pet.name} does it.`);
      chirp("chime");
    }
  } else say(raw ? "That word is not this trick." : "Time.");
  mode.score += pts;
  mode.index += 1;
  markDirty();
  if (mode.index >= mode.cues.length) later(() => finishObedience(), 650);
  else later(() => showCue(), 650);
}

function stepObedience(now) {
  if (mode.kind !== "obedience" || !mode.running || mode.waiting) return;
  if (!dom.sheet.hidden || !dom.modal.hidden) return;
  if (now - mode.cueStart > 7000) answerCue("");
}

function finishObedience() {
  if (mode.kind !== "obedience" || !mode.running) return;
  mode.running = false;
  const pet = activePet(state);
  pet.needs.energy = clamp(pet.needs.energy - 8);
  const result = finishContest(state, "obedience", mode.score, mode.rival);
  pet.bond = clamp(pet.bond + (result.rank >= 3 ? 3 : 1));
  markDirty();
  showResult(result);
}

function showResult(result) {
  burstConfetti();
  const title = result.kind === "disc" ? "Disc catch" : result.kind === "agility" ? "Agility" : "Trick show";
  const lines = [
    `Score ${result.score}`,
    result.name,
    result.prize ? `You earned ${result.prize} clovers.` : "No prize this time.",
    result.beat ? `You finished ahead of a neighbor (${result.rival}).` : `A neighbor posted ${result.rival}.`,
  ];
  openModal({
    title,
    body: "The Meadow Ring writes it down.",
    lines,
    buttons: [{ id: "result-ok", label: "Lovely", primary: true, onClick: () => enterHome(false) }],
  });
  play(result.prize ? "coin" : "tap", state.sound);
  syncAll();
}

function openShop() {
  const box = el("div", { class: "stack" });
  for (const [kind, label] of [["food", "Food"], ["toy", "Toys"], ["wear", "Wear"], ["decor", "Room"]]) {
    const items = itemsForSale().filter((item) => item.kind === kind);
    if (!items.length) continue;
    box.append(el("h3", { text: label }));
    for (const item of items) {
      const row = el("div", { class: "shop-row" });
      const info = el("div");
      info.append(el("strong", { text: item.name }));
      info.append(el("p", { text: item.blurb }));
      row.append(info);
      const owned = !!state.owned[item.id];
      const btn = el("button", {
        type: "button",
        class: "primary",
        "data-buy": item.id,
        text: item.unique && owned ? "Owned" : `${item.price}`,
        onclick: () => doBuy(item.id),
      });
      if (item.unique && owned) btn.disabled = true;
      row.append(btn);
      if (item.kind === "decor" && owned) {
        const on = state.decor[item.slot] === item.id;
        row.append(el("button", { type: "button", "data-decor": item.id, text: on ? "Put away" : "Place", onclick: () => {
          toggleDecor(state, item.id);
          markDirty();
          wake(200);
          openShop();
        } }));
      }
      if (item.kind === "wear" && owned) {
        row.append(el("button", { type: "button", "data-equip": item.id, text: "Wear", onclick: () => {
          const pet = activePet(state);
          if (!pet) return;
          const res = equipWear(state, pet, item.id);
          markDirty();
          wake(200);
          say(res.on ? `${pet.name} wears it.` : "Taken off.");
        } }));
      }
      box.append(row);
    }
  }
  showSheet("Bramble Market", box);
}

function doBuy(id) {
  const res = buy(state, id);
  if (!res.ok) { say(res.reason); return; }
  play("coin", state.sound);
  say(`Bought ${ITEMS[id].name}.`);
  markDirty();
  syncAll();
  openShop();
}

function openPets() {
  const box = el("div", { class: "stack" });
  for (const pet of state.pets) {
    const breed = breedById(pet.breed);
    const row = el("div", { class: "shop-row" });
    row.append(el("img", { class: "pet-thumb", src: petSrc(pet.breed), alt: "" }));
    const info = el("div");
    info.append(el("strong", { text: pet.name }));
    info.append(el("p", { text: `${breed.name} · ${pet.personality.label} · Bond ${Math.round(pet.bond)}` }));
    info.append(el("p", { text: preferenceLine(pet) }));
    row.append(info);
    const actions = el("div", { class: "stack" });
    if (pet.id !== state.activeId) {
      actions.append(el("button", { type: "button", "data-pet": pet.id, text: "With me", onclick: () => switchPet(pet.id) }));
    } else actions.append(el("p", { text: "With you" }));
    actions.append(el("button", { type: "button", class: "ghost", "data-rehome": pet.id, text: "Rehome", onclick: () => confirmRehome(pet) }));
    row.append(actions);
    box.append(row);
    if (pet.id === state.activeId) box.append(wearChips(pet));
  }
  const cost = adoptCost(state);
  const adopt = el("button", {
    id: "adopt-another",
    class: "primary",
    type: "button",
    text: state.pets.length >= MAX_PETS ? "The house is full" : `Visit the kennel${cost ? ` · ${cost} clovers` : ""}`,
    onclick: () => { if (state.pets.length < MAX_PETS) { closeSheet(); enterKennel(); } },
  });
  if (state.pets.length >= MAX_PETS) adopt.disabled = true;
  box.append(adopt);
  showSheet("Your pets", box);
}

function wearChips(pet) {
  const wrap = el("div", { class: "stack" });
  wrap.append(el("h3", { text: "Wearing" }));
  const chips = el("div", { class: "chips" });
  const owned = Object.keys(state.owned).filter((id) => ITEMS[id] && ITEMS[id].kind === "wear");
  if (!owned.length) wrap.append(el("p", { text: "Collars, bows, and hats are at Bramble Market." }));
  for (const id of owned) {
    const item = ITEMS[id];
    const on = pet.accessories[item.slot] === id;
    chips.append(el("button", {
      type: "button",
      class: "chip" + (on ? " on" : ""),
      "data-equip": id,
      text: item.name,
      onclick: () => {
        equipWear(state, pet, id);
        markDirty();
        wake(200);
        openPets();
      },
    }));
  }
  wrap.append(chips);
  return wrap;
}

function switchPet(id) {
  state.activeId = id;
  resetAnim();
  closeSheet();
  afterSheet();
  if (mode.name !== "home") enterHome(false);
  else positionPet(true);
  markDirty();
  syncAll();
  say(`${activePet(state).name} looks up.`);
}

function confirmRehome(pet) {
  openModal({
    title: `Let a neighbor adopt ${pet.name}?`,
    body: "They will be loved, and you will have room for someone new.",
    buttons: [
      { id: "rehome-yes", label: "Yes, rehome", danger: true, onClick: () => {
        rehome(state, pet.id);
        markDirty();
        closeSheet();
        if (!state.pets.length) enterKennel();
        else {
          resetAnim();
          positionPet(true);
          syncAll();
        }
        say("A neighbor came by.");
      } },
      { id: "rehome-no", label: "Keep them", primary: true },
    ],
  });
}

function openMore() {
  const box = el("div", { class: "stack" });
  for (const [label, fn] of [["Train", enterTrain], ["Meadow Ring", openContests], ["Bramble Market", openShop], ["Pets", openPets], ["Save code", openSave]]) {
    box.append(el("button", { class: "item", type: "button", text: label, onclick: () => { closeSheet(); fn(); } }));
  }
  box.append(installBlock());
  showSheet("More", box);
}

function installBlock() {
  const box = el("div", { class: "stack" });
  box.append(el("h3", { text: "Home screen" }));
  box.append(el("p", { class: "hint", text: "Install Pawbrook to play full screen, even offline." }));
  if (deferredPrompt) {
    box.append(el("button", { id: "install-btn", class: "primary", type: "button", text: "Install Pawbrook", onclick: async () => {
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch { /* ignore */ }
      deferredPrompt = null;
    } }));
  } else {
    box.append(el("p", { text: "On iPhone, use Share, then Add to Home Screen. In Chrome, use the install icon in the address bar." }));
  }
  return box;
}

function openSave() {
  const box = el("div", { class: "stack" });
  box.append(el("p", { text: "The game saves on this phone. A code lets you move the house to another one." }));
  box.append(el("button", { id: "export-go", class: "primary", type: "button", text: "Make a save code", onclick: doExport }));
  box.append(el("textarea", { id: "export-code", rows: "4", readonly: "readonly" }));
  box.append(el("button", { id: "copy-code", type: "button", text: "Copy code", onclick: copyCode }));
  box.append(el("textarea", { id: "import-code", rows: "4", placeholder: "Paste a save code" }));
  box.append(el("button", { id: "import-go", type: "button", text: "Restore this code", onclick: doImport }));
  const sound = el("button", {
    id: "sound-toggle",
    type: "button",
    text: state.sound ? "Sound on" : "Sound off",
    onclick: () => {
      state.sound = !state.sound;
      sound.textContent = state.sound ? "Sound on" : "Sound off";
      markDirty();
      if (state.sound) chirp("tap");
    },
  });
  box.append(sound);
  showSheet("Save code", box);
}

async function doExport() {
  try {
    applyDue(state);
    persistNow();
    const code = await toCode(state);
    const area = document.getElementById("export-code");
    if (area) area.value = code;
    say("Save code ready.");
  } catch {
    say("Could not make a code.");
  }
}

async function copyCode() {
  const area = document.getElementById("export-code");
  if (!area || !area.value) { say("Make a code first."); return; }
  try {
    await navigator.clipboard.writeText(area.value);
    say("Copied.");
  } catch {
    area.focus();
    area.select();
    say("Select the code and copy it.");
  }
}

async function doImport() {
  const area = document.getElementById("import-code");
  try {
    applyImported(await fromCode(area ? area.value : ""));
  } catch (err) {
    say(err.message || "Could not read that code.");
  }
}

function applyImported(next) {
  state = next;
  const dt = Date.now() - state.lastSeen;
  const report = applyDue(state);
  persistNow();
  closeSheet();
  resetAnim();
  if (!state.pets.length) enterKennel();
  else enterHome(false);
  if (dt >= 120000 && state.pets.length) showAway(dt, report);
  say("Save restored.");
}

function onPointerDown(event) {
  if (!dom.sheet.hidden || !dom.modal.hidden) return;
  if (pointerId != null) return;
  pointerId = event.pointerId;
  pointerDown = true;
  event.preventDefault();
  try { dom.fg.setPointerCapture(event.pointerId); } catch { /* ignore */ }
  stageRect = dom.fg.getBoundingClientRect();
  const point = pointOf(event);
  gesture = [point];
  unlock();
  ensureLoop();
  const pet = focusPet();
  const local = pet ? toLocal(point.x, point.y) : { x: 0, y: 0 };
  const zone = pet ? zoneAt(local.x, local.y, anim.pose) : null;
  downTarget = hitTarget(point, zone);
  if (mode.name === "walk" && !mode.walk?.running) mode.drawing = true;
  if ((mode.name === "home" || mode.name === "kennel") && downTarget === "pet" && anim.pose === "sleep") {
    anim.pose = "stand";
    anim.holdUntil = performance.now() + 1400;
    anim.tx = layout.petX;
    say("Yawn.");
  }
  lookAt(point.x, point.y);
  if (mode.name === "bath") bathMove(point);
}

function onPointerMove(event) {
  if (event.pointerId !== pointerId) return;
  event.preventDefault();
  const point = pointOf(event);
  const last = gesture[gesture.length - 1];
  if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= 6) {
    gesture.push(point);
    if (gesture.length > 96) gesture.shift();
  } else gesture[gesture.length - 1] = point;
  lookAt(point.x, point.y);
  if ((mode.name === "home" || mode.name === "kennel") && downTarget === "pet") strokeMove(point);
  else if (mode.name === "brush") brushMove(point);
  else if (mode.name === "bath") bathMove(point);
  else if (mode.name === "play" && (mode.toy === "laser" || mode.toy === "feather")) dragToy(point);
  else if (mode.name === "play" && mode.toy === "rope") tugMove(point);
  else if (mode.name === "walk" && mode.drawing) addRoute(point);
  activeUntil = performance.now() + 700;
}

function onPointerUp(event) {
  if (event.pointerId !== pointerId) return;
  const point = pointOf(event);
  gesture.push(point);
  const g = classify(gesture);
  pointerDown = false;
  pointerId = null;
  if (bath) {
    bath.px = null;
    bath.py = null;
  }
  activeUntil = performance.now() + 700;
  mode.drawing = false;
  handleUp(g);
  gesture = [];
}

function hitTarget(point, zone) {
  if (mode.name === "home") {
    if (Math.hypot(point.x - layout.food.x, point.y - layout.food.y) < layout.food.r) return "food";
    if (Math.hypot(point.x - layout.water.x, point.y - layout.water.y) < layout.water.r) return "water";
  }
  if (zone) return "pet";
  return "room";
}

function handleUp(g) {
  const target = downTarget;
  downTarget = null;
  if (mode.name === "train" && mode.lesson && mode.lesson.phase === "practice") {
    judgeLesson(g);
    return;
  }
  if ((mode.name === "play" && (mode.toy === "ball" || mode.toy === "disc")) || (mode.name === "contest" && mode.kind === "disc")) {
    if (!action && g.dist > 36 && g.type !== "tap") beginToss(g);
    else if (!action && g.type === "tap") say("Swipe to throw.");
    return;
  }
  if (mode.name === "contest" && mode.kind === "agility" && g.type === "tap") {
    agilityTap();
    return;
  }
  if (mode.name === "play" && mode.toy === "moth" && g.type === "tap") {
    mothTap();
    return;
  }
  if (mode.name === "play" && mode.toy === "rope") rope.on = false;
  if (mode.name === "home") {
    if (target === "food" && g.type === "tap") showSheet("Cupboard", foodSheet());
    else if (target === "water" && g.type === "tap") doDrink();
    else if (target === "pet" && g.type === "tap") poke(g);
  }
}

function strokeMove(point) {
  const pet = focusPet();
  if (!pet || !anim) return;
  const prev = gesture[gesture.length - 2];
  const dist = prev ? Math.hypot(point.x - prev.x, point.y - prev.y) : 0;
  strokeCarry += dist;
  if (strokeCarry < 16) return;
  strokeCarry = 0;
  const local = toLocal(point.x, point.y);
  const zone = zoneAt(local.x, local.y, anim.pose);
  if (zone) applyStroke(pet, zone);
}

function applyStroke(pet, zone) {
  const mul = zoneMul(pet, zone);
  if (zone === "belly") { belly(pet, mul); return; }
  pet.needs.happy = clamp(pet.needs.happy + 0.7 * mul);
  pet.bond = clamp(pet.bond + 0.035 * mul);
  anim.wagSpeed = Math.min(3.4, (anim.wagSpeed || 1) + 0.22 * mul);
  anim.happyEyes = Math.min(1, (anim.happyEyes || 0) + 0.28);
  anim.blush = Math.min(1, (anim.blush || 0) + (mul > 1.1 ? 0.34 : 0.16));
  if (zone === "ear") {
    anim.melt = Math.min(1, (anim.melt || 0) + 0.2);
    anim.tilt = 1;
    if (anim.melt > 0.62) say(`${pet.name} leans into it.`);
  } else if (zone === "chin") {
    anim.tilt = -0.7;
    anim.happyEyes = 1;
  } else if (zone === "head") {
    anim.tilt = 0.35;
  }
  if (mul > 1.12) sparkle(anim.x + (zone === "chin" ? 16 : 0), anim.y - 120 * layout.scale);
  noteEvent("stroke");
  if (mode.name === "home") markDirty();
  syncHudSoon();
  chirp(pet.species === "cat" && (zone === "chin" || zone === "ear") ? "purr" : "happy");
  wake(650);
}

function belly(pet, mul) {
  const down = anim.pose === "down" || anim.pose === "roll" || anim.pose === "sleep";
  if (!down) {
    const trust = pet.bond > 26 || pet.needs.happy > 55 || pet.personality.belly > 1.15;
    if (pet.species === "cat" && pet.bond < 32 && pet.personality.belly < 1) {
      anim.pose = "swat";
      anim.holdUntil = performance.now() + 520;
      pet.needs.happy = clamp(pet.needs.happy - 1);
      say(`${pet.name} bats your hand away.`);
      wake(600);
      return;
    }
    if (trust) {
      anim.pose = "down";
      anim.holdUntil = performance.now() + 2200;
      say(`${pet.name} flops over.`);
      wake(700);
      return;
    }
    say("Not quite ready for belly rubs.");
    return;
  }
  pet.needs.happy = clamp(pet.needs.happy + 0.85 * mul);
  pet.bond = clamp(pet.bond + 0.06 * mul);
  anim.happyEyes = 1;
  anim.melt = 1;
  anim.blush = 1;
  anim.pose = "roll";
  chirp(pet.species === "cat" ? "purr" : "happy");
  anim.holdUntil = performance.now() + 1400;
  say(`${pet.name}'s back foot starts going.`);
  noteEvent("stroke");
  sparkle(anim.x, anim.y - 30);
  if (mode.name === "home") markDirty();
  wake(700);
}

function poke(g) {
  const pet = focusPet();
  if (!pet) return;
  const now = performance.now();
  pokeTimes.push(now);
  pokeTimes = pokeTimes.filter((time) => now - time < 900);
  if (pokeTimes.length >= 4) {
    pet.needs.happy = clamp(pet.needs.happy - 2);
    anim.lean = -8;
    pokeTimes = [];
    say("That's a bit much.");
    return;
  }
  const local = toLocal(g.x, g.y);
  const zone = zoneAt(local.x, local.y, anim.pose);
  if (zone === "ear") {
    anim.melt = Math.min(1, (anim.melt || 0) + 0.25);
    pet.needs.happy = clamp(pet.needs.happy + 0.6);
    say(`${pet.name} sighs.`);
  } else {
    anim.lean = 6;
    pet.needs.happy = clamp(pet.needs.happy + 0.25);
    say(pet.species === "cat" ? "Mrrp." : "Boop.");
  }
  if (mode.name === "home") markDirty();
  wake(500);
}

function sparkle(x, y) {
  for (const bit of sparkles) {
    if (bit.on) continue;
    bit.on = true;
    bit.x = x + (Math.random() * 24 - 12);
    bit.y = y;
    bit.age = 0;
    bit.life = 0.45;
    return;
  }
}

function addRoute(point) {
  const last = route[route.length - 1];
  if (last && Math.hypot(point.x - last.x, point.y - last.y) < 10) return;
  if (route.length >= 100) return;
  route.push({ x: point.x, y: point.y });
  wake(300);
}

function lookAt(x, y) {
  if (!anim) return;
  anim.lookX = x - anim.x;
  anim.lookY = y - (anim.y - 100 * (layout.scale || 1));
}

function toLocal(x, y) {
  const pet = focusPet();
  const scale = layout.scale * (pet ? breedById(pet.breed).size : 1);
  return { x: (x - anim.x) / scale, y: (y - anim.y) / scale };
}

function pointOf(event) {
  const rect = stageRect || dom.fg.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top, t: performance.now() };
}

function classify(points) {
  const a = points[0];
  const b = points[points.length - 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const duration = b.t - a.t;
  let turn = 0;
  let minX = a.x;
  let maxX = a.x;
  let minY = a.y;
  let maxY = a.y;
  let path = 0;
  for (let i = 1; i < points.length; i++) {
    minX = Math.min(minX, points[i].x);
    maxX = Math.max(maxX, points[i].x);
    minY = Math.min(minY, points[i].y);
    maxY = Math.max(maxY, points[i].y);
    path += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (i >= 2) {
      const mid = points[i - 1];
      const ax = mid.x - points[i - 2].x;
      const ay = mid.y - points[i - 2].y;
      const bx = points[i].x - mid.x;
      const by = points[i].y - mid.y;
      const ang = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      if (Number.isFinite(ang)) turn += ang;
    }
  }
  const box = Math.min(maxX - minX, maxY - minY);
  const base = { dx, dy, dist, duration, x: b.x, y: b.y };
  if (Math.abs(turn) > 3.6 && box > 28 && path > 80) return { ...base, type: "circle" };
  if (dist < 18 && duration < 480) return { ...base, type: "tap" };
  if (dy > 36 && Math.abs(dy) > Math.abs(dx) * 1.05) return { ...base, type: dy > 108 ? "swipe-down-long" : "swipe-down" };
  if (dy < -36 && Math.abs(dy) > Math.abs(dx) * 1.05) return { ...base, type: "swipe-up" };
  if (Math.abs(dx) > 56 && Math.abs(dy) < 48) return { ...base, type: "swipe-side" };
  if (dist >= 18) return { ...base, type: "stroke" };
  return { ...base, type: "tap" };
}

function step(now) {
  const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0.016;
  lastNow = now;
  stepAnim(now, dt);
  stepFx(dt);
  stepToss(dt);
  stepPlay(now, dt);
  stepWalk(now, dt);
  stepAgility(now);
  stepObedience(now);
  if (bath && mode.name === "bath") refreshBath();
}

function stepAnim(now, dt) {
  if (!anim) return;
  if (anim.blink && now > anim.blinkUntil) anim.blink = 0;
  if (!anim.blink && anim.pose !== "sleep" && now > anim.nextBlink) {
    anim.blink = 1;
    anim.blinkUntil = now + (running ? 140 : 460);
    anim.nextBlink = now + 2200 + Math.random() * 2600;
  }
  anim.melt = Math.max(0, (anim.melt || 0) - dt * 0.35);
  anim.happyEyes = Math.max(0, (anim.happyEyes || 0) - dt * 0.28);
  anim.blush = Math.max(0, (anim.blush || 0) - dt * 0.4);
  anim.tilt = (anim.tilt || 0) * Math.max(0, 1 - dt * 2.4);
  const petNow = focusPet();
  const wantPant = petNow && petNow.species === "dog" && ((anim.happyEyes || 0) > 0.45 || petNow.needs.energy < 28);
  anim.pant = wantPant ? Math.min(1, (anim.pant || 0) + dt * 2) : Math.max(0, (anim.pant || 0) - dt * 1.4);
  if (mode.name !== "bath") anim.wet = Math.max(0, (anim.wet || 0) - dt * 0.4);
  if (anim.wagSpeed > 1) anim.wagSpeed = Math.max(1, anim.wagSpeed - dt * 0.45);
  anim.lean *= Math.max(0, 1 - dt * 3);
  if (anim.tx < anim.x - 2) anim.face = -1;
  else if (anim.tx > anim.x + 2) anim.face = 1;
  else if ((anim.lookX || 0) < -16) anim.face = -1;
  else if ((anim.lookX || 0) > 16) anim.face = 1;
  if (anim.pose === "spin") anim.spinAngle = (anim.spinAngle || 0) + dt * 7.5;
  if (anim.holdUntil && now > anim.holdUntil) {
    anim.holdUntil = 0;
    anim.spinAngle = 0;
    const pet = activePet(state);
    if (mode.name === "home" && pet && pet.needs.energy < 20 && !pointerDown) anim.pose = "sleep";
    else anim.pose = "stand";
  }
  if (!action) {
    const k = Math.min(1, dt * 3.5);
    anim.x += (anim.tx - anim.x) * k;
    anim.y += (anim.ty - anim.y) * k;
    if (Math.abs(anim.x - anim.tx) < 0.5) anim.x = anim.tx;
    if (Math.abs(anim.y - anim.ty) < 0.5) anim.y = anim.ty;
  }
}

function stepFx(dt) {
  if (bath?.rinsing) {
    bath.rinseT += dt;
    const gone = Math.min(1, bath.rinseT / 0.8);
    let any = false;
    for (const sud of suds) {
      if (!sud.on) continue;
      sud.life = Math.max(0, 1 - gone);
      sud.y += dt * 26;
      sud.r = Math.max(2, sud.r - dt * 6);
      if (sud.life <= 0.04 || gone >= 1) sud.on = false;
      else any = true;
    }
    if (Math.random() < 0.55) spray(layout.petX + (Math.random() * 50 - 25), layout.petY - 100, 1);
    if (!any || gone >= 1) {
      for (const sud of suds) sud.on = false;
      bath.rinsing = false;
      bath.rinsed = true;
      bath.nagged = false;
      say("Towel dry!");
      paintBathTools();
    }
  }
  for (const drop of drops) {
    if (!drop.on) continue;
    drop.age += dt;
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    drop.vy += 180 * dt;
    if (drop.age >= drop.life) drop.on = false;
  }
  for (const bit of sparkles) {
    if (!bit.on) continue;
    bit.age += dt;
    bit.y -= dt * 18;
    if (bit.age >= bit.life) bit.on = false;
  }
  for (const bit of confetti) {
    if (!bit.on) continue;
    bit.age += dt;
    bit.y += bit.vy * dt;
    bit.x += Math.sin(bit.age * 6) * 12 * dt;
    if (bit.age >= bit.life) bit.on = false;
  }
}

function burstConfetti() {
  const colors = ["#d4784a", "#c44b5a", "#e2b15a", "#6e8f72", "#f7f1e6"];
  for (let i = 0; i < confetti.length; i++) {
    const bit = confetti[i];
    bit.on = true;
    bit.x = layout.w * (0.15 + (i % 6) * 0.12);
    bit.y = 24 + (i % 4) * 8;
    bit.age = 0;
    bit.life = 1.1 + (i % 3) * 0.15;
    bit.vy = 46 + (i % 5) * 8;
    bit.color = colors[i % colors.length];
  }
  wake(1400);
}

function refreshBath() {
  const node = document.getElementById("bath-status");
  if (!node) return;
  const now = performance.now();
  if (now - statusAt < 180) return;
  statusAt = now;
  paintBathTools();
}

function fillView(now) {
  const pet = focusPet();
  const breed = pet ? breedById(pet.breed) : null;
  view.scene = backdrop();
  view.w = layout.w;
  view.h = layout.h;
  view.dpr = Math.min(2, window.devicePixelRatio || 1);
  view.bucket = hourBucket();
  view.decor = state.decor;
  view.decorKey = [state.decor.rug, state.decor.plant, state.decor.lamp, state.decor.poster, state.decor.bed, state.decor.perch, state.decor.wall].join(",");
  view.hasFood = !!(state.owned.kibble || state.owned.stew || state.owned.fish || state.owned.biscuit || state.owned.broth);
  view.waterLow = !!(pet && pet.needs.thirst < 35);
  view.sign = draft.species === "cat" ? "Whisker Shelter" : "Clover Kennel";
  view.petX = layout.petX;
  view.petY = layout.petY;
  view.foodX = layout.food.x;
  view.foodY = layout.food.y;
  view.waterX = layout.water.x;
  view.waterY = layout.water.y;
  view.pet = pet;
  view.anim = anim;
  const lift = anim ? Math.max(0, layout.petY - anim.y) : 0;
  const depth = Math.max(0.82, Math.min(1.04, 1 - lift / 260));
  view.petScale = layout.scale * (breed ? breed.size : 1) * depth;
  view.now = now;
  view.debugZones = debugZones;
  view.artGen = artGeneration();
  view.hidePet = mode.name === "walk" && !mode.walk?.running;
  if (anim) {
    if (mode.name === "bath" && bath && bath.drying) anim.wet = Math.max(0, 1 - bath.dry);
    else if (mode.name === "bath" && bath && bath.rinsed) anim.wet = 1;
    else if (mode.name === "bath" && bath && bath.soapy) anim.wet = 0.55;
    else if (mode.name === "bath") anim.wet = 0.2;
  }
  const fx = view.fx;
  fx.suds = mode.name === "bath" ? suds : null;
  fx.drops = mode.name === "bath" ? drops : null;
  fx.bath = mode.name === "bath" && bath ? {
    soapy: bath.soapy,
    scrub: bath.scrub,
    rinsing: bath.rinsing,
    rinsed: bath.rinsed,
    drying: bath.drying,
    dry: bath.dry,
  } : null;
  fx.sparkles = sparkles;
  fx.confetti = confetti;
  fx.ball = action && action.type === "toss" ? ballFx : null;
  fx.laser = laser.on ? laser : null;
  fx.feather = feather.on ? feather : null;
  fx.rope = rope.on ? rope : null;
  fx.brush = mode.name === "brush" && pointerDown ? brushFx : null;
  const walking = mode.name === "walk" && mode.walk?.running;
  fx.path = mode.name === "walk" && !walking ? route : null;
  fx.token = null;
  fx.agRadius = 0;
  if (mode.name === "contest" && mode.kind === "agility" && mode.ag && !mode.ag.resolved) {
    const span = mode.ag.center - mode.ag.start || 1;
    const u = (now - mode.ag.start) / span;
    fx.agRadius = Math.max(8, 86 - u * 58);
  }
}

function backdrop() {
  if (mode.name === "kennel") return "kennel";
  if (mode.name === "bath") return "bath";
  if (mode.name === "walk") return mode.walk?.running ? "yard" : "map";
  if (mode.name === "play") return "yard";
  if (mode.name === "contest" && mode.kind === "disc") return "meadow";
  if (mode.name === "contest") return "ring";
  return "room";
}

function drawFrame(now) {
  if (!layout.w) measure();
  const t0 = performance.now();
  fillView(now);
  paintWorld(dom.bg, dom.fg, view);
  drawMs = performance.now() - t0;
  if (drawMs > 12) idleInterval = 1000;
}

function isBusy() {
  if (pointerDown || action) return true;
  if (mode.name === "walk" && mode.walk?.running && !mode.walk.paused) return true;
  if (mode.name === "walk" && mode.walk?.pauseUntil && performance.now() < mode.walk.pauseUntil) return true;
  if (mode.name === "contest" && mode.kind === "agility" && mode.running && mode.ag && !mode.ag.resolved) return true;
  if (bath?.rinsing) return true;
  for (const drop of drops) if (drop.on) return true;
  if (anim?.holdUntil && performance.now() < anim.holdUntil) return true;
  for (const bit of sparkles) if (bit.on) return true;
  for (const bit of confetti) if (bit.on) return true;
  if (anim && (Math.abs(anim.x - anim.tx) > 1.5 || Math.abs(anim.y - anim.ty) > 1.5)) return true;
  return false;
}

function stopLoops() {
  running = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  if (timer) clearTimeout(timer);
  timer = 0;
}

function ensureLoop() {
  if (document.hidden) return;
  if (running) return;
  if (timer) { clearTimeout(timer); timer = 0; }
  running = true;
  raf = requestAnimationFrame(frame);
}

function wake(ms) {
  activeUntil = Math.max(activeUntil, performance.now() + ms);
  ensureLoop();
}

function frame(now) {
  if (!running || document.hidden) { running = false; return; }
  step(now);
  drawFrame(now);
  if (!running || document.hidden) { running = false; return; }
  if (pointerDown || now < activeUntil || isBusy()) {
    const wait = Math.max(0, 32 - (performance.now() - now));
    timer = setTimeout(() => {
      timer = 0;
      if (!running || document.hidden) { running = false; return; }
      raf = requestAnimationFrame(frame);
    }, wait);
  } else {
    running = false;
    startIdle();
  }
}

function startIdle() {
  if (document.hidden || running || reduceMotion) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = 0;
    if (document.hidden || running) return;
    const now = performance.now();
    step(now);
    drawFrame(now);
    if (pointerDown || performance.now() < activeUntil || isBusy()) ensureLoop();
    else startIdle();
  }, idleInterval);
}

function startDecay() {
  if (decayTimer) clearInterval(decayTimer);
  decayTimer = setInterval(() => {
    if (document.hidden) return;
    const report = applyDue(state);
    if (report.sim >= 5000) {
      syncAll();
      considerSleep();
      markDirty();
    }
  }, 30000);
}

function onHide() {
  if (!ready) return;
  hiddenOnce = true;
  stopLoops();
  clearTimers();
  if (decayTimer) { clearInterval(decayTimer); decayTimer = 0; }
  applyDue(state);
  persistNow();
}

function onShow() {
  if (!ready || !hiddenOnce) return;
  hiddenOnce = false;
  const dt = Date.now() - state.lastSeen;
  const report = applyDue(state);
  persistNow();
  if (mode.name === "contest" && mode.running && mode.kind === "agility") beginObstacle();
  syncAll();
  if (dt >= 120000 && state.pets.length && Date.now() - awayStamp > 4000) {
    awayStamp = Date.now();
    showAway(dt, report);
  }
  startDecay();
  wake(300);
}

function polyLength(pts) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return total;
}

function pointAlong(pts, dist, out) {
  let left = dist;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    const len = Math.hypot(dx, dy) || 0.0001;
    if (left <= len) {
      const t = left / len;
      out.x = pts[i - 1].x + dx * t;
      out.y = pts[i - 1].y + dy * t;
      return out;
    }
    left -= len;
  }
  const last = pts[pts.length - 1];
  out.x = last.x;
  out.y = last.y;
  return out;
}

function shuffled(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function attachDebug() {
  window.__pawbrook = {
    getState: () => JSON.parse(JSON.stringify(state)),
    scene: () => mode.name,
    layout: () => ({ w: layout.w, h: layout.h, scale: layout.scale, petX: layout.petX, petY: layout.petY, food: layout.food, water: layout.water }),
    agility: () => mode.ag,
    drawMs: () => drawMs,
    adopt(breed = "butter", name = "Pip") {
      const pet = createPet({ breed, coat: 0, name });
      state.pets.push(pet);
      state.activeId = pet.id;
      state.tutorialStep = -1;
      persistNow();
      enterHome(false);
      return pet.id;
    },
    skipTutorial() {
      state.tutorialStep = -1;
      syncTutorial();
      if (mode.name === "home") positionPet(true);
      persistNow();
    },
    exportCode() {
      return toCode(state);
    },
    importCode(code) {
      return fromCode(code).then((next) => {
        applyImported(next);
        return true;
      });
    },
    away(ms) {
      state.lastSeen = Date.now() - ms;
      hiddenOnce = true;
      onShow();
    },
    setNeed(key, value) {
      const pet = activePet(state);
      pet.needs[key] = value;
      syncAll();
      markDirty();
    },
    give(id, n = 1) {
      state.owned[id] = (state.owned[id] || 0) + n;
      markDirty();
    },
    money(n) {
      state.money = n;
      syncAll();
    },
  };
}
