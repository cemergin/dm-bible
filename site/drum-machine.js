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
  const hitPriority = [0, 1, 3, 2]; // rest < ghost < normal < accent
  const strengths = [0, 0.22, 0.98, 0.62];
  const nextHit = [3, 2, 0, 1];
  const lookahead = 0.13;
  const openHatIds = new Set(["O", "OH"]);
  const closedHatIds = new Set(["H", "HH"]);
  const hatChokeIds = new Set(["H", "HH", "O", "OH"]);
  const lowChokeIds = new Set(["K", "KK", "T"]);
  const brightHumanizeIds = new Set(["H", "HH", "O", "OH", "Q"]);
  const midHumanizeIds = new Set(["S", "SN", "R", "G"]);
  const synthTrims = {
    kick: 0.74, tom: 0.76, cowbell: 0.78, snare: 0.92, clap: 1.05, hat: 0.95,
  };
  const basePan = {
    K: 0, KK: 0, S: 0, SN: 0, G: -0.06,
    H: 0.18, HH: 0.18, O: 0.22, OH: 0.22,
    C: -0.18, CP: -0.18, R: -0.20,
    T: -0.22, P: 0.20, B: 0.26, Q: -0.28,
  };
  const mapBeatForgeHit = value => (value === 1 ? 3 : value === 2 ? 2 : 0);

  let audio;
  let playing;
  let loading;
  let revision = 0;
  let softClipCurve;

  function getSoftClipCurve() {
    if (softClipCurve) return softClipCurve;
    const n = 2048;
    const curve = new Float32Array(n);
    const norm = Math.tanh(1.5);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(1.5 * x) / norm;
    }
    softClipCurve = curve;
    return curve;
  }

  function createMasterChain(ctx) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -6;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.12;
    const shaper = ctx.createWaveShaper();
    shaper.curve = getSoftClipCurve();
    shaper.oversample = "2x";
    comp.connect(shaper).connect(ctx.destination);
    return {
      input: comp,
      disconnect() {
        comp.disconnect();
        shaper.disconnect();
      },
    };
  }

  function resolveLanePans(tracks) {
    const hasKick = tracks.some(t => t.id === "K" || t.id === "KK");
    const hasHats = tracks.some(t => hatChokeIds.has(t.id));
    const counts = new Map();
    for (const t of tracks) counts.set(t.id, (counts.get(t.id) || 0) + 1);
    const seen = new Map();
    let centeredFirstTom = false;
    const pans = tracks.map(t => {
      if (typeof t.pan === "number") return t.pan;
      const total = counts.get(t.id) || 1;
      const idx = seen.get(t.id) || 0;
      seen.set(t.id, idx + 1);
      if (total > 1) {
        if (total === 2) return idx === 0 ? -0.24 : 0.24;
        if (total === 3) return [0, -0.32, 0.32][idx];
        return ((idx / (total - 1)) * 2 - 1) * 0.34;
      }
      if (!hasKick && t.id === "T" && !centeredFirstTom) {
        centeredFirstTom = true;
        return 0;
      }
      if (!hasHats && t.id === "Q") return 0.24;
      return basePan[t.id] ?? 0;
    });
    const nonZeroIdx = [];
    for (let i = 0; i < pans.length; i++) {
      if (typeof tracks[i].pan !== "number" && Math.abs(pans[i]) > 0.05) nonZeroIdx.push(i);
    }
    if (nonZeroIdx.length >= 2) {
      const signs = new Set(nonZeroIdx.map(i => Math.sign(pans[i])));
      if (signs.size === 1) {
        for (let k = 1; k < nonZeroIdx.length; k += 2) {
          pans[nonZeroIdx[k]] = -pans[nonZeroIdx[k]];
        }
      }
    }
    return pans;
  }

  function isSwingSupported(model) {
    return !(Array.isArray(model.group) && model.group.some(g => g % 2 !== 0));
  }

  function clickGrid(model) {
    const group = Array.isArray(model.group) && model.group.reduce((a, b) => a + b, 0) === model.mainSteps
      ? model.group : null;
    if (model.mainSteps === model.duration) {
      const starts = new Set([0]);
      if (group) {
        let c = 0;
        for (const g of group) {
          starts.add(c);
          c += g;
        }
      }
      return Array.from({ length: model.mainSteps }, (_, s) => ({
        pos: s / model.mainSteps,
        level: s === 0 ? 2 : starts.has(s) ? 1 : 0,
      }));
    }
    if (group && group.length > 1) {
      const minSize = Math.min(...group);
      const hasLong = Math.max(...group) > minSize;
      const points = [];
      let cursor = 0;
      for (const size of group) {
        const level = cursor === 0 ? 2 : (hasLong && size > minSize ? 1 : 0);
        points.push({ pos: cursor / model.mainSteps, level });
        cursor += size;
      }
      return points;
    }
    const count = Math.max(1, Math.round(model.duration));
    return Array.from({ length: count }, (_, i) => ({ pos: i / count, level: i === 0 ? 2 : 0 }));
  }

  function timeForCycle(session, cycle) {
    return session.cycleAnchorTime + (cycle - session.cycleAnchor) * session.secondsPerCycle;
  }

  function cycleAtTime(session, t) {
    const clk = session.prevClock && t < session.cycleAnchorTime ? session.prevClock : session;
    return clk.cycleAnchor + (t - clk.cycleAnchorTime) / clk.secondsPerCycle;
  }

  function stop(immediate = false) {
    revision++;
    if (loading) {
      loading.stop.disabled = true;
      loading.playBtn.setAttribute("aria-pressed", "false");
      loading.status.textContent = "";
      loading = undefined;
    }
    if (!playing) return;
    const { timer, lanes, output, master, chain, player, chokeNodes, chokeTimers } = playing;
    clearInterval(timer);
    for (const id of chokeTimers) clearTimeout(id);
    chokeTimers.clear();
    const teardown = () => {
      for (const node of chokeNodes) node.disconnect();
      chokeNodes.clear();
      for (const lane of lanes) {
        lane.output.disconnect();
        lane.toneFilter?.disconnect();
        lane.pan?.disconnect();
      }
      output.disconnect();
      master.disconnect();
      chain.disconnect();
    };
    if (!immediate && audio && audio.state === "running") {
      const now = audio.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(0.0001, now + 0.012);
      master.gain.setValueAtTime(0, now + 0.013);
      window.setTimeout(teardown, 28);
    } else {
      teardown();
    }
    player.grid.querySelectorAll("[data-playing]").forEach(cell => cell.removeAttribute("data-playing"));
    player.stop.disabled = true;
    player.playBtn.setAttribute("aria-pressed", "false");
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
      swingGrid: pattern.swingGrid || 16,
      groove: pattern.grooveOffsets,
      label: `${pattern.name} · ${pattern.timeSig}`,
      prompt: pattern.story || pattern.tradition || pattern.origin || "",
    };
  }

  function clearPlayhead(session) {
    for (const lane of session.lanes) {
      if (lane.active !== -1) {
        lane.cells[lane.active]?.removeAttribute("data-playing");
        lane.active = -1;
      }
    }
    if (session.rulerActive !== -1) {
      session.player.rulerCells[session.rulerActive]?.removeAttribute("data-playing");
      session.rulerActive = -1;
    }
  }

  function playhead(session, now) {
    const player = session.player;
    if (now < session.start) {
      clearPlayhead(session);
      return;
    }
    const c = cycleAtTime(session, now);
    if (c < 0) return;
    const cycleIdx = Math.floor(c);
    const inGap = player.gapMode && (cycleIdx % 4 === 2);
    if (session.lastCycleIdx !== cycleIdx || session.lastInGap !== inGap) {
      session.lastCycleIdx = cycleIdx;
      session.lastInGap = inGap;
      if (player.gapMode) updateMix(player);
    }
    if (inGap) {
      clearPlayhead(session);
      return;
    }
    const mainSteps = player.model.mainSteps;
    const mainRaw = Math.floor(c * mainSteps);
    const mainStep = ((mainRaw % mainSteps) + mainSteps) % mainSteps;
    if (session.rulerActive !== mainStep) {
      session.player.rulerCells[session.rulerActive]?.removeAttribute("data-playing");
      session.player.rulerCells[mainStep]?.setAttribute("data-playing", "");
      session.rulerActive = mainStep;
    }
    for (const lane of session.lanes) {
      const len = lane.track.hits.length;
      const rawStep = Math.floor(c * lane.track.subdivisions);
      const step = ((rawStep % len) + len) % len;
      if (lane.active === step) continue;
      lane.cells[lane.active]?.removeAttribute("data-playing");
      lane.cells[step]?.setAttribute("data-playing", "");
      lane.active = step;
    }
  }

  function collectLaneEvents(lane, session, now, horizon, events) {
    const { index } = lane;
    const subdivisions = lane.track.subdivisions;
    const model = session.player.model;
    const tick = session.secondsPerCycle / subdivisions;
    const stepTime = step => timeForCycle(session, step / subdivisions);
    const skipThreshold = now - Math.max(0.05, tick);
    if (stepTime(lane.next) < skipThreshold) {
      const currentCycle = cycleAtTime(session, now);
      const behind = Math.floor(currentCycle * subdivisions);
      lane.next = Math.max(lane.next, behind);
    }
    const swingAllowed = isSwingSupported(model);
    const swingAmt = swingAllowed ? (model.swing ?? 0.5) - 0.5 : 0;
    const swingIs8th = model.swingGrid === 8;
    const ghostChance = model.ghostChance ?? 1;

    while (stepTime(lane.next) < horizon) {
      const cycleIdx = Math.floor(lane.next / subdivisions);
      if (session.player.gapMode && (cycleIdx % 4 === 2)) {
        lane.next++;
        continue;
      }
      const queued = session.queued;
      const track = queued && lane.next >= queued.cycle * subdivisions ? queued.tracks[index] : lane.track;
      const step = lane.next % track.hits.length;
      const hit = track.hits[step];
      if (hit) {
        if (hit === 1 && ghostChance < 1 && Math.random() >= ghostChance) {
          lane.next++;
          continue;
        }
        const atMainRate = track.subdivisions === model.mainSteps;
        let swing = 0;
        if (atMainRate && swingAmt !== 0) {
          if (swingIs8th) swing = (step % 4 === 2) ? swingAmt * 4 : 0;
          else swing = (step % 2 === 1) ? swingAmt * 2 : 0;
        }
        const groove = atMainRate && model.groove?.length ? model.groove[step % model.groove.length] : 0;
        const offset = swing + groove + (track.offset || 0) + (track.timing?.[step] || 0);
        let vel = strengths[hit];
        let microSec = 0;
        if (hit === 1 && ghostChance < 1) {
          vel *= 1 + (Math.random() * 2 - 1) * 0.18;
          microSec = (Math.random() * 2 - 1) * 0.003;
        } else if (step !== 0 && (hit === 1 || brightHumanizeIds.has(track.id))) {
          vel *= 1 + (Math.random() * 2 - 1) * 0.05;
        } else if (step % 4 !== 0 && midHumanizeIds.has(track.id)) {
          vel *= 1 + (Math.random() * 2 - 1) * 0.03;
        }
        vel = Math.max(0.05, Math.min(1.0, vel));
        const rawWhen = stepTime(lane.next) + offset * tick + microSec;
        if (rawWhen >= now - 0.025) {
          const when = Math.max(now + 0.003, rawWhen);
          events.push({ when, lane, track, hit, vel });
        }
      }
      lane.next++;
    }
  }

  function chokeEntry(session, key, when, fadeSec) {
    const prev = session.chokeGains.get(key);
    if (!prev || prev.choked || prev.startTime > when) return;
    prev.choked = true;
    session.chokeGains.delete(key);
    prev.node.gain.setValueAtTime(1, when);
    prev.node.gain.linearRampToValueAtTime(0.0001, when + fadeSec);
    prev.node.gain.setValueAtTime(0, when + fadeSec + 0.001);
    const delayMs = Math.max(40, Math.ceil((when - audio.currentTime + fadeSec) * 1000) + 60);
    const tid = window.setTimeout(() => {
      session.chokeTimers.delete(tid);
      prev.node.disconnect();
      session.chokeNodes.delete(prev.node);
    }, delayMs);
    session.chokeTimers.add(tid);
  }

  function createChokeNode(session, key, destination, when, maxHoldMs) {
    const chokeNode = audio.createGain();
    chokeNode.connect(destination);
    const entry = { node: chokeNode, startTime: when, choked: false };
    session.chokeGains.set(key, entry);
    session.chokeNodes.add(chokeNode);
    const tid = window.setTimeout(() => {
      session.chokeTimers.delete(tid);
      if (session.chokeGains.get(key) === entry) session.chokeGains.delete(key);
      if (!entry.choked) {
        chokeNode.disconnect();
        session.chokeNodes.delete(chokeNode);
      }
    }, maxHoldMs);
    session.chokeTimers.add(tid);
    return chokeNode;
  }

  function dispatchEvents(events, session) {
    events.sort((a, b) => a.when - b.when);
    // Deduplicate same-timestamp closed+open hat collisions cleanly: stronger wins, open wins ties.
    const filtered = [];
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const isHat = hatChokeIds.has(ev.track.id) && ev.lane.audible && (ev.lane.sample || ev.lane.config.archetype === "hat");
      if (!isHat) {
        filtered.push(ev);
        continue;
      }
      let suppressed = false;
      for (let j = 0; j < events.length; j++) {
        if (i === j) continue;
        const other = events[j];
        if (Math.abs(other.when - ev.when) > 0.0005) continue;
        const otherHat = hatChokeIds.has(other.track.id) && other.lane.audible && (other.lane.sample || other.lane.config.archetype === "hat");
        if (!otherHat) continue;
        const evOpen = openHatIds.has(ev.track.id);
        const otherOpen = openHatIds.has(other.track.id);
        if (evOpen === otherOpen) continue;
        const evPrio = hitPriority[ev.hit];
        const otherPrio = hitPriority[other.hit];
        if (!evOpen && otherPrio >= evPrio) {
          suppressed = true;
          break;
        }
        if (evOpen && otherPrio > evPrio) {
          suppressed = true;
          break;
        }
      }
      if (!suppressed) filtered.push(ev);
    }

    for (const { when, lane, track, vel } of filtered) {
      let destination = lane.output;
      const isHatVoice = hatChokeIds.has(track.id) && (lane.sample || lane.config.archetype === "hat");
      if (isHatVoice && lane.audible) {
        chokeEntry(session, "hat", when, 0.007);
        if (openHatIds.has(track.id)) {
          destination = createChokeNode(session, "hat", lane.output, when, 2500);
        }
      } else if (lowChokeIds.has(track.id) && lane.audible) {
        const key = `low:${lane.index}`;
        const fade = track.id === "T" ? 0.02 : 0.012;
        chokeEntry(session, key, when, fade);
        const holdMs = Math.max(1500, Math.ceil((lane.sample?.buffer.duration || 1.2) * 1000) + 300);
        destination = createChokeNode(session, key, lane.output, when, holdMs);
      }

      if (lane.sample) {
        samples.trigger(audio, destination, lane.sample, when, vel);
      } else {
        const trim = synthTrims[lane.config.archetype] ?? 0.9;
        trigger(lane.config, { ctx: audio, destination }, when, vel * trim);
      }
    }
  }

  function scheduleClick(session, now, horizon) {
    const player = session.player;
    const grid = session.clicks;
    const len = grid.length;
    const clickTime = idx => {
      const cycle = Math.floor(idx / len);
      return timeForCycle(session, cycle + grid[idx % len].pos);
    };
    if (clickTime(session.nextClick) < now - 0.05) {
      const currentCycle = cycleAtTime(session, now);
      const baseCycle = Math.max(0, Math.floor(currentCycle));
      let idx = baseCycle * len;
      while (clickTime(idx) < now - 0.025) idx++;
      session.nextClick = Math.max(session.nextClick, idx);
    }
    if (!player.clickOn) {
      while (clickTime(session.nextClick) < now) session.nextClick++;
      return;
    }
    while (clickTime(session.nextClick) < horizon) {
      const cycle = Math.floor(session.nextClick / len);
      const entry = grid[session.nextClick % len];
      const rawWhen = timeForCycle(session, cycle + entry.pos);
      session.nextClick++;
      if (player.gapMode && (cycle % 4 === 2)) continue;
      if (rawWhen < now - 0.025) continue;
      const when = Math.max(now + 0.003, rawWhen);
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const [startHz, endHz, amp] = entry.level === 2
        ? [2200, 1500, 0.24]
        : entry.level === 1
          ? [1650, 1120, 0.18]
          : [1400, 950, 0.14];
      osc.type = "sine";
      osc.frequency.setValueAtTime(startHz, when);
      osc.frequency.exponentialRampToValueAtTime(endHz, when + 0.014);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(amp, when + 0.0006);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.018);
      osc.connect(gain).connect(session.master);
      osc.start(when);
      osc.stop(when + 0.022);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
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
      const output = audio.createGain();
      output.gain.value = 0.60 * player.masterVol;
      const master = audio.createGain();
      master.gain.value = 1;
      const chain = createMasterChain(audio);
      output.connect(master).connect(chain.input);
      const start = audio.currentTime + 0.08;
      const pans = resolveLanePans(model.tracks);
      const lanes = model.tracks.map((track, index) => {
        const channel = audio.createGain();
        let node = channel;
        let toneFilter = null;
        if (track.tone) {
          toneFilter = audio.createBiquadFilter();
          toneFilter.type = "lowpass";
          toneFilter.frequency.value = track.tone;
          toneFilter.Q.value = 0.707;
          node.connect(toneFilter);
          node = toneFilter;
        }
        const pan = typeof audio.createStereoPanner === "function" ? audio.createStereoPanner() : null;
        if (pan) {
          pan.pan.value = pans[index] ?? 0;
          node.connect(pan).connect(output);
        } else {
          node.connect(output);
        }
        return {
          index, track, output: channel, toneFilter, pan,
          config: voiceConfig(model.kit || "909", track.id), sample: buffers[index],
          tick: secondsPerCycle / track.subdivisions, next: 0, active: -1, audible: true,
          cells: player.rows[index].cells,
        };
      });
      const session = {
        player, lanes, output, master, chain, start,
        cycleAnchorTime: start, cycleAnchor: 0, secondsPerCycle, prevClock: null,
        clicks: clickGrid(model), nextClick: 0, rulerActive: -1,
        lastCycleIdx: -1, lastInGap: false,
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
        playhead(session, now);
      }
      playing = session;
      updateMix(player, true);
      session.timer = window.setInterval(tick, 25);
      player.stop.disabled = false;
      player.playBtn.setAttribute("aria-pressed", "true");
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
    const pivot = Math.max(audio.currentTime + lookahead, session.cycleAnchorTime);
    const cycleAtPivot = session.cycleAnchor + (pivot - session.cycleAnchorTime) / session.secondsPerCycle;
    session.prevClock = {
      cycleAnchorTime: session.cycleAnchorTime,
      cycleAnchor: session.cycleAnchor,
      secondsPerCycle: session.secondsPerCycle,
    };
    session.cycleAnchor = cycleAtPivot;
    session.cycleAnchorTime = pivot;
    session.secondsPerCycle = newSecondsPerCycle;
    for (const lane of session.lanes) {
      lane.tick = newSecondsPerCycle / lane.track.subdivisions;
    }
    if (session.queued && session.queued.cycle >= session.cycleAnchor) {
      session.queued.boundaryTime = timeForCycle(session, session.queued.cycle);
    }
  }

  async function audition(player, index) {
    let out;
    let pan;
    let toneFilter;
    let chain;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      audio ||= new Audio();
      if (audio.state !== "running") await audio.resume();
      const track = player.model.tracks[index];
      const session = playing?.player === player ? playing : null;
      const now = audio.currentTime + 0.005;
      if (session) {
        const lane = session.lanes[index];
        // Route directly past lane.output so muted/non-soloed lanes still audition!
        const dest = lane.toneFilter || lane.pan || session.output;
        if (lane.sample) samples.trigger(audio, dest, lane.sample, now, strengths[3]);
        else {
          const trim = synthTrims[lane.config.archetype] ?? 0.9;
          trigger(lane.config, { ctx: audio, destination: dest }, now, strengths[3] * trim);
        }
        return;
      }
      const buffers = player.kit.value
        ? await samples.prepare(audio, player.kit.value, [track]).catch(() => [null])
        : [null];
      const pans = resolveLanePans(player.model.tracks);
      out = audio.createGain();
      out.gain.value = 0.60 * player.masterVol * (player.rows[index]?.level ?? 1);
      let node = out;
      if (track.tone) {
        toneFilter = audio.createBiquadFilter();
        toneFilter.type = "lowpass";
        toneFilter.frequency.value = track.tone;
        toneFilter.Q.value = 0.707;
        node.connect(toneFilter);
        node = toneFilter;
      }
      pan = typeof audio.createStereoPanner === "function" ? audio.createStereoPanner() : null;
      chain = createMasterChain(audio);
      if (pan) {
        pan.pan.value = pans[index] ?? 0;
        node.connect(pan).connect(chain.input);
      } else {
        node.connect(chain.input);
      }
      const triggerAt = audio.currentTime + 0.005;
      if (buffers[0]) {
        samples.trigger(audio, out, buffers[0], triggerAt, strengths[3]);
      } else {
        const cfg = voiceConfig(player.model.kit || "909", track.id);
        const trim = synthTrims[cfg.archetype] ?? 0.9;
        trigger(cfg, { ctx: audio, destination: out }, triggerAt, strengths[3] * trim);
      }
      const holdMs = Math.max(2000, Math.ceil((buffers[0]?.buffer.duration || 0) * 1000) + 300);
      window.setTimeout(() => {
        out?.disconnect();
        toneFilter?.disconnect();
        pan?.disconnect();
        chain?.disconnect();
      }, holdMs);
    } catch {
      out?.disconnect();
      toneFilter?.disconnect();
      pan?.disconnect();
      chain?.disconnect();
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
    const shift = (track.timing?.[index] || 0) + (track.offset || 0);
    if (hit && Math.abs(shift) >= 0.02) {
      button.dataset.timing = shift < 0 ? "early" : "late";
    } else {
      button.removeAttribute("data-timing");
    }
    const shiftText = hit && Math.abs(shift) >= 0.02
      ? `, ${shift < 0 ? "early" : "late"} ${Math.round(Math.abs(shift) * 100)}%`
      : "";
    button.setAttribute("aria-label", `${track.label}, step ${index + 1}: ${hitNames[hit]}${shiftText}`);
    button.title = `Step ${index + 1}: ${hitNames[hit]}${shiftText}`;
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
      lane.audible = active;
      const gainVal = active ? row.level : 0;
      if (initial) lane.output.gain.value = gainVal;
      else lane.output.gain.setTargetAtTime(gainVal, audio.currentTime, 0.004);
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
    if (player.gapMode && session.lastCycleIdx >= 0) {
      const cyclePos = (session.lastCycleIdx % 4) + 1;
      message += cyclePos === 3 ? " · Cycle 3/4 GAP (hold pulse)" : ` · Cycle ${cyclePos}/4`;
    }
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

  function formatGroupSummary(group, mainSteps) {
    if (!Array.isArray(group) || !group.length) return "";
    const allEqual = group.every(g => g === group[0]);
    if (allEqual && group.length > 4) {
      return `Groups: ${group.length} × ${group[0]} (${mainSteps} steps)`;
    }
    return `Groups: ${group.join(" + ")}`;
  }

  function renderGrid(player) {
    const model = player.model;
    player.grid.replaceChildren();
    player.rulerCells = [];
    const finestSubdivision = Math.max(model.mainSteps, ...model.tracks.map(track => track.subdivisions));
    const isPolymetric = model.tracks.some(
      track => track.subdivisions !== model.mainSteps || track.hits.length !== model.mainSteps,
    );
    player.grid.classList.toggle("is-polymetric", isPolymetric);
    const hasMnemonics = Boolean(model.mnemonics?.length);
    const baseStepPx = finestSubdivision >= 24 ? 29 : (hasMnemonics && finestSubdivision <= 16 ? 38 : 34);

    const splits = new Set();
    let cursor = 0;
    for (const count of model.group || []) {
      splits.add(cursor);
      cursor += count;
    }
    const barSize = !isPolymetric && model.mainSteps >= 32 && model.mainSteps % 16 === 0 ? 16 : 0;

    // Shared beat/bar ruler row
    const rulerRow = document.createElement("div");
    rulerRow.className = "drum-lane drum-ruler";
    const rulerHead = document.createElement("div");
    rulerHead.className = "drum-channel";
    rulerHead.innerHTML = '<span class="muted mono">Beat</span>';
    const rulerSteps = document.createElement("div");
    rulerSteps.className = "drum-steps";
    rulerSteps.style.setProperty("--step-width", `${baseStepPx * finestSubdivision / model.mainSteps}px`);
    let groupCounter = 0;
    for (let s = 0; s < model.mainSteps; s++) {
      const cell = document.createElement("span");
      const isBar = barSize && s > 0 && s % barSize === 0;
      const isSplit = splits.has(s);
      cell.className = "ruler-cell"
        + (!isPolymetric && isSplit && s > 0 ? " group-start" : "")
        + (isBar ? " bar-start" : "");
      if (isSplit) {
        groupCounter++;
        if (barSize) {
          const barNum = Math.floor(s / barSize) + 1;
          const beatInBar = ((groupCounter - 1) % 4) + 1;
          cell.textContent = beatInBar === 1 ? `${barNum}.1` : String(beatInBar);
        } else {
          cell.textContent = String(groupCounter);
        }
      } else {
        cell.textContent = "·";
      }
      rulerSteps.append(cell);
      player.rulerCells.push(cell);
    }
    rulerRow.append(rulerHead, rulerSteps);
    player.grid.append(rulerRow);

    // Bar-jump pills for long grids (>= 32 steps)
    player.barJumps.replaceChildren();
    if (barSize && model.mainSteps >= 32) {
      const bars = Math.floor(model.mainSteps / barSize);
      for (let b = 0; b < bars; b++) {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "button bar-jump";
        pill.textContent = `Bar ${b + 1}`;
        pill.addEventListener("click", () => {
          const targetCell = player.rulerCells[b * barSize];
          if (targetCell) {
            player.grid.scrollTo({
              left: Math.max(0, targetCell.offsetLeft - 160),
              behavior: "smooth",
            });
          }
        });
        player.barJumps.append(pill);
      }
      player.barJumps.hidden = false;
    } else {
      player.barJumps.hidden = true;
    }

    if (hasMnemonics) {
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
        const isBar = barSize && idx > 0 && idx % barSize === 0;
        cell.className = "mnemonic-cell"
          + (!isPolymetric && splits.has(idx) && idx > 0 ? " group-start" : "")
          + (isBar ? " bar-start" : "");
        cell.textContent = syl || "·";
        mSteps.append(cell);
      });
      mRow.append(mHead, mSteps);
      player.grid.append(mRow);
    }

    player.rows = model.tracks.map((track, index) => {
      const row = document.createElement("div");
      row.className = "drum-lane";
      row.setAttribute("role", "row");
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
      const vol = document.createElement("input");
      vol.type = "range";
      vol.className = "lane-vol";
      vol.min = "0";
      vol.max = "125";
      vol.step = "5";
      vol.value = "100";
      vol.setAttribute("aria-label", `${track.label} level`);
      vol.title = `${track.label} level (100%)`;
      const channel = {
        element: row, mute, solo, vol, badge, muted: false, soloed: false, level: 1, cells: [],
      };
      mute.addEventListener("click", () => {
        channel.muted = !channel.muted;
        updateMix(player);
      });
      solo.addEventListener("click", () => {
        channel.soloed = !channel.soloed;
        updateMix(player);
      });
      vol.addEventListener("input", () => {
        channel.level = Number(vol.value) / 100;
        vol.title = `${track.label} level (${vol.value}%)`;
        updateMix(player);
      });
      header.append(label, badge, mute, solo, vol);
      row.append(header);
      const steps = document.createElement("div");
      steps.className = "drum-steps";
      steps.style.setProperty("--step-width", `${baseStepPx * finestSubdivision / track.subdivisions}px`);
      const steadyGrid = track.subdivisions === model.mainSteps;
      let groupIdx = 0;
      for (let step = 0; step < track.hits.length; step++) {
        if (steadyGrid && splits.has(step) && step > 0) groupIdx++;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "drum-step";
        button.setAttribute("role", "gridcell");
        button.tabIndex = (index === 0 && step === 0) ? 0 : -1;
        button.dataset.track = index;
        button.dataset.step = step;
        if (steadyGrid && splits.has(step)) button.classList.add("group-start");
        if (barSize && steadyGrid && step > 0 && step % barSize === 0) button.classList.add("bar-start");
        if (groupIdx % 2 === 1) button.classList.add("alt-beat");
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
    if (take === "B" && preset.variation) {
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
    if (typeof player.preset.variationSwing === "number") {
      player.model.swing = take === "B" ? player.preset.variationSwing : (player.preset.swing ?? 0.5);
      syncSwingUI(player);
    }
    syncChanceUI(player);
    showTake(player, take);
  }

  function selectTake(player, take) {
    if (take === player.take || !player.preset.variation) return;
    const session = playing?.player === player ? playing : null;
    if (!session) {
      applyTake(player, take);
      return;
    }
    const currentCycle = cycleAtTime(session, audio.currentTime);
    const maxNextCycle = Math.max(...session.lanes.map(lane => lane.next / lane.track.subdivisions));
    const cycle = Math.max(1, Math.ceil(Math.max(currentCycle, maxNextCycle)));
    const boundaryTime = timeForCycle(session, cycle);
    session.queued = { take, cycle, boundaryTime, tracks: tracksForTake(player.preset, take) };
    player.a.disabled = player.b.disabled = true;
    updateMix(player);
  }

  function syncSwingUI(player) {
    const allowed = isSwingSupported(player.model);
    const swing = Math.round((player.model.swing ?? 0.5) * 100);
    player.swing.disabled = !allowed;
    player.swing.value = String(allowed ? swing : 50);
    player.swingValue.textContent = allowed ? `${swing}%` : "off";
    player.swing.title = allowed
      ? (player.model.swingGrid === 8 ? "8th-note swing (50% = straight)" : "16th-note swing (50% = straight)")
      : "Swing disabled on odd/triplet meters to keep group starts locked";
  }

  function syncChanceUI(player) {
    const hasGhosts = player.model.tracks.some(track => track.hits.includes(1));
    const chance = Math.round((player.model.ghostChance ?? 1) * 100);
    player.chance.disabled = !hasGhosts;
    player.chance.value = String(chance);
    player.chanceValue.textContent = hasGhosts ? `${chance}%` : "—";
    player.chance.title = hasGhosts
      ? "Probability that ghost hits (1) trigger each pass"
      : "No ghost hits in this loop — Alt+click or cycle a pad to add ghosts";
  }

  function syncEuclidBounds(player) {
    const idx = Number(player.euclidTrack.value) || 0;
    const track = player.model.tracks[idx];
    if (!track) return;
    const n = track.hits.length;
    player.euclidK.max = String(n);
    player.euclidR.max = String(Math.max(0, n - 1));
    if (Number(player.euclidK.value) > n) player.euclidK.value = String(n);
    if (Number(player.euclidR.value) >= n) player.euclidR.value = "0";
  }

  function setBlind(player, blind) {
    player.blind = Boolean(blind);
    player.panel.toggleAttribute("data-blind", player.blind);
    player.hideGrid.setAttribute("aria-pressed", String(player.blind));
    player.hideGrid.textContent = player.blind ? "Show grid" : "Hide grid";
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
    player.group.textContent = formatGroupSummary(player.model.group, player.model.mainSteps);
    player.euclidTrack.replaceChildren(
      ...player.model.tracks.map((track, idx) => new Option(`${track.label} (${track.hits.length} steps)`, String(idx))),
    );
    syncEuclidBounds(player);
    renderGrid(player);
    setBlind(player, Boolean(preset.startBlind));
  }

  function meterCategory(timeSig = "") {
    if (timeSig === "4/4" || timeSig === "12/8" || timeSig === "6/8" || timeSig === "3/4" || timeSig === "2/4") {
      return timeSig;
    }
    return "odd";
  }

  function picker(view, player) {
    const controls = view.querySelector("[data-pattern-picker]");
    if (!controls || controls.dataset.ready) return;
    controls.dataset.ready = "true";
    const input = controls.querySelector("input");
    const meterSelect = controls.querySelector("[data-meter-filter]");
    const select = controls.querySelector("[data-pattern-select]") || controls.querySelector("select");
    const status = controls.querySelector("[data-pattern-results]");
    const loadButton = controls.querySelector("[data-load-pattern]");
    const byId = new Map(patterns.map(pattern => [pattern.id, pattern]));
    function filter() {
      const query = input.value.trim().toLowerCase();
      const meter = meterSelect?.value || "";
      const matches = patterns.filter(p => {
        if (meter && meterCategory(p.timeSig) !== meter) return false;
        const hay = `${p.id} ${p.name} ${p.origin || ""} ${p.tradition || ""} ${p.timeSig || ""}`.toLowerCase();
        return hay.includes(query);
      });
      select.replaceChildren(...matches.map(p => new Option(`${p.name} · ${p.timeSig}`, p.id)));
      status.textContent = `${matches.length} of ${patterns.length} BeatForge patterns`;
      loadButton.disabled = matches.length === 0;
    }
    filter();
    if (byId.has("karsilama")) select.value = "karsilama";
    input.addEventListener("input", filter);
    meterSelect?.addEventListener("change", filter);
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
      if (meterSelect) meterSelect.value = "";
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
          <button type="button" class="button accent" data-play aria-pressed="false">Play</button>
          <button type="button" class="button" data-stop disabled>Stop</button>
          <label>BPM <input type="number" min="8" max="500" step="any" data-tempo></label>
          <button type="button" class="button" data-half aria-pressed="false" title="Practice at half speed">0.5×</button>
          <button type="button" class="button" data-click aria-pressed="false" title="Toggle group-locked metronome click">Click</button>
          <button type="button" class="button" data-gap aria-pressed="false" title="Mute every 3rd cycle to test internal pulse (devir)">Gap 3/4</button>
          <button type="button" class="button" data-a>Load A</button>
          <button type="button" class="button" data-b>Load B</button>
        </div>
        <div class="loop-controls secondary-bar">
          <label>Sound kit <select data-sound-kit></select></label>
          <label>Swing <input type="range" min="50" max="75" step="1" value="50" data-swing> <span class="muted mono slider-val" data-swing-value>50%</span></label>
          <label>Ghost chance <input type="range" min="0" max="100" step="5" value="100" data-chance> <span class="muted mono slider-val" data-chance-value>100%</span></label>
          <label>Master <input type="range" min="0" max="125" step="5" value="100" data-master-vol> <span class="muted mono slider-val" data-master-value>100%</span></label>
          <button type="button" class="button" data-hide-grid aria-pressed="false" title="Listen by ear without seeing the step grid (Mute/Solo/Audition stay active)">Hide grid</button>
          <button type="button" class="button" data-restore>Reset</button>
        </div>
        <details class="euclid-tools"><summary>Euclidean &amp; rotate tools</summary>
          <div class="loop-controls">
            <label>Voice <select data-euclid-track></select></label>
            <label>Pulses (k) <input type="number" min="0" max="64" value="5" data-euclid-k></label>
            <label>Rotate <input type="number" min="0" max="63" value="0" data-euclid-r></label>
            <button type="button" class="button" data-euclid-apply>Fill E(k, n)</button>
            <button type="button" class="button" data-euclid-rotate>Rotate +1</button>
          </div>
        </details>
        <div class="status-strip">
          <span class="muted" data-group></span>
          <span class="bar-jumps" data-bar-jumps hidden></span>
          <span class="muted hit-legend"><span class="swatch" data-hit="3"></span> Normal · <span class="swatch" data-hit="1"></span> Ghost · <span class="swatch" data-hit="2"></span> Accent</span>
          <span role="status" class="mono status-msg" data-loop-message></span>
        </div>
        <div class="editable-grid" role="grid" aria-label="Step sequencer grid"></div>`;
      const player = {
        panel, halfSpeed: false, clickOn: false, gapMode: false, blind: false, masterVol: 1,
        rulerCells: [],
        heading: panel.querySelector("[data-heading]"), prompt: panel.querySelector("[data-prompt]"),
        backLink: panel.querySelector("[data-back-link]"),
        group: panel.querySelector("[data-group]"), barJumps: panel.querySelector("[data-bar-jumps]"),
        grid: panel.querySelector(".editable-grid"),
        status: panel.querySelector("[data-loop-message]"),
        tempo: panel.querySelector("[data-tempo]"),
        playBtn: panel.querySelector("[data-play]"), stop: panel.querySelector("[data-stop]"),
        half: panel.querySelector("[data-half]"), click: panel.querySelector("[data-click]"),
        gap: panel.querySelector("[data-gap]"),
        hideGrid: panel.querySelector("[data-hide-grid]"),
        swing: panel.querySelector("[data-swing]"), swingValue: panel.querySelector("[data-swing-value]"),
        chance: panel.querySelector("[data-chance]"), chanceValue: panel.querySelector("[data-chance-value]"),
        masterSlider: panel.querySelector("[data-master-vol]"), masterValue: panel.querySelector("[data-master-value]"),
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
          const pendingTake = playing?.queued?.take;
          if (pendingTake) applyTake(player, pendingTake);
          stop();
          play(player);
        }
      });
      load(player, preset || (fallbackPattern ? fromBeatForge(fallbackPattern) : blank()));
      player.playBtn.addEventListener("click", () => play(player));
      player.stop.addEventListener("click", () => stop());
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
      player.gap.addEventListener("click", () => {
        player.gapMode = !player.gapMode;
        player.gap.setAttribute("aria-pressed", String(player.gapMode));
        updateMix(player);
      });
      player.hideGrid.addEventListener("click", () => setBlind(player, !player.blind));
      player.euclidTrack.addEventListener("change", () => syncEuclidBounds(player));
      panel.querySelector("[data-euclid-apply]").addEventListener("click", () => {
        const idx = Number(player.euclidTrack.value);
        const track = player.model.tracks[idx];
        if (!track) return;
        const k = Number(player.euclidK.value) || 0;
        const r = Number(player.euclidR.value) || 0;
        track.hits = euclidean(k, track.hits.length, r);
        player.rows[idx].cells.forEach((button, step) => updateCell(button, track, step));
        syncChanceUI(player);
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
      player.tempo.addEventListener("keydown", event => {
        if (event.key === "Enter") {
          event.preventDefault();
          applyLiveTempo(player);
        }
      });
      player.swing.addEventListener("input", () => {
        player.model.swing = Number(player.swing.value) / 100;
        syncSwingUI(player);
      });
      player.chance.addEventListener("input", () => {
        player.model.ghostChance = Number(player.chance.value) / 100;
        syncChanceUI(player);
      });
      player.masterSlider.addEventListener("input", () => {
        player.masterVol = Number(player.masterSlider.value) / 100;
        player.masterValue.textContent = `${player.masterSlider.value}%`;
        if (playing?.player === player && audio) {
          playing.output.gain.setTargetAtTime(0.60 * player.masterVol, audio.currentTime, 0.01);
        }
      });
      player.a.addEventListener("click", () => selectTake(player, "A"));
      player.b.addEventListener("click", () => selectTake(player, "B"));
      panel.querySelector("[data-restore]").addEventListener("click", () => {
        stop();
        player.halfSpeed = false;
        player.half.setAttribute("aria-pressed", "false");
        player.clickOn = false;
        player.click.setAttribute("aria-pressed", "false");
        player.gapMode = false;
        player.gap.setAttribute("aria-pressed", "false");
        player.masterVol = 1;
        player.masterSlider.value = "100";
        player.masterValue.textContent = "100%";
        for (const row of player.rows) {
          row.muted = false;
          row.soloed = false;
          row.level = 1;
          row.vol.value = "100";
          row.vol.title = `${row.mute.getAttribute("aria-label").replace(/^Mute /, "")} level (100%)`;
        }
        player.tempo.value = player.preset.tempo;
        player.model.tempo = player.preset.tempo;
        player.model.swing = player.preset.swing ?? 0.5;
        player.model.ghostChance = player.preset.ghostChance ?? 1;
        player.euclidTrack.selectedIndex = 0;
        player.euclidK.value = "5";
        player.euclidR.value = "0";
        syncEuclidBounds(player);
        syncSwingUI(player);
        applyTake(player, "A");
        updateMix(player);
      });

      // Pointer drag-paint, Shift/Alt modifiers, right-click clear, and roving keyboard editing
      let paint = null;
      let skipNextClick = false;
      function setStepHit(button, val) {
        const tIdx = Number(button.dataset.track);
        const sIdx = Number(button.dataset.step);
        const track = player.model.tracks[tIdx];
        track.hits[sIdx] = val;
        updateCell(button, track, sIdx);
        syncChanceUI(player);
      }
      function focusStep(tIdx, sIdx) {
        const row = player.rows[tIdx];
        if (!row) return;
        const clamped = Math.max(0, Math.min(row.cells.length - 1, sIdx));
        player.grid.querySelectorAll(".drum-step[tabindex='0']").forEach(el => { el.tabIndex = -1; });
        const target = row.cells[clamped];
        target.tabIndex = 0;
        target.focus();
      }
      player.grid.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        const button = event.target.closest(".drum-step");
        if (!button) return;
        const tIdx = Number(button.dataset.track);
        const sIdx = Number(button.dataset.step);
        const cur = player.model.tracks[tIdx].hits[sIdx];
        let val;
        if (event.altKey) val = cur === 1 ? 0 : 1;
        else if (event.shiftKey) val = cur ? 0 : 3;
        else val = nextHit[cur];
        setStepHit(button, val);
        player.grid.querySelectorAll(".drum-step[tabindex='0']").forEach(el => { el.tabIndex = -1; });
        button.tabIndex = 0;
        paint = { trackIdx: tIdx, value: val };
        skipNextClick = true;
      });
      player.grid.addEventListener("pointerover", event => {
        if (!paint) return;
        const button = event.target.closest(".drum-step");
        if (!button || Number(button.dataset.track) !== paint.trackIdx) return;
        setStepHit(button, paint.value);
      });
      window.addEventListener("pointerup", () => {
        paint = null;
        window.requestAnimationFrame(() => { skipNextClick = false; });
      });
      window.addEventListener("pointercancel", () => {
        paint = null;
        skipNextClick = false;
      });
      player.grid.addEventListener("contextmenu", event => {
        const button = event.target.closest(".drum-step");
        if (!button) return;
        event.preventDefault();
        setStepHit(button, 0);
      });
      player.grid.addEventListener("click", event => {
        if (event.detail !== 0 && skipNextClick) {
          skipNextClick = false;
          return;
        }
        const button = event.target.closest(".drum-step");
        if (!button) return;
        const cur = player.model.tracks[Number(button.dataset.track)].hits[Number(button.dataset.step)];
        setStepHit(button, nextHit[cur]);
      });
      player.grid.addEventListener("keydown", event => {
        const button = event.target.closest(".drum-step");
        if (!button) return;
        const tIdx = Number(button.dataset.track);
        const sIdx = Number(button.dataset.step);
        const len = player.rows[tIdx].cells.length;
        if (event.key === "ArrowRight") { event.preventDefault(); focusStep(tIdx, (sIdx + 1) % len); }
        else if (event.key === "ArrowLeft") { event.preventDefault(); focusStep(tIdx, (sIdx - 1 + len) % len); }
        else if (event.key === "ArrowDown") {
          event.preventDefault();
          const nextRow = (tIdx + 1) % player.rows.length;
          focusStep(nextRow, Math.round(sIdx * player.rows[nextRow].cells.length / len));
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          const prevRow = (tIdx - 1 + player.rows.length) % player.rows.length;
          focusStep(prevRow, Math.round(sIdx * player.rows[prevRow].cells.length / len));
        } else if (event.key === "Home") { event.preventDefault(); focusStep(tIdx, 0); }
        else if (event.key === "End") { event.preventDefault(); focusStep(tIdx, len - 1); }
        else if (event.key === "0" || event.key === "Backspace" || event.key === "Delete") {
          event.preventDefault(); setStepHit(button, 0);
        } else if (event.key === "1") { event.preventDefault(); setStepHit(button, 1); }
        else if (event.key === "2") { event.preventDefault(); setStepHit(button, 3); }
        else if (event.key === "3") { event.preventDefault(); setStepHit(button, 2); }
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
    const target = event.target;
    const tag = target?.tagName;
    if (tag === "SELECT" || tag === "TEXTAREA" || tag === "SUMMARY" || tag === "A") return;
    if (tag === "INPUT" && target.type !== "range") return;
    if (tag === "BUTTON") {
      const isTransportOrPad = target.classList.contains("drum-step")
        || target.hasAttribute("data-play")
        || target.hasAttribute("data-stop");
      if (!isTransportOrPad) return;
    }
    if (!activePlayer) return;
    const disclosure = activePlayer.panel.closest("details");
    if (disclosure && !disclosure.open) return;
    event.preventDefault();
    if (playing?.player === activePlayer || loading === activePlayer) stop();
    else play(activePlayer);
  });

  window.dmDrums = { activate, stop };
})();
