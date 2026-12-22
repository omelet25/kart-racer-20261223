// Synthesised sound: a small engine hum plus one-shot effects, all from
// oscillators so the game ships no audio files and makes no requests.
// Everything is created lazily on the first user gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx || muted) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return ctx;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    engine(speedRatio, drifting, racing) {
      if (!ctx || muted) return;
      const target = racing ? 0.028 + speedRatio * 0.03 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(
        55 + speedRatio * 165 + (drifting ? 26 : 0), ctx.currentTime, 0.06);
    },
    click() { tone(660, 0.07, 'triangle', 0.08); },
    count(final) { tone(final ? 880 : 440, final ? 0.34 : 0.16, 'square', 0.07); },
    pickup() { tone(740, 0.12, 'triangle', 0.1, 1180); },
    rouletteDone() { tone(980, 0.14, 'triangle', 0.1, 1320); },
    boost() { tone(300, 0.4, 'sawtooth', 0.06, 900); },
    driftTier(tier) { tone(520 + tier * 220, 0.1, 'triangle', 0.07); },
    gate() { tone(880, 0.22, 'sine', 0.1, 1560); },
    hit() { tone(180, 0.28, 'square', 0.1, 70); },
    shieldBlock() { tone(520, 0.18, 'sine', 0.1, 780); },
    launch() { tone(420, 0.2, 'triangle', 0.09, 840); },
    lap() { tone(784, 0.16, 'triangle', 0.1); setTimeout(() => tone(1046, 0.2, 'triangle', 0.1), 130); },
    finish() {
      [659, 784, 988, 1318].forEach((freq, i) =>
        setTimeout(() => tone(freq, 0.26, 'triangle', 0.11), i * 150));
    },
  };
}
