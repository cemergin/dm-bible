"use strict";

const main = document.querySelector("main");
const views = new Map([...document.querySelectorAll("[data-view]")].map(view => [view.id, view]));
const stateKey = "dm-bible-workbook-v1";
let state = { last: "", practiced: [] };
let storageAvailable = true;

try {
  const saved = JSON.parse(localStorage.getItem(stateKey) || "null");
  if (saved && Array.isArray(saved.practiced)) state = saved;
} catch {
  storageAvailable = false;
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
  const counts = document.querySelector("[data-total-progress]");
  counts.textContent = `${completed.size} practiced from memory${storageAvailable ? "" : " · this visit"}`;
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
    resume.textContent = "Resume practice";
  }
}

let activeView;
function navigate(shouldFocus) {
  const hash = location.hash.slice(1);
  if (hash === "main") return;
  const next = views.get(hash) || document.getElementById(hash)?.closest("[data-view]") || views.get("home");
  if (activeView !== next) {
    window.dmDrums.stop();
    if (activeView) activeView.hidden = true;
    else views.get("home").hidden = next.id !== "home";
    activeView = next;
    activeView.hidden = false;
    window.dmDrums.activate(activeView);
    document.title = `${next.dataset.title} · DM Bible`;
    for (const anchor of document.querySelectorAll("nav a")) {
      if (anchor.hash === `#${next.id}`) anchor.setAttribute("aria-current", "page");
      else anchor.removeAttribute("aria-current");
    }
    if (/^(lesson|lab)-\d+$/.test(next.id)) {
      state.last = next.id;
      save();
    }
    updateProgress();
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

for (const controls of document.querySelectorAll("[data-filter]")) {
  const input = controls.querySelector("input");
  const select = controls.querySelector("select");
  const status = controls.querySelector("[data-results]");
  const items = [...controls.parentElement.querySelectorAll("[data-card]")];
  function filter() {
    const query = input.value.toLowerCase().trim();
    let count = 0;
    for (const item of items) {
      const matches = (!select.value || item.dataset.volume === select.value)
        && item.textContent.toLowerCase().includes(query);
      item.hidden = !matches;
      if (matches) count++;
    }
    status.textContent = `${count} of ${items.length} studies`;
  }
  input.addEventListener("input", filter);
  select.addEventListener("change", filter);
  filter();
}

window.addEventListener("hashchange", () => navigate(true));
window.addEventListener("pagehide", window.dmDrums.stop);
navigate(false);
