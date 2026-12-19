/** Illustrated pet and scene images. Paths stay relative for GitHub Pages. */

const PETS = [
  "butter", "pocket", "cloud", "river", "dusk", "meadow",
  "corgi", "husky", "pug", "beagle", "poodle", "dalmatian",
  "lantern", "ink", "pebble", "moss", "stripe",
  "calico", "siamese", "rusblue", "ragdoll", "tortie",
];
const SCENES = ["bg-home", "bg-bath", "bg-park", "bg-contest"];

const images = new Map();
let generation = 0;
let started = false;

function urlFor(path) {
  return new URL("../" + path, import.meta.url).href;
}

export function petSrc(breed) {
  return "./assets/pets/" + breed + ".webp";
}

export function artGeneration() {
  return generation;
}

export function artImage(path) {
  const img = images.get(path);
  if (img && img.complete && img.naturalWidth) return img;
  return null;
}

export function petImage(breed) {
  return artImage("assets/pets/" + breed + ".webp");
}

export function sceneImage(name) {
  return artImage("assets/scenes/" + name + ".webp");
}

export function loadArt(onReady) {
  if (started) {
    if (onReady) onReady();
    return;
  }
  started = true;
  const paths = [
    ...PETS.map((id) => "assets/pets/" + id + ".webp"),
    ...SCENES.map((id) => "assets/scenes/" + id + ".webp"),
  ];
  let left = paths.length;
  const done = () => {
    left -= 1;
    generation += 1;
    if (onReady) onReady();
  };
  for (const path of paths) {
    const img = new Image();
    img.decoding = "async";
    img.onload = done;
    img.onerror = done;
    img.src = urlFor(path);
    images.set(path, img);
  }
  if (!paths.length && onReady) onReady();
}

export function sceneFile(scene) {
  if (scene === "bath") return "bg-bath";
  if (scene === "yard" || scene === "meadow") return "bg-park";
  if (scene === "ring") return "bg-contest";
  return "bg-home";
}
