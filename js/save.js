/** localStorage plus an IndexedDB backup, and a portable save code. */

import { sanitize } from "./state.js";

const KEY = "pawbrook.v1";
const DB = "pawbrook";
const STORE = "kv";

export function loadLocal() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return sanitize(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function persist(state) {
  let raw = "";
  try {
    raw = JSON.stringify(state);
  } catch {
    return;
  }
  try {
    localStorage.setItem(KEY, raw);
  } catch {
    /* private mode or a full disk */
  }
  idbSet(raw);
}

export async function loadBest() {
  const local = loadLocal();
  if (local) return local;
  try {
    const raw = await idbGet();
    if (!raw) return null;
    const state = sanitize(JSON.parse(raw));
    if (state) {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
      } catch {
        /* ignore */
      }
    }
    return state;
  } catch {
    return null;
  }
}

function idbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise = null;

function database() {
  if (!dbPromise) {
    dbPromise = idbOpen().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

function idbSet(raw) {
  database()
    .then((db) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(raw, "save");
    })
    .catch(() => {});
}

function idbGet() {
  return database().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get("save");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      })
  );
}

export async function toCode(state) {
  const json = JSON.stringify(state);
  if (typeof CompressionStream === "function") {
    try {
      const stream = new Blob([json]).stream().pipeThrough(new CompressionStream("deflate-raw"));
      const buf = new Uint8Array(await new Response(stream).arrayBuffer());
      return "PB1D:" + bytesToB64(buf);
    } catch {
      /* use the plain code below */
    }
  }
  return "PB1:" + btoa(unescape(encodeURIComponent(json)));
}

export async function fromCode(code) {
  const text = String(code || "").trim().replace(/\s+/g, "");
  if (!text) throw new Error("Paste a save code first.");
  if (text.length > 250000) throw new Error("That code is too long.");
  let json = "";
  if (text.startsWith("PB1D:")) {
    const bytes = b64ToBytes(text.slice(5));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    json = await new Response(stream).text();
  } else if (text.startsWith("PB1:")) {
    json = decodeURIComponent(escape(atob(text.slice(4))));
  } else {
    throw new Error("That code does not look like a Pawbrook save.");
  }
  const state = sanitize(JSON.parse(json));
  if (!state) throw new Error("That save could not be read.");
  return state;
}

function bytesToB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
