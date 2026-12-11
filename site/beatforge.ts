// Built locally against the BeatForge checkout. This adapter selects the
// upstream one-shot renderers without starting the BeatForge application.
import { VOICE_MACHINES, triggerVoice } from "@beatforge/audio/machines/registry";
import { buildKitMachine, KIT_VOICE_LABELS } from "@beatforge/audio/runtime/kit-presets";

const synthKit: Record<string, string> = { acoustic: "808", realTabla: "tabla", realEast: "gamelan" };
const namedVoices: Record<string, [string, string]> = {
  R: ["snare", "rim"],
  T: ["tom", "low"],
  P: ["tom", "conga"],
  G: ["snare", "808"],
  B: ["cowbell", "727"],
  Q: ["hat", "shaker"],
};
const seedVoices = new Set(["KK", "SN", "HH", "OH", "CP"]);
const shortToSeed: Record<string, string> = { K: "KK", S: "SN", H: "HH", O: "OH", C: "CP" };
const labels: Record<string, string> = { KK: "Kick", SN: "Snare", HH: "Closed hat", OH: "Open hat", CP: "Clap" };

function voiceLabel(kit: string, voice: string) {
  return KIT_VOICE_LABELS[kit]?.[voice] || labels[voice] || voice;
}

function voiceConfig(kit: string, voice: string) {
  const mapped = shortToSeed[voice] || voice;
  if (seedVoices.has(mapped)) {
    const resolvedKit = synthKit[kit] || kit;
    // BeatForge's default 909 CP uses a quiet finger-snap preset; replace with a crisp 909-style 4-burst clap.
    if (resolvedKit === "909" && mapped === "CP") {
      const clap = VOICE_MACHINES.clap;
      return { ...clap.defaults, ...clap.presets?.["808"], decay: 240, cutoff: 1650 };
    }
    const config = buildKitMachine(resolvedKit, mapped);
    return config.archetype === "sampler" ? buildKitMachine("808", mapped) : config;
  }
  const [type, preset] = namedVoices[voice] || namedVoices.R;
  const machine = VOICE_MACHINES[type];
  return { ...machine.defaults, ...machine.presets?.[preset] };
}

Object.assign(window, { dmBeatForge: { voiceLabel, voiceConfig, trigger: triggerVoice } });
