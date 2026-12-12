// The Ninth Ferry — card catalogue. Cards are data; one interpreter in
// engine.js executes their ops, and card text is generated from the same ops
// so the printed words can never lie about the effect.
"use strict";
const FerryCards = (() => {
  // ops: dmg, block, draw, energy, poison, vulnerable, weak, strength,
  // heal, tide (move the tide gauge), all = hit every enemy.
  const DEFS = {
    oar_strike:   { name: "Oar Strike",    type: "Attack", cost: 1, rarity: "starter", art: "oar",    ops: [{ k: "dmg", n: 7 }] },
    canvas_guard: { name: "Canvas Guard",  type: "Skill",  cost: 1, rarity: "starter", art: "sail",   ops: [{ k: "block", n: 6 }] },
    lantern_arc:  { name: "Lantern Arc",   type: "Attack", cost: 2, rarity: "starter", art: "lantern",ops: [{ k: "dmg", n: 11 }, { k: "vulnerable", n: 1 }] },
    knotwork:     { name: "Knotwork",      type: "Skill",  cost: 1, rarity: "common",  art: "knot",   ops: [{ k: "block", n: 5 }, { k: "draw", n: 1 }] },
    salt_splash:  { name: "Salt Splash",   type: "Attack", cost: 1, rarity: "common",  art: "wave",   ops: [{ k: "dmg", n: 5 }, { k: "weak", n: 1 }] },
    paper_crane:  { name: "Paper Crane",   type: "Skill",  cost: 0, rarity: "common",  art: "crane",  ops: [{ k: "draw", n: 2 }], exhaust: true },
    tide_call:    { name: "Tide Call",     type: "Skill",  cost: 1, rarity: "common",  art: "moon",   ops: [{ k: "tide", n: 2 }, { k: "block", n: 4 }] },
    ebb_ward:     { name: "Ebb Ward",      type: "Skill",  cost: 1, rarity: "common",  art: "shell",  ops: [{ k: "tide", n: -2 }, { k: "block", n: 8 }] },
    gaff_hook:    { name: "Gaff Hook",     type: "Attack", cost: 1, rarity: "common",  art: "hook",   ops: [{ k: "dmg", n: 9 }] },
    bilge_brew:   { name: "Bilge Brew",    type: "Skill",  cost: 1, rarity: "common",  art: "flask",  ops: [{ k: "poison", n: 5 }] },
    crosswind:    { name: "Crosswind",     type: "Attack", cost: 1, rarity: "uncommon",art: "wind",   ops: [{ k: "dmg", n: 6, all: true }] },
    storm_lantern:{ name: "Storm Lantern", type: "Power",  cost: 2, rarity: "uncommon",art: "storm",  ops: [{ k: "strength", n: 2 }] },
    deep_current: { name: "Deep Current",  type: "Skill",  cost: 2, rarity: "uncommon",art: "current",ops: [{ k: "draw", n: 3 }, { k: "energy", n: 1 }] },
    iron_hull:    { name: "Iron Hull",     type: "Skill",  cost: 2, rarity: "uncommon",art: "hull",   ops: [{ k: "block", n: 14 }] },
    venom_tide:   { name: "Venom Tide",    type: "Attack", cost: 2, rarity: "uncommon",art: "venom",  ops: [{ k: "dmg", n: 8 }, { k: "poison", n: 4 }] },
    second_bell:  { name: "Second Bell",   type: "Skill",  cost: 0, rarity: "uncommon",art: "bell",   ops: [{ k: "energy", n: 2 }], exhaust: true },
    maelstrom:    { name: "Maelstrom",     type: "Attack", cost: 3, rarity: "rare",    art: "mael",   ops: [{ k: "dmg", n: 14, all: true }, { k: "tide", n: 2 }] },
    captains_oath:{ name: "Captain's Oath",type: "Power",  cost: 2, rarity: "rare",    art: "oath",   ops: [{ k: "strength", n: 3 }, { k: "heal", n: 4 }] },
    drowned_crown:{ name: "Drowned Crown", type: "Attack", cost: 2, rarity: "rare",    art: "crown",  ops: [{ k: "dmg", n: 16 }, { k: "vulnerable", n: 2 }] },
    quiet_harbour:{ name: "Quiet Harbour", type: "Skill",  cost: 2, rarity: "rare",    art: "harbour",ops: [{ k: "block", n: 12 }, { k: "heal", n: 5 }] },
  };
  const RELICS = {
    compass:  { name: "Brass Compass",  icon: "◎", text: "Start each fight with 6 Block." },
    kettle:   { name: "Soot Kettle",    icon: "♨", text: "First card each turn costs 0." },
    gull:     { name: "One-Eyed Gull",  icon: "⌒", text: "Draw +1 card on turn 1." },
    anchor:   { name: "Pocket Anchor",  icon: "⚓", text: "Block no longer resets fully: keep half." },
    candle:   { name: "Ninth Candle",   icon: "✦", text: "+1 Energy on turn 1 of each fight." },
    chart:    { name: "Salt Chart",     icon: "✧", text: "See one extra draft card (1 of 4)." },
  };
  let nextId = 1;
  function makeCard(defId, upgraded) {
    const d = DEFS[defId];
    const ops = d.ops.map((o) => ({ ...o, n: upgraded && (o.k === "dmg" || o.k === "block" || o.k === "poison") ? o.n + 3 : o.n }));
    return { uid: nextId++, defId, name: d.name + (upgraded ? "+" : ""), type: d.type,
             cost: d.cost, rarity: d.rarity, art: d.art, ops, exhaust: !!d.exhaust, upgraded: !!upgraded };
  }
  function describe(card) {
    const parts = card.ops.map((o) => {
      if (o.k === "dmg") return `Deal ${o.n} damage${o.all ? " to ALL" : ""}.`;
      if (o.k === "block") return `Gain ${o.n} Block.`;
      if (o.k === "draw") return `Draw ${o.n}.`;
      if (o.k === "energy") return `Gain ${o.n} Energy.`;
      if (o.k === "poison") return `Apply ${o.n} Poison.`;
      if (o.k === "vulnerable") return `Apply ${o.n} Vulnerable.`;
      if (o.k === "weak") return `Apply ${o.n} Weak.`;
      if (o.k === "strength") return `Gain ${o.n} Strength.`;
      if (o.k === "heal") return `Heal ${o.n}.`;
      if (o.k === "tide") return o.n > 0 ? `Raise the Tide ${o.n}.` : `Lower the Tide ${-o.n}.`;
      return "";
    });
    if (card.exhaust) parts.push("Exhaust.");
    return parts.join(" ");
  }
  const STARTER_DECK = ["oar_strike","oar_strike","oar_strike","oar_strike","oar_strike",
    "canvas_guard","canvas_guard","canvas_guard","canvas_guard","lantern_arc"];
  const DRAFT_POOL = Object.keys(DEFS).filter((id) => DEFS[id].rarity !== "starter");
  return { DEFS, RELICS, makeCard, describe, STARTER_DECK, DRAFT_POOL };
})();
