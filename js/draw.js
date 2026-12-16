/** Canvas drawing. Static rooms are cached. The moving layer avoids filters and shadowBlur. */

import { ITEMS, breedById, coatOf } from "./data.js";

const INK = "#24312c";

const WALLS = {
  cream: ["#f4ecdf", "#e7d8c6"],
  dawn: ["#f6d5c6", "#e7b7a2"],
  moss: ["#dce6da", "#c5d3c2"],
};

const SKY = { dawn: "#f0b59a", day: "#8ecad2", dusk: "#e08a6a", night: "#24344a" };
const HILL = { dawn: "#6e8f72", day: "#5f8a62", dusk: "#3f5c4e", night: "#1b2a24" };
const FLOOR = { dawn: "#e8c6a6", day: "#e4c09a", dusk: "#d7a888", night: "#c49578" };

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
  if (y < -112 && y > -168 && Math.abs(x) < 72) return "ear";
  if (y <= -70 && y >= -102 && x > -16 && x < 50) return "chin";
  if (y < -80 && y > -140 && Math.abs(x) < 56) return "head";
  const low = pose === "down" || pose === "roll" || pose === "sleep";
  if (!low && y > -40 && y < 30 && Math.abs(x) > 12 && Math.abs(x) < 80) return "paw";
  if (low && y > -4 && y < 30 && Math.abs(x) < 80) return "paw";
  if (y > -92 && y < 20 && Math.abs(x) < 74) {
    if (low ? y > -42 : y > -36) return "belly";
    return "back";
  }
  return null;
}

export function paintWorld(bg, fg, view) {
  const dpr = view.dpr;
  const bw = Math.max(1, Math.round(view.w * dpr));
  const bh = Math.max(1, Math.round(view.h * dpr));
  const key = [
    view.scene,
    bw,
    bh,
    view.bucket,
    view.decorKey,
    view.hasFood ? 1 : 0,
    view.sign || "",
    view.petX | 0,
    view.petY | 0,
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
    paintMap(ctx, w, h);
    return;
  }
  if (view.scene === "yard" || view.scene === "meadow") {
    paintYard(ctx, w, h, view.scene === "meadow");
    return;
  }
  if (view.scene === "ring") {
    paintRing(ctx, w, h);
    return;
  }
  if (view.scene === "bath") {
    paintBath(ctx, view);
    return;
  }
  paintRoom(ctx, view);
}

function wallColors(decor) {
  if (decor && decor.wall === "wall_dawn") return WALLS.dawn;
  if (decor && decor.wall === "wall_moss") return WALLS.moss;
  return WALLS.cream;
}

function paintRoom(ctx, view) {
  const { w, h, bucket } = view;
  const kennel = view.scene === "kennel";
  const [top, bottom] = wallColors(kennel ? null : view.decor);
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, w, h * 0.62);
  ctx.fillStyle = bottom;
  ctx.fillRect(0, h * 0.62, w, h * 0.16);
  ctx.fillStyle = INK;
  ctx.fillRect(0, h * 0.62, w, 3);
  ctx.fillStyle = FLOOR[bucket] || FLOOR.day;
  ctx.fillRect(0, h * 0.76, w, h * 0.24);
  ctx.fillStyle = "#2f4a3c";
  ctx.fillRect(0, h * 0.76, w, 8);

  const winX = w * 0.1;
  const winY = h * 0.08;
  const winW = w * 0.34;
  const winH = h * 0.24;
  roundRect(ctx, winX, winY, winW, winH, 12);
  ctx.fillStyle = "#f7f1e6";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, winX + 6, winY + 6, winW - 12, winH - 12, 8);
  ctx.clip();
  ctx.fillStyle = SKY[bucket] || SKY.day;
  ctx.fillRect(winX, winY, winW, winH);
  ctx.fillStyle = HILL[bucket] || HILL.day;
  ctx.beginPath();
  ctx.ellipse(winX + winW * 0.5, winY + winH * 0.95, winW * 0.55, winH * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  if (bucket === "night") {
    ctx.fillStyle = "#f7f1e6";
    ctx.fillRect(winX + 18, winY + 16, 3, 3);
    ctx.fillRect(winX + 40, winY + 28, 2, 2);
    ctx.fillRect(winX + 70, winY + 14, 2, 2);
    ctx.fillRect(winX + 90, winY + 36, 3, 3);
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(winX + winW * 0.5, winY + 6);
  ctx.lineTo(winX + winW * 0.5, winY + winH - 6);
  ctx.moveTo(winX + 6, winY + winH * 0.5);
  ctx.lineTo(winX + winW - 6, winY + winH * 0.5);
  ctx.stroke();

  const doorX = w * 0.84;
  const doorY = h * 0.3;
  const doorW = Math.min(52, w * 0.12);
  const doorH = h * 0.46;
  roundRect(ctx, doorX, doorY, doorW, doorH, 8);
  ctx.fillStyle = "#8d5a3c";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  fillEllipse(ctx, doorX + doorW - 12, doorY + doorH * 0.55, 3, 3, "#f2d48a");

  if (!kennel && view.decor) paintDecor(ctx, view);

  if (!kennel) {
    paintBowl(ctx, view.foodX, view.foodY, view.hasFood ? "#c4783a" : "#e7d3bc");
    paintBowl(ctx, view.waterX, view.waterY, "#3d8b9c");
  }

  if (kennel) {
    ctx.fillStyle = INK;
    ctx.font = "700 16px ui-rounded, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(view.sign || "Clover Kennel", w * 0.52, h * 0.16);
    ctx.font = "13px ui-rounded, sans-serif";
    ctx.fillStyle = "#3f5c4e";
    ctx.fillText("Take one home", w * 0.52, h * 0.16 + 18);
  }
}

function paintDecor(ctx, view) {
  const { w, h, decor } = view;
  const rug = decor.rug && ITEMS[decor.rug];
  if (rug) {
    const rx = w * 0.28;
    const ry = 28;
    const cx = w * 0.48;
    const cy = h * 0.86;
    if (rug.look === "stripe") {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.clip();
      const bands = ["#f4ecdf", "#d4784a", "#f4ecdf", "#2f4a3c", "#f4ecdf", "#d4784a"];
      const bw = (rx * 2) / bands.length;
      for (let i = 0; i < bands.length; i++) {
        ctx.fillStyle = bands[i];
        ctx.fillRect(cx - rx + i * bw, cy - ry, bw + 1, ry * 2);
      }
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      fillEllipse(ctx, cx, cy + 4, rx, ry, "rgba(36,49,44,0.08)");
      blob(ctx, cx, cy, rx, ry, rug.look === "leaf" ? "#7d9a78" : "#e7c8a4");
    }
  }
  if (decor.bed) {
    roundRect(ctx, w * 0.62, view.petY - 28, w * 0.28, 36, 16);
    ctx.fillStyle = "#f7f1e6";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    fillEllipse(ctx, w * 0.76, view.petY - 12, w * 0.08, 10, "#c44b5a");
  }
  if (decor.plant) {
    fillEllipse(ctx, w * 0.12, h * 0.7, 16, 10, "#d4784a");
    blob(ctx, w * 0.12, h * 0.7, 16, 8, "#c46a3e");
    fillEllipse(ctx, w * 0.06, h * 0.62, 14, 18, "#3f5c4e");
    fillEllipse(ctx, w * 0.16, h * 0.6, 12, 16, "#6e8f72");
    fillEllipse(ctx, w * 0.12, h * 0.56, 10, 14, "#2f4a3c");
  }
  if (decor.lamp) {
    ctx.fillStyle = "#2f4a3c";
    ctx.fillRect(w * 0.56, h * 0.42, 4, h * 0.2);
    roundRect(ctx, w * 0.5, h * 0.34, w * 0.14, 22, 4);
    ctx.fillStyle = "#f2d48a";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (decor.poster) {
    roundRect(ctx, w * 0.5, h * 0.1, w * 0.16, h * 0.16, 4);
    ctx.fillStyle = "#fff8ef";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    const cx = w * 0.58;
    const cy = h * 0.17;
    fillEllipse(ctx, cx - 6, cy, 6, 6, "#6e8f72");
    fillEllipse(ctx, cx + 6, cy, 6, 6, "#6e8f72");
    fillEllipse(ctx, cx, cy + 6, 6, 6, "#6e8f72");
    ctx.fillStyle = "#2f4a3c";
    ctx.fillRect(cx - 1, cy + 10, 2, 10);
  }
  if (decor.perch) {
    ctx.fillStyle = "#8d5a3c";
    ctx.fillRect(w * 0.08, h * 0.4, w * 0.28, 8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(w * 0.08, h * 0.4, w * 0.28, 8);
    ctx.fillStyle = "#5c4636";
    ctx.fillRect(w * 0.12, h * 0.4, 4, 18);
    ctx.fillRect(w * 0.3, h * 0.4, 4, 18);
  }
}

function paintBowl(ctx, x, y, inner) {
  if (!x) return;
  fillEllipse(ctx, x, y + 8, 30, 10, "rgba(36,49,44,0.16)");
  blob(ctx, x, y, 26, 12, "#f7f1e8");
  fillEllipse(ctx, x, y - 1, 16, 7, inner);
}

function paintBath(ctx, view) {
  const { w, h, bucket } = view;
  ctx.fillStyle = "#e7f0ea";
  ctx.fillRect(0, 0, w, h * 0.72);
  ctx.fillStyle = "#d5e2da";
  for (let y = 0; y < h * 0.72; y += 28) ctx.fillRect(0, y, w, 2);
  for (let x = 0; x < w; x += 36) ctx.fillRect(x, 0, 2, h * 0.72);
  ctx.fillStyle = FLOOR[bucket] || FLOOR.day;
  ctx.fillRect(0, h * 0.72, w, h);
  ctx.fillStyle = "#2f4a3c";
  ctx.fillRect(0, h * 0.72, w, 6);
  const tx = view.petX - w * 0.28;
  const ty = view.petY - 70;
  const tw = w * 0.56;
  const th = 110;
  roundRect(ctx, tx, ty, tw, th, 28);
  ctx.fillStyle = "#c5ddd8";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();
  roundRect(ctx, tx + 10, ty + 12, tw - 20, th - 22, 20);
  ctx.fillStyle = "#9ec4c6";
  ctx.fill();
  ctx.font = "700 16px ui-rounded, sans-serif";
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  ctx.fillText("Wash room", w * 0.5, h * 0.12);
}

function paintYard(ctx, w, h, meadow) {
  ctx.fillStyle = meadow ? "#b7d39a" : "#c5d7a4";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = SKY.day;
  ctx.fillRect(0, 0, w, h * 0.42);
  ctx.fillStyle = "#7ea86a";
  ctx.beginPath();
  ctx.ellipse(w * 0.2, h * 0.42, w * 0.28, h * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5f8f5a";
  ctx.beginPath();
  ctx.ellipse(w * 0.78, h * 0.4, w * 0.3, h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e7d7b0";
  ctx.fillRect(0, h * 0.62, w, h * 0.12);
  ctx.fillStyle = "#8d5a3c";
  for (let x = 16; x < w; x += 28) ctx.fillRect(x, h * 0.46, 6, h * 0.16);
  ctx.fillRect(0, h * 0.46, w, 6);
  if (meadow) {
    ctx.fillStyle = INK;
    ctx.font = "700 16px ui-rounded, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Meadow Ring — disc", w * 0.5, 28);
  }
  fillEllipse(ctx, w * 0.18, h * 0.78, 16, 16, "#2f4a3c");
  fillEllipse(ctx, w * 0.18, h * 0.7, 22, 16, "#3f5c4e");
  fillEllipse(ctx, w * 0.84, h * 0.8, 18, 18, "#2f4a3c");
  fillEllipse(ctx, w * 0.84, h * 0.72, 26, 18, "#3f5c4e");
}

function paintRing(ctx, w, h) {
  ctx.fillStyle = "#f0e2c8";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#e4c89a";
  ctx.fillRect(0, h * 0.2, w, h * 0.7);
  ctx.strokeStyle = "#c44b5a";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, h * 0.24, w - 36, h * 0.58);
  ctx.fillStyle = INK;
  ctx.font = "700 16px ui-rounded, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Meadow Ring", 16, 28);
  const colors = ["#d4784a", "#c44b5a", "#f2d48a", "#6e8f72"];
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(20 + i * ((w - 40) / 10), 48);
    ctx.lineTo(20 + (i + 0.5) * ((w - 40) / 10), 68);
    ctx.lineTo(20 + (i + 1) * ((w - 40) / 10), 48);
    ctx.fill();
  }
}

function paintMap(ctx, w, h) {
  ctx.fillStyle = "#d5e4c4";
  ctx.fillRect(0, 0, w, h);
  fillEllipse(ctx, w * 0.78, h * 0.48, w * 0.16, h * 0.1, "#7eb8c9");
  fillEllipse(ctx, w * 0.22, h * 0.22, w * 0.16, h * 0.08, "#b7d39a");
  ctx.strokeStyle = "#f6efe4";
  ctx.lineWidth = Math.max(16, w * 0.055);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(w * 0.08, h * 0.32);
  ctx.lineTo(w * 0.92, h * 0.32);
  ctx.moveTo(w * 0.1, h * 0.55);
  ctx.lineTo(w * 0.88, h * 0.55);
  ctx.moveTo(w * 0.3, h * 0.14);
  ctx.lineTo(w * 0.3, h * 0.68);
  ctx.moveTo(w * 0.68, h * 0.18);
  ctx.lineTo(w * 0.68, h * 0.66);
  ctx.stroke();
  const houses = [
    [0.12, 0.4],
    [0.42, 0.4],
    [0.5, 0.62],
    [0.14, 0.62],
    [0.78, 0.22],
  ];
  for (const [fx, fy] of houses) {
    const x = fx * w;
    const y = fy * h;
    ctx.fillStyle = "#f7f1e6";
    ctx.fillRect(x, y, 36, 26);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 36, 26);
    ctx.fillStyle = "#d4784a";
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x + 18, y - 14);
    ctx.lineTo(x + 40, y);
    ctx.fill();
    ctx.stroke();
  }
  fillEllipse(ctx, w * 0.48, h * 0.18, 14, 14, "#2f4a3c");
  fillEllipse(ctx, w * 0.48, h * 0.12, 18, 12, "#3f5c4e");
  fillEllipse(ctx, w * 0.86, h * 0.62, 12, 12, "#2f4a3c");
  fillEllipse(ctx, w * 0.86, h * 0.56, 16, 11, "#3f5c4e");
  ctx.fillStyle = INK;
  ctx.font = "700 13px ui-rounded, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Pawbrook lanes", w * 0.5, 22);
  ctx.font = "12px ui-rounded, sans-serif";
  ctx.fillStyle = "#2f4a3c";
  ctx.fillText("pond", w * 0.78, h * 0.48);
  ctx.fillText("green", w * 0.22, h * 0.22);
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
    ctx.strokeStyle = "#c44b5a";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  if (fx.token) {
    blob(ctx, fx.token.x, fx.token.y, 12, 10, "#e2a84a");
    fillEllipse(ctx, fx.token.x + 8, fx.token.y - 8, 6, 5, "#f6e2c4");
  }
  if (fx.rope) {
    ctx.beginPath();
    ctx.moveTo(fx.rope.x1, fx.rope.y1);
    ctx.lineTo(fx.rope.x2, fx.rope.y2);
    ctx.strokeStyle = "#8d5a3c";
    ctx.lineWidth = 6;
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
      ctx.globalAlpha = Math.max(0.25, Math.min(1, s.life));
      blob(ctx, s.x, s.y, s.r, s.r * 0.86, "#f7fbff");
      ctx.restore();
    }
  }
  if (fx.ball) {
    if (fx.ball.kind === "disc") {
      blob(ctx, fx.ball.x, fx.ball.y, 16, 7, "#f2d48a");
      fillEllipse(ctx, fx.ball.x, fx.ball.y, 8, 3, "#fff8ef");
    } else {
      blob(ctx, fx.ball.x, fx.ball.y, 11, 11, "#6e8f72");
      fillEllipse(ctx, fx.ball.x - 3, fx.ball.y - 3, 3, 3, "#e7f0dc");
    }
  }
  if (fx.feather) {
    ctx.beginPath();
    ctx.moveTo(fx.feather.x, fx.feather.y);
    ctx.lineTo(fx.feather.hx, fx.feather.hy);
    ctx.strokeStyle = "#8d5a3c";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.stroke();
    blob(ctx, fx.feather.x, fx.feather.y, 8, 14, "#fff8ef");
    fillEllipse(ctx, fx.feather.x, fx.feather.y, 3, 10, "#c44b5a");
  }
  if (fx.laser) {
    fillEllipse(ctx, fx.laser.x, fx.laser.y, 14, 14, "rgba(214, 64, 54, 0.28)");
    fillEllipse(ctx, fx.laser.x, fx.laser.y, 4, 4, "#e23b32");
  }
  if (fx.brush) {
    roundRect(ctx, fx.brush.x - 8, fx.brush.y - 16, 16, 28, 4);
    ctx.fillStyle = "#d4784a";
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  if (fx.sparkles) {
    for (const s of fx.sparkles) {
      if (!s.on) continue;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
      fillEllipse(ctx, s.x, s.y, 4, 4, "#d4784a");
      ctx.restore();
    }
  }
  if (fx.agRadius > 0) {
    const cx = view.w * 0.5;
    const cy = Math.min(72, view.h * 0.14);
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.strokeStyle = "#2f4a3c";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(8, fx.agRadius), 0, Math.PI * 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (simple && view.pet && view.anim) prevBox = inflate(petBox(view), 22);
  else prevBox = null;
  view.forceClear = false;
}

function isSimple(view) {
  if (view.scene !== "room" && view.scene !== "kennel") return false;
  const fx = view.fx || {};
  if (fx.brush || fx.ball || fx.laser || fx.feather || fx.rope || fx.path || fx.token || fx.agRadius) return false;
  if (fx.suds) {
    for (const s of fx.suds) if (s.on) return false;
  }
  if (fx.sparkles) {
    for (const s of fx.sparkles) if (s.on) return false;
  }
  return true;
}

function petBox(view) {
  const s = view.petScale || 1;
  const w = 250 * s;
  const h = 240 * s;
  return { x: view.anim.x - w * 0.5, y: view.anim.y - 200 * s, w, h };
}

function inflate(box, n) {
  return { x: box.x - n, y: box.y - n, w: box.w + n * 2, h: box.h + n * 2 };
}

export function drawPet(ctx, pet, anim, x, y, scale, now, debugZones) {
  const breed = breedById(pet.breed);
  const colors = coatOf(pet);
  const pose = anim.pose || "stand";
  const breath = Math.sin(now * 0.003) * 2.2;
  const wag = Math.sin(now * 0.007 * (anim.wagSpeed || 1)) * (0.35 + (anim.wagSpeed || 1) * 0.2);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (pose === "spin") ctx.rotate(anim.spinAngle || 0);
  if (pose === "roll") ctx.rotate(-1.05);
  ctx.translate(anim.lean || 0, 0);
  fillEllipse(ctx, 0, 2, 58, 13, "rgba(36,49,44,0.16)");
  drawTail(ctx, breed, colors, wag, pose);
  const bodyY = (pose === "down" || pose === "sleep" ? -28 : pose === "sit" || pose === "beg" ? -38 : -50) + breath * 0.25;
  const bodyRx = pose === "down" || pose === "sleep" ? 60 : 52;
  const bodyRy = pose === "down" || pose === "sleep" ? 26 : 36;
  if (breed.fluff > 0.45) blob(ctx, 0, bodyY + 2, bodyRx + 14, bodyRy + 10, colors.belly);
  if (pose !== "down" && pose !== "sleep" && pose !== "roll") {
    const len = 15 * (breed.leg || 1);
    blob(ctx, -26, -8, 8, len, colors.body);
    blob(ctx, 18, -8, 8, len, colors.body);
  }
  blob(ctx, 0, bodyY, bodyRx, bodyRy, colors.body);
  fillEllipse(ctx, 8, bodyY + 8, 26, 14, colors.belly);
  for (const mark of pet.markings || []) {
    ctx.save();
    ctx.translate(mark.x, bodyY + mark.y);
    if (mark.stripe) ctx.rotate(-0.6);
    fillEllipse(ctx, 0, 0, mark.r, mark.stripe ? mark.r * 0.45 : mark.r * 0.8, colors.accent);
    ctx.restore();
  }
  if (pose === "beg") {
    blob(ctx, -18, bodyY - 8, 7, 16, colors.body);
    blob(ctx, 16, bodyY - 10, 7, 16, colors.body);
  } else if (pose === "shake" || pose === "swat") {
    blob(ctx, -16, bodyY + 16, 8, 14 * (breed.leg || 1), colors.body);
    const lift = pose === "shake" ? -22 : 6;
    const side = pose === "swat" ? 26 : 10;
    blob(ctx, side, bodyY + lift, 8, 14, colors.body);
  } else if (pose === "sit") {
    const len = 15 * (breed.leg || 1);
    blob(ctx, -14, bodyY + 30, 7, len, colors.body);
    blob(ctx, 18, bodyY + 30, 7, len, colors.body);
  } else if (pose !== "down" && pose !== "sleep" && pose !== "roll") {
    const len = 16 * (breed.leg || 1);
    blob(ctx, -20, 0, 7, len, colors.body);
    blob(ctx, 22, 0, 7, len, colors.body);
  }
  const headY = (pose === "sleep" ? -62 : pose === "down" ? -68 : pose === "sit" ? -96 : -104) + breath + (anim.melt || 0) * 8;
  const headX = 6 + (anim.melt || 0) * 8;
  ctx.save();
  ctx.translate(headX, headY);
  const earsAfter = breed.ear === "point" || breed.ear === "fold";
  if (!earsAfter) drawEars(ctx, breed, colors, anim.melt || 0);
  blob(ctx, 0, 0, breed.species === "cat" ? 34 : 38, 32, colors.body);
  blob(ctx, 16, 10, breed.muzzle || 16, 11, colors.belly);
  if (breed.beard) fillEllipse(ctx, 18, 18, 10, 6, colors.belly);
  fillEllipse(ctx, -14, 8, 7, 4, "rgba(196,75,90,0.28)");
  fillEllipse(ctx, 10, 8, 7, 4, "rgba(196,75,90,0.28)");
  drawEyes(ctx, pet, anim, colors);
  fillEllipse(ctx, 24, 8, 4.2, 3.1, colors.nose);
  if (breed.species === "cat") drawWhiskers(ctx);
  ctx.beginPath();
  ctx.arc(20, 16, 5, 0.15, Math.PI - 0.15);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawHat(ctx, pet);
  if (earsAfter) drawEars(ctx, breed, colors, anim.melt || 0);
  drawBow(ctx, pet);
  ctx.restore();
  drawCollar(ctx, pet, headX, headY);
  if (pose === "sleep") {
    ctx.fillStyle = INK;
    ctx.font = "700 16px ui-rounded, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("z", 46, headY - 20);
    ctx.font = "700 12px ui-rounded, sans-serif";
    ctx.fillText("z", 60, headY - 34);
  }
  if (debugZones) {
    ctx.strokeStyle = "rgba(196,75,90,0.85)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-72, -168, 144, 56);
    ctx.strokeRect(-56, -140, 112, 60);
    ctx.strokeRect(-16, -102, 66, 32);
    ctx.strokeRect(-74, -92, 148, 112);
    ctx.strokeRect(-80, -40, 68, 70);
    ctx.strokeRect(12, -40, 68, 70);
  }
  ctx.restore();
}

function drawEyes(ctx, pet, anim, colors) {
  const closed = anim.pose === "sleep" || anim.blink > 0.5 || (anim.melt || 0) > 0.82;
  const happy = (anim.happyEyes || 0) > 0.6 && anim.pose !== "sleep";
  const dx = Math.max(-3.2, Math.min(3.2, (anim.lookX || 0) / 36));
  const dy = Math.max(-2.4, Math.min(2.4, (anim.lookY || 0) / 46));
  const spots = [-12, 8];
  if (closed || happy) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (const x of spots) {
      ctx.beginPath();
      ctx.arc(x, -2, 5, Math.PI * 0.12, Math.PI * 0.88, true);
      ctx.stroke();
    }
    return;
  }
  const tall = pet.species === "cat" ? 7 : 6;
  for (const x of spots) {
    fillEllipse(ctx, x, -2, 5.4, tall, "#f7f4ee");
    fillEllipse(ctx, x + dx, -2 + dy, pet.species === "cat" ? 2.1 : 2.5, pet.species === "cat" ? 3.4 : 3, colors.eye);
    fillEllipse(ctx, x - 1.6 + dx * 0.2, -4 + dy * 0.2, 1.3, 1.3, "#fff");
  }
}

function drawWhiskers(ctx) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const y of [8, 12, 16]) {
    ctx.moveTo(28, y);
    ctx.lineTo(48, y - 2);
    ctx.moveTo(6, y);
    ctx.lineTo(-14, y - 2);
  }
  ctx.stroke();
}

function drawEars(ctx, breed, colors, melt) {
  const droop = melt * 8;
  if (breed.ear === "floppy" || breed.ear === "long") {
    const len = breed.ear === "long" ? 36 : 24;
    earBlob(ctx, -32, -4 + droop, -0.55, 13, len, colors.ear);
    earBlob(ctx, 30, -4 + droop, 0.45, 13, len, colors.ear);
  } else if (breed.ear === "point") {
    triEar(ctx, -22, -24, -0.25, colors.ear);
    triEar(ctx, 22, -24, 0.25, colors.ear);
  } else if (breed.ear === "fold") {
    blob(ctx, -24, -14, 12, 9, colors.ear);
    blob(ctx, 22, -14, 12, 9, colors.ear);
  } else {
    blob(ctx, -26, -8, 10, 8, colors.ear);
    blob(ctx, 24, -8, 10, 8, colors.ear);
  }
}

function earBlob(ctx, x, y, rot, rx, len, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  blob(ctx, 0, len * 0.35, rx, len * 0.55, color);
  ctx.restore();
}

function triEar(ctx, x, y, rot, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(14, 0, 10, 12);
  ctx.lineTo(-10, 12);
  ctx.quadraticCurveTo(-14, 0, 0, -24);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2.25;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.restore();
}

function drawTail(ctx, breed, colors, wag, pose) {
  if (pose === "roll") return;
  ctx.save();
  ctx.translate(-34, pose === "down" || pose === "sleep" ? -20 : -36);
  ctx.rotate(-0.5 + wag);
  ctx.lineCap = "round";
  if (breed.tail === "pom") {
    blob(ctx, -8, -8, 16, 16, colors.body);
  } else if (breed.tail === "stub") {
    blob(ctx, -4, 0, 10, 8, colors.body);
  } else if (breed.tail === "curl") {
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0.2, Math.PI * 1.65);
    strokeDouble(ctx, colors.body, 8);
  } else if (breed.tail === "plume") {
    blob(ctx, -16, -12, 16, 28, colors.body);
  } else if (breed.tail === "question" || breed.tail === "slim") {
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.quadraticCurveTo(-28, -10, -8, -42);
    strokeDouble(ctx, colors.body, breed.tail === "slim" ? 6 : 8);
  } else {
    ctx.beginPath();
    ctx.moveTo(6, 6);
    ctx.quadraticCurveTo(-30, -8, -18, -28);
    strokeDouble(ctx, colors.body, 8);
  }
  ctx.restore();
}

function strokeDouble(ctx, color, width) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + 4;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function wearItem(pet, slot) {
  const id = pet.accessories && pet.accessories[slot];
  return id ? ITEMS[id] : null;
}

function drawHat(ctx, pet) {
  const item = wearItem(pet, "hat");
  if (!item) return;
  ctx.fillStyle = item.color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.25;
  if (item.look === "sun") {
    ctx.beginPath();
    ctx.ellipse(0, -6, 40, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    blob(ctx, 0, -16, 18, 14, item.color);
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -10, 30, 18, 0, Math.PI, 0);
    ctx.lineTo(28, -4);
    ctx.lineTo(-28, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    blob(ctx, 0, -30, 7, 7, item.color);
  }
}

function drawBow(ctx, pet) {
  const item = wearItem(pet, "bow");
  if (!item) return;
  ctx.fillStyle = item.color;
  blob(ctx, -18, -8, 8, 6, item.color);
  blob(ctx, -4, -8, 8, 6, item.color);
  fillEllipse(ctx, -11, -8, 3, 3, INK);
}

function drawCollar(ctx, pet, headX, headY) {
  const item = wearItem(pet, "collar");
  if (!item) return;
  ctx.save();
  ctx.translate(headX, headY + 24);
  if (item.look === "bandana") {
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.lineTo(0, 22);
    ctx.closePath();
    ctx.fillStyle = item.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 8, 0, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    fillEllipse(ctx, 0, 8, 3.2, 3.2, "#f2d48a");
  }
  ctx.restore();
}

function fillEllipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.6, Math.abs(rx)), Math.max(0.6, Math.abs(ry)), 0, 0, Math.PI * 2);
  ctx.fill();
}

function blob(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.6, Math.abs(rx)), Math.max(0.6, Math.abs(ry)), 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2.25;
  ctx.strokeStyle = INK;
  ctx.stroke();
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
