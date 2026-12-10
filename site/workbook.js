"use strict";

const main = document.querySelector("main");
const views = new Map([...document.querySelectorAll("[data-view]")].map(view => [view.id, view]));
const stateKey = "dm-bible-workbook-v1";
let state = { last: "", practiced: [] };
let storageAvailable = true;

try {
  const raw = localStorage.getItem(stateKey);
  if (raw) {
    const saved = JSON.parse(raw);
    if (saved && Array.isArray(saved.practiced)) state = saved;
  }
} catch (error) {
  if (error instanceof SyntaxError) {
    try { localStorage.removeItem(stateKey); } catch { storageAvailable = false; }
  } else {
    storageAvailable = false;
  }
}

function save() {
  if (!storageAvailable) return;
  try {
    localStorage.setItem(stateKey, JSON.stringify(state));
  } catch {
    storageAvailable = false;
  }
}

function updateProgress() {
  const completed = new Set(state.practiced);
  const totalLessons = [...views.keys()].filter(id => /^lesson-\d+$/.test(id)).length;
  const totalLabs = [...views.keys()].filter(id => /^lab-\d+$/.test(id)).length;
  const doneLessons = [...completed].filter(id => /^lesson-\d+$/.test(id)).length;
  const doneLabs = [...completed].filter(id => /^lab-\d+$/.test(id)).length;
  const counts = document.querySelector("[data-total-progress]");
  counts.textContent = `${doneLessons}/${totalLessons} lessons · ${doneLabs}/${totalLabs} labs practiced${storageAvailable ? "" : " · this visit"}`;
  for (const item of document.querySelectorAll("[data-completion]")) {
    item.textContent = completed.has(item.dataset.completion) ? "Practiced" : "";
  }
  for (const button of document.querySelectorAll("[data-mark]")) {
    const practiced = completed.has(button.dataset.mark);
    button.setAttribute("aria-pressed", String(practiced));
    button.textContent = practiced ? "Practiced from memory" : "Mark practiced from memory";
  }
  const resume = document.querySelector("[data-resume]");
  if (views.has(state.last)) {
    resume.href = `#${state.last}`;
    const targetTitle = views.get(state.last).dataset.title;
    const prefix = state.last.startsWith("lesson-") ? `Lesson ${Number(state.last.split("-")[1])}` : `Lab ${Number(state.last.split("-")[1])}`;
    resume.textContent = `Resume ${prefix}: ${targetTitle}`;
  }
  for (const fn of filterUpdaters) fn();
}

function navTargetFor(id) {
  if (/^lesson-\d+$/.test(id)) return "#lessons";
  if (/^(lab-\d+|labs-volume-\d+)$/.test(id)) return "#labs";
  if (id.startsWith("practice-")) return "#practice-listen-and-rebuild";
  return `#${id}`;
}

let activeView;
function navigate(shouldFocus) {
  const rawHash = location.hash.slice(1);
  const [hash, query = ""] = rawHash.split("?");
  if (hash === "main") return;
  const next = views.get(hash) || document.getElementById(hash)?.closest("[data-view]") || views.get("home");
  if (activeView !== next) {
    window.dmDrums.stop();
    if (activeView) activeView.hidden = true;
    else views.get("home").hidden = next.id !== "home";
    activeView = next;
    activeView.hidden = false;
    window.dmDrums.activate(activeView, query);
    document.title = `${next.dataset.title} · DM Bible`;
    const activeNavHash = navTargetFor(next.id);
    for (const anchor of document.querySelectorAll("header nav a")) {
      if (anchor.hash === activeNavHash) anchor.setAttribute("aria-current", "page");
      else anchor.removeAttribute("aria-current");
    }
    if (/^(lesson|lab)-\d+$/.test(next.id)) {
      state.last = next.id;
      save();
    }
    updateProgress();
  } else if (query) {
    window.dmDrums.activate(activeView, query);
  }
  if (shouldFocus) {
    const heading = next.querySelector("h1");
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  if (hash && hash !== next.id) {
    document.getElementById(hash)?.scrollIntoView();
  }
}

main.addEventListener("click", event => {
  const marked = event.target.closest("[data-mark]");
  if (marked) {
    const key = marked.dataset.mark;
    state.practiced = state.practiced.includes(key)
      ? state.practiced.filter(id => id !== key)
      : [...state.practiced, key];
    save();
    updateProgress();
    return;
  }

});

const filterUpdaters = [];
for (const controls of document.querySelectorAll("[data-filter]")) {
  const input = controls.querySelector("input");
  const select = controls.querySelector("[data-filter-volume]") || controls.querySelector("select");
  const statusSelect = controls.querySelector("[data-filter-status]");
  const status = controls.querySelector("[data-results]");
  const items = [...controls.parentElement.querySelectorAll("[data-card]")];
  function filter() {
    const query = input.value.toLowerCase().trim();
    const completed = new Set(state.practiced);
    const statusMode = statusSelect?.value || "";
    let count = 0;
    for (const item of items) {
      const done = completed.has(item.dataset.key);
      const statusOk = !statusMode || (statusMode === "practiced" ? done : !done);
      const matches = (!select.value || item.dataset.volume === select.value)
        && statusOk
        && item.textContent.toLowerCase().includes(query);
      item.hidden = !matches;
      if (matches) count++;
    }
    status.textContent = `${count} of ${items.length} studies`;
  }
  input.addEventListener("input", filter);
  select.addEventListener("change", filter);
  statusSelect?.addEventListener("change", filter);
  filterUpdaters.push(filter);
  filter();
}

window.addEventListener("hashchange", () => navigate(true));
window.addEventListener("pagehide", window.dmDrums.stop);
navigate(false);
