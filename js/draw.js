/** Illustrated scenes and pet sprites. Backdrops are cached. No filters and no shadowBlur. */

import { ITEMS, breedById } from "./data.js";
import { artGeneration, petImage, sceneFile, sceneImage } from "./art.js";

const INK = "#3a2c26";
const ART_W = 720;
const ART_H = 1280;
const ANCHOR_Y = 0.9688;
const SPRITE_H = 198;

const PAW_X = {
  butter: 0.497, pocket: 0.479, cloud: 0.479, river: 0.448, dusk: 0.461, meadow: 0.456,
  corgi: 0.444, husky: 0.455, pug: 0.505, beagle: 0.477, poodle: 0.463, dalmatian: 0.473,
  lantern: 0.467, ink: 0.566, pebble: 0.525, moss: 0.486, stripe: 0.531,
  calico: 0.548, siamese: 0.588, rusblue: 0.537, ragdoll: 0.548, tortie: 0.545,
};

const WEAR = {
  butter: { hatX: 0.544, hatY: 0.118, neckX: 0.522, neckY: 0.418, bowX: 0.40, bowY: 0.175 },
  pocket: { hatX: 0.548, hatY: 0.108, neckX: 0.562, neckY: 0.392, bowX: 0.43, bowY: 0.155 },
  cloud: { hatX: 0.572, hatY: 0.128, neckX: 0.568, neckY: 0.418, bowX: 0.44, bowY: 0.195 },
  river: { hatX: 0.513, hatY: 0.078, neckX: 0.512, neckY: 0.430, bowX: 0.40, bowY: 0.185 },
  dusk: { hatX: 0.542, hatY: 0.112, neckX: 0.548, neckY: 0.400, bowX: 0.42, bowY: 0.160 },
  meadow: { hatX: 0.502, hatY: 0.132, neckX: 0.504, neckY: 0.448, bowX: 0.38, bowY: 0.200 },
  corgi: { hatX: 0.548, hatY: 0.058, neckX: 0.530, neckY: 0.400, bowX: 0.42, bowY: 0.090 },
  husky: { hatX: 0.548, hatY: 0.052, neckX: 0.545, neckY: 0.392, bowX: 0.43, bowY: 0.088 },
  pug: { hatX: 0.600, hatY: 0.046, neckX: 0.590, neckY: 0.378, bowX: 0.48, bowY: 0.082 },
  beagle: { hatX: 0.548, hatY: 0.055, neckX: 0.540, neckY: 0.392, bowX: 0.42, bowY: 0.092 },
  poodle: { hatX: 0.530, hatY: 0.040, neckX: 0.520, neckY: 0.400, bowX: 0.40, bowY: 0.090 },
  dalmatian: { hatX: 0.530, hatY: 0.046, neckX: 0.520, neckY: 0.378, bowX: 0.41, bowY: 0.084 },
  lantern: { hatX: 0.571, hatY: 0.108, neckX: 0.582, neckY: 0.392, bowX: 0.46, bowY: 0.150 },
  ink: { hatX: 0.782, hatY: 0.112, neckX: 0.786, neckY: 0.400, bowX: 0.68, bowY: 0.155 },
  pebble: { hatX: 0.713, hatY: 0.128, neckX: 0.708, neckY: 0.430, bowX: 0.60, bowY: 0.175 },
  moss: { hatX: 0.251, hatY: 0.112, neckX: 0.258, neckY: 0.408, bowX: 0.16, bowY: 0.155 },
  stripe: { hatX: 0.448, hatY: 0.112, neckX: 0.438, neckY: 0.398, bowX: 0.34, bowY: 0.155 },
  calico: { hatX: 0.748, hatY: 0.048, neckX: 0.760, neckY: 0.392, bowX: 0.64, bowY: 0.086 },
  siamese: { hatX: 0.786, hatY: 0.040, neckX: 0.790, neckY: 0.378, bowX: 0.68, bowY: 0.080 },
  rusblue: { hatX: 0.736, hatY: 0.044, neckX: 0.748, neckY: 0.392, bowX: 0.63, bowY: 0.084 },
  ragdoll: { hatX: 0.742, hatY: 0.052, neckX: 0.750, neckY: 0.408, bowX: 0.63, bowY: 0.092 },
  tortie: { hatX: 0.708, hatY: 0.050, neckX: 0.720, neckY: 0.400, bowX: 0.60, bowY: 0.088 },
};

let cacheCanvas = null;
let cacheKey = "";
let prevBox = null;
let pendingClear = false;

export function hourBucket(date = new Date()) {
  const h = date.getHours();
  if (h < 6 || h >= 20) return "night";
  if (h < 10) return "dawn";
  if (h < 17) return "day";
  return "dusk";
}

export function zoneAt(x, y, pose) {
  if (y < -148 && y > -210 && Math.abs(x) < 78) return "ear";
  if (y <= -108 && y >= -148 && x > -20 && x < 62) return "chin";
  if (y < -112 && y > -196 && Math.abs(x) < 72) return "head";
  const low = pose === "down" || pose === "roll" || pose === "sleep" || pose === "eat" || pose === "drink";
  if (!low && y > -36 && y < 28 && Math.abs(x) > 8 && Math.abs(x) < 86) return "paw";
  if (low && y > -10 && y < 28 && Math.abs(x) < 86) return "paw";
  if (y > -112 && y < 18 && Math.abs(x) < 80) {
    if (low ? y > -48 : y > -42) return "belly";
    return "back";
  }
  return null;
}

function coverMap(w, h) {
  const scale = Math.max(w / ART_W, h / ART_H);
  const dw = ART_W * scale;
  const dh = ART_H * scale;
  return { x: (w - dw) / 2, y: (h - dh) / 2, dw, dh };
}

function mapPoint(w, h, fx, fy) {
  const box = coverMap(w, h);
  return { x: box.x + fx * box.dw, y: box.y + fy * box.dh };
}

export function stageAnchor(scene, w, h) {
  if (scene === "bath") {
    const pet = mapPoint(w, h, 0.50, 0.705);
    const rim = mapPoint(w, h, 0.50, 0.588);
    return { petX: pet.x, petY: pet.y, foodX: 0, foodY: 0, waterX: 0, waterY: 0, rimY: rim.y };
  }
  if (scene === "yard" || scene === "meadow") {
    const pet = mapPoint(w, h, 0.46, 0.80);
    return { petX: pet.x, petY: pet.y, foodX: 0, foodY: 0, waterX: 0, waterY: 0, rimY: 0 };
  }
  if (scene === "ring") {
    const pet = mapPoint(w, h, 0.50, 0.78);
    return { petX: pet.x, petY: pet.y, foodX: 0, foodY: 0, waterX: 0, waterY: 0, rimY: 0 };
  }
  if (scene === "map") {
    return { petX: w * 0.5, petY: h * 0.7, foodX: 0, foodY: 0, waterX: 0, waterY: 0, rimY: 0 };
  }
  const pet = mapPoint(w, h, 0.50, 0.805);
  const food = mapPoint(w, h, 0.20, 0.86);
  const water = mapPoint(w, h, 0.80, 0.86);
  return { petX: pet.x, petY: pet.y, foodX: food.x, foodY: food.y, waterX: water.x, waterY: water.y, rimY: 0 };
}

export function paintWorld(bg, fg, view) {
  const dpr = view.dpr;
  const bw = Math.max(1, Math.round(view.w * dpr));
  const bh = Math.max(1, Math.round(view.h * dpr));
  const key = [
    view.scene, bw, bh, view.bucket, view.hasFood ? 1 : 0, view.waterLow ? 1 : 0,
    view.sign || "", artGeneration(), view.foodX | 0, view.foodY | 0, view.waterX | 0, view.waterY | 0,
  ].join("|");
  if (!cacheCanvas) cacheCanvas = document.createElement("canvas");
  const rebuilt = key !== cacheKey || cacheCanvas.width !== bw || cacheCanvas.height !== bh;
  if (rebuilt) {
    cacheCanvas.width = bw;
    cacheCanvas.height = bh;
    const ctx = cacheCanvas.getContext("2d", { alpha: false });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintBackdrop(ctx, view);
    cacheKey = key;
    if (bg.width !== bw || bg.height !== bh) {
      bg.width = bw;
      bg.height = bh;
    }
    const bctx = bg.getContext("2d", { alpha: false });
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.drawImage(cacheCanvas, 0, 0);
    view.forceClear = true;
  }
  paintFront(fg, view, bw, bh);
}

function paintBackdrop(ctx, view) {
  const { w, h } = view;
  if (view.scene === "map") {
    paintMap(ctx, w, h, view.bucket);
    return;
  }
  const file = sceneFile(view.scene);
  const img = sceneImage(file);
  if (img) drawCover(ctx, img, w, h);
  else {
    ctx.fillStyle = "#e7d3b0";
    ctx.fillRect(0, 0, w, h);
  }
  tint(ctx, w, h, view.bucket);
  if (view.scene === "room" || view.scene === "kennel") {
    if (view.scene === "kennel") {
      ctx.fillStyle = "rgba(255,248,239,0.82)";
      roundRect(ctx, 12, 12, Math.min(210, w * 0.56), 46, 12);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = "700 15px ui-rounded, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(view.sign || "Clover Kennel", 24, 32);
      ctx.font = "12px ui-rounded, sans-serif";
      ctx.fillStyle = "#3f5c4e";
      ctx.fillText("Take one home", 24, 48);
    } else {
      paintBowl(ctx, view.foodX, view.foodY, view.hasFood ? "food" : "empty");
      paintBowl(ctx, view.waterX, view.waterY, view.waterLow ? "low" : "water");
    }
  }
}

function drawCover(ctx, img, w, h) {
  const box = coverMap(w, h);
  ctx.drawImage(img, box.x, box.y, box.dw, box.dh);
}

function tint(ctx, w, h, bucket) {
  if (bucket === "day") return;
  if (bucket === "dawn") ctx.fillStyle = "rgba(255, 206, 150, 0.10)";
  else if (bucket === "dusk") ctx.fillStyle = "rgba(214, 122, 78, 0.14)";
  else ctx.fillStyle = "rgba(28, 40, 68, 0.26)";
  ctx.fillRect(0, 0, w, h);
}

function paintBowl(ctx, x, y, kind) {
  if (!x) return;
  ctx.fillStyle = "rgba(74, 48, 28, 0.18)";
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 9, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 1);
  ctx.quadraticCurveTo(x - 20, y + 12, x, y + 14);
  ctx.quadraticCurveTo(x + 20, y + 12, x + 22, y - 1);
  ctx.quadraticCurveTo(x, y + 4, x - 22, y - 1);
  ctx.closePath();
  ctx.fillStyle = kind === "water" || kind === "low" ? "#e7efe8" : "#f3e6d2";
  ctx.fill();
  ctx.strokeStyle = "rgba(122, 84, 52, 0.42)";
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y - 1, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = kind === "food" ? "#c4844a" : kind === "water" ? "#6aa8b0" : kind === "low" ? "#9bbfc2" : "#efe2d0";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - 4, y - 3, 6, 2, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fill();
  if (kind === "food") {
    ctx.fillStyle = "#8d5a36";
    for (const [dx, dy] of [[-5, -1], [2, -2], [6, 0], [-1, 1]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, 2.6, 1.7, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintMap(ctx, w, h, bucket) {
  const night = bucket === "night";
  const dusk = bucket === "dusk";
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, night ? "#3d5470" : dusk ? "#e7c39a" : "#f3e2c4");
  sky.addColorStop(0.18, night ? "#6d8468" : "#d7e0b0");
  sky.addColorStop(1, night ? "#6f8a62" : "#c5d59a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = night ? "rgba(90, 120, 78, 0.55)" : "rgba(168, 196, 122, 0.55)";
  ctx.beginPath();
  ctx.ellipse(w * 0.22, h * 0.34, w * 0.28, h * 0.10, -0.2, 0, Math.PI * 2);
  ctx.ellipse(w * 0.78, h * 0.62, w * 0.30, h * 0.12, 0.15, 0, Math.PI * 2);
  ctx.fill();
  if (!night) {
    cloud(ctx, w * 0.20, 28, 16);
    cloud(ctx, w * 0.70, 24, 13);
  }
  const lanes = [
    [[0.06, 0.28], [0.24, 0.20], [0.46, 0.36], [0.68, 0.26], [0.94, 0.34]],
    [[0.10, 0.62], [0.32, 0.50], [0.52, 0.66], [0.74, 0.54], [0.92, 0.70]],
    [[0.28, 0.12], [0.22, 0.34], [0.36, 0.54], [0.30, 0.90]],
    [[0.70, 0.14], [0.78, 0.38], [0.62, 0.58], [0.72, 0.90]],
  ];
  for (const lane of lanes) drawLane(ctx, lane, w, h, night);
  pond(ctx, w * 0.80, h * 0.48, w * 0.14, h * 0.075, night);
  const houses = [
    [0.38, 0.18, 1, "#c46a45"],
    [0.52, 0.40, 0.92, "#b85a48"],
    [0.12, 0.44, 0.86, "#c4784e"],
    [0.44, 0.72, 1, "#a85a42"],
    [0.76, 0.20, 0.84, "#c46a45"],
    [0.14, 0.74, 0.9, "#b86848"],
  ];
  for (const [fx, fy, s, roof] of houses) cottage(ctx, fx * w, fy * h, s, roof);
  tree(ctx, w * 0.46, h * 0.15, 0.78, night);
  tree(ctx, w * 0.90, h * 0.64, 0.86, night);
  tree(ctx, w * 0.07, h * 0.36, 0.68, night);
  tree(ctx, w * 0.58, h * 0.84, 0.62, night);
  tree(ctx, w * 0.34, h * 0.46, 0.55, night);
  patch(ctx, w * 0.40, h * 0.52, "#e08a62");
  patch(ctx, w * 0.60, h * 0.76, "#d46578");
  patch(ctx, w * 0.22, h * 0.66, "#e2b15a");
  patch(ctx, w * 0.84, h * 0.78, "#efe6c8");
  for (let i = 0; i < 18; i++) tuft(ctx, 14 + (i * 53) % (w - 28), 64 + (i * 47) % (h - 110), night);
  ctx.fillStyle = "rgba(255, 248, 236, 0.88)";
  roundRect(ctx, w * 0.5 - 62, 10, 124, 22, 11);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = "700 12px ui-rounded, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Pawbrook lanes", w * 0.5, 25);
}

function drawLane(ctx, pts, w, h, night) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) * 0.5 * w;
    const my = (pts[i][1] + pts[i + 1][1]) * 0.5 * h;
    ctx.quadraticCurveTo(pts[i][0] * w, pts[i][1] * h, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0] * w, last[1] * h);
  ctx.strokeStyle = night ? "#8a7354" : "#c4a574";
  ctx.lineWidth = Math.max(18, w * 0.062);
  ctx.stroke();
  ctx.strokeStyle = night ? "#cbb892" : "#f0ddb4";
  ctx.lineWidth = Math.max(11, w * 0.038);
  ctx.stroke();
  ctx.fillStyle = night ? "rgba(120, 96, 68, 0.55)" : "rgba(168, 132, 86, 0.45)";
  for (let i = 0; i < pts.length; i++) {
    const x = pts[i][0] * w + ((i * 17) % 9) - 4;
    const y = pts[i][1] * h + ((i * 11) % 7) - 3;
    ctx.beginPath();
    ctx.ellipse(x, y, 3.2, 2.1, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function cottage(ctx, x, y, s, roof) {
  ctx.fillStyle = "rgba(74, 52, 32, 0.16)";
  ctx.beginPath();
  ctx.ellipse(x + 18 * s, y + 28 * s, 22 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f6efe2";
  ctx.fillRect(x, y, 36 * s, 26 * s);
  ctx.strokeStyle = "rgba(92, 62, 40, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, 36 * s, 26 * s);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - 5 * s, y + 1);
  ctx.lineTo(x + 18 * s, y - 14 * s);
  ctx.lineTo(x + 41 * s, y + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#8d5a3c";
  ctx.fillRect(x + 26 * s, y - 12 * s, 5 * s, 10 * s);
  ctx.fillStyle = "#9ec9c8";
  ctx.fillRect(x + 5 * s, y + 7 * s, 8 * s, 8 * s);
  ctx.fillRect(x + 23 * s, y + 7 * s, 8 * s, 8 * s);
  ctx.fillStyle = "#8a5a3a";
  ctx.fillRect(x + 14 * s, y + 14 * s, 8 * s, 12 * s);
  ctx.fillStyle = "#d7a15a";
  ctx.beginPath();
  ctx.arc(x + 20 * s, y + 20 * s, 1.1 * s, 0, Math.PI * 2);
  ctx.fill();
}

function pond(ctx, x, y, rx, ry, night) {
  ctx.fillStyle = night ? "#6f9eaa" : "#8ec4cc";
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(78, 112, 92, 0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.15, y - ry * 0.1, rx * 0.42, ry * 0.22, -0.25, 0.2, 2.4);
  ctx.stroke();
  ctx.strokeStyle = "#5f8a4e";
  ctx.lineWidth = 1.5;
  for (const [dx, dy] of [[-rx * 0.7, ry * 0.2], [rx * 0.55, -ry * 0.15], [-rx * 0.2, ry * 0.7]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy);
    ctx.quadraticCurveTo(x + dx - 3, y + dy - 10, x + dx + 2, y + dy - 16);
    ctx.stroke();
  }
}

function cloud(ctx, x, y, s) {
  ctx.fillStyle = "rgba(255,252,246,0.9)";
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.quadraticCurveTo(x - s, y - s * 0.7, x - s * 0.3, y - s * 0.55);
  ctx.quadraticCurveTo(x, y - s * 1.05, x + s * 0.35, y - s * 0.5);
  ctx.quadraticCurveTo(x + s, y - s * 0.45, x + s * 0.8, y);
  ctx.quadraticCurveTo(x, y + s * 0.35, x - s, y);
  ctx.fill();
}

function tree(ctx, x, y, s, night) {
  ctx.fillStyle = "rgba(74, 52, 32, 0.14)";
  ctx.beginPath();
  ctx.ellipse(x, y + 16 * s, 12 * s, 3.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7a5336";
  ctx.fillRect(x - 3 * s, y - 4, 6 * s, 22 * s);
  ctx.fillStyle = night ? "#2c4638" : "#3f6a45";
  ctx.beginPath();
  ctx.ellipse(x, y - 22 * s, 16 * s, 18 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = night ? "#3a5a46" : "#5d8a52";
  ctx.beginPath();
  ctx.ellipse(x - 4 * s, y - 28 * s, 10 * s, 11 * s, -0.3, 0, Math.PI * 2);
  ctx.fill();
}

function tuft(ctx, x, y, night) {
  ctx.strokeStyle = night ? "#4e7044" : "#6a9454";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x - 4, y - 8, x - 2, y - 12);
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 3, y - 7, x + 5, y - 11);
  ctx.stroke();
}

function patch(ctx, x, y, color) {
  for (const [dx, dy, c] of [[0, 0, color], [8, 3, "#f4efe2"], [-7, 4, color], [3, -6, "#e7c56a"]]) {
    ctx.strokeStyle = "#5d7d48";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + dx, y + dy - 8);
    ctx.stroke();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x + dx, y + dy - 10, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintFront(fg, view, bw, bh) {
  const ctx = fg.getContext("2d", { alpha: true });
  if (fg.width !== bw || fg.height !== bh) {
    fg.width = bw;
    fg.height = bh;
    prevBox = null;
    pendingClear = true;
  }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const simple = isSimple(view);
  const full = !simple || pendingClear || view.forceClear;
  if (full) {
    ctx.clearRect(0, 0, view.w, view.h);
    pendingClear = !simple;
    prevBox = null;
  } else if (prevBox) {
    ctx.clearRect(prevBox.x, prevBox.y, prevBox.w, prevBox.h);
  }
  const fx = view.fx || {};
  if (fx.path && fx.path.length > 1) {
    ctx.beginPath();
    ctx.moveTo(fx.path[0].x, fx.path[0].y);
    for (let i = 1; i < fx.path.length; i++) ctx.lineTo(fx.path[i].x, fx.path[i].y);
    ctx.strokeStyle = "#b85a48";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  if (fx.token) drawWalker(ctx, fx.token.x, fx.token.y);
  if (fx.rope) {
    ctx.beginPath();
    ctx.moveTo(fx.rope.x1, fx.rope.y1);
    ctx.quadraticCurveTo((fx.rope.x1 + fx.rope.x2) / 2, (fx.rope.y1 + fx.rope.y2) / 2 + 16, fx.rope.x2, fx.rope.y2);
    ctx.strokeStyle = "#8d5a3c";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.stroke();
  }
  if (view.pet && view.anim && !view.hidePet) {
    drawPet(ctx, view.pet, view.anim, view.anim.x, view.anim.y, view.petScale, view.now, view.debugZones);
  }
  if (fx.suds) {
    for (const s of fx.suds) {
      if (!s.on) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0.22, Math.min(0.9, s.life));
      bubble(ctx, s.x, s.y, s.r * 0.72);
      bubble(ctx, s.x - s.r * 0.45, s.y + s.r * 0.18, s.r * 0.42);
      bubble(ctx, s.x + s.r * 0.38, s.y - s.r * 0.12, s.r * 0.36);
      ctx.restore();
    }
  }
  if (view.scene === "bath") paintBathFront(ctx, view);
  if (fx.drops) {
    for (const drop of fx.drops) {
      if (!drop.on) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - drop.age / drop.life);
      ctx.strokeStyle = "rgba(150, 206, 220, 0.95)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x + drop.vx * 0.05, drop.y + 11);
      ctx.stroke();
      ctx.fillStyle = "rgba(236, 248, 250, 0.95)";
      ctx.beginPath();
      ctx.ellipse(drop.x, drop.y, 2.4, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  if (fx.ball) {
    ctx.fillStyle = "rgba(58,44,38,0.16)";
    ctx.beginPath();
    ctx.ellipse(fx.ball.x, fx.ball.y + 10, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (fx.ball.kind === "disc") {
      ctx.fillStyle = "#e2b15a";
      ctx.beginPath();
      ctx.ellipse(fx.ball.x, fx.ball.y, 16, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      ctx.fillStyle = "#5f8a62";
      ctx.beginPath();
      ctx.arc(fx.ball.x, fx.ball.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  if (fx.feather) {
    ctx.beginPath();
    ctx.moveTo(fx.feather.hx, fx.feather.hy);
    ctx.quadraticCurveTo(fx.feather.x + 8, fx.feather.y + 16, fx.feather.x, fx.feather.y);
    ctx.strokeStyle = "#8d5a3c";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#fff8ef";
    ctx.beginPath();
    ctx.moveTo(fx.feather.x, fx.feather.y - 12);
    ctx.quadraticCurveTo(fx.feather.x + 10, fx.feather.y, fx.feather.x, fx.feather.y + 12);
    ctx.quadraticCurveTo(fx.feather.x - 8, fx.feather.y, fx.feather.x, fx.feather.y - 12);
    ctx.fill();
  }
  if (fx.laser) {
    ctx.fillStyle = "rgba(214, 64, 54, 0.22)";
    ctx.beginPath();
    ctx.arc(fx.laser.x, fx.laser.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e23b32";
    ctx.beginPath();
    ctx.arc(fx.laser.x, fx.laser.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (fx.brush) {
    roundRect(ctx, fx.brush.x - 7, fx.brush.y - 18, 14, 22, 3);
    ctx.fillStyle = "#d4784a";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  if (fx.sparkles) {
    for (const s of fx.sparkles) {
      if (!s.on) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
      ctx.fillStyle = "#e2b15a";
      ctx.beginPath();
      ctx.moveTo(s.x, s.y - 5);
      ctx.lineTo(s.x + 2, s.y);
      ctx.lineTo(s.x, s.y + 5);
      ctx.lineTo(s.x - 2, s.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  if (fx.confetti) {
    for (const bit of fx.confetti) {
      if (!bit.on) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - bit.age / bit.life);
      ctx.fillStyle = bit.color;
      ctx.fillRect(bit.x, bit.y, 5, 8);
      ctx.restore();
    }
  }
  if (fx.agRadius > 0) {
    const cx = view.w * 0.5;
    const cy = Math.min(52, view.h * 0.1);
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.strokeStyle = "#2f4a3c";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(8, fx.agRadius), 0, Math.PI * 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (simple && view.pet && view.anim) prevBox = inflate(petBox(view), 36);
  else prevBox = null;
  view.forceClear = false;
}

function bathRimPath(ctx, view, rimY) {
  const dip = Math.max(12, view.w * 0.038);
  ctx.beginPath();
  ctx.moveTo(0, rimY - 8);
  ctx.quadraticCurveTo(view.w * 0.5, rimY + dip, view.w, rimY - 8);
  ctx.lineTo(view.w, view.h);
  ctx.lineTo(0, view.h);
  ctx.closePath();
  return dip;
}

function paintBathFront(ctx, view) {
  const img = sceneImage("bg-bath");
  const rimY = stageAnchor("bath", view.w, view.h).rimY;
  if (img) {
    ctx.save();
    bathRimPath(ctx, view, rimY);
    ctx.clip();
    drawCover(ctx, img, view.w, view.h);
    tint(ctx, view.w, view.h, view.bucket);
    ctx.restore();
  }
  const bath = view.fx && view.fx.bath;
  if (!bath) return;
  const foam = bath.rinsed && !bath.rinsing ? Math.max(0, 0.35 - bath.dry) : bath.scrub > 0 || bath.soapy ? 1 : 0.15;
  if (foam <= 0.02) return;
  const foamX = view.petX || view.w * 0.5;
  const foamY = rimY - 10;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(foamX, rimY - 18, view.w * 0.34, 28, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.55 * foam;
  const puffs = [
    [-46, 2, 11], [-28, -4, 13], [-10, 3, 12], [8, -3, 14], [26, 2, 12], [44, -2, 10],
    [-36, 8, 8], [-16, 9, 9], [4, 8, 8], [22, 9, 8], [-2, -8, 7], [16, -7, 6],
  ];
  for (const [dx, dy, r] of puffs) bubble(ctx, foamX + dx, foamY + dy, r * (0.75 + foam * 0.25));
  ctx.restore();
}

let wetCanvas = null;

function drawWetSprite(ctx, img, dx, dy, drawW, drawH, wet) {
  const w = Math.max(1, Math.ceil(drawW));
  const h = Math.max(1, Math.ceil(drawH));
  if (!wetCanvas) wetCanvas = document.createElement("canvas");
  if (wetCanvas.width !== w || wetCanvas.height !== h) {
    wetCanvas.width = w;
    wetCanvas.height = h;
  }
  const t = wetCanvas.getContext("2d");
  t.setTransform(1, 0, 0, 1, 0, 0);
  t.clearRect(0, 0, w, h);
  t.drawImage(img, 0, 0, w, h);
  t.globalCompositeOperation = "source-atop";
  t.fillStyle = "rgba(92, 148, 164, " + (0.10 + 0.12 * Math.min(1, wet)) + ")";
  t.fillRect(0, 0, w, h);
  t.globalCompositeOperation = "source-over";
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.drawImage(wetCanvas, dx, dy, drawW, drawH);
  ctx.restore();
}

function bubble(ctx, x, y, r) {
  ctx.fillStyle = "rgba(247, 252, 255, 0.78)";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(120, 168, 176, 0.38)";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.34, Math.max(1.4, r * 0.26), 0, Math.PI * 2);
  ctx.fill();
}

function drawWalker(ctx, x, y) {
  ctx.fillStyle = "rgba(58,44,38,0.18)";
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e2a84a";
  ctx.beginPath();
  ctx.ellipse(x, y, 11, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f6e2c4";
  ctx.beginPath();
  ctx.arc(x + 8, y - 6, 6, 0, Math.PI * 2);
  ctx.fill();
}

function isSimple(view) {
  if (view.scene === "bath") return false;
  if (view.scene !== "room" && view.scene !== "kennel") return false;
  const fx = view.fx || {};
  if (fx.brush || fx.ball || fx.laser || fx.feather || fx.rope || fx.path || fx.token || fx.agRadius) return false;
  if (fx.suds) {
    for (const s of fx.suds) if (s.on) return false;
  }
  if (fx.sparkles) {
    for (const s of fx.sparkles) if (s.on) return false;
  }
  if (fx.confetti) {
    for (const s of fx.confetti) if (s.on) return false;
  }
  return true;
}

function petBox(view) {
  const s = view.petScale || 1;
  return { x: view.anim.x - 150 * s, y: view.anim.y - 230 * s, w: 300 * s, h: 270 * s };
}

function inflate(box, n) {
  return { x: box.x - n, y: box.y - n, w: box.w + n * 2, h: box.h + n * 2 };
}

export function drawPet(ctx, pet, anim, x, y, scale, now, debugZones) {
  const breed = breedById(pet.breed);
  const img = petImage(pet.breed);
  const pose = anim.pose || "stand";
  const wear = WEAR[pet.breed] || WEAR.butter;
  const pawX = PAW_X[pet.breed] ?? 0.5;
  const face = anim.face < 0 ? -1 : 1;
  const moving = Math.abs((anim.tx || x) - x) > 2;
  const sleepy = pose === "sleep";
  const breath = 1 + Math.sin(now * (sleepy ? 0.0018 : 0.0032)) * (sleepy ? 0.012 : 0.02);
  const low = pose === "down" || pose === "sleep" || pose === "eat" || pose === "drink" || pose === "roll";
  const hop = moving || pose === "beg" ? Math.abs(Math.sin(now * 0.014)) * 9 : (anim.happyEyes || 0) > 0.7 ? Math.abs(Math.sin(now * 0.01)) * 4 : 0;
  const squash = low ? 0.84 : pose === "sit" ? 0.94 : 1;
  const drawH = SPRITE_H * scale;
  const drawW = img ? drawH * (img.naturalWidth / img.naturalHeight) : drawH * 0.9;

  ctx.save();
  ctx.translate(x + (anim.lean || 0), y - hop);
  ctx.rotate((anim.tilt || 0) * 0.08);
  if (pose === "spin") ctx.rotate(anim.spinAngle || 0);
  if (pose === "roll") ctx.rotate(-0.9);
  if (pose === "shake" || pose === "swat") ctx.rotate(Math.sin(now * 0.03) * 0.08);

  ctx.fillStyle = "rgba(58,44,38,0.20)";
  ctx.beginPath();
  ctx.ellipse(0, 6, drawW * 0.32, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(face, 1);
  ctx.scale(1, squash * breath);
  if (img) {
    const dx = -drawW * pawX;
    const dy = -drawH * ANCHOR_Y;
    ctx.drawImage(img, dx, dy, drawW, drawH);
    if (anim.wet) drawWetSprite(ctx, img, dx, dy, drawW, drawH, anim.wet);
  } else {
    ctx.fillStyle = "#e2a84a";
    ctx.beginPath();
    ctx.ellipse(0, -drawH * 0.4, drawW * 0.28, drawH * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawWear(ctx, pet, wear, drawW, drawH, pawX);
  ctx.restore();

  if ((anim.blush || 0) > 0.15 || (anim.happyEyes || 0) > 0.65) {
    const rise = ((now / 400) % 1) * 18;
    ctx.fillStyle = "rgba(214, 96, 110, 0.8)";
    heart(ctx, -18, -drawH * 0.72 - rise, 6);
    heart(ctx, 16, -drawH * 0.62 - rise * 0.6, 5);
  }
  if (sleepy) {
    ctx.fillStyle = "rgba(58,44,38,0.75)";
    ctx.font = "700 14px ui-rounded, sans-serif";
    ctx.fillText("z", drawW * 0.28, -drawH * 0.78);
    ctx.font = "700 11px ui-rounded, sans-serif";
    ctx.fillText("z", drawW * 0.38, -drawH * 0.88);
  }
  if (debugZones) {
    ctx.strokeStyle = "rgba(196,75,90,0.85)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-78, -210, 156, 62);
    ctx.strokeRect(-72, -196, 144, 84);
    ctx.strokeRect(-20, -148, 82, 40);
    ctx.strokeRect(-80, -112, 160, 130);
  }
  ctx.restore();
}

function drawWear(ctx, pet, wear, drawW, drawH, pawX) {
  const top = -drawH * ANCHOR_Y;
  const hat = pet.accessories && ITEMS[pet.accessories.hat];
  const bow = pet.accessories && ITEMS[pet.accessories.bow];
  const collar = pet.accessories && ITEMS[pet.accessories.collar];
  if (collar) {
    const x = (wear.neckX - pawX) * drawW;
    const y = top + wear.neckY * drawH;
    if (collar.look === "bandana") {
      ctx.fillStyle = collar.color;
      ctx.beginPath();
      ctx.moveTo(x - 16, y);
      ctx.quadraticCurveTo(x, y + 6, x + 16, y);
      ctx.lineTo(x + 2, y + 18);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = collar.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(x, y, 16, 6, 0.1, 0.2, Math.PI - 0.1);
      ctx.stroke();
      ctx.fillStyle = "#f2d48a";
      ctx.beginPath();
      ctx.arc(x + 1, y + 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (bow) {
    const x = (wear.bowX - pawX) * drawW;
    const y = top + wear.bowY * drawH;
    ctx.fillStyle = bow.color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 12, y - 8, x - 10, y + 4);
    ctx.quadraticCurveTo(x - 4, y + 2, x, y);
    ctx.quadraticCurveTo(x + 12, y - 8, x + 10, y + 4);
    ctx.quadraticCurveTo(x + 4, y + 2, x, y);
    ctx.fill();
  }
  if (hat) {
    const x = (wear.hatX - pawX) * drawW;
    const y = top + wear.hatY * drawH;
    ctx.fillStyle = hat.color;
    ctx.strokeStyle = "rgba(58,44,38,0.55)";
    ctx.lineWidth = 1.4;
    if (hat.look === "sun") {
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 28, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 8);
      ctx.quadraticCurveTo(x - 12, y - 12, x, y - 14);
      ctx.quadraticCurveTo(x + 12, y - 12, x + 14, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x - 18, y + 8);
      ctx.quadraticCurveTo(x - 16, y - 14, x, y - 16);
      ctx.quadraticCurveTo(x + 16, y - 14, x + 18, y + 8);
      ctx.quadraticCurveTo(x, y + 12, x - 18, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - 16, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function heart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y - s * 0.4, x - s, y - s * 0.2, x - s, y + s * 0.25);
  ctx.bezierCurveTo(x - s, y + s * 0.7, x, y + s, x, y + s * 1.15);
  ctx.bezierCurveTo(x, y + s, x + s, y + s * 0.7, x + s, y + s * 0.25);
  ctx.bezierCurveTo(x + s, y - s * 0.2, x, y - s * 0.4, x, y + s * 0.3);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
