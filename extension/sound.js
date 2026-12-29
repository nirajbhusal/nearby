/** Soft synthesized UI sounds, matching the Nearby website. */
(function (global) {
  let ctx = null;

  function audioContext() {
    const Ctor = global.AudioContext || global.webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) ctx = new Ctor();
    return ctx;
  }

  function tone(audio, frequency, start, duration, peak, type) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function play(name, enabled) {
    if (!enabled) return;
    try {
      const audio = audioContext();
      if (!audio) return;
      if (audio.state === "suspended") void audio.resume();
      const now = audio.currentTime + 0.01;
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
      tone(audio, 880.0, now, 0.038, 0.12, "triangle");
    } catch {
      /* audio unavailable */
    }
  }

  global.NearbySound = { play };
})(globalThis);
