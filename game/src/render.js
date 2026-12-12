// The Ninth Ferry — rendering. One canvas, layered night-water scene,
// parchment cards that lift on hover, intent pills a judge can read at
// thumbnail size. Hitboxes are rebuilt every frame for the input layer.
"use strict";
const FerryRender = (() => {
  const W = 1280, H = 720;
  const INK = "#10222e", PAPER = "#f6ead0", AMBER = "#ffb340", TEAL = "#2ec4b6",
        RED = "#ff5a4e", MUTED = "#9fb6c3", GOLD = "#ffd166";
  const TYPE_COLORS = { Attack: "#c0392b", Skill: "#1d7a8c", Power: "#7d4fa6" };
  let hits = [];
  function hit(x, y, w, h, action, data) { hits.push({ x, y, w, h, action, data }); }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function text(ctx, s, x, y, size, color, align, weight) {
    ctx.font = `${weight || 600} ${size}px Georgia, 'Times New Roman', serif`;
    ctx.fillStyle = color; ctx.textAlign = align || "left"; ctx.textBaseline = "middle";
    ctx.fillText(s, x, y);
  }
  function wrap(ctx, s, x, y, maxW, lh, size, color) {
    ctx.font = `600 ${size}px Georgia, serif`; ctx.fillStyle = color;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const words = s.split(" "); const lines = []; let line = "";
    for (const w of words) {
      if (ctx.measureText(line + " " + w).width > maxW && line) { lines.push(line); line = w; }
      else line = line ? line + " " + w : w;
    }
    if (line) lines.push(line);
    lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
    return lines.length;
  }
  function background(ctx, t, mood) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mood === "boss" ? "#1c0f24" : "#0a1a2e");
    g.addColorStop(0.55, "#0d2b3a"); g.addColorStop(1, "#06121c");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // moon + halo
    const mx = 1080, my = 105;
    const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 190);
    halo.addColorStop(0, "rgba(255,214,140,0.5)"); halo.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = halo; ctx.fillRect(mx - 200, my - 200, 400, 400);
    ctx.fillStyle = "#ffe3ae"; ctx.beginPath(); ctx.arc(mx, my, 44, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(13,43,58,0.85)"; ctx.beginPath(); ctx.arc(mx - 26, my - 12, 38, 0, 7); ctx.fill();
    // stars (fixed positions, gentle twinkle)
    for (let i = 0; i < 110; i++) {
      const x = (i * 173.3) % W, y = (i * 97.7) % 380;
      ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
      ctx.fillStyle = "#d9ecf5"; ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    // distant shore + drowned rooftops
    ctx.fillStyle = "#0a2231";
    ctx.beginPath(); ctx.moveTo(0, 452);
    for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 452 - 26 * Math.abs(Math.sin(x * 0.011)));
    ctx.lineTo(W, 500); ctx.lineTo(0, 500); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#081a28";
    for (let i = 0; i < 9; i++) {
      const x = 40 + i * 145, h = 34 + (i % 3) * 18;
      ctx.fillRect(x, 452 - h, 62, h);
      ctx.beginPath(); ctx.moveTo(x - 6, 452 - h); ctx.lineTo(x + 31, 452 - h - 24); ctx.lineTo(x + 68, 452 - h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,179,64,0.85)"; ctx.fillRect(x + 14, 452 - h + 12, 7, 9); ctx.fillRect(x + 38, 452 - h + 20, 7, 9);
      ctx.fillStyle = "#081a28";
    }
    // water bands with drifting light
    for (let b = 0; b < 5; b++) {
      ctx.fillStyle = `rgba(46,196,182,${0.05 + b * 0.02})`;
      ctx.beginPath(); ctx.moveTo(0, 500 + b * 44);
      for (let x = 0; x <= W; x += 32) ctx.lineTo(x, 500 + b * 44 + Math.sin(x * 0.008 + t * 0.9 + b * 2) * 7);
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "rgba(255,227,174,0.35)"; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const y = 505 + (i * 37) % 190, x = 980 + ((i * 61 + t * 14) % 190) - 60;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 18 + (i % 4) * 9, y); ctx.stroke();
    }
    // fireflies / drifting sparks
    for (let i = 0; i < 34; i++) {
      const x = (i * 211 + Math.sin(t * 0.6 + i) * 26 + W) % W;
      const y = 300 + (i * 53) % 300 + Math.cos(t * 0.8 + i * 2) * 12;
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t + i));
      ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function topBar(ctx, run) {
    ctx.fillStyle = "rgba(4,14,22,0.78)"; ctx.fillRect(0, 0, W, 54);
    ctx.strokeStyle = "rgba(255,179,64,0.4)"; ctx.beginPath(); ctx.moveTo(0, 54); ctx.lineTo(W, 54); ctx.stroke();
    text(ctx, "⛵ THE NINTH FERRY", 24, 28, 21, PAPER, "left", 700);
    text(ctx, `♥ ${run.hp}/${run.maxHp}`, 330, 28, 20, run.hp <= 20 ? RED : "#ff8f86", "left", 700);
    text(ctx, `◈ ${run.gold} gold`, 460, 28, 19, GOLD);
    text(ctx, `Deck ${run.deck.length}`, 600, 28, 19, MUTED);
    text(ctx, run.floor ? `Room ${run.floor} of 9` : "The Dock", 720, 28, 19, MUTED);
    run.relics.forEach((id, i) => {
      const x = 1010 + i * 44;
      ctx.fillStyle = "rgba(255,179,64,0.16)"; rr(ctx, x, 9, 38, 38, 9); ctx.fill();
      ctx.strokeStyle = AMBER; ctx.lineWidth = 1.5; rr(ctx, x, 9, 38, 38, 9); ctx.stroke();
      text(ctx, FerryCards.RELICS[id].icon, x + 19, 29, 21, GOLD, "center", 700);
    });
    if (!run.relics.length) text(ctx, "no relics yet", 1120, 28, 16, MUTED, "center");
  }
  function cardArt(ctx, art, x, y, w, h, color) {
    ctx.save(); rr(ctx, x, y, w, h, 8); ctx.clip();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, color); g.addColorStop(1, "#0d2b3a");
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "rgba(255,227,174,0.9)"; ctx.beginPath(); ctx.arc(x + w * 0.72, y + h * 0.3, w * 0.13, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(246,234,208,0.85)"; ctx.lineWidth = 3; ctx.lineCap = "round";
    const cx = x + w / 2, cy = y + h / 2;
    ctx.beginPath();
    if (art === "oar" || art === "hook" || art === "gaff") { ctx.moveTo(cx - 22, cy + 26); ctx.lineTo(cx + 20, cy - 24); ctx.moveTo(cx + 20, cy - 24); ctx.lineTo(cx + 30, cy - 8); }
    else if (art === "lantern" || art === "storm" || art === "bell") { ctx.rect(cx - 15, cy - 24, 30, 44); ctx.moveTo(cx, cy - 24); ctx.lineTo(cx, cy - 34); }
    else if (art === "wave" || art === "current" || art === "venom" || art === "mael") {
      for (let r = -1; r <= 1; r++) { ctx.moveTo(cx - 34, cy + r * 15); ctx.bezierCurveTo(cx - 12, cy + r * 15 - 14, cx + 12, cy + r * 15 + 14, cx + 34, cy + r * 15); }
    } else if (art === "crane" || art === "wind") { ctx.moveTo(cx - 34, cy + 16); ctx.lineTo(cx, cy - 20); ctx.lineTo(cx + 34, cy + 16); ctx.moveTo(cx, cy - 20); ctx.lineTo(cx, cy + 24); }
    else if (art === "moon" || art === "harbour") { ctx.arc(cx, cy, 24, 0.6, 5.6); }
    else if (art === "crown" || art === "oath") { ctx.moveTo(cx - 30, cy + 20); ctx.lineTo(cx - 30, cy - 12); ctx.lineTo(cx - 12, cy + 4); ctx.lineTo(cx, cy - 24); ctx.lineTo(cx + 12, cy + 4); ctx.lineTo(cx + 30, cy - 12); ctx.lineTo(cx + 30, cy + 20); ctx.closePath(); }
    else if (art === "flask") { ctx.moveTo(cx - 8, cy - 28); ctx.lineTo(cx + 8, cy - 28); ctx.lineTo(cx + 20, cy + 24); ctx.lineTo(cx - 20, cy + 24); ctx.closePath(); }
    else { ctx.arc(cx, cy, 22, 0, 7); ctx.moveTo(cx - 34, cy + 26); ctx.lineTo(cx + 34, cy + 26); }
    ctx.stroke();
    ctx.fillStyle = "rgba(6,18,28,0.55)";
    ctx.beginPath(); ctx.moveTo(x, y + h);
    for (let px = 0; px <= w; px += 12) ctx.lineTo(x + px, y + h - 10 - 6 * Math.sin(px * 0.14));
    ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function drawCard(ctx, card, x, y, w, h, opts) {
    opts = opts || {};
    const color = TYPE_COLORS[card.type];
    ctx.save();
    if (opts.lift) { ctx.shadowColor = "rgba(255,179,64,0.65)"; ctx.shadowBlur = 22; }
    ctx.fillStyle = PAPER; rr(ctx, x, y, w, h, 13); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = opts.selected ? AMBER : color; ctx.lineWidth = opts.selected ? 5 : 3;
    rr(ctx, x, y, w, h, 13); ctx.stroke();
    ctx.fillStyle = color; rr(ctx, x, y, w, 34, 13); ctx.fill(); ctx.fillRect(x, y + 20, w, 14);
    text(ctx, card.name, x + w / 2 + 8, y + 18, w > 170 ? 19 : card.name.length > 12 ? 14.5 : 16, "#fff8e7", "center", 700);
    cardArt(ctx, card.art, x + 10, y + 42, w - 20, h * 0.36, color);
    text(ctx, `${card.type} · ${card.rarity}`, x + w / 2, y + 52 + h * 0.36, 14, color, "center", 700);
    wrap(ctx, FerryCards.describe(card), x + w / 2, y + 76 + h * 0.36, w - 24, 19, 16, INK);
    // cost orb
    ctx.fillStyle = opts.affordable === false ? "#8a8f94" : AMBER;
    ctx.beginPath(); ctx.arc(x + 4, y + 4, 21, 0, 7); ctx.fill();
    ctx.strokeStyle = "#7a4b00"; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, String(opts.cost !== undefined ? opts.cost : card.cost), x + 4, y + 5, 23, "#2a1a00", "center", 800);
    if (opts.key) {
      ctx.fillStyle = "rgba(16,34,46,0.9)"; rr(ctx, x + w - 30, y + h - 30, 24, 24, 6); ctx.fill();
      text(ctx, opts.key, x + w - 18, y + h - 17, 15, PAPER, "center", 700);
    }
    if (opts.affordable === false) { ctx.fillStyle = "rgba(10,20,28,0.45)"; rr(ctx, x, y, w, h, 13); ctx.fill(); }
    ctx.restore();
  }
  function hpBar(ctx, x, y, w, hp, maxHp, label) {
    ctx.fillStyle = "rgba(4,14,22,0.8)"; rr(ctx, x, y, w, 24, 7); ctx.fill();
    const frac = Math.max(0, hp / maxHp);
    ctx.fillStyle = frac > 0.35 ? "#e0483e" : "#ff2e1f";
    if (frac > 0) { rr(ctx, x + 2, y + 2, (w - 4) * frac, 20, 6); ctx.fill(); }
    text(ctx, label, x + w / 2, y + 13, 16, "#fff", "center", 800);
  }
  function enemyShape(ctx, e, x, y, s, t) {
    const bob = Math.sin(t * 1.6 + x * 0.01) * 6;
    y += bob;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const body = `hsl(${e.hue} 45% ${e.flash > 0 ? 72 : 30}%)`;
    const dark = `hsl(${e.hue} 55% 16%)`;
    ctx.fillStyle = body; ctx.strokeStyle = dark; ctx.lineWidth = 4;
    if (e.shape === "moth" || e.shape === "widow") {
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(dir * 62, -28, 66, 34, dir * -0.5, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(dir * 52, 26, 48, 24, dir * 0.55, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,227,174,0.8)"; ctx.beginPath(); ctx.arc(dir * 74, -36, 9, 0, 7); ctx.fill(); ctx.fillStyle = body;
      }
      ctx.beginPath(); ctx.ellipse(0, 0, 26, 58, 0, 0, 7); ctx.fill(); ctx.stroke();
    } else if (e.shape === "eel") {
      ctx.beginPath(); ctx.moveTo(-95, 46);
      ctx.bezierCurveTo(-40, -58, 46, 58, 88, -34); ctx.lineTo(112, -52); ctx.lineTo(102, -8);
      ctx.bezierCurveTo(40, 88, -44, -16, -78, 66); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(84 + i * 5, -12); ctx.lineTo(88 + i * 5, 2); ctx.lineTo(92 + i * 5, -12); ctx.fill(); }
    } else if (e.shape === "mother") {
      ctx.beginPath(); ctx.moveTo(-88, 92); ctx.bezierCurveTo(-96, -30, -44, -96, 0, -104);
      ctx.bezierCurveTo(52, -96, 96, -24, 84, 92); ctx.bezierCurveTo(40, 62, -38, 62, -88, 92); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = `hsl(${e.hue} 70% 62%)`; ctx.lineWidth = 5;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 30, 70); ctx.bezierCurveTo(i * 42, 112, i * 18, 128, i * 34, 152); ctx.stroke(); }
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(-34, -96); ctx.lineTo(-22, -132); ctx.lineTo(-6, -104); ctx.lineTo(8, -138); ctx.lineTo(20, -104); ctx.lineTo(34, -128); ctx.lineTo(36, -92); ctx.closePath(); ctx.fill();
    } else { // warden / keeper: robed figure with a lantern or ledger
      ctx.beginPath(); ctx.moveTo(-54, 96); ctx.bezierCurveTo(-48, 0, -34, -66, 0, -78);
      ctx.bezierCurveTo(36, -66, 50, 0, 56, 96); ctx.bezierCurveTo(22, 78, -24, 78, -54, 96); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, -58, 27, 0, 7); ctx.fill();
      ctx.strokeStyle = AMBER; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(34, -6); ctx.lineTo(74, 18); ctx.stroke();
      ctx.fillStyle = "rgba(255,179,64,0.92)"; rr(ctx, 58, 14, 34, 44, 7); ctx.fill();
      ctx.fillStyle = "#fff3cf"; ctx.beginPath(); ctx.arc(75, 36, 9, 0, 7); ctx.fill();
    }
    // eyes
    ctx.fillStyle = "#ffe9a8";
    const ey = e.shape === "eel" ? -30 : e.shape === "mother" ? -58 : -52;
    const ex = e.shape === "eel" ? 78 : 0;
    ctx.beginPath(); ctx.arc(ex - 13, ey, 5.5, 0, 7); ctx.arc(ex + 13, ey, 5.5, 0, 7); ctx.fill();
    ctx.restore();
    return y;
  }
  function intentPill(ctx, e, x, y) {
    const it = e.intent;
    const icon = it.kind === "attack" ? "⚔" : it.kind === "attack2" ? "⚔×2" : it.kind === "buff" ? "▲" :
                 it.kind === "guard" ? "🛡" : "☾";
    const label = it.kind.startsWith("attack") ? `${icon} ${it.shown}${it.kind === "attack2" ? "×2" : ""}  ${it.label}`
      : it.kind === "buff" ? `${icon} +${it.n} Strength` : it.kind === "guard" ? `${icon} ${it.n} Block`
      : `${icon} ${it.status === "weak" ? "Weak" : "Vulnerable"} ${it.n}`;
    ctx.font = "700 18px Georgia, serif";
    const w = ctx.measureText(label).width + 34;
    ctx.fillStyle = it.kind.startsWith("attack") ? "rgba(150,26,18,0.94)" : "rgba(20,52,72,0.94)";
    rr(ctx, x - w / 2, y - 19, w, 38, 19); ctx.fill();
    ctx.strokeStyle = it.kind.startsWith("attack") ? "#ffb0a6" : TEAL; ctx.lineWidth = 2;
    rr(ctx, x - w / 2, y - 19, w, 38, 19); ctx.stroke();
    text(ctx, label, x, y + 1, 18, "#fff", "center", 700);
  }
  function statusLine(ctx, e, x, y) {
    const bits = [];
    if (e.block) bits.push(`🛡${e.block}`);
    if (e.poison) bits.push(`☠Poison ${e.poison}`);
    if (e.vulnerable) bits.push(`◆Vuln ${e.vulnerable}`);
    if (e.weak) bits.push(`▽Weak ${e.weak}`);
    if (e.strength) bits.push(`▲Str +${e.strength}`);
    if (bits.length) text(ctx, bits.join("   "), x, y, 16, "#cfe8ef", "center", 700);
  }
  function ferryBoat(ctx, run, t) {
    const x = 205, y = 428 + Math.sin(t * 1.3) * 5;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = "#5a3a22";
    ctx.beginPath(); ctx.moveTo(-118, 34); ctx.lineTo(122, 34); ctx.lineTo(82, 76); ctx.lineTo(-76, 76); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#2e1c0e"; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = "#8a5a33"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-6, 34); ctx.lineTo(-6, -118); ctx.stroke();
    ctx.fillStyle = PAPER;
    ctx.beginPath(); ctx.moveTo(2, -116); ctx.bezierCurveTo(66, -84, 72, -34, 4, -6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#c9b183"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, "九", 30, -62, 34, "#c0392b", "center", 800);
    // ferryman
    ctx.fillStyle = "#17384a"; ctx.beginPath(); ctx.ellipse(-52, -16, 24, 44, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#e8c39a"; ctx.beginPath(); ctx.arc(-52, -66, 17, 0, 7); ctx.fill();
    ctx.fillStyle = "#0e2a3a"; ctx.beginPath(); ctx.ellipse(-52, -80, 34, 9, 0, 0, 7); ctx.fill();
    ctx.fillRect(-66, -98, 28, 20);
    ctx.strokeStyle = "#8a5a33"; ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-38, -30); ctx.lineTo(28, 44); ctx.stroke();
    // lantern
    ctx.strokeStyle = "#2e1c0e"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(96, 34); ctx.lineTo(96, -34); ctx.stroke();
    ctx.fillStyle = AMBER; rr(ctx, 80, -34, 32, 40, 8); ctx.fill();
    ctx.fillStyle = "#fff3cf"; ctx.beginPath(); ctx.arc(96, -14, 9, 0, 7); ctx.fill();
    ctx.restore();
    hpBar(ctx, 64, 522, 206, run.hp, run.maxHp, `Ferryman  ♥ ${run.hp}/${run.maxHp}`);
    const c = run.combat;
    if (c && c.block) {
      ctx.fillStyle = "#1d7a8c"; rr(ctx, 92, 486, 104, 30, 8); ctx.fill();
      text(ctx, `🛡 Block ${c.block}`, 144, 502, 17, "#fff", "center", 800);
    }
    if (c && (c.strength || c.weak || c.vulnerable)) {
      const bits = [];
      if (c.strength) bits.push(`▲Str +${c.strength}`);
      if (c.weak) bits.push(`▽Weak ${c.weak}`);
      if (c.vulnerable) bits.push(`◆Vuln ${c.vulnerable}`);
      text(ctx, bits.join("  "), 205, 562, 16, "#cfe8ef", "center", 700);
    }
  }
  function tideGauge(ctx, c) {
    const x = 470, y = 84;
    text(ctx, "TIDE", x - 62, y, 16, MUTED, "center", 800);
    for (let i = -3; i <= 3; i++) {
      const px = x + i * 34;
      ctx.fillStyle = i === c.tide ? (i >= 2 ? RED : i <= -2 ? TEAL : AMBER) : "rgba(159,182,195,0.28)";
      ctx.beginPath(); ctx.arc(px, y, i === c.tide ? 13 : 8, 0, 7); ctx.fill();
    }
    const note = c.tide >= 2 ? "High tide: Attacks +2" : c.tide <= -2 ? "Low tide: Block +3" : "Attacks raise it · Skills lower it";
    text(ctx, note, x + 40, y + 30, 16, c.tide >= 2 ? "#ffb0a6" : c.tide <= -2 ? "#8fe8dd" : MUTED, "center", 700);
  }
  function drawCombat(ctx, run, ui) {
    const c = run.combat;
    background(ctx, ui.t, c.kind === "boss" ? "boss" : "");
    topBar(ctx, run);
    tideGauge(ctx, c);
    text(ctx, `Turn ${c.turn}`, 1180, 84, 19, MUTED, "center", 700);
    ferryBoat(ctx, run, ui.t);
    const alive = c.enemies;
    alive.forEach((e, i) => {
      const x = alive.length === 1 ? 880 : 720 + i * 330;
      const y = e.boss ? 282 : 292;
      const s = e.boss ? 1.25 : 1.0;
      if (e.hp <= 0) {
        ctx.globalAlpha = 0.35; enemyShape(ctx, e, x, y + 40, s * 0.9, ui.t); ctx.globalAlpha = 1;
        text(ctx, "✕ sunk", x, y + 96, 18, MUTED, "center", 700);
        return;
      }
      intentPill(ctx, e, x, y - (e.boss ? 196 : 158));
      enemyShape(ctx, e, x, y, s, ui.t);
      text(ctx, e.name, x, y + (e.boss ? 168 : 128), 21, PAPER, "center", 700);
      hpBar(ctx, x - 105, y + (e.boss ? 186 : 146), 210, e.hp, e.maxHp, `${e.hp}/${e.maxHp}`);
      statusLine(ctx, e, x, y + (e.boss ? 222 : 180));
      hit(x - 130, y - 150, 260, 330, "enemy", i);
      if (ui.selected !== null && ui.selected !== undefined) {
        ctx.strokeStyle = "rgba(255,179,64,0.75)"; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
        rr(ctx, x - 132, y - 152, 264, 334, 18); ctx.stroke(); ctx.setLineDash([]);
      }
    });
    // energy orb + piles
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(72, 640, 42, 0, 7); ctx.fill();
    ctx.strokeStyle = "#7a4b00"; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, `${c.energy}/${c.maxEnergy}`, 72, 634, 27, "#2a1a00", "center", 800);
    text(ctx, "ENERGY", 72, 662, 13, "#2a1a00", "center", 800);
    pile(ctx, 150, 592, c.draw.length, "Draw");
    pile(ctx, 1130, 592, c.discard.length, "Discard");
    if (c.exhaust.length) pile(ctx, 1046, 592, c.exhaust.length, "Exhaust");
    // hand: wide enough that every card name stays readable, no overlap
    const n = c.hand.length, cw = 152, ch = 214;
    const span = Math.min(856, n * (cw + 8));
    const startX = 668 - span / 2;
    c.hand.forEach((card, i) => {
      const x = n === 1 ? 668 - cw / 2 : startX + (span - cw) * (i / (n - 1 || 1));
      const lift = ui.hover === i || ui.selected === i;
      const y = 706 - ch - (lift ? 34 : 0);
      const cost = FerryEngine.cardCost(run, card);
      drawCard(ctx, card, x, y, cw, ch, { lift, selected: ui.selected === i, cost, affordable: cost <= c.energy, key: String(i + 1) });
      hit(x, y, cw, ch, "card", i);
    });
    // end turn
    ctx.fillStyle = "#c0392b"; rr(ctx, 1096, 452, 158, 56, 14); ctx.fill();
    ctx.strokeStyle = "#ffb0a6"; ctx.lineWidth = 2.5; rr(ctx, 1096, 452, 158, 56, 14); ctx.stroke();
    text(ctx, "END TURN ⏎", 1175, 481, 21, "#fff", "center", 800);
    hit(1096, 452, 158, 56, "endturn");
    const incoming = FerryEngine.incomingDamage(run);
    text(ctx, incoming ? `Incoming: ${incoming}` : "No attack incoming", 1175, 428, 17, incoming > c.block ? "#ffb0a6" : "#8fe8dd", "center", 700);
    if (run.log.length) text(ctx, run.log[run.log.length - 1], 880, 78, 16, "rgba(246,234,208,0.9)", "center", 600);
  }
  function pile(ctx, x, y, count, label) {
    ctx.fillStyle = "#17384a"; rr(ctx, x, y, 62, 84, 8); ctx.fill();
    ctx.strokeStyle = TEAL; ctx.lineWidth = 2; rr(ctx, x, y, 62, 84, 8); ctx.stroke();
    text(ctx, "九", x + 31, y + 30, 26, AMBER, "center", 800);
    text(ctx, String(count), x + 31, y + 58, 19, PAPER, "center", 800);
    text(ctx, label, x + 31, y + 96, 14, MUTED, "center", 700);
  }
  function nodePos(node) {
    if (node.kind === "start") return { x: 640, y: 640 };
    if (node.kind === "boss") return { x: 640, y: 146 };
    return { x: 300 + node.col * 227, y: 578 - node.row * 54 };
  }
  function drawMap(ctx, run, ui) {
    background(ctx, ui.t);
    topBar(ctx, run);
    text(ctx, "THE CROSSING CHART", 268, 88, 28, PAPER, "center", 800);
    text(ctx, "Choose the next room.", 268, 118, 17, MUTED, "center");
    text(ctx, "The far shore ends the run.", 1012, 88, 17, MUTED, "center");
    const reach = new Set(FerryMap.reachable(run.map, run.currentId).map((n) => n.id));
    for (const node of run.map.nodes) {
      const a = nodePos(node);
      for (const id of node.next) {
        const b = nodePos(run.map.byId[id]);
        ctx.strokeStyle = node.id === run.currentId ? "rgba(255,179,64,0.9)" : "rgba(159,182,195,0.32)";
        ctx.lineWidth = node.id === run.currentId ? 3.5 : 2;
        ctx.setLineDash(node.visited ? [] : [6, 6]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    for (const node of run.map.nodes) {
      const p = nodePos(node);
      const isReach = reach.has(node.id), isHere = node.id === run.currentId;
      const r = node.kind === "boss" ? 40 : 27;
      if (isReach) { ctx.fillStyle = "rgba(255,179,64,0.28)"; ctx.beginPath(); ctx.arc(p.x, p.y, r + 13 + Math.sin(ui.t * 3) * 3, 0, 7); ctx.fill(); }
      ctx.fillStyle = node.visited ? "#1d7a8c" : isReach ? "#7a4b00" : "rgba(16,34,46,0.92)";
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = isHere ? "#fff" : isReach ? AMBER : "rgba(159,182,195,0.6)";
      ctx.lineWidth = isHere || isReach ? 3.5 : 2; ctx.stroke();
      text(ctx, FerryMap.ICONS[node.kind], p.x, p.y + 1, node.kind === "boss" ? 34 : 24, node.visited || isReach ? "#fff8e7" : MUTED, "center", 700);
      if (node.kind === "boss") text(ctx, "MOTHER OF LOW WATER", p.x, p.y - 56, 18, "#ffb0a6", "center", 800);
      else if (isReach) text(ctx, FerryMap.NAMES[node.kind], p.x, p.y - r - 16, 15, GOLD, "center", 700);
      if (isReach) hit(p.x - r - 8, p.y - r - 8, (r + 8) * 2, (r + 8) * 2, "node", node.id);
    }
    text(ctx, "⚔ fight   ☠ elite (relic)   ◈ shop   ☾ rest   ? event   ♜ boss", 640, 700, 17, MUTED, "center", 700);
  }
  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = "rgba(6,20,30,0.9)"; rr(ctx, x, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = "rgba(255,179,64,0.55)"; ctx.lineWidth = 2.5; rr(ctx, x, y, w, h, 20); ctx.stroke();
  }
  function button(ctx, x, y, w, h, label, action, data, color) {
    ctx.fillStyle = color || "#1d7a8c"; rr(ctx, x, y, w, h, 13); ctx.fill();
    ctx.strokeStyle = "rgba(246,234,208,0.7)"; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 13); ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 1, 19, "#fff8e7", "center", 800);
    hit(x, y, w, h, action, data);
  }
  function drawDraft(ctx, run, ui) {
    background(ctx, ui.t); topBar(ctx, run);
    text(ctx, "THE RIVER OFFERS", 640, 104, 36, PAPER, "center", 800);
    text(ctx, `Victory! +${run.draft.gold} gold. Take one card for your deck of ${run.deck.length} — or skip, and stay lean.`, 640, 142, 19, MUTED, "center");
    const choices = run.draft.choices, cw = 218, ch = 306;
    const total = choices.length * cw + (choices.length - 1) * 34;
    choices.forEach((card, i) => {
      const x = 640 - total / 2 + i * (cw + 34), y = 190 - (ui.hover === i ? 14 : 0);
      drawCard(ctx, card, x, y, cw, ch, { lift: ui.hover === i, key: String(i + 1) });
      hit(x, y, cw, ch, "draft", i);
    });
    button(ctx, 520, 548, 240, 58, "SKIP — stay lean", "draft", -1, "#5a3a22");
    text(ctx, "A skipped card never dilutes your draw. Sometimes the best draft is no draft.", 640, 644, 17, MUTED, "center");
  }
  function drawShop(ctx, run, ui) {
    background(ctx, ui.t); topBar(ctx, run);
    text(ctx, "THE TOLL-BOOTH MARKET", 640, 100, 34, PAPER, "center", 800);
    text(ctx, `You carry ◈ ${run.gold} gold. Removal is the strongest purchase early: a thinner deck draws its best cards oftener.`, 640, 136, 18, MUTED, "center");
    run.shop.cards.forEach((item, i) => {
      const x = 190 + i * 300, y = 176;
      if (item.sold) { panel(ctx, x, y, 218, 306); text(ctx, "SOLD", x + 109, y + 153, 30, MUTED, "center", 800); return; }
      drawCard(ctx, item.card, x, y, 218, 306, { lift: ui.hover === i, affordable: run.gold >= item.price });
      button(ctx, x + 29, y + 322, 160, 46, `Buy ◈ ${item.price}`, "buy-card", i, run.gold >= item.price ? "#7a4b00" : "#444");
    });
    if (run.shop.relic && !run.shop.relic.sold) {
      const r = FerryCards.RELICS[run.shop.relic.id];
      panel(ctx, 96, 566, 500, 96);
      text(ctx, `${r.icon}  ${r.name}`, 124, 596, 22, GOLD, "left", 800);
      text(ctx, r.text, 124, 630, 17, PAPER, "left");
      button(ctx, 430, 588, 140, 50, `◈ ${run.shop.relic.price}`, "buy-relic", null, run.gold >= run.shop.relic.price ? "#7a4b00" : "#444");
    }
    if (!run.shop.removed) button(ctx, 660, 588, 300, 52, `Remove a card ◈ ${run.shop.removalPrice}`, "remove-card", null, run.gold >= run.shop.removalPrice ? "#5a3a22" : "#444");
    button(ctx, 1010, 588, 190, 52, "Leave →", "leave", null, "#c0392b");
  }
  function drawRest(ctx, run, ui) {
    background(ctx, ui.t); topBar(ctx, run);
    panel(ctx, 290, 150, 700, 420);
    text(ctx, "☾  A QUIET MOORING", 640, 216, 34, PAPER, "center", 800);
    text(ctx, "The ferry rocks. Somewhere below, the river is deciding", 640, 268, 19, MUTED, "center");
    text(ctx, "whether it likes you. Rest, or sharpen a card for the far shore.", 640, 296, 19, MUTED, "center");
    button(ctx, 380, 360, 520, 62, `Rest — heal 24  (♥ ${run.hp}/${run.maxHp})`, "rest-heal", null, "#1d7a8c");
    const up = run.deck.find((c) => !c.upgraded);
    button(ctx, 380, 446, 520, 62, up ? `Upgrade ${up.name} (+3)` : "Every card already upgraded", "rest-upgrade", null, "#7d4fa6");
  }
  function drawEvent(ctx, run, ui) {
    background(ctx, ui.t); topBar(ctx, run);
    panel(ctx, 240, 140, 800, 440);
    text(ctx, "?  " + run.event.title.toUpperCase(), 640, 212, 32, PAPER, "center", 800);
    wrap(ctx, run.event.body, 640, 276, 660, 28, 20, MUTED);
    run.event.choices.forEach((choice, i) => {
      button(ctx, 340, 356 + i * 92, 600, 68, choice.label, "event", i, i ? "#5a3a22" : "#1d7a8c");
    });
  }
  function drawTitle(ctx, run, ui) {
    background(ctx, ui.t); ferryBoat(ctx, run, ui.t);
    text(ctx, "THE NINTH FERRY", 760, 190, 72, PAPER, "center", 800);
    text(ctx, "a roguelike deckbuilder on black water", 760, 244, 24, GOLD, "center", 600);
    wrap(ctx, "Eight rooms of drowned things stand between your ferry and the far shore. Draft cards, read every intent, ride the Tide — and do not let Mother of Low Water collect the fare.", 760, 306, 620, 30, 20, "#d7e6ee");
    button(ctx, 600, 430, 320, 66, "⛵  BEGIN THE CROSSING", "start", null, "#c0392b");
    text(ctx, "Mouse or keys 1–9 · E ends turn · every run is seeded and replayable", 760, 540, 17, MUTED, "center");
    text(ctx, "Deck 10 · Energy 3 · Hand 5 · Draft 1 of 3, or skip", 760, 572, 17, MUTED, "center");
  }
  function drawEnd(ctx, run, ui, won) {
    background(ctx, ui.t, won ? "" : "boss"); topBar(ctx, run);
    text(ctx, won ? "THE FAR SHORE" : "THE RIVER KEEPS THE FARE", 640, 210, 54, won ? GOLD : "#ffb0a6", "center", 800);
    wrap(ctx, won ? "Mother of Low Water folds her hands. The ninth candle stays lit, the passengers step ashore, and nobody asks what the fare was."
                  : "The lantern goes out politely, the way deep water does everything. The ferry will be back at the dock by morning. It always is.",
         640, 292, 760, 30, 20, "#d7e6ee");
    text(ctx, `Rooms crossed ${Math.max(0, run.floor)} · Fights ${run.stats.fights} · Cards played ${run.stats.cardsPlayed} · Damage dealt ${run.stats.damageDealt} · Deck ${run.deck.length} · Relics ${run.relics.length}`,
         640, 400, 19, MUTED, "center", 700);
    button(ctx, 500, 470, 280, 62, "↻  CROSS AGAIN", "restart", null, "#c0392b");
  }
  function draw(ctx, run, ui) {
    hits = [];
    if (run.screen === "title") drawTitle(ctx, run, ui);
    else if (run.screen === "combat") drawCombat(ctx, run, ui);
    else if (run.screen === "map") drawMap(ctx, run, ui);
    else if (run.screen === "draft") drawDraft(ctx, run, ui);
    else if (run.screen === "shop") drawShop(ctx, run, ui);
    else if (run.screen === "rest") drawRest(ctx, run, ui);
    else if (run.screen === "event") drawEvent(ctx, run, ui);
    else if (run.screen === "won") drawEnd(ctx, run, ui, true);
    else if (run.screen === "lost") drawEnd(ctx, run, ui, false);
    for (const f of ui.floaters || []) {
      ctx.globalAlpha = Math.max(0, f.life);
      text(ctx, f.text, f.x, f.y, 30, f.color, "center", 800);
      ctx.globalAlpha = 1;
    }
    return hits;
  }
  return { draw, drawCard, W, H };
})();
