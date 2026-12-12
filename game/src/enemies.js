// The Ninth Ferry — the drowned things that stop the boat. Every enemy
// telegraphs its exact intent before the player acts; what is shown is
// exactly what resolves (intent honesty is asserted in the bot tests).
"use strict";
const FerryEnemies = (() => {
  // moves cycle in order; kind: attack | attack2 (two hits) | buff | debuff | guard
  const DEFS = {
    ink_moth:     { name: "Ink Moth",        hp: 34, hue: 265, shape: "moth",
      moves: [{ kind: "attack", n: 7, label: "Wingbeat" }, { kind: "debuff", status: "weak", n: 1, label: "Ink Cloud" }, { kind: "attack", n: 10, label: "Dive" }] },
    brine_eel:    { name: "Brine Eel",       hp: 42, hue: 160, shape: "eel",
      moves: [{ kind: "attack2", n: 4, label: "Twin Bite" }, { kind: "attack", n: 9, label: "Coil Strike" }, { kind: "guard", n: 8, label: "Slime Sheath" }] },
    candle_warden:{ name: "Candle Warden",   hp: 55, hue: 32,  shape: "warden",
      moves: [{ kind: "attack", n: 11, label: "Wax Lance" }, { kind: "buff", n: 2, label: "Trim the Wick" }, { kind: "attack", n: 14, label: "Flare" }] },
    toll_keeper:  { name: "Toll Keeper",     hp: 62, hue: 200, shape: "keeper",
      moves: [{ kind: "attack", n: 12, label: "Exact Change" }, { kind: "debuff", status: "vulnerable", n: 1, label: "Mark the Fare" }, { kind: "attack2", n: 6, label: "Double Toll" }] },
    paper_widow:  { name: "Paper Widow",     hp: 48, hue: 330, shape: "widow",
      moves: [{ kind: "attack", n: 8, label: "Fold & Cut" }, { kind: "attack", n: 8, label: "Fold & Cut" }, { kind: "buff", n: 3, label: "Origami Heart" }] },
    low_water:    { name: "Mother of Low Water", hp: 152, hue: 190, shape: "mother", boss: true,
      moves: [{ kind: "attack", n: 13, label: "Undertow" }, { kind: "debuff", status: "weak", n: 1, label: "Salt in the Eyes" },
              { kind: "attack2", n: 7, label: "Two Shores" }, { kind: "buff", n: 2, label: "The Tide Remembers" }, { kind: "attack", n: 18, label: "The Ninth Wave" }] },
  };
  const NORMAL = ["ink_moth", "brine_eel", "paper_widow", "candle_warden"];
  const ELITE = ["toll_keeper", "candle_warden"];
  function encounterFor(kind, floor, rng) {
    if (kind === "boss") return ["low_water"];
    if (kind === "elite") return [ELITE[Math.floor(rng() * ELITE.length)], NORMAL[Math.floor(rng() * 2)]];
    const count = floor < 2 ? 1 : (rng() < 0.55 ? 2 : 1);
    const out = [];
    for (let i = 0; i < count; i++) out.push(NORMAL[Math.floor(rng() * NORMAL.length)]);
    return out;
  }
  function spawn(defId, floor) {
    const d = DEFS[defId];
    const scale = d.boss ? 1 : 1 + Math.max(0, floor - 1) * 0.13; // later rooms bite harder
    return { defId, name: d.name, shape: d.shape, hue: d.hue, boss: !!d.boss,
             hp: Math.round(d.hp * scale), maxHp: Math.round(d.hp * scale),
             block: 0, strength: 0, poison: 0, vulnerable: 0, weak: 0,
             moveIndex: 0, moves: d.moves, intent: null, flash: 0 };
  }
  // The intent shown to the player: exact numbers, strength and weak folded in.
  function computeIntent(e) {
    const m = e.moves[e.moveIndex % e.moves.length];
    let n = m.n;
    if (m.kind === "attack" || m.kind === "attack2") {
      n = m.n + e.strength;
      if (e.weak > 0) n = Math.floor(n * 0.75);
    }
    return { ...m, shown: n };
  }
  return { DEFS, encounterFor, spawn, computeIntent };
})();
