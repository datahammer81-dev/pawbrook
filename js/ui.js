/** DOM chrome. The pet itself is drawn on canvas. */

let dom = null;
let bubbleTimer = 0;
let lastBubble = "";
let lastBubbleAt = 0;
const meterShown = {};

export function mount() {
  const $ = (id) => document.getElementById(id);
  dom = {
    app: $("app"),
    hudName: $("hud-name"),
    hudSub: $("hud-sub"),
    hudMoney: $("hud-money"),
    hudBond: $("hud-bond"),
    meters: $("meters"),
    stage: $("stage"),
    bg: $("bg"),
    fg: $("fg"),
    bubble: $("bubble"),
    bubbleText: $("bubble-text"),
    dock: $("dock"),
    kennel: $("kennel"),
    nav: $("nav"),
    sheet: $("sheet"),
    sheetTitle: $("sheet-title"),
    sheetBody: $("sheet-body"),
    sheetClose: $("sheet-close"),
    modal: $("modal"),
    modalTitle: $("modal-title"),
    modalBody: $("modal-body"),
    modalLines: $("modal-lines"),
    modalActions: $("modal-actions"),
    tutorial: $("tutorial"),
    tutCount: $("tut-count"),
    tutTitle: $("tut-title"),
    tutBody: $("tut-body"),
    tutNext: $("tut-next"),
    tutSkip: $("tut-skip"),
    tutExtra: $("tut-extra"),
  };
  dom.meters.replaceChildren();
  for (const [key, label] of [
    ["hunger", "Fed"],
    ["thirst", "Water"],
    ["clean", "Clean"],
    ["happy", "Happy"],
    ["energy", "Energy"],
  ]) {
    const bar = document.createElement("i");
    const track = document.createElement("b");
    track.append(bar);
    const meter = el("div", { class: "meter", "data-k": key }, [el("span", { text: label }), track]);
    track.dataset.meter = key;
    dom.meters.append(meter);
  }
  return dom;
}

export function el(tag, attrs, kids) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null) continue;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key === "onclick") node.addEventListener("click", value);
      else if (key === "value") node.value = value;
      else node.setAttribute(key, value);
    }
  }
  if (kids) for (const kid of kids) if (kid) node.append(kid);
  return node;
}

export function say(text) {
  if (!dom) return;
  if (!text) {
    dom.bubble.hidden = true;
    return;
  }
  const now = performance.now();
  if (text !== lastBubble || now - lastBubbleAt > 900) {
    lastBubble = text;
    lastBubbleAt = now;
    dom.bubbleText.textContent = text;
  }
  dom.bubble.hidden = false;
  if (bubbleTimer) clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => {
    bubbleTimer = 0;
    dom.bubble.hidden = true;
  }, 2400);
}

export function setHud({ name, sub, money, bond, needs }) {
  if (dom.hudName.textContent !== name) dom.hudName.textContent = name;
  if (dom.hudSub.textContent !== sub) dom.hudSub.textContent = sub || "";
  const moneyText = `${money | 0} clovers`;
  if (dom.hudMoney.textContent !== moneyText) dom.hudMoney.textContent = moneyText;
  const bondText = bond == null ? "" : `Bond ${Math.round(bond)}`;
  if (dom.hudBond.textContent !== bondText) dom.hudBond.textContent = bondText;
  dom.meters.hidden = !needs;
  if (!needs) return;
  for (const key of ["hunger", "thirst", "clean", "happy", "energy"]) {
    const value = Math.round(needs[key]);
    if (meterShown[key] === value) continue;
    meterShown[key] = value;
    const bar = dom.meters.querySelector(`[data-meter="${key}"] i`);
    if (bar) bar.style.width = `${value}%`;
  }
}

export function openSheet(title, node) {
  dom.sheet.hidden = false;
  dom.sheetTitle.textContent = title;
  dom.sheetBody.replaceChildren(node);
  dom.sheetBody.scrollTop = 0;
}

export function closeSheet() {
  dom.sheet.hidden = true;
  dom.sheetBody.replaceChildren();
}

export function openModal({ title, body, lines, buttons }) {
  dom.modal.hidden = false;
  dom.modalTitle.textContent = title || "";
  dom.modalBody.textContent = body || "";
  dom.modalBody.hidden = !body;
  dom.modalLines.replaceChildren();
  for (const line of lines || []) {
    const li = document.createElement("li");
    li.textContent = line;
    dom.modalLines.append(li);
  }
  dom.modalActions.replaceChildren();
  for (const button of buttons || []) {
    const node = el("button", {
      type: "button",
      class: button.primary ? "primary" : button.danger ? "danger" : "ghost",
      text: button.label,
      onclick: () => {
        closeModal();
        button.onClick?.();
      },
    });
    if (button.id) node.id = button.id;
    dom.modalActions.append(node);
  }
}

export function closeModal() {
  dom.modal.hidden = true;
  dom.modalActions.replaceChildren();
}

export function setDock(node) {
  dom.dock.replaceChildren();
  if (node) dom.dock.append(node);
  dom.dock.hidden = !node;
}

export function setTutorial(model) {
  if (!model) {
    dom.tutorial.hidden = true;
    return;
  }
  dom.tutorial.hidden = false;
  dom.tutCount.textContent = model.count;
  dom.tutTitle.textContent = model.title;
  dom.tutBody.textContent = model.body;
  dom.tutNext.textContent = model.next;
  dom.tutExtra.hidden = !model.extra;
  if (model.extra) dom.tutExtra.textContent = model.extra;
}
