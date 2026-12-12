// The Ninth Ferry — run engine. Pure logic, no drawing: the same code the
// browser plays is driven by a bot in the tests, so balance claims are
// measured, not vibes. Zones invariant: draw+hand+discard+exhaust == deck.
"use strict";
const FerryEngine = (() => {
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function createRun(seed) {
    const rng = mulberry32(seed);
    const run = {
      seed, rng, screen: "title",
      hp: 72, maxHp: 72, gold: 99, floor: 0,
      deck: FerryCards.STARTER_DECK.map((id) => FerryCards.makeCard(id)),
      relics: [], map: FerryMap.generateMap(rng), currentId: null,
      combat: null, draft: null, shop: null, event: null, log: [],
      stats: { fights: 0, cardsPlayed: 0, damageDealt: 0 },
    };
    run.currentId = run.map.startId;
    return run;
  }
  function say(run, text) { run.log.push(text); if (run.log.length > 6) run.log.shift(); }
  function zoneCount(c) { return c.draw.length + c.hand.length + c.discard.length + c.exhaust.length; }

  function startCombat(run, kind) {
    const floor = run.map.byId[run.currentId].row + 1;
    const enemies = FerryEnemies.encounterFor(kind, floor, run.rng)
      .map((id) => FerryEnemies.spawn(id, floor));
    const c = {
      kind, floor, enemies, turn: 1, energy: 3, maxEnergy: 3,
      draw: shuffle(run.deck.slice(), run.rng), hand: [], discard: [], exhaust: [],
      block: run.relics.includes("compass") ? 6 : 0,
      strength: 0, weak: 0, vulnerable: 0, tide: 0, playedThisTurn: 0, over: false,
    };
    run.combat = c; run.screen = "combat"; run.stats.fights++;
    for (const e of enemies) e.intent = FerryEnemies.computeIntent(e);
    beginPlayerTurn(run, true);
    say(run, kind === "boss" ? "Mother of Low Water rises." : "Something stops the ferry.");
    return c;
  }
  function drawCards(run, n) {
    const c = run.combat;
    for (let i = 0; i < n; i++) {
      if (c.draw.length === 0) {
        if (c.discard.length === 0) return;
        c.draw = shuffle(c.discard, run.rng); c.discard = [];
      }
      if (c.hand.length < 10) c.hand.push(c.draw.pop());
    }
  }
  function beginPlayerTurn(run, first) {
    const c = run.combat;
    if (!first) {
      c.block = run.relics.includes("anchor") ? Math.floor(c.block / 2) : 0;
      if (c.weak > 0) c.weak--;
      if (c.vulnerable > 0) c.vulnerable--;
    }
    c.energy = c.maxEnergy + (first && run.relics.includes("candle") ? 1 : 0);
    c.playedThisTurn = 0;
    drawCards(run, 5 + (first && run.relics.includes("gull") ? 1 : 0));
  }
  function cardCost(run, card) {
    const c = run.combat;
    if (run.relics.includes("kettle") && c.playedThisTurn === 0) return 0;
    return card.cost;
  }
  function damageEnemy(run, e, raw) {
    let n = raw;
    if (e.vulnerable > 0) n = Math.floor(n * 1.5);
    const blocked = Math.min(e.block, n);
    e.block -= blocked; n -= blocked;
    e.hp -= n; e.flash = 1;
    run.stats.damageDealt += n;
    return n;
  }
  function damagePlayer(run, raw) {
    const c = run.combat;
    let n = raw;
    if (c.vulnerable > 0) n = Math.floor(n * 1.5);
    const blocked = Math.min(c.block, n);
    c.block -= blocked; n -= blocked;
    run.hp -= n;
    return n;
  }
  // Play hand[index] at enemies[targetIndex]. Returns true if it resolved.
  function playCard(run, index, targetIndex) {
    const c = run.combat;
    if (!c || c.over) return false;
    const card = c.hand[index];
    if (!card || cardCost(run, card) > c.energy) return false;
    const alive = c.enemies.filter((e) => e.hp > 0);
    let target = c.enemies[targetIndex];
    if (!target || target.hp <= 0) target = alive[0];
    c.energy -= cardCost(run, card);
    c.hand.splice(index, 1);
    c.playedThisTurn++; run.stats.cardsPlayed++;
    if (card.type === "Attack") c.tide = Math.min(3, c.tide + 1);
    if (card.type === "Skill") c.tide = Math.max(-3, c.tide - 1);
    for (const op of card.ops) {
      if (op.k === "dmg") {
        let n = op.n + c.strength + (c.tide >= 2 ? 2 : 0);
        if (c.weak > 0) n = Math.floor(n * 0.75);
        const targets = op.all ? c.enemies.filter((e) => e.hp > 0) : (target ? [target] : []);
        for (const e of targets) damageEnemy(run, e, n);
      } else if (op.k === "block") c.block += op.n + (c.tide <= -2 ? 3 : 0);
      else if (op.k === "draw") drawCards(run, op.n);
      else if (op.k === "energy") c.energy += op.n;
      else if (op.k === "heal") run.hp = Math.min(run.maxHp, run.hp + op.n);
      else if (op.k === "strength") c.strength += op.n;
      else if (op.k === "tide") c.tide = Math.max(-3, Math.min(3, c.tide + op.n));
      else if (target && ["poison", "vulnerable", "weak"].includes(op.k)) {
        target[op.k] += op.n;
        target.intent = FerryEnemies.computeIntent(target); // telegraph stays exact
      }
    }
    if (card.exhaust || card.type === "Power") c.exhaust.push(card); else c.discard.push(card);
    say(run, `Played ${card.name}.`);
    checkCombatEnd(run);
    return true;
  }
  function checkCombatEnd(run) {
    const c = run.combat;
    if (run.hp <= 0) { run.hp = 0; c.over = true; run.screen = "lost"; return true; }
    if (c.enemies.every((e) => e.hp <= 0)) {
      c.over = true;
      if (c.kind === "boss") { run.screen = "won"; return true; }
      const gold = c.kind === "elite" ? 45 : 18 + Math.floor(run.rng() * 14);
      run.gold += gold;
      run.draft = { choices: rollDraft(run), gold, fromElite: c.kind === "elite" };
      run.screen = "draft";
      return true;
    }
    return false;
  }
  function rollDraft(run) {
    const count = run.relics.includes("chart") ? 4 : 3;
    const pool = FerryCards.DRAFT_POOL.slice();
    const picks = [];
    while (picks.length < count && pool.length) {
      const i = Math.floor(run.rng() * pool.length);
      picks.push(FerryCards.makeCard(pool.splice(i, 1)[0]));
    }
    return picks;
  }
  function takeDraft(run, index) {
    if (index >= 0 && run.draft.choices[index]) {
      run.deck.push(run.draft.choices[index]);
      say(run, `Took ${run.draft.choices[index].name}. Deck: ${run.deck.length}.`);
    } else say(run, "Skipped the draft — a lean deck draws its best cards oftener.");
    if (run.draft.fromElite) gainRelic(run);
    run.draft = null; run.screen = "map";
  }
  function gainRelic(run) {
    const left = Object.keys(FerryCards.RELICS).filter((r) => !run.relics.includes(r));
    if (!left.length) return null;
    const id = left[Math.floor(run.rng() * left.length)];
    run.relics.push(id);
    say(run, `Relic: ${FerryCards.RELICS[id].name}.`);
    return id;
  }
  function endTurn(run) {
    const c = run.combat;
    if (!c || c.over) return;
    c.discard.push(...c.hand); c.hand = [];
    for (const e of c.enemies) {
      if (e.hp <= 0) continue;
      if (e.poison > 0) { e.hp -= e.poison; e.poison--; if (e.hp <= 0) continue; }
      const intent = e.intent;              // exactly what was telegraphed
      if (intent.kind === "attack") damagePlayer(run, intent.shown);
      else if (intent.kind === "attack2") { damagePlayer(run, intent.shown); damagePlayer(run, intent.shown); }
      else if (intent.kind === "buff") e.strength += intent.n;
      else if (intent.kind === "guard") e.block += intent.n;
      else if (intent.kind === "debuff") c[intent.status] += intent.n;
      e.moveIndex++;
      if (e.vulnerable > 0) e.vulnerable--;
      if (e.weak > 0) e.weak--;
      e.intent = FerryEnemies.computeIntent(e);
      if (run.hp <= 0) break;
    }
    if (checkCombatEnd(run)) return;
    c.turn++;
    beginPlayerTurn(run, false);
  }
  function incomingDamage(run) {
    return run.combat.enemies.filter((e) => e.hp > 0).reduce((sum, e) =>
      sum + (e.intent.kind === "attack" ? e.intent.shown : e.intent.kind === "attack2" ? e.intent.shown * 2 : 0), 0);
  }
  function openShop(run) {
    run.shop = {
      cards: rollDraft(run).map((card) => ({ card, price: card.rarity === "rare" ? 140 : card.rarity === "uncommon" ? 95 : 60, sold: false })),
      relic: null, removalPrice: 75, removed: false,
    };
    const left = Object.keys(FerryCards.RELICS).filter((r) => !run.relics.includes(r));
    if (left.length) run.shop.relic = { id: left[Math.floor(run.rng() * left.length)], price: 150, sold: false };
    run.screen = "shop";
  }
  function openEvent(run) {
    const events = [
      { title: "A Passenger With No Fare", body: "She offers a memory instead of coin. It weighs exactly as much as a card.",
        choices: [{ label: "Take the memory (+1 random card)", act: (r) => { r.deck.push(FerryCards.makeCard(FerryCards.DRAFT_POOL[Math.floor(r.rng() * FerryCards.DRAFT_POOL.length)])); } },
                  { label: "Row on (heal 8)", act: (r) => { r.hp = Math.min(r.maxHp, r.hp + 8); } }] },
      { title: "The Sunken Toll Booth", body: "Coins glint under black water. Something down there is counting them.",
        choices: [{ label: "Dive for it (+70 gold, lose 7 HP)", act: (r) => { r.gold += 70; r.hp -= 7; } },
                  { label: "Leave it to the counter (nothing)", act: () => {} }] },
      { title: "A Shrine of Paper Boats", body: "Fold one of your cards into a boat and let the river keep it.",
        choices: [{ label: "Offer a card (remove a starter)", act: (r) => { const i = r.deck.findIndex((c) => c.rarity === "starter"); if (i >= 0) r.deck.splice(i, 1); } },
                  { label: "Pray instead (heal 12)", act: (r) => { r.hp = Math.min(r.maxHp, r.hp + 12); } }] },
    ];
    run.event = events[Math.floor(run.rng() * events.length)];
    run.screen = "event";
  }
  function enterNode(run, nodeId) {
    const node = run.map.byId[nodeId];
    run.currentId = nodeId; node.visited = true; run.floor = node.row + 1;
    if (node.kind === "fight" || node.kind === "elite" || node.kind === "boss") startCombat(run, node.kind);
    else if (node.kind === "shop") openShop(run);
    else if (node.kind === "event") openEvent(run);
    else if (node.kind === "rest") run.screen = "rest";
    else run.screen = "map";
  }
  // ---- bot policies: the balance gate. Intent-aware vs random, same decks.
  function botTurn(run, policy) {
    const c = run.combat;
    let guard = 0;
    while (!c.over && guard++ < 30) {
      const playable = c.hand.map((card, i) => i).filter((i) => cardCost(run, c.hand[i]) <= c.energy);
      if (!playable.length) break;
      let pick;
      if (policy === "random") pick = playable[Math.floor(run.rng() * playable.length)];
      else {
        const incoming = incomingDamage(run);
        const blockCard = playable.find((i) => c.hand[i].ops.some((o) => o.k === "block"));
        const killCard = playable.find((i) => c.hand[i].ops.some((o) => o.k === "dmg" && o.n >= Math.min(...c.enemies.filter((e) => e.hp > 0).map((e) => e.hp))));
        const attack = playable.filter((i) => c.hand[i].type === "Attack").sort((a, b) => c.hand[b].ops[0].n - c.hand[a].ops[0].n)[0];
        if (killCard !== undefined) pick = killCard;
        else if (incoming > c.block && blockCard !== undefined) pick = blockCard;
        else if (attack !== undefined) pick = attack;
        else pick = playable[0];
      }
      const target = c.enemies.findIndex((e) => e.hp > 0);
      if (!playCard(run, pick, target)) break;
    }
    if (!c.over) endTurn(run);
  }
  function botRun(seed, policy) {
    const run = createRun(seed);
    run.screen = "map";
    let steps = 0;
    while (!["won", "lost"].includes(run.screen) && steps++ < 400) {
      if (run.screen === "map") {
        const next = FerryMap.reachable(run.map, run.currentId);
        if (!next.length) break;
        const pref = policy === "random" ? next[Math.floor(run.rng() * next.length)]
          : next.sort((a, b) => ({ rest: 0, shop: 1, fight: 2, event: 3, elite: 4, boss: 5 }[a.kind] - { rest: 0, shop: 1, fight: 2, event: 3, elite: 4, boss: 5 }[b.kind]))[0];
        enterNode(run, (run.hp < 30 ? next.find((n) => n.kind === "rest") || pref : pref).id);
      } else if (run.screen === "combat") botTurn(run, policy);
      else if (run.screen === "draft") {
        if (policy === "random") takeDraft(run, Math.floor(run.rng() * 4) - 1);
        else {
          const best = run.draft.choices.map((card, i) => [card.ops.reduce((s, o) => s + (o.k === "dmg" || o.k === "block" ? o.n : 4), 0) / (card.cost + 0.5), i])
            .sort((a, b) => b[0] - a[0])[0];
          takeDraft(run, best && best[0] > 5 ? best[1] : -1);
        }
      } else if (run.screen === "rest") { run.hp = Math.min(run.maxHp, run.hp + 24); run.screen = "map"; }
      else if (run.screen === "shop") run.screen = "map";
      else if (run.screen === "event") { run.event.choices[1].act(run); run.screen = "map"; if (run.hp <= 0) run.screen = "lost"; }
      else break;
    }
    return run;
  }
  return { mulberry32, shuffle, createRun, startCombat, playCard, endTurn, takeDraft,
           enterNode, incomingDamage, cardCost, zoneCount, botRun, gainRelic, say };
})();
