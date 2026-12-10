// Built locally against the BeatForge checkout. This adapter selects the
// upstream one-shot renderers without starting the BeatForge application.
import { VOICE_MACHINES, triggerVoice } from "@beatforge/audio/machines/registry";
import { buildKitMachine, KIT_VOICE_LABELS } from "@beatforge/audio/runtime/kit-presets";

const synthKit = { acoustic: "808", realTabla: "tabla", realEast: "gamelan" };
const namedVoices = {
  K: ["kick", "909"],
  S: ["snare", "909"],
  H: ["hat", "909closed"],
  O: ["hat", "909open"],
  C: ["clap", "909"],
  R: ["snare", "rim"],
  T: ["tom", "low"],
  G: ["snare", "808"],
  B: ["cowbell", "808"],
  Q: ["hat", "shaker"],
};
const seedVoices = new Set(["KK", "SN", "HH", "OH", "CP"]);
const shortToSeed: Record<string, string> = { K: "KK", S: "SN", H: "HH", O: "OH", C: "CP" };
const labels = { KK: "Kick", SN: "Snare", HH: "Closed hat", OH: "Open hat", CP: "Clap" };

function voiceLabel(kit: string, voice: string) {
  return KIT_VOICE_LABELS[kit]?.[voice] || labels[voice] || voice;
}

function voiceConfig(kit: string, voice: string) {
  const mapped = shortToSeed[voice] || voice;
  if (seedVoices.has(mapped)) {
    const config = buildKitMachine(synthKit[kit] || kit, mapped);
    return config.archetype === "sampler" ? buildKitMachine("808", mapped) : config;
  }
  const [type, preset] = namedVoices[voice] || namedVoices.R;
  const machine = VOICE_MACHINES[type];
  return { ...machine.defaults, ...machine.presets?.[preset] };
}

Object.assign(window, { dmBeatForge: { voiceLabel, voiceConfig, trigger: triggerVoice } });
