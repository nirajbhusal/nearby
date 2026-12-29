"use client";

export const SOUND_KEY = "nearby-sound";
const SOUND_EVENT = "nearby-sound";

export type SoundName = "save" | "unsave" | "deal" | "tab" | "on";

type AudioContextCtor = typeof AudioContext;

let ctx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = (window.AudioContext || (window as Window & { webkitAudioContext?: AudioContextCtor }).webkitAudioContext) as
    | AudioContextCtor
    | undefined;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  return ctx;
}

/** iPhone Safari and installed PWAs only start audio from a user gesture. */
export function unlockSounds() {
  try {
    const audio = audioContext();
    if (audio && audio.state === "suspended") void audio.resume();
  } catch {
    /* audio unavailable */
  }
}

export function readSoundOn(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeSoundOn(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(SOUND_EVENT));
  if (on) playSound("on", { force: true });
}

export function subscribeSound(onChange: () => void) {
  window.addEventListener(SOUND_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(SOUND_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function tone(
  audio: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  peak: number,
  type: OscillatorType = "sine",
) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Soft synthesized UI sounds. Fails silently when audio is blocked. */
export function playSound(name: SoundName, opts?: { force?: boolean }) {
  if (!opts?.force && !readSoundOn()) return;
  try {
    unlockSounds();
    const audio = audioContext();
    if (!audio) return;
    const now = audio.currentTime + 0.01;
    if (name === "save" || name === "on") {
      tone(audio, 523.25, now, 0.09, 0.045);
      tone(audio, 659.25, now + 0.07, 0.12, 0.04);
      return;
    }
    if (name === "unsave") {
      tone(audio, 392.0, now, 0.1, 0.035);
      tone(audio, 329.63, now + 0.06, 0.11, 0.03);
      return;
    }
    if (name === "deal") {
      tone(audio, 587.33, now, 0.07, 0.035, "triangle");
      tone(audio, 739.99, now + 0.06, 0.07, 0.032, "triangle");
      tone(audio, 880.0, now + 0.12, 0.1, 0.03, "triangle");
      return;
    }
    tone(audio, 740.0, now, 0.045, 0.022, "triangle");
  } catch {
    /* audio unavailable */
  }
}
