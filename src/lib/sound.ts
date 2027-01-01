"use client";

export const SOUND_KEY = "nearby-sound";
const SOUND_EVENT = "nearby-sound";

export type SoundName = "save" | "unsave" | "deal" | "tab" | "tap" | "sheet" | "tick" | "cheer" | "on";

type AudioContextCtor = typeof AudioContext;
type AudioSessionLike = { type: string };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let unlocked = false;
let installed = false;
let lastTap = 0;
let lastTick = 0;
let lastPointer = 0;
let userScrollUntil = 0;
const lastScroll = new WeakMap<EventTarget, number>();

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = (window.AudioContext || (window as Window & { webkitAudioContext?: AudioContextCtor }).webkitAudioContext) as
    | AudioContextCtor
    | undefined;
  if (!Ctor) return null;
  if (!ctx) {
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  return ctx;
}

function unlockSilent(audio: AudioContext) {
  try {
    const buffer = audio.createBuffer(1, 1, 22050);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(master ?? audio.destination);
    source.start(0);
  } catch {
    /* already unlocked or unavailable */
  }
}

/** iPhone Safari and installed PWAs only start audio from a user gesture. */
export function unlockSounds() {
  try {
    const audio = audioContext();
    if (!audio) return;
    const session = (navigator as Navigator & { audioSession?: AudioSessionLike }).audioSession;
    if (session && session.type !== "playback") {
      try {
        session.type = "playback";
      } catch {
        /* older Safari */
      }
    }
    if (audio.state === "suspended") void audio.resume();
    if (!unlocked) {
      unlockSilent(audio);
      unlocked = true;
    }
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
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(master ?? audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

function tooSoon(kind: "tap" | "tick") {
  const now = performance.now();
  if (kind === "tick") {
    if (now - lastTick < 70) return true;
    lastTick = now;
    return false;
  }
  if (now - lastTap < 45) return true;
  lastTap = now;
  return false;
}

/** Clear synthesized UI sounds. Fails silently when audio is blocked. */
export function playSound(name: SoundName, opts?: { force?: boolean }) {
  if (!opts?.force && !readSoundOn()) return;
  if ((name === "tap" || name === "tab" || name === "sheet") && tooSoon("tap")) return;
  if (name === "tick" && tooSoon("tick")) return;
  try {
    unlockSounds();
    const audio = audioContext();
    if (!audio) return;
    const start = () => {
      const now = audio.currentTime + 0.008;
      if (name === "save" || name === "on") {
        tone(audio, 523.25, now, 0.1, 0.16);
        tone(audio, 659.25, now + 0.07, 0.14, 0.14);
        return;
      }
      if (name === "unsave") {
        tone(audio, 392.0, now, 0.11, 0.13);
        tone(audio, 329.63, now + 0.07, 0.12, 0.11);
        return;
      }
      if (name === "deal") {
        tone(audio, 587.33, now, 0.08, 0.13, "triangle");
        tone(audio, 739.99, now + 0.06, 0.08, 0.12, "triangle");
        tone(audio, 880.0, now + 0.12, 0.12, 0.11, "triangle");
        return;
      }
      if (name === "tab") {
        tone(audio, 784.0, now, 0.05, 0.11, "triangle");
        tone(audio, 987.77, now + 0.04, 0.06, 0.09, "triangle");
        return;
      }
      if (name === "sheet") {
        tone(audio, 620.0, now, 0.06, 0.1, "triangle");
        tone(audio, 820.0, now + 0.045, 0.07, 0.09, "triangle");
        return;
      }
      if (name === "tick") {
        tone(audio, 1240.0, now, 0.028, 0.055, "triangle");
        return;
      }
      if (name === "cheer") {
        tone(audio, 523.25, now, 0.09, 0.12);
        tone(audio, 659.25, now + 0.08, 0.09, 0.12);
        tone(audio, 783.99, now + 0.16, 0.1, 0.11);
        tone(audio, 1046.5, now + 0.26, 0.16, 0.1);
        return;
      }
      tone(audio, 880.0, now, 0.038, 0.12, "triangle");
      tone(audio, 1320.0, now + 0.012, 0.03, 0.07, "sine");
    };
    if (audio.state === "suspended") {
      void audio.resume().then(start).catch(() => {
        /* blocked */
      });
      return;
    }
    start();
  } catch {
    /* audio unavailable */
  }
}

function interactiveTarget(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  if (target.closest("input, textarea, select, [contenteditable='true']")) return null;
  return target.closest<HTMLElement>("button, a, summary, [role='button'], .chip, .spot-open, .spot-row, .save-btn");
}

function soundFor(node: HTMLElement): SoundName | null {
  if (node.closest("[data-sound='own']")) return null;
  if (node.closest("[data-sound='tab']")) return "tab";
  if (node.closest("[data-sound='sheet']")) return "sheet";
  return "tap";
}

function markUserScroll() {
  userScrollUntil = performance.now() + 900;
}

function onScroll(event: Event) {
  if (performance.now() > userScrollUntil) return;
  const target = event.target === document ? window : event.target;
  if (!target) return;
  const pos =
    target === window
      ? window.scrollY
      : target instanceof Element
        ? target.scrollTop + target.scrollLeft
        : 0;
  const previous = lastScroll.get(target) ?? pos;
  lastScroll.set(target, pos);
  if (Math.abs(pos - previous) < 18) return;
  playSound("tick");
}

/** Unlock audio, play taps, and tick lightly while the person scrolls. */
export function installSounds() {
  if (typeof window === "undefined" || installed) return () => {};
  installed = true;

  const unlock = () => unlockSounds();
  const onPointerDown = (event: PointerEvent) => {
    lastPointer = performance.now();
    unlockSounds();
    const node = interactiveTarget(event.target);
    if (!node || node.closest("[data-swipe]")) return;
    const name = soundFor(node);
    if (name) playSound(name);
  };
  const onClick = (event: MouseEvent) => {
    if (performance.now() - lastPointer < 700) return;
    const node = interactiveTarget(event.target);
    if (!node) return;
    const name = soundFor(node);
    if (name) playSound(name);
  };
  const onKey = (event: KeyboardEvent) => {
    lastPointer = performance.now();
    unlockSounds();
    if (event.key !== "Enter" && event.key !== " ") return;
    const node = interactiveTarget(event.target);
    if (!node) return;
    const name = soundFor(node);
    if (name) playSound(name);
  };

  window.addEventListener("pointerdown", onPointerDown, true);
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("click", onClick, true);
  window.addEventListener("touchstart", unlock, { passive: true });
  window.addEventListener("wheel", markUserScroll, { passive: true });
  window.addEventListener("touchmove", markUserScroll, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true, capture: true });

  return () => {
    installed = false;
    window.removeEventListener("pointerdown", onPointerDown, true);
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("click", onClick, true);
    window.removeEventListener("touchstart", unlock);
    window.removeEventListener("wheel", markUserScroll);
    window.removeEventListener("touchmove", markUserScroll);
    window.removeEventListener("scroll", onScroll, true);
  };
}
