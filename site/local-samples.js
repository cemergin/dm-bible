"use strict";

(() => {
  const packs = window.dmPikantKits;
  const byId = new Map(packs.map(pack => [pack.id, pack]));
  const pending = new Map();
  const contextBuffers = new WeakMap();
  const seedRoles = { KK: "K", SN: "S", HH: "H", OH: "O", CP: "C", G: "S" };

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
        const decoded = context.decodeAudioData(audioBytes(pack[role])).catch(() => {
          cache.delete(key);
          return null;
        });
        cache.set(key, decoded);
      }
      return cache.get(key);
    }));
  }

  function trigger(ctx, destination, buffer, when, strength) {
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    gain.gain.setValueAtTime(strength * 0.8, when);
    source.connect(gain).connect(destination);
    source.start(when);
    source.onended = () => gain.disconnect();
  }

  window.dmPikant = { packs, register, prepare, trigger };
})();
