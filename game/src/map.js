// The Ninth Ferry — the crossing chart. A branching map of rooms the
// player reads before committing: fight, elite, shop, rest, event, and the
// boss at the far shore, which ends the run one way or the other.
"use strict";
const FerryMap = (() => {
  const ROWS = 8;            // rows of rooms before the boss
  const COLS = 4;
  const ICONS = { fight: "⚔", elite: "☠", shop: "◈", rest: "☾", event: "?", boss: "♜", start: "⛵" };
  const NAMES = { fight: "Fight", elite: "Elite", shop: "Shop", rest: "Rest", event: "Event", boss: "Boss", start: "Dock" };
  function generateMap(rng) {
    const nodes = [];
    const byId = {};
    const add = (row, col, kind) => {
      const node = { id: `r${row}c${col}`, row, col, kind, next: [], visited: false };
      nodes.push(node); byId[node.id] = node; return node;
    };
    const start = add(-1, 1.5, "start"); start.visited = true;
    const grid = [];
    for (let r = 0; r < ROWS; r++) {
      grid[r] = [];
      for (let c = 0; c < COLS; c++) {
        if (r > 0 && rng() < 0.18) { grid[r][c] = null; continue; }
        let kind = "fight";
        const roll = rng();
        if (r === 3) kind = roll < 0.5 ? "rest" : "shop";
        else if (r === ROWS - 1) kind = roll < 0.6 ? "rest" : "event";
        else if (roll < 0.14) kind = "elite";
        else if (roll < 0.26) kind = "shop";
        else if (roll < 0.36) kind = "rest";
        else if (roll < 0.48) kind = "event";
        grid[r][c] = add(r, c, kind);
      }
      if (grid[r].every((n) => !n)) grid[r][1] = add(r, 1, "fight");
    }
    const boss = add(ROWS, 1.5, "boss");
    const link = (a, b) => { if (a && b && !a.next.includes(b.id)) a.next.push(b.id); };
    for (let c = 0; c < COLS; c++) link(start, grid[0][c]);
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS; c++) {
        const a = grid[r][c]; if (!a) continue;
        for (const dc of [-1, 0, 1]) {
          const b = grid[r + 1][c + dc];
          if (b && (dc === 0 || rng() < 0.75)) link(a, b);
        }
        if (a.next.length === 0) {
          const any = grid[r + 1].find(Boolean); link(a, any);
        }
      }
      // every node in the next row keeps at least one way in
      for (let c = 0; c < COLS; c++) {
        const b = grid[r + 1][c]; if (!b) continue;
        if (!nodes.some((n) => n.next.includes(b.id))) {
          const a = grid[r].filter(Boolean).sort((x, y) => Math.abs(x.col - c) - Math.abs(y.col - c))[0];
          link(a, b);
        }
      }
    }
    for (let c = 0; c < COLS; c++) link(grid[ROWS - 1][c], boss);
    return { nodes, byId, startId: start.id, bossId: boss.id, rows: ROWS, cols: COLS };
  }
  function reachable(map, currentId) {
    return map.byId[currentId].next.map((id) => map.byId[id]);
  }
  return { generateMap, reachable, ICONS, NAMES, ROWS, COLS };
})();
