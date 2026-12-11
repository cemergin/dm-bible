"use strict";

const main = document.querySelector("main");
const views = new Map([...document.querySelectorAll("[data-view]")].map(view => [view.id, view]));
const stateKey = "dm-bible-workbook-v1";
const studyIdRe = /^(lesson|lab)-\d+$/;
let state = { last: "", practiced: [], practicedAt: {}, notes: {} };
let storageAvailable = true;

function sanitizeState(raw) {
  const clean = { last: "", practiced: [], practicedAt: {}, notes: {} };
  if (!raw || typeof raw !== "object") return clean;
  if (typeof raw.last === "string" && studyIdRe.test(raw.last) && views.has(raw.last)) {
    clean.last = raw.last;
  }
  if (Array.isArray(raw.practiced)) {
    const unique = new Set();
    for (const id of raw.practiced) {
      if (typeof id === "string" && studyIdRe.test(id) && views.has(id)) unique.add(id);
    }
    clean.practiced = [...unique];
  }
  if (raw.practicedAt && typeof raw.practicedAt === "object") {
    for (const [k, v] of Object.entries(raw.practicedAt)) {
      if (studyIdRe.test(k) && views.has(k) && typeof v === "string") clean.practicedAt[k] = v;
    }
  }
  if (raw.notes && typeof raw.notes === "object") {
    for (const [k, v] of Object.entries(raw.notes)) {
      if (studyIdRe.test(k) && views.has(k) && typeof v === "string" && v.trim()) {
        clean.notes[k] = v.slice(0, 4000);
      }
    }
  }
  return clean;
}

try {
  const raw = localStorage.getItem(stateKey);
  if (raw) state = sanitizeState(JSON.parse(raw));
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

function studyLabel(id) {
  const num = Number(id.split("-")[1]);
  const title = views.get(id)?.dataset.title || id;
  const prefix = id.startsWith("lesson-") ? `Lesson ${num}` : `Lab ${num}`;
  return `${prefix}: ${title}`;
}

function recallCue(iso) {
  if (!iso) return "";
  const ms = Date.now() - Date.parse(iso);
  if (Number.isNaN(ms) || ms < 0) return "";
  const days = Math.floor(ms / 86400000);
  if (days < 1) return "Practiced today · Day +1 recall tomorrow";
  if (days < 3) return `Due for Day +1 recall (${days}d ago)`;
  if (days < 7) return `Practiced ${days}d ago · Day +7 ahead`;
  return `Due for Day +7 recall (${days}d ago)`;
}

function renderRecallQueue() {
  const container = document.querySelector("[data-recall-list]");
  if (!container) return;
  const due = [];
  for (const id of state.practiced) {
    const iso = state.practicedAt[id];
    if (!iso) continue;
    const days = Math.floor((Date.now() - Date.parse(iso)) / 86400000);
    if (days >= 1) due.push({ id, days });
  }
  due.sort((a, b) => b.days - a.days);
  if (due.length === 0) {
    container.innerHTML = state.practiced.length
      ? '<p class="muted">No items due yet — check back tomorrow for your Day +1 recall.</p>'
      : '<p class="muted">Mark a lesson or groove lab as practiced from memory to populate your spaced recall queue.</p>';
    return;
  }
  const list = document.createElement("ul");
  list.className = "recall-list";
  for (const item of due.slice(0, 12)) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = `#${item.id}`;
    a.textContent = studyLabel(item.id);
    const meta = document.createElement("span");
    meta.className = "muted mono";
    meta.textContent = item.days >= 7 ? ` · Day +7 (${item.days}d)` : ` · Day +1 (${item.days}d)`;
    li.append(a, meta);
    list.append(li);
  }
  container.replaceChildren(list);
}

function updateProgress() {
  const completed = new Set(state.practiced);
  const totalLessons = [...views.keys()].filter(id => /^lesson-\d+$/.test(id)).length;
  const totalLabs = [...views.keys()].filter(id => /^lab-\d+$/.test(id)).length;
  const doneLessons = [...completed].filter(id => /^lesson-\d+$/.test(id)).length;
  const doneLabs = [...completed].filter(id => /^lab-\d+$/.test(id)).length;
  const counts = document.querySelector("[data-total-progress]");
  if (counts) {
    counts.textContent = `${doneLessons}/${totalLessons} lessons · ${doneLabs}/${totalLabs} labs practiced${storageAvailable ? "" : " · this visit"}`;
  }
  for (const item of document.querySelectorAll("[data-completion]")) {
    item.textContent = completed.has(item.dataset.completion) ? "Practiced" : "";
  }
  for (const button of document.querySelectorAll("[data-mark]")) {
    const key = button.dataset.mark;
    const practiced = completed.has(key);
    button.setAttribute("aria-pressed", String(practiced));
    button.textContent = practiced ? "Practiced from memory" : "Mark practiced from memory";
    const cueEl = button.parentElement?.querySelector("[data-recall-cue]");
    if (cueEl) {
      cueEl.textContent = practiced ? recallCue(state.practicedAt[key]) : "";
    }
  }
  for (const area of document.querySelectorAll("[data-note]")) {
    const key = area.dataset.note;
    const savedText = state.notes[key] || "";
    if (document.activeElement !== area) area.value = savedText;
    const summary = area.closest("details")?.querySelector("summary");
    if (summary) summary.textContent = savedText ? "Session note · saved" : "Session note";
  }
  const resume = document.querySelector("[data-resume]");
  if (resume && state.last && views.has(state.last)) {
    resume.href = `#${state.last}`;
    const full = studyLabel(state.last);
    resume.title = `Resume ${full}`;
    resume.textContent = `Resume ${full.length > 34 ? full.slice(0, 33) + "…" : full}`;
  }
  renderRecallQueue();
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
  if (hash === "main" && activeView) return;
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
    for (const anchor of next.querySelectorAll(".subnav a")) {
      if (anchor.hash === `#${next.id}`) anchor.setAttribute("aria-current", "page");
      else anchor.removeAttribute("aria-current");
    }
    if (studyIdRe.test(next.id)) {
      state.last = next.id;
      save();
    }
    updateProgress();
  } else {
    window.dmDrums.activate(activeView, query);
  }
  if (shouldFocus) {
    const heading = next.querySelector("h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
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
    if (state.practiced.includes(key)) {
      state.practiced = state.practiced.filter(id => id !== key);
      delete state.practicedAt[key];
    } else {
      state.practiced = [...state.practiced, key];
      state.practicedAt[key] = new Date().toISOString();
    }
    save();
    updateProgress();
    return;
  }
});

main.addEventListener("input", event => {
  const area = event.target.closest("[data-note]");
  if (!area) return;
  const key = area.dataset.note;
  const val = area.value;
  if (val.trim()) state.notes[key] = val.slice(0, 4000);
  else delete state.notes[key];
  save();
  const summary = area.closest("details")?.querySelector("summary");
  if (summary) summary.textContent = val.trim() ? "Session note · saved" : "Session note";
});

// Session log Export / Import / Copy Markdown
const ioPanel = document.querySelector("[data-progress-io]");
if (ioPanel) {
  const ioStatus = ioPanel.querySelector("[data-io-status]");
  ioPanel.querySelector("[data-export-json]")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dm-bible-progress.json";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (ioStatus) ioStatus.textContent = "Exported dm-bible-progress.json.";
  });
  ioPanel.querySelector("[data-import-json]")?.addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const imported = sanitizeState(JSON.parse(await file.text()));
      const mergedPracticed = new Set([...state.practiced, ...imported.practiced]);
      state = {
        last: imported.last || state.last,
        practiced: [...mergedPracticed],
        practicedAt: { ...state.practicedAt, ...imported.practicedAt },
        notes: { ...state.notes, ...imported.notes },
      };
      save();
      updateProgress();
      if (ioStatus) ioStatus.textContent = `Imported ${imported.practiced.length} practiced items and ${Object.keys(imported.notes).length} notes.`;
    } catch {
      if (ioStatus) ioStatus.textContent = "Could not import that file — select a valid DM Bible JSON backup.";
    } finally {
      event.target.value = "";
    }
  });
  ioPanel.querySelector("[data-copy-markdown]")?.addEventListener("click", async () => {
    const lines = ["# DM Bible Practice Log", ""];
    if (!state.practiced.length && !Object.keys(state.notes).length) {
      lines.push("No practiced lessons, labs, or notes recorded yet.");
    } else {
      const keys = [...new Set([...state.practiced, ...Object.keys(state.notes)])].sort();
      for (const k of keys) {
        const done = state.practiced.includes(k) ? "[x]" : "[ ]";
        const date = state.practicedAt[k] ? ` (${state.practicedAt[k].slice(0, 10)})` : "";
        lines.push(`- ${done} **${studyLabel(k)}**${date}`);
        if (state.notes[k]) lines.push(`  - Note: ${state.notes[k].replace(/\n+/g, " ")}`);
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      if (ioStatus) ioStatus.textContent = "Copied Markdown log to clipboard.";
    } catch {
      if (ioStatus) ioStatus.textContent = "Clipboard access unavailable in this browser context.";
    }
  });
}

function bpmMatches(bpmStr, range) {
  if (!range) return true;
  const bpm = Number(bpmStr);
  if (!bpm) return false;
  if (range === "<90") return bpm < 90;
  if (range === "90-115") return bpm >= 90 && bpm <= 115;
  if (range === "116-135") return bpm >= 116 && bpm <= 135;
  if (range === "136+") return bpm >= 136;
  return true;
}

const filterUpdaters = [];
for (const controls of document.querySelectorAll("[data-filter]")) {
  const input = controls.querySelector("input");
  const volumeSelect = controls.querySelector("[data-filter-volume]") || controls.querySelector("select:not([data-filter-status]):not([data-filter-bpm]):not([data-filter-grid])");
  const statusSelect = controls.querySelector("[data-filter-status]");
  const bpmSelect = controls.querySelector("[data-filter-bpm]");
  const gridSelect = controls.querySelector("[data-filter-grid]");
  const clearBtn = controls.querySelector("[data-filter-clear]");
  const status = controls.querySelector("[data-results]");
  const emptyState = controls.parentElement.querySelector("[data-empty-state]");
  const items = [...controls.parentElement.querySelectorAll("[data-card]")];

  function resetAll() {
    if (input) input.value = "";
    if (volumeSelect) volumeSelect.value = "";
    if (statusSelect) statusSelect.value = "";
    if (bpmSelect) bpmSelect.value = "";
    if (gridSelect) gridSelect.value = "";
    filter();
  }

  function filter() {
    const query = (input?.value || "").toLowerCase().trim();
    const completed = new Set(state.practiced);
    const volVal = volumeSelect?.value || "";
    const statusMode = statusSelect?.value || "";
    const bpmVal = bpmSelect?.value || "";
    const gridVal = gridSelect?.value || "";
    const hasActive = Boolean(query || volVal || statusMode || bpmVal || gridVal);
    if (clearBtn) clearBtn.hidden = !hasActive;
    let count = 0;
    for (const item of items) {
      const done = completed.has(item.dataset.key);
      const statusOk = !statusMode || (statusMode === "practiced" ? done : !done);
      const volOk = !volVal || item.dataset.volume === volVal;
      const bpmOk = bpmMatches(item.dataset.bpm, bpmVal);
      const gridOk = !gridVal || item.dataset.grid === gridVal;
      const hay = (item.dataset.search || item.textContent).toLowerCase();
      const matches = volOk && statusOk && bpmOk && gridOk && hay.includes(query);
      item.hidden = !matches;
      if (matches) count++;
    }
    status.textContent = `${count} of ${items.length} studies`;
    if (emptyState) emptyState.hidden = count !== 0;
  }

  input?.addEventListener("input", filter);
  volumeSelect?.addEventListener("change", filter);
  statusSelect?.addEventListener("change", filter);
  bpmSelect?.addEventListener("change", filter);
  gridSelect?.addEventListener("change", filter);
  clearBtn?.addEventListener("click", resetAll);
  emptyState?.querySelector("[data-empty-reset]")?.addEventListener("click", resetAll);
  filterUpdaters.push(filter);
  filter();
}

window.addEventListener("hashchange", () => navigate(true));
window.addEventListener("pagehide", () => window.dmDrums.stop(true));
navigate(false);
