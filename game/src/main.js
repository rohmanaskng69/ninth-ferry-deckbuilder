// The Ninth Ferry — input and boot. Mouse and keyboard both play a full
// turn; ?seed=N replays a run exactly, ?shot=1..4 stages the four honest
// screenshot states (real game states, rendered by this same code).
"use strict";
(() => {
  const canvas = document.getElementById("game");
  canvas.width = FerryRender.W; canvas.height = FerryRender.H;
  const ctx = canvas.getContext("2d", { alpha: false });
  const params = new URLSearchParams(location.search);
  let seed = parseInt(params.get("seed") || "20261212", 10) || 20261212;
  let run = FerryEngine.createRun(seed);
  const ui = { t: 0, hover: null, selected: null, floaters: [] };
  let hits = [];
  window.__GAME__ = { ready: false, frame: 0, state: "title" };

  function floater(text, x, y, color) { ui.floaters.push({ text, x, y, color: color || "#ffd166", life: 1 }); }
  function stageShot(n) {
    run = FerryEngine.createRun(20261212);
    run.relics = ["compass", "chart"];
    run.gold = 214; run.hp = 58;
    for (const id of ["crosswind", "storm_lantern", "venom_tide", "paper_crane", "ebb_ward"]) {
      run.deck.push(FerryCards.makeCard(id));
    }
    if (n === 1) {
      run.floor = 4;
      const node = run.map.nodes.find((x) => x.row === 3 && x.col === 1) || run.map.nodes[5];
      run.currentId = node.id; node.visited = true;
      FerryEngine.startCombat(run, "elite");
      const c = run.combat;
      // a reachable mid-turn hand: varied types and costs, tide running high
      const want = ["lantern_arc", "canvas_guard", "crosswind", "paper_crane", "storm_lantern"];
      const all = [...c.draw, ...c.hand];
      c.hand = want.map((id) => all.splice(all.findIndex((card) => card.defId === id), 1)[0]);
      c.draw = all; c.discard = [FerryCards.makeCard("oar_strike"), FerryCards.makeCard("knotwork")];
      c.energy = 2; c.block = 9; c.tide = 2; c.turn = 3; c.strength = 1;
      c.enemies[0].hp -= 17; c.enemies[0].poison = 4; c.enemies[0].vulnerable = 1;
      if (c.enemies[1]) c.enemies[1].hp -= 9;
      floater("-17", 612, 196, "#ffd166"); floater("Vulnerable!", 612, 232, "#ff8f86");
      run.log = ["Lantern Arc lands — the Toll Keeper is Vulnerable."];
    } else if (n === 2) {
      run.screen = "map"; run.floor = 4;
      let node = run.map.byId[run.map.startId];
      for (let step = 0; step < 4; step++) {
        node.visited = true;
        const next = FerryMap.reachable(run.map, node.id);
        node = next[Math.min(1, next.length - 1)];
      }
      run.currentId = node.id; node.visited = true; run.floor = node.row + 1;
    } else if (n === 3) {
      run.screen = "draft"; run.floor = 5;
      run.draft = { gold: 32, fromElite: false, choices: [
        FerryCards.makeCard("maelstrom"), FerryCards.makeCard("deep_current"), FerryCards.makeCard("iron_hull")] };
    } else if (n === 4) {
      run.floor = 6;
      FerryEngine.enterNode(run, run.map.nodes.find((x) => x.kind === "shop")?.id || run.currentId);
      if (run.screen !== "shop") { run.screen = "shop"; }
      run.shop.cards = [
        { card: FerryCards.makeCard("drowned_crown"), price: 140, sold: false },
        { card: FerryCards.makeCard("quiet_harbour"), price: 140, sold: false },
        { card: FerryCards.makeCard("second_bell"), price: 95, sold: false }];
      run.shop.relic = { id: "anchor", price: 150, sold: false };
      run.shop.removalPrice = 75; run.shop.removed = false;
    }
    window.__GAME__.state = run.screen;
  }
  const shot = parseInt(params.get("shot") || "0", 10);
  if (shot >= 1 && shot <= 4) stageShot(shot);

  function act(action, data) {
    FerryAudio.ensure();
    if (action === "start") { run.screen = "map"; FerryAudio.bell(); }
    else if (action === "restart") { seed += 1; run = FerryEngine.createRun(seed); run.screen = "map"; ui.selected = null; }
    else if (action === "node") { FerryEngine.enterNode(run, data); FerryAudio.bell(); }
    else if (action === "card") {
      const card = run.combat.hand[data];
      const alive = run.combat.enemies.filter((e) => e.hp > 0);
      if (card && card.type === "Attack" && alive.length > 1 && ui.selected !== data) { ui.selected = data; FerryAudio.card(); }
      else { playAt(data, run.combat.enemies.findIndex((e) => e.hp > 0)); }
    } else if (action === "enemy") {
      if (ui.selected !== null) playAt(ui.selected, data);
    } else if (action === "endturn") {
      const before = run.hp;
      FerryEngine.endTurn(run); ui.selected = null;
      if (run.hp < before) { FerryAudio.hurt(); floater(`-${before - run.hp}`, 205, 360, "#ff5a4e"); }
      else FerryAudio.bell();
    } else if (action === "draft") { FerryEngine.takeDraft(run, data); FerryAudio.coin(); }
    else if (action === "buy-card") {
      const item = run.shop.cards[data];
      if (!item.sold && run.gold >= item.price) { run.gold -= item.price; item.sold = true; run.deck.push(item.card); FerryAudio.coin(); }
    } else if (action === "buy-relic") {
      const item = run.shop.relic;
      if (item && !item.sold && run.gold >= item.price) { run.gold -= item.price; item.sold = true; run.relics.push(item.id); FerryAudio.coin(); }
    } else if (action === "remove-card") {
      if (!run.shop.removed && run.gold >= run.shop.removalPrice) {
        const i = run.deck.findIndex((c) => c.rarity === "starter");
        if (i >= 0) { run.deck.splice(i, 1); run.gold -= run.shop.removalPrice; run.shop.removed = true; FerryAudio.coin(); }
      }
    } else if (action === "leave") run.screen = "map";
    else if (action === "rest-heal") { run.hp = Math.min(run.maxHp, run.hp + 24); run.screen = "map"; FerryAudio.bell(); }
    else if (action === "rest-upgrade") {
      const i = run.deck.findIndex((c) => !c.upgraded);
      if (i >= 0) run.deck[i] = FerryCards.makeCard(run.deck[i].defId, true);
      run.screen = "map"; FerryAudio.coin();
    } else if (action === "event") {
      run.event.choices[data].act(run);
      run.screen = run.hp <= 0 ? "lost" : "map"; FerryAudio.bell();
    }
    window.__GAME__.state = run.screen;
  }
  function playAt(index, target) {
    const card = run.combat.hand[index];
    const enemy = run.combat.enemies[target];
    const hpBefore = enemy ? enemy.hp : 0;
    if (FerryEngine.playCard(run, index, target)) {
      if (card.type === "Attack") { FerryAudio.hit(); if (enemy) floater(`-${hpBefore - enemy.hp}`, target === 0 ? 720 : 1050, 220, "#ffd166"); }
      else if (card.ops.some((o) => o.k === "block")) FerryAudio.block();
      else FerryAudio.card();
    }
    ui.selected = null;
    window.__GAME__.state = run.screen;
  }
  function toGame(ev) {
    const r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * (FerryRender.W / r.width), y: (ev.clientY - r.top) * (FerryRender.H / r.height) };
  }
  canvas.addEventListener("pointermove", (ev) => {
    const p = toGame(ev);
    const h = [...hits].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    ui.hover = h && ["card", "draft", "buy-card"].includes(h.action) ? h.data : null;
    canvas.style.cursor = h ? "pointer" : "default";
  });
  canvas.addEventListener("pointerdown", (ev) => {
    const p = toGame(ev);
    const h = [...hits].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (h) act(h.action, h.data);
  });
  window.addEventListener("keydown", (ev) => {
    const k = ev.key.toLowerCase();
    if (run.screen === "title" && (k === "enter" || k === " ")) act("start");
    else if ((run.screen === "won" || run.screen === "lost") && k === "enter") act("restart");
    else if (run.screen === "combat" && (k === "e" || k === "enter")) act("endturn");
    else if (/^[1-9]$/.test(k)) {
      const i = parseInt(k, 10) - 1;
      if (run.screen === "combat" && run.combat.hand[i]) act("card", i);
      else if (run.screen === "draft" && run.draft.choices[i]) act("draft", i);
    } else if (run.screen === "draft" && k === "s") act("draft", -1);
    else if (run.screen === "map" && k === "enter") {
      const next = FerryMap.reachable(run.map, run.currentId);
      if (next[0]) act("node", next[0].id);
    }
  });
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    ui.t += dt;
    for (const f of ui.floaters) { f.y -= dt * 42; f.life -= dt * 0.55; }
    ui.floaters = ui.floaters.filter((f) => f.life > 0);
    if (run.combat) for (const e of run.combat.enemies) e.flash = Math.max(0, e.flash - dt * 3);
    hits = FerryRender.draw(ctx, run, ui);
    window.__GAME__.frame++;
    window.__GAME__.ready = true;
    window.__GAME__.state = run.screen;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
