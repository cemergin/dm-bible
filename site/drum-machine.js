"use strict";

(() => {
  const { voiceLabel, voiceConfig, trigger } = window.dmBeatForge;
  const patterns = Array.isArray(window.dmBeatForgePatterns) ? window.dmBeatForgePatterns : [];
  const samples = window.dmPikant;
  const mounted = new WeakMap();
  const blank = () => ({
    tempo: 110, duration: 4, mainSteps: 16, group: [4, 4, 4, 4], kit: "909",
    tracks: ["KK", "SN", "HH", "OH", "CP"].map(id => ({
      id, label: voiceLabel("909", id), subdivisions: 16, hits: Array(16).fill(0),
    })),
  });
  const hitNames = ["rest", "ghost hit", "accent", "normal hit"];
  const strengths = [0, 0.16, 0.98, 0.62];
  const nextHit = [3, 2, 0, 1];
  const lookahead = 0.13;
  const openHatIds = new Set(["O", "OH"]);
  const closedHatIds = new Set(["H", "HH"]);
  const hatChokeIds = new Set(["H", "HH", "O", "OH"]);
  const rolePan = {
    K: 0, KK: 0, S: 0, SN: 0, G: -0.05,
    H: 0.18, HH: 0.18, O: 0.22, OH: 0.22,
    C: -0.18, CP: -0.18, R: -0.22,
    T: -0.25, B: 0.28, Q: -0.32,
  };
  const mapBeatForgeHit = value => (value === 1 ? 3 : value === 2 ? 2 : 0);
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
    const { timer, lanes, output, limiter, player, chokeNodes, chokeTimers } = playing;
    clearInterval(timer);
    for (const id of chokeTimers) clearTimeout(id);
    chokeTimers.clear();
    if (audio && audio.state === "running") {
      const now = audio.currentTime;
      output.gain.cancelScheduledValues(now);
      output.gain.setValueAtTime(output.gain.value, now);
      output.gain.linearRampToValueAtTime(0.0001, now + 0.012);
      window.setTimeout(() => {
        for (const node of chokeNodes) node.disconnect();
        for (const lane of lanes) {
          lane.output.disconnect();
          lane.pan?.disconnect();
        }
        output.disconnect();
        limiter.disconnect();
      }, 25);
    } else {
      for (const node of chokeNodes) node.disconnect();
      for (const lane of lanes) {
        lane.output.disconnect();
        lane.pan?.disconnect();
      }
      output.disconnect();
      limiter.disconnect();
    }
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
        hits: Array.from({ length: size }, (_, index) => mapBeatForgeHit(values[index % values.length] || 0)),
      };
    });
    return {
      tempo: Math.round(pattern.bpm.default * 4 / pattern.stepUnit * 100) / 100,
      duration, mainSteps: pattern.steps, kit, group: pattern.grouping, tracks,
      mnemonics: Array.isArray(pattern.mnemonics) && pattern.mnemonics.length === pattern.steps ? pattern.mnemonics : null,
      swing: pattern.swingable && pattern.stepUnit !== 4 ? (pattern.swingDefault ?? 0.5) : 0.5,
      groove: pattern.grooveOffsets,
      label: `${pattern.name} · ${pattern.timeSig}`,
      prompt: pattern.story || pattern.tradition || pattern.origin || "",
    };
  }

  function playhead(lanes, start, now) {
    for (const lane of lanes) {
      if (now < start) {
        if (lane.active !== -1) {
          lane.cells[lane.active]?.removeAttribute("data-playing");
          lane.active = -1;
        }
        continue;
      }
      if (now < lane.anchorTime) continue;
      const len = lane.track.hits.length;
      const elapsed = now - lane.anchorTime;
      const rawStep = lane.anchorStep + Math.floor(elapsed / lane.tick);
      const step = ((rawStep % len) + len) % len;
      if (lane.active === step) continue;
      lane.cells[lane.active]?.removeAttribute("data-playing");
      lane.cells[step]?.setAttribute("data-playing", "");
      lane.active = step;
    }
  }

  function collectLaneEvents(lane, session, now, horizon, events) {
    const { index, tick } = lane;
    const subdivisions = lane.track.subdivisions;
    const model = session.player.model;
    const stepTime = step => lane.anchorTime + (step - lane.anchorStep) * tick;
    if (stepTime(lane.next) < now - tick) {
      const behind = Math.ceil((now - lane.anchorTime) / tick);
      lane.next = Math.max(lane.next, lane.anchorStep + behind);
    }
    while (stepTime(lane.next) < horizon) {
      const queued = session.queued;
      const track = queued && lane.next >= queued.cycle * subdivisions ? queued.tracks[index] : lane.track;
      const step = lane.next % track.hits.length;
      const hit = track.hits[step];
      if (hit) {
        if (hit === 1 && (model.ghostChance ?? 1) < 1 && Math.random() > (model.ghostChance ?? 1)) {
          lane.next++;
          continue;
        }
        const atMainRate = track.subdivisions === model.mainSteps;
        const swing = atMainRate && lane.next % 2 ? ((model.swing ?? 0.5) - 0.5) * 2 : 0;
        const groove = atMainRate && model.groove?.length ? model.groove[step % model.groove.length] : 0;
        const offset = swing + groove + (track.offset || 0) + (track.timing?.[step] || 0);
        const when = Math.max(now + 0.003, stepTime(lane.next) + offset * tick);
        events.push({ when, lane, track, hit });
      }
      lane.next++;
    }
  }

  function dispatchEvents(events, session) {
    events.sort((a, b) => {
      if (Math.abs(a.when - b.when) > 0.0005) return a.when - b.when;
      // On identical timestamp, closed hat runs before open hat to suppress cleanly
      const aClosed = closedHatIds.has(a.track.id) ? 0 : 1;
      const bClosed = closedHatIds.has(b.track.id) ? 0 : 1;
      return aClosed - bClosed;
    });
    for (const { when, lane, track, hit } of events) {
      let destination = lane.output;
      if (hatChokeIds.has(track.id)) {
        const prev = session.chokeGains.get("hat");
        if (prev && !prev.choked && prev.startTime <= when) {
          prev.choked = true;
          prev.node.gain.cancelScheduledValues(when);
          if (prev.node.gain.cancelAndHoldAtTime) prev.node.gain.cancelAndHoldAtTime(when);
          else prev.node.gain.setValueAtTime(1, when);
          prev.node.gain.linearRampToValueAtTime(0.0001, when + 0.007);
        }
        if (openHatIds.has(track.id)) {
          const chokeNode = audio.createGain();
          chokeNode.connect(lane.output);
          const entry = { node: chokeNode, startTime: when, choked: false };
          session.chokeGains.set("hat", entry);
          session.chokeNodes.add(chokeNode);
          destination = chokeNode;
          const tid = window.setTimeout(() => {
            session.chokeTimers.delete(tid);
            if (session.chokeGains.get("hat") !== entry) {
              chokeNode.disconnect();
              session.chokeNodes.delete(chokeNode);
            }
          }, 2500);
          session.chokeTimers.add(tid);
        }
      }
      if (lane.sample) {
        samples.trigger(audio, destination, lane.sample, when, strengths[hit]);
      } else {
        trigger(lane.config, { ctx: audio, destination }, when, strengths[hit]);
      }
    }
  }

  function scheduleClick(session, now, horizon) {
    const player = session.player;
    const beatTime = b => session.beatAnchorTime + (b - session.beatAnchor) * session.beatSec;
    if (beatTime(session.nextBeat) < now - session.beatSec) {
      const skip = Math.ceil((now - session.beatAnchorTime) / session.beatSec);
      session.nextBeat = Math.max(session.nextBeat, session.beatAnchor + skip);
    }
    if (!player.clickOn) {
      while (beatTime(session.nextBeat) < now) session.nextBeat++;
      return;
    }
    const duration = player.model.duration;
    while (beatTime(session.nextBeat) < horizon) {
      const when = Math.max(now + 0.003, beatTime(session.nextBeat));
      const cyclePos = (session.nextBeat % duration + duration) % duration;
      const downbeat = cyclePos < 0.05 || Math.abs(cyclePos - duration) < 0.05;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(downbeat ? 2200 : 1400, when);
      osc.frequency.exponentialRampToValueAtTime(downbeat ? 1500 : 950, when + 0.014);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(downbeat ? 0.24 : 0.14, when + 0.0006);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.018);
      osc.connect(gain).connect(session.limiter);
      osc.start(when);
      osc.stop(when + 0.022);
      osc.onended = () => gain.disconnect();
      session.nextBeat++;
    }
  }

  function euclidean(pulses, steps, rotation = 0) {
    const n = Math.max(1, Math.trunc(steps));
    const k = Math.max(0, Math.min(n, Math.trunc(pulses)));
    const hits = Array(n).fill(0);
    if (k === 0) return hits;
    for (let i = 0; i < n; i++) {
      if (Math.floor((i * k) / n) !== Math.floor(((i - 1) * k) / n)) {
        hits[i] = i === 0 ? 2 : 3;
      }
    }
    const shift = ((Math.trunc(rotation) % n) + n) % n;
    return hits.map((_, idx) => hits[(idx - shift + n) % n]);
  }

  function createLimiter(ctx) {
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -1.5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.06;
    return limiter;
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
      const baseTempo = Math.min(500, Math.max(8, Number(player.tempo.value) || model.tempo));
      player.tempo.value = String(baseTempo);
      const tempo = baseTempo * (player.halfSpeed ? 0.5 : 1);
      const secondsPerCycle = model.duration * 60 / tempo;
      const beatSec = 60 / tempo;
      const output = audio.createGain();
      output.gain.value = 0.78;
      const limiter = createLimiter(audio);
      output.connect(limiter).connect(audio.destination);
      const start = audio.currentTime + 0.08;
      const lanes = model.tracks.map((track, index) => {
        const channel = audio.createGain();
        const pan = typeof audio.createStereoPanner === "function" ? audio.createStereoPanner() : null;
        if (pan) {
          pan.pan.value = rolePan[track.id] ?? 0;
          channel.connect(pan).connect(output);
        } else {
          channel.connect(output);
        }
        return {
          index, track, output: channel, pan,
          config: voiceConfig(model.kit || "909", track.id), sample: buffers[index],
          tick: secondsPerCycle / track.subdivisions, next: 0, active: -1,
          anchorTime: start, anchorStep: 0,
          cells: player.rows[index].cells,
        };
      });
      const session = {
        player, lanes, output, limiter, start, secondsPerCycle,
        beatSec, beatAnchorTime: start, beatAnchor: 0, nextBeat: 0,
        chokeGains: new Map(), chokeNodes: new Set(), chokeTimers: new Set(),
      };
      function tick() {
        const now = audio.currentTime;
        if (session.queued && now >= session.queued.boundaryTime) {
          const { take, tracks } = session.queued;
          session.queued = undefined;
          applyTake(player, take, tracks);
          updateMix(player);
        }
        const events = [];
        for (const lane of lanes) collectLaneEvents(lane, session, now, now + lookahead, events);
        if (events.length) dispatchEvents(events, session);
        scheduleClick(session, now, now + lookahead);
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

  function applyLiveTempo(player) {
    const baseTempo = Math.min(500, Math.max(8, Number(player.tempo.value) || player.model.tempo));
    player.tempo.value = String(baseTempo);
    player.model.tempo = baseTempo;
    const session = playing?.player === player ? playing : null;
    if (!session) return;
    const effectiveTempo = baseTempo * (player.halfSpeed ? 0.5 : 1);
    const newSecondsPerCycle = player.model.duration * 60 / effectiveTempo;
    for (const lane of session.lanes) {
      lane.anchorTime = lane.anchorTime + (lane.next - lane.anchorStep) * lane.tick;
      lane.anchorStep = lane.next;
      lane.tick = newSecondsPerCycle / lane.track.subdivisions;
    }
    session.beatAnchorTime = session.beatAnchorTime + (session.nextBeat - session.beatAnchor) * session.beatSec;
    session.beatAnchor = session.nextBeat;
    session.beatSec = 60 / effectiveTempo;
    session.secondsPerCycle = newSecondsPerCycle;
    if (session.queued) {
      const ref = session.lanes[0];
      if (ref.next <= session.queued.cycle * ref.track.subdivisions) {
        session.queued.boundaryTime = ref.anchorTime + (session.queued.cycle * ref.track.subdivisions - ref.anchorStep) * ref.tick;
      }
    }
  }

  async function audition(player, index) {
    let out;
    let limiter;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      audio ||= new Audio();
      if (audio.state !== "running") await audio.resume();
      const track = player.model.tracks[index];
      const session = playing?.player === player ? playing : null;
      const now = audio.currentTime + 0.005;
      if (session) {
        const lane = session.lanes[index];
        if (lane.sample) samples.trigger(audio, lane.output, lane.sample, now, strengths[3]);
        else trigger(lane.config, { ctx: audio, destination: lane.output }, now, strengths[3]);
        return;
      }
      const buffers = player.kit.value ? await samples.prepare(audio, player.kit.value, [track]) : [null];
      out = audio.createGain();
      out.gain.value = 0.78;
      limiter = createLimiter(audio);
      out.connect(limiter).connect(audio.destination);
      if (buffers[0]) {
        samples.trigger(audio, out, buffers[0], audio.currentTime + 0.005, strengths[3]);
      } else {
        trigger(voiceConfig(player.model.kit || "909", track.id), { ctx: audio, destination: out }, audio.currentTime + 0.005, strengths[3]);
      }
      window.setTimeout(() => {
        out?.disconnect();
        limiter?.disconnect();
      }, 2000);
    } catch {
      out?.disconnect();
      limiter?.disconnect();
    }
  }

  function updateTimingBadge(channel, track) {
    const hasOffset = Boolean(track.offset);
    const hasTiming = track.timing && Object.keys(track.timing).length > 0;
    if (hasOffset) {
      const pct = Math.round(track.offset * 100);
      channel.badge.textContent = `${pct > 0 ? "+" : ""}${pct}% shift`;
      channel.badge.hidden = false;
    } else if (hasTiming) {
      channel.badge.textContent = "microtiming";
      channel.badge.hidden = false;
    } else {
      channel.badge.textContent = "";
      channel.badge.hidden = true;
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
    if (player.halfSpeed) message += " · 0.5×";
    if (player.kit.value && audible) {
      message += sampled
        ? ` · ${sampled} sample ${sampled === 1 ? "voice" : "voices"}${sampled < audible ? ", plus BeatForge" : ""}`
        : " · BeatForge voices";
    }
    if (session.queued) message += ` · ${session.queued.take} queued`;
    player.status.textContent = message;
  }

  function channelButton(action, label, role) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `button btn-${role}`;
    button.textContent = action;
    button.setAttribute("aria-label", `${action} ${label}`);
    return button;
  }

  function renderGrid(player) {
    const model = player.model;
    player.grid.replaceChildren();
    const finestSubdivision = Math.max(model.mainSteps, ...model.tracks.map(track => track.subdivisions));
    const baseStepPx = finestSubdivision >= 24 ? 29 : 34;
    const splits = new Set();
    let cursor = 0;
    for (const count of model.group || []) {
      splits.add(cursor);
      cursor += count;
    }
    if (model.mnemonics?.length) {
      const mRow = document.createElement("div");
      mRow.className = "drum-lane drum-mnemonics";
      const mHead = document.createElement("div");
      mHead.className = "drum-channel";
      mHead.innerHTML = '<span class="muted mono">Recite</span>';
      const mSteps = document.createElement("div");
      mSteps.className = "drum-steps";
      mSteps.style.setProperty("--step-width", `${baseStepPx * finestSubdivision / model.mainSteps}px`);
      model.mnemonics.forEach((syl, idx) => {
        const cell = document.createElement("span");
        cell.className = "mnemonic-cell" + (splits.has(idx) && idx > 0 ? " group-start" : "");
        cell.textContent = syl || "·";
        mSteps.append(cell);
      });
      mRow.append(mHead, mSteps);
      player.grid.append(mRow);
    }
    player.rows = model.tracks.map((track, index) => {
      const row = document.createElement("div");
      row.className = "drum-lane";
      const label = document.createElement("button");
      label.type = "button";
      label.className = "drum-voice-name";
      label.textContent = track.label;
      label.title = `Audition ${track.label}`;
      label.addEventListener("click", () => audition(player, index));
      const badge = document.createElement("span");
      badge.className = "timing-badge";
      badge.hidden = true;
      const header = document.createElement("div");
      header.className = "drum-channel";
      const mute = channelButton("Mute", track.label, "mute");
      const solo = channelButton("Solo", track.label, "solo");
      const channel = { element: row, mute, solo, badge, muted: false, soloed: false, cells: [] };
      mute.addEventListener("click", () => {
        channel.muted = !channel.muted;
        updateMix(player);
      });
      solo.addEventListener("click", () => {
        channel.soloed = !channel.soloed;
        updateMix(player);
      });
      header.append(label, badge, mute, solo);
      row.append(header);
      const steps = document.createElement("div");
      steps.className = "drum-steps";
      steps.style.setProperty("--step-width", `${baseStepPx * finestSubdivision / track.subdivisions}px`);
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
      updateTimingBadge(channel, track);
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
      track.offset = tracks[index].offset || 0;
      player.rows[index].cells.forEach((button, step) => updateCell(button, track, step));
      updateTimingBadge(player.rows[index], track);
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
      ...session.lanes.map(lane => {
        const currentStep = lane.anchorStep + Math.max(0, (audio.currentTime - lane.anchorTime) / lane.tick);
        return Math.max(Math.ceil(currentStep / lane.track.subdivisions), Math.ceil(lane.next / lane.track.subdivisions));
      }),
    );
    const ref = session.lanes[0];
    const boundaryTime = ref.anchorTime + (cycle * ref.track.subdivisions - ref.anchorStep) * ref.tick;
    session.queued = { take, cycle, boundaryTime, tracks: tracksForTake(player.preset, take) };
    player.a.disabled = player.b.disabled = true;
    updateMix(player);
  }

  function syncSwingUI(player) {
    const swing = Math.round((player.model.swing ?? 0.5) * 100);
    player.swing.value = String(swing);
    player.swingValue.textContent = swing === 50 ? "50% (straight)" : `${swing}%`;
  }

  function syncChanceUI(player) {
    const chance = Math.round((player.model.ghostChance ?? 1) * 100);
    player.chance.value = String(chance);
    player.chanceValue.textContent = `${chance}%`;
  }

  function load(player, preset) {
    stop();
    if (!player.preset && samples.packs.some(pack => pack.id === preset.sampleKit)) {
      player.kit.value = preset.sampleKit;
    }
    player.preset = preset;
    player.model = structuredClone(preset);
    player.tempo.value = player.model.tempo;
    syncSwingUI(player);
    syncChanceUI(player);
    player.a.hidden = player.b.hidden = !preset.variation;
    showTake(player, "A");
    player.heading.textContent = player.model.label || (preset.variation ? "Configured practice groove" : "Practice loop");
    player.prompt.textContent = preset.prompt || "";
    player.group.textContent = player.model.group?.length
      ? `Groups: ${player.model.group.join(" + ")}`
      : "";
    player.euclidTrack.replaceChildren(...player.model.tracks.map((track, idx) => new Option(`${track.label} (${track.hits.length} steps)`, String(idx))));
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
    if (byId.has("karsilama")) select.value = "karsilama";
    input.addEventListener("input", filter);
    input.addEventListener("keydown", event => {
      if (event.key === "Enter" && select.value) {
        const pattern = byId.get(select.value);
        if (pattern) load(player, fromBeatForge(pattern));
      }
    });
    select.addEventListener("change", () => {
      const pattern = byId.get(select.value);
      if (pattern) load(player, fromBeatForge(pattern));
    });
    loadButton.addEventListener("click", () => {
      const pattern = byId.get(select.value);
      if (pattern) load(player, fromBeatForge(pattern));
    });
    controls.querySelector("[data-blank-pattern]").addEventListener("click", () => load(player, blank()));
    player.selectPattern = id => {
      const pattern = byId.get(id);
      if (!pattern) return false;
      input.value = "";
      filter();
      select.value = id;
      load(player, fromBeatForge(pattern));
      return true;
    };
  }

  let activePlayer;

  function activate(view, query = "") {
    const panel = view.querySelector("[data-drum]");
    if (!panel) {
      activePlayer = undefined;
      return;
    }
    if (!mounted.has(panel)) {
      const preset = JSON.parse(panel.querySelector("script").textContent);
      const fallbackPattern = patterns.find(row => row.id === "karsilama") || patterns[0];
      panel.innerHTML = `
        <div class="loop-header">
          <div><h2 data-heading></h2><p class="muted" data-prompt></p></div>
          <a class="button" data-back-link hidden></a>
        </div>
        <div class="loop-controls transport-bar">
          <button type="button" class="button accent" data-play>Play</button>
          <button type="button" class="button" data-stop disabled>Stop</button>
          <label>BPM <input type="number" min="8" max="500" step="any" data-tempo></label>
          <button type="button" class="button" data-half aria-pressed="false" title="Practice at half speed">0.5×</button>
          <button type="button" class="button" data-click aria-pressed="false" title="Toggle quarter-note metronome click">Click</button>
          <button type="button" class="button" data-a>Load A</button>
          <button type="button" class="button" data-b>Load B</button>
        </div>
        <div class="loop-controls secondary-bar">
          <label>Sound kit <select data-sound-kit></select></label>
          <label>Swing <input type="range" min="50" max="75" step="1" value="50" data-swing> <span class="muted mono" data-swing-value>50% (straight)</span></label>
          <label>Ghost chance <input type="range" min="15" max="100" step="5" value="100" data-chance> <span class="muted mono" data-chance-value>100%</span></label>
          <button type="button" class="button" data-hide-grid aria-pressed="false" title="Listen by ear without seeing the step grid">Hide grid</button>
          <button type="button" class="button" data-restore>Reset</button>
        </div>
        <details class="euclid-tools"><summary>Euclidean &amp; rotate tools</summary>
          <div class="loop-controls">
            <label>Voice <select data-euclid-track></select></label>
            <label>Pulses (k) <input type="number" min="0" max="32" value="5" data-euclid-k></label>
            <label>Rotate <input type="number" min="0" max="31" value="0" data-euclid-r></label>
            <button type="button" class="button" data-euclid-apply>Fill E(k, n)</button>
            <button type="button" class="button" data-euclid-rotate>Rotate +1</button>
          </div>
        </details>
        <div class="status-strip">
          <span class="muted" data-group></span>
          <span class="muted hit-legend"><span class="swatch" data-hit="3"></span> Normal · <span class="swatch" data-hit="1"></span> Ghost · <span class="swatch" data-hit="2"></span> Accent</span>
          <span role="status" class="mono status-msg" data-loop-message></span>
        </div>
        <div class="editable-grid"></div>`;
      const player = {
        panel, halfSpeed: false, clickOn: false,
        heading: panel.querySelector("[data-heading]"), prompt: panel.querySelector("[data-prompt]"),
        backLink: panel.querySelector("[data-back-link]"),
        group: panel.querySelector("[data-group]"), grid: panel.querySelector(".editable-grid"),
        status: panel.querySelector("[data-loop-message]"),
        tempo: panel.querySelector("[data-tempo]"), stop: panel.querySelector("[data-stop]"),
        half: panel.querySelector("[data-half]"), click: panel.querySelector("[data-click]"),
        hideGrid: panel.querySelector("[data-hide-grid]"),
        swing: panel.querySelector("[data-swing]"), swingValue: panel.querySelector("[data-swing-value]"),
        chance: panel.querySelector("[data-chance]"), chanceValue: panel.querySelector("[data-chance-value]"),
        euclidTrack: panel.querySelector("[data-euclid-track]"),
        euclidK: panel.querySelector("[data-euclid-k]"),
        euclidR: panel.querySelector("[data-euclid-r]"),
        a: panel.querySelector("[data-a]"), b: panel.querySelector("[data-b]"),
        kit: panel.querySelector("[data-sound-kit]"),
      };
      mounted.set(panel, player);
      player.kit.append(new Option("BeatForge synth", ""), ...samples.packs.map(pack => new Option(pack.name, pack.id)));
      if (samples.packs.length === 0) player.kit.closest("label").hidden = true;
      player.kit.addEventListener("change", () => {
        if (playing?.player === player || loading === player) {
          stop();
          play(player);
        }
      });
      load(player, preset || (fallbackPattern ? fromBeatForge(fallbackPattern) : blank()));
      panel.querySelector("[data-play]").addEventListener("click", () => play(player));
      player.stop.addEventListener("click", stop);
      player.half.addEventListener("click", () => {
        player.halfSpeed = !player.halfSpeed;
        player.half.setAttribute("aria-pressed", String(player.halfSpeed));
        applyLiveTempo(player);
        updateMix(player);
      });
      player.click.addEventListener("click", () => {
        player.clickOn = !player.clickOn;
        player.click.setAttribute("aria-pressed", String(player.clickOn));
      });
      player.hideGrid.addEventListener("click", () => {
        const hide = !player.grid.hidden;
        player.grid.hidden = hide;
        player.hideGrid.setAttribute("aria-pressed", String(hide));
        player.hideGrid.textContent = hide ? "Show grid" : "Hide grid";
      });
      panel.querySelector("[data-euclid-apply]").addEventListener("click", () => {
        const idx = Number(player.euclidTrack.value);
        const track = player.model.tracks[idx];
        if (!track) return;
        const k = Number(player.euclidK.value) || 0;
        const r = Number(player.euclidR.value) || 0;
        track.hits = euclidean(k, track.hits.length, r);
        player.rows[idx].cells.forEach((button, step) => updateCell(button, track, step));
      });
      panel.querySelector("[data-euclid-rotate]").addEventListener("click", () => {
        const idx = Number(player.euclidTrack.value);
        const track = player.model.tracks[idx];
        if (!track) return;
        const n = track.hits.length;
        track.hits = track.hits.map((_, i) => track.hits[(i - 1 + n) % n]);
        player.rows[idx].cells.forEach((button, step) => updateCell(button, track, step));
      });
      const disclosure = panel.closest("details");
      disclosure?.addEventListener("toggle", () => {
        if (!disclosure.open && (playing?.player === player || loading === player)) stop();
      });
      player.tempo.addEventListener("change", () => applyLiveTempo(player));
      player.swing.addEventListener("input", () => {
        player.model.swing = Number(player.swing.value) / 100;
        syncSwingUI(player);
      });
      player.chance.addEventListener("input", () => {
        player.model.ghostChance = Number(player.chance.value) / 100;
        syncChanceUI(player);
      });
      player.a.addEventListener("click", () => selectTake(player, "A"));
      player.b.addEventListener("click", () => selectTake(player, "B"));
      panel.querySelector("[data-restore]").addEventListener("click", () => {
        stop();
        player.tempo.value = player.preset.tempo;
        player.model.tempo = player.preset.tempo;
        player.model.swing = player.preset.swing ?? 0.5;
        player.model.ghostChance = player.preset.ghostChance ?? 1;
        syncSwingUI(player);
        syncChanceUI(player);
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
    const player = mounted.get(panel);
    activePlayer = player;
    if (query) {
      const params = new URLSearchParams(query);
      const patternId = params.get("pattern");
      if (patternId && player.selectPattern) player.selectPattern(patternId);
      const from = params.get("from");
      if (from && /^lesson-\d+$/.test(from)) {
        player.backLink.href = `#${from}`;
        player.backLink.textContent = `← Back to Lesson ${Number(from.split("-")[1])}`;
        player.backLink.hidden = false;
      } else {
        player.backLink.hidden = true;
      }
    } else if (player.backLink) {
      player.backLink.hidden = true;
    }
  }

  window.addEventListener("keydown", event => {
    if (event.code !== "Space" || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = event.target?.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "SUMMARY" || tag === "A") return;
    if (!activePlayer) return;
    const disclosure = activePlayer.panel.closest("details");
    if (disclosure && !disclosure.open) return;
    event.preventDefault();
    if (playing?.player === activePlayer || loading === activePlayer) stop();
    else play(activePlayer);
  });

  window.dmDrums = { activate, stop };
})();
