"use strict";

(() => {
  const packs = Array.isArray(window.dmPikantKits) ? window.dmPikantKits : [];
  const byId = new Map(packs.map(pack => [pack.id, pack]));
  const pending = new Map();
  const contextBuffers = new WeakMap();
  const seedRoles = { KK: "K", SN: "S", HH: "H", OH: "O", CP: "C", G: "S" };
  const roleTrims = { K: 0.92, S: 0.88, C: 0.82, T: 0.86, R: 0.78, B: 0.72, H: 0.62, O: 0.64, Q: 0.56 };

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
    return Uint8Array.from(binary, character => character.charCodeAt(0)).buffer;
  }

  function measurePeak(buffer) {
    let peak = 0;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        const abs = Math.abs(data[i]);
        if (abs > peak) peak = abs;
      }
    }
    return peak > 0.001 ? peak : 1;
  }

  async function prepare(context, id, tracks) {
    if (!byId.has(id)) return tracks.map(() => null);
    const pack = await loadPack(id);
    if (!contextBuffers.has(context)) contextBuffers.set(context, new Map());
    const cache = contextBuffers.get(context);
    return Promise.all(tracks.map(async track => {
      const role = seedRoles[track.id] || track.id;
      if (!pack[role]) return null;
      const key = `${id}/${role}`;
      if (!cache.has(key)) {
        const decoded = context.decodeAudioData(audioBytes(pack[role])).then(buffer => {
          const peak = measurePeak(buffer);
          const norm = Math.min(3.5, 0.85 / peak);
          return { buffer, gain: norm * (roleTrims[role] || 0.8) };
        }).catch(() => {
          cache.delete(key);
          return null;
        });
        cache.set(key, decoded);
      }
      return cache.get(key);
    }));
  }

  function trigger(ctx, destination, sample, when, strength) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    source.buffer = sample.buffer;
    filter.type = "lowpass";
    // Ghost hits darken naturally; accents open fully
    const cutoff = strength < 0.3 ? 3600 : strength < 0.75 ? 11500 : 20000;
    filter.frequency.setValueAtTime(cutoff, when);
    gain.gain.setValueAtTime(strength * sample.gain, when);
    source.connect(filter).connect(gain).connect(destination);
    source.start(when);
    source.onended = () => {
      filter.disconnect();
      gain.disconnect();
    };
  }

  window.dmPikant = { packs, register, prepare, trigger };
})();
