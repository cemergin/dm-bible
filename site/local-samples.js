"use strict";

(() => {
  const packs = Array.isArray(window.dmPikantKits) ? window.dmPikantKits : [];
  const byId = new Map(packs.map(pack => [pack.id, pack]));
  const pending = new Map();
  const contextBuffers = new WeakMap();
  const decodedKits = new WeakMap();
  const seedRoles = { KK: "K", SN: "S", HH: "H", OH: "O", CP: "C", G: "S" };
  const roleTargetRms = {
    K: 0.24, S: 0.20, C: 0.18, T: 0.20, P: 0.18,
    R: 0.16, B: 0.15, H: 0.13, O: 0.14, Q: 0.12,
  };

  function register(id, samples) {
    const entry = pending.get(id);
    if (entry) {
      entry.registered = true;
      entry.resolve(samples);
    }
  }

  function loadPack(id) {
    if (pending.has(id)) return pending.get(id).promise;
    const pack = byId.get(id);
    if (!pack) return Promise.reject(new Error("Unknown local kit."));
    const script = document.createElement("script");
    script.src = pack.source;
    let resolve, reject;
    const promise = new Promise((yes, no) => {
      resolve = yes;
      reject = no;
    });
    pending.set(id, { promise, resolve });
    script.addEventListener("error", () => {
      pending.delete(id);
      script.remove();
      reject(new Error("The local kit file could not be opened."));
    }, { once: true });
    script.addEventListener("load", () => {
      script.remove();
      if (!pending.get(id)?.registered) {
        pending.delete(id);
        reject(new Error("The local kit file was empty."));
      }
    }, { once: true });
    document.head.append(script);
    return promise;
  }

  function audioBytes(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }

  function measureLevels(buffer) {
    let peak = 0;
    const channels = [];
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      channels.push(data);
      for (let i = 0; i < data.length; i++) {
        const abs = Math.abs(data[i]);
        if (abs > peak) peak = abs;
      }
    }
    if (peak <= 0.001) return { peak: 1, rms: 0.2 };
    const gate = peak * 0.05;
    const limit = Math.min(buffer.length, Math.max(256, Math.floor(buffer.sampleRate * 0.25)));
    let sumSq = 0;
    let activeCount = 0;
    for (let ch = 0; ch < channels.length; ch++) {
      const data = channels[ch];
      for (let i = 0; i < limit; i++) {
        const v = data[i];
        if (Math.abs(v) >= gate) {
          sumSq += v * v;
          activeCount++;
        }
      }
    }
    const rms = activeCount >= 16 ? Math.sqrt(sumSq / activeCount) : peak * 0.5;
    return { peak, rms: Math.max(0.002, rms) };
  }

  function decodeRole(context, cache, id, role, base64) {
    const key = `${id}/${role}`;
    if (cache.has(key)) return cache.get(key);
    const decoded = Promise.resolve()
      .then(() => context.decodeAudioData(audioBytes(base64)))
      .then(buffer => {
        const { peak, rms } = measureLevels(buffer);
        const target = roleTargetRms[role] || 0.17;
        const gain = Math.min(8.0, target / rms, 0.88 / peak);
        return { buffer, gain, role, rate: 1 };
      })
      .catch(() => {
        cache.delete(key);
        return null;
      });
    cache.set(key, decoded);
    return decoded;
  }

  async function ensureKitDecoded(context, id) {
    if (!contextBuffers.has(context)) contextBuffers.set(context, new Map());
    if (!decodedKits.has(context)) decodedKits.set(context, new Set());
    const cache = contextBuffers.get(context);
    const done = decodedKits.get(context);
    if (done.has(id)) return cache;
    const pack = await loadPack(id);
    if (!done.has(id)) {
      for (const [role, base64] of Object.entries(pack)) {
        if (typeof base64 === "string" && base64.length) {
          decodeRole(context, cache, id, role, base64);
        }
      }
      done.add(id);
    }
    // Release raw multi-MB Base64 payload once decode promises are queued.
    pending.delete(id);
    return cache;
  }

  async function prepare(context, id, tracks) {
    if (!byId.has(id)) return tracks.map(() => null);
    const cache = await ensureKitDecoded(context, id);
    return Promise.all(tracks.map(async track => {
      const role = seedRoles[track.id] || track.id;
      const direct = cache.get(`${id}/${role}`);
      if (direct) return direct;
      // High conga / melodic hand drum (P) falls back cleanly to pitched-up Tom (T)
      if (role === "P" && cache.has(`${id}/T`)) {
        const base = await cache.get(`${id}/T`);
        return base ? { ...base, role: "P", rate: 1.335, gain: base.gain * 0.92 } : null;
      }
      return null;
    }));
  }

  function trigger(ctx, destination, sample, when, strength, opts = null) {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = sample.buffer;
    const role = sample.role || "S";
    const bright = role === "H" || role === "O" || role === "Q";
    const unpitched = bright || role === "S" || role === "C";
    let rate = sample.rate || 1;
    if (unpitched) {
      rate *= Math.pow(2, ((Math.random() * 2 - 1) * 19) / 1200);
    }
    source.playbackRate.setValueAtTime(rate, when);
    gain.gain.setValueAtTime(Math.max(0.0001, strength * sample.gain), when);

    const toneOverride = opts?.tone;
    let filter = null;
    if (toneOverride || strength < 0.85) {
      filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.setValueAtTime(0.707, when);
      const cutoff = toneOverride
        || (bright
          ? (strength < 0.3 ? 8500 : 16500)
          : (strength < 0.3 ? 3800 : 13000));
      filter.frequency.setValueAtTime(cutoff, when);
      source.connect(filter).connect(gain).connect(destination);
    } else {
      source.connect(gain).connect(destination);
    }
    source.start(when);
    source.onended = () => {
      source.disconnect();
      filter?.disconnect();
      gain.disconnect();
    };
  }

  window.dmPikant = { packs, register, prepare, trigger };
})();
