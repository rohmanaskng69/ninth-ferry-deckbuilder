// The Ninth Ferry — synthesized sound, zero assets. A low bell for the
// ferry, paper-and-water noises for cards; starts on first user gesture.
"use strict";
const FerryAudio = (() => {
  let ctx = null;
  function ensure() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure(); if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
  }
  return {
    card: () => tone(620, 0.09, "triangle", 0.05, 880),
    hit: () => tone(160, 0.16, "sawtooth", 0.07, 70),
    block: () => tone(320, 0.12, "square", 0.04, 240),
    bell: () => { tone(392, 0.9, "sine", 0.09); tone(587, 0.7, "sine", 0.05); },
    coin: () => tone(1180, 0.12, "triangle", 0.06, 1560),
    hurt: () => tone(110, 0.25, "sawtooth", 0.09, 55),
  };
})();
