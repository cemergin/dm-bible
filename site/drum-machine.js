"use strict";

(() => {
  const { voiceLabel, voiceConfig, trigger } = window.dmBeatForge;
  const patterns = window.dmBeatForgePatterns;
  const samples = window.dmPikant;
  const mounted = new WeakMap();
  const blank = () => ({
    tempo: 110, duration: 4, mainSteps: 16, group: [4, 4, 4, 4], kit: "909",
    tracks: ["KK", "SN", "HH", "OH", "CP"].map(id => ({
      id, label: voiceLabel("909", id), subdivisions: 16, hits: Array(16).fill(0),
    })),
  });
  const hitNames = ["rest", "ghost hit", "accent", "normal hit"];
  const strengths = [0, 0.24, 0.91, 0.6];
  const nextHit = [3, 2, 0, 1];
  const lookahead = 0.13;
  let audio;
  let playing;
  let loading;
  let revision = 0;

  function stop() {
    revision++;
    if (loading) {
      loading.stop.disabled = true;
      loading.status.textContent = "";
      loading = undefined;
    }
    if (!playing) return;
    const { timer, lanes, output, limiter, player } = playing;
    clearInterval(timer);
    for (const lane of lanes) lane.output.disconnect();
    output.disconnect();
    limiter.disconnect();
    player.grid.querySelectorAll("[data-playing]").forEach(cell => cell.removeAttribute("data-playing"));
    player.stop.disabled = true;
    player.status.textContent = "";
    playing = undefined;
    player.a.disabled = player.b.disabled = false;
  }

  function fromBeatForge(pattern) {
    const duration = pattern.steps * 4 / pattern.stepUnit;
    const kit = pattern.defaultKit || "808";
    const tracks = Object.entries(pattern.tracks).map(([id, settings]) => {
      const array = Array.isArray(settings);
      const values = array ? settings : settings.pattern;
      const size = array ? values.length : settings.cycle ?? values.length;
      return {
        id, label: voiceLabel(kit, id), subdivisions: array ? pattern.steps : settings.subdivisions ?? pattern.steps,
        hits: Array.from({ length: size }, (_, index) => values[index % values.length] || 0),
      };
    });
    return {
      tempo: Math.round(pattern.bpm.default * 4 / pattern.stepUnit * 100) / 100,
      duration, mainSteps: pattern.steps, kit, group: pattern.grouping, tracks,
      swing: pattern.swingable && pattern.stepUnit !== 4 ? pattern.swingDefault : 0.5,
      groove: pattern.grooveOffsets,
      label: `${pattern.name} · ${pattern.timeSig}`,
      prompt: pattern.story || pattern.tradition || pattern.origin || "",
    };
  }

  function playhead(lanes, start, now) {
    const elapsed = now - start;
    for (const lane of lanes) {
      const step = elapsed < 0 ? -1 : Math.floor(elapsed / lane.tick) % lane.track.hits.length;
      if (lane.active === step) continue;
      lane.cells[lane.active]?.removeAttribute("data-playing");
      lane.cells[step]?.setAttribute("data-playing", "");
      lane.active = step;
    }
  }

  function schedule(lane, session, now, horizon) {
    const { start, queued, player } = session;
    if (start + lane.next * lane.tick < now - lane.tick) {
      lane.next = Math.ceil((now - start) / lane.tick);
    }
    const { index, tick, output } = lane;
    const subdivisions = lane.track.subdivisions;
    const model = player.model;
    while (start + lane.next * tick < horizon) {
      const track = queued && lane.next >= queued.cycle * subdivisions ? queued.tracks[index] : lane.track;
      const step = lane.next % track.hits.length;
      const hit = track.hits[step];
      if (hit) {
        const atMainRate = track.subdivisions === model.mainSteps;
        const swing = atMainRate && lane.next % 2 ? ((model.swing ?? 0.5) - 0.5) * 2 : 0;
        const groove = atMainRate && model.groove?.length ? model.groove[step % model.groove.length] : 0;
        const offset = swing + groove + (track.offset || 0) + (track.timing?.[step] || 0);
        const when = Math.max(now + 0.003, start + (lane.next + offset) * tick);
        if (lane.sample) {
          samples.trigger(audio, output, lane.sample, when, strengths[hit]);
        } else {
          trigger(lane.config, { ctx: audio, destination: output }, when, strengths[hit]);
        }
      }
      lane.next++;
    }
  }

  async function prepareKit(player, tracks, token) {
    if (!player.kit.value) return tracks.map(() => null);
    loading = player;
    player.stop.disabled = false;
    player.status.textContent = "Loading the local sample kit…";
    try {
      return await samples.prepare(audio, player.kit.value, tracks);
    } catch (error) {
      if (token === revision) console.error(error);
      return tracks.map(() => null);
    } finally {
      if (token === revision) loading = undefined;
    }
  }

  async function play(player) {
    if (playing?.player === player || loading === player) return;
    stop();
    const token = revision;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      audio ||= new Audio();
      if (audio.state !== "running") await audio.resume();
      if (token !== revision) return;
      const model = player.model;
      const buffers = await prepareKit(player, model.tracks, token);
      if (token !== revision) return;
      const tempo = Math.min(500, Math.max(8, Number(player.tempo.value) || model.tempo));
      player.tempo.value = String(tempo);
      const secondsPerCycle = model.duration * 60 / tempo;
      const output = audio.createGain();
      output.gain.value = 0.52;
      const limiter = audio.createDynamicsCompressor();
      limiter.threshold.value = -10;
      output.connect(limiter).connect(audio.destination);
      const lanes = model.tracks.map((track, index) => {
        const channel = audio.createGain();
        channel.connect(output);
        return {
          index, track, output: channel,
          config: voiceConfig(model.kit || "909", track.id), sample: buffers[index],
          tick: secondsPerCycle / track.subdivisions, next: 0, active: -1,
          cells: player.rows[index].cells,
        };
      });
      const session = {
        player, lanes, output, limiter, start: audio.currentTime + 0.08, secondsPerCycle,
      };
      function tick() {
        const now = audio.currentTime;
        if (session.queued && now >= session.start + session.queued.cycle * secondsPerCycle) {
          const { take, tracks } = session.queued;
          session.queued = undefined;
          applyTake(player, take, tracks);
          updateMix(player);
        }
        for (const lane of lanes) schedule(lane, session, now, now + lookahead);
        playhead(lanes, session.start, now);
      }
      playing = session;
      updateMix(player, true);
      session.timer = window.setInterval(tick, 25);
      player.stop.disabled = false;
      tick();
    } catch (error) {
      if (token !== revision) return;
      stop();
      player.status.textContent = "Audio could not start. The editable grid is still available.";
      console.error(error);
    }
  }

  function updateCell(button, track, index) {
    const hit = track.hits[index];
    button.dataset.hit = hit;
    button.setAttribute("aria-label", `${track.label}, step ${index + 1}: ${hitNames[hit]}`);
    button.title = hitNames[hit];
  }

  function updateMix(player, initial = false) {
    const soloing = player.rows.some(row => row.soloed);
    const session = playing?.player === player ? playing : null;
    let audible = 0;
    let sampled = 0;
    player.rows.forEach((row, index) => {
      const active = !row.muted && (!soloing || row.soloed);
      row.mute.setAttribute("aria-pressed", String(row.muted));
      row.solo.setAttribute("aria-pressed", String(row.soloed));
      row.element.toggleAttribute("data-silent", !active);
      const lane = session?.lanes[index];
      if (!lane) return;
      if (initial) lane.output.gain.value = Number(active);
      else lane.output.gain.setTargetAtTime(Number(active), audio.currentTime, 0.004);
      if (active) {
        audible++;
        if (lane.sample) sampled++;
      }
    });
    if (!session) return;
    const mix = audible === player.rows.length ? "All voices"
      : audible === 1 ? "1 audible voice" : `${audible} audible voices`;
    let message = `Playing ${player.preset.variation ? player.take + " · " : ""}${mix}`;
    if (player.kit.value && audible) {
      message += sampled
        ? ` · ${sampled} sample ${sampled === 1 ? "voice" : "voices"}${sampled < audible ? ", plus BeatForge" : ""}`
        : " · BeatForge voices";
    }
    if (session.queued) message += ` · ${session.queued.take} queued`;
    player.status.textContent = message;
  }

  function channelButton(action, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button";
    button.textContent = action;
    button.setAttribute("aria-label", `${action} ${label}`);
    return button;
  }

  function renderGrid(player) {
    const model = player.model;
    player.grid.replaceChildren();
    const finestSubdivision = Math.max(model.mainSteps, ...model.tracks.map(track => track.subdivisions));
    player.rows = model.tracks.map((track, index) => {
      const row = document.createElement("div");
      row.className = "drum-lane";
      const label = document.createElement("strong");
      label.textContent = track.label;
      const header = document.createElement("div");
      header.className = "drum-channel";
      const mute = channelButton("Mute", track.label);
      const solo = channelButton("Solo", track.label);
      const channel = { element: row, mute, solo, muted: false, soloed: false, cells: [] };
      mute.addEventListener("click", () => {
        channel.muted = !channel.muted;
        updateMix(player);
      });
      solo.addEventListener("click", () => {
        channel.soloed = !channel.soloed;
        updateMix(player);
      });
      header.append(label, mute, solo);
      row.append(header);
      const steps = document.createElement("div");
      steps.className = "drum-steps";
      steps.style.setProperty("--step-width", `${34 * finestSubdivision / track.subdivisions}px`);
      const splits = new Set();
      let cursor = 0;
      for (const count of model.group || []) {
        splits.add(cursor);
        cursor += count;
      }
      const steadyGrid = track.subdivisions === model.mainSteps;
      for (let step = 0; step < track.hits.length; step++) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "drum-step";
        button.dataset.track = index;
        button.dataset.step = step;
        button.textContent = step + 1;
        if (steadyGrid && splits.has(step)) button.classList.add("group-start");
        updateCell(button, track, step);
        steps.append(button);
        channel.cells.push(button);
      }
      row.append(steps);
      player.grid.append(row);
      return channel;
    });
    updateMix(player);
  }

  function tracksForTake(preset, take) {
    const tracks = structuredClone(preset.tracks);
    if (take === "B") {
      for (const track of tracks) Object.assign(track, structuredClone(preset.variation[track.id]));
    }
    return tracks;
  }

  function showTake(player, take) {
    player.take = take;
    player.a.disabled = player.b.disabled = false;
    player.a.setAttribute("aria-pressed", String(take === "A"));
    player.b.setAttribute("aria-pressed", String(take === "B"));
  }

  function applyTake(player, take, tracks = tracksForTake(player.preset, take)) {
    player.model.tracks.forEach((track, index) => {
      track.hits = tracks[index].hits;
      track.timing = tracks[index].timing;
      player.rows[index].cells.forEach((button, step) => updateCell(button, track, step));
    });
    showTake(player, take);
  }

  function selectTake(player, take) {
    if (take === player.take) return;
    const session = playing?.player === player ? playing : null;
    if (!session) {
      applyTake(player, take);
      return;
    }
    const cycle = Math.max(
      1,
      Math.ceil((audio.currentTime - session.start) / session.secondsPerCycle),
      ...session.lanes.map(lane => Math.ceil(lane.next / lane.track.subdivisions)),
    );
    session.queued = { take, cycle, tracks: tracksForTake(player.preset, take) };
    player.a.disabled = player.b.disabled = true;
    updateMix(player);
  }

  function load(player, preset) {
    stop();
    if (!player.preset && samples.packs.some(pack => pack.id === preset.sampleKit)) {
      player.kit.value = preset.sampleKit;
    }
    player.preset = preset;
    player.model = structuredClone(preset);
    player.tempo.value = player.model.tempo;
    player.a.hidden = player.b.hidden = !preset.variation;
    showTake(player, "A");
    player.heading.textContent = player.model.label || (preset.variation ? "Configured practice groove" : "Practice loop");
    player.prompt.textContent = preset.prompt || "";
    player.group.textContent = player.model.group?.length
      ? `Groups: ${player.model.group.join(" + ")}`
      : "";
    renderGrid(player);
  }

  function picker(view, player) {
    const controls = view.querySelector("[data-pattern-picker]");
    if (!controls || controls.dataset.ready) return;
    controls.dataset.ready = "true";
    const input = controls.querySelector("input");
    const select = controls.querySelector("select");
    const status = controls.querySelector("[data-pattern-results]");
    const loadButton = controls.querySelector("[data-load-pattern]");
    const byId = new Map(patterns.map(pattern => [pattern.id, pattern]));
    function filter() {
      const query = input.value.trim().toLowerCase();
      const matches = patterns.filter(p => `${p.name} ${p.origin} ${p.tradition} ${p.timeSig}`.toLowerCase().includes(query));
      select.replaceChildren(...matches.map(p => new Option(`${p.name} · ${p.timeSig}`, p.id)));
      status.textContent = `${matches.length} of ${patterns.length} BeatForge patterns`;
      loadButton.disabled = matches.length === 0;
    }
    filter();
    select.value = "karsilama";
    input.addEventListener("input", filter);
    loadButton.addEventListener("click", () => {
      const pattern = byId.get(select.value);
      if (pattern) load(player, fromBeatForge(pattern));
    });
    controls.querySelector("[data-blank-pattern]").addEventListener("click", () => load(player, blank()));
  }

  function activate(view) {
    const panel = view.querySelector("[data-drum]");
    if (!panel || mounted.has(panel)) return;
    const preset = JSON.parse(panel.querySelector("script").textContent);
    panel.innerHTML = `
      <h2 data-heading></h2><p class="muted" data-prompt></p>
      <div class="loop-controls">
        <button type="button" class="button" data-a>Load A</button>
        <button type="button" class="button" data-b>Load B</button>
        <label>Quarter-note BPM <input type="number" min="8" max="500" step="any"></label>
        <button type="button" class="button accent" data-play>Play</button>
        <button type="button" class="button" data-stop disabled>Stop</button>
      </div>
      <div class="loop-controls">
        <label>Sound kit <select data-sound-kit></select></label>
        <button type="button" class="button" data-restore>Reset edits</button>
      </div>
      <p class="muted" data-group></p>
      <p class="muted">Click a step to cycle rest, hit, ghost, and accent. Edits last for this visit.</p>
      <p role="status" data-loop-message></p><div class="editable-grid"></div>`;
    const player = {
      heading: panel.querySelector("[data-heading]"), prompt: panel.querySelector("[data-prompt]"),
      group: panel.querySelector("[data-group]"), grid: panel.querySelector(".editable-grid"),
      status: panel.querySelector("[data-loop-message]"),
      tempo: panel.querySelector("input"), stop: panel.querySelector("[data-stop]"),
      a: panel.querySelector("[data-a]"), b: panel.querySelector("[data-b]"),
      kit: panel.querySelector("[data-sound-kit]"),
    };
    mounted.set(panel, player);
    player.kit.append(new Option("BeatForge synth", ""), ...samples.packs.map(pack => new Option(pack.name, pack.id)));
    player.kit.addEventListener("change", stop);
    load(player, preset || fromBeatForge(patterns.find(row => row.id === "karsilama")));
    panel.querySelector("[data-play]").addEventListener("click", () => play(player));
    player.stop.addEventListener("click", stop);
    const disclosure = panel.closest("details");
    disclosure?.addEventListener("toggle", () => {
      if (!disclosure.open && (playing?.player === player || loading === player)) stop();
    });
    player.tempo.addEventListener("change", stop);
    player.a.addEventListener("click", () => selectTake(player, "A"));
    player.b.addEventListener("click", () => selectTake(player, "B"));
    panel.querySelector("[data-restore]").addEventListener("click", () => {
      stop();
      player.tempo.value = player.preset.tempo;
      applyTake(player, player.take);
    });
    player.grid.addEventListener("click", event => {
      const button = event.target.closest("[data-step]");
      if (!button) return;
      const track = player.model.tracks[Number(button.dataset.track)];
      const step = Number(button.dataset.step);
      track.hits[step] = nextHit[track.hits[step]];
      updateCell(button, track, step);
    });
    picker(view, player);
  }

  window.dmDrums = { activate, stop };
})();
