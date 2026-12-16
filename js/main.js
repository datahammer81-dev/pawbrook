import { start } from "./game.js";

start().catch((err) => {
  const pre = document.createElement("pre");
  pre.id = "boot-error";
  pre.textContent = String((err && err.stack) || err);
  document.body.append(pre);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
