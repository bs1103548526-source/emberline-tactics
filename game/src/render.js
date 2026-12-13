// All painting: terrain, unit silhouettes, overlays, panels and screens.
import { COLS, ROWS, TERRAIN } from "./data.js";
import { key, tileAt } from "./board.js";

export const TILE = 72;
export const BX = 28;
export const BY = 104;
export const PANEL_X = 844;
export const W = 1280;
export const H = 720;

const INK = "#f3ead8";
const DIM = "#a9b0c9";
const GOLD = "#ffc46e";

function hash2(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = "rgba(18,21,38,0.92)") {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,196,110,0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = "left", bold = false) {
  ctx.font = (bold ? "bold " : "") + size + "px Georgia, serif";
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color = DIM, lineH = 19) {
  ctx.font = size + "px Georgia, serif";
  const words = str.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color);
      line = ""; yy += lineH;
    }
    line += word + " ";
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color);
  return yy + lineH;
}

const TILE_COLORS = {
  ".": ["#3d5a3a", "#46663f"], F: ["#2c4a30", "#33543a"], H: ["#6b6257", "#776c5f"],
  "~": ["#27567e", "#2d6391"], B: ["#7a5a36", "#86653d"], "#": ["#4a4658", "#554f66"],
  S: ["#5c5a3a", "#68653f"], E: ["#5c3423", "#6b3d27"],
};

function drawTile(ctx, map, x, y, time) {
  const ch = tileAt(map, x, y);
  const px = BX + x * TILE, py = BY + y * TILE;
  const [a, b] = TILE_COLORS[ch];
  ctx.fillStyle = (x + y) % 2 ? a : b;
  ctx.fillRect(px, py, TILE, TILE);
  // deterministic speckle so the meadow is not flat
  for (let i = 0; i < 7; i++) {
    const sx = px + 6 + hash2(x, y, i) * (TILE - 12);
    const sy = py + 6 + hash2(y, x, i + 9) * (TILE - 12);
    ctx.fillStyle = "rgba(255,255,255,0.05)";
    ctx.fillRect(sx, sy, 3, 3);
  }
  if (ch === "F") {
    for (const [ox, oy, s] of [[20, 44, 1], [48, 38, 0.8], [34, 56, 0.65]]) {
      ctx.fillStyle = "#5a3d22";
      ctx.fillRect(px + ox - 2, py + oy, 4, 10 * s);
      ctx.fillStyle = "#1d3a24";
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 30 * s);
      ctx.lineTo(px + ox - 14 * s, py + oy + 2);
      ctx.lineTo(px + ox + 14 * s, py + oy + 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#275233";
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - 30 * s);
      ctx.lineTo(px + ox - 8 * s, py + oy - 8 * s);
      ctx.lineTo(px + ox + 8 * s, py + oy - 8 * s);
      ctx.closePath(); ctx.fill();
    }
  } else if (ch === "H") {
    ctx.fillStyle = "#8a7f6e";
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 58); ctx.lineTo(px + 30, py + 22); ctx.lineTo(px + 48, py + 40);
    ctx.lineTo(px + 64, py + 58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#a39884";
    ctx.beginPath();
    ctx.moveTo(px + 30, py + 22); ctx.lineTo(px + 40, py + 34); ctx.lineTo(px + 24, py + 36);
    ctx.closePath(); ctx.fill();
    text(ctx, "▲", px + TILE - 14, py + 18, 13, "#e8dcc0", "center", true);
  } else if (ch === "~") {
    ctx.strokeStyle = "rgba(170,220,255,0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20 + Math.sin(time / 500 + x + i) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 24, wy - 6, px + 40, wy);
      ctx.quadraticCurveTo(px + 54, wy + 6, px + 66, wy);
      ctx.stroke();
    }
  } else if (ch === "B") {
    ctx.fillStyle = "#93703f";
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 6 + i * 17, TILE - 6, 12);
    ctx.fillStyle = "#5f4525";
    ctx.fillRect(px + 3, py + 3, 6, TILE - 6);
    ctx.fillRect(px + TILE - 9, py + 3, 6, TILE - 6);
  } else if (ch === "#") {
    ctx.fillStyle = "#5d5770";
    ctx.fillRect(px + 6, py + 14, TILE - 12, TILE - 20);
    ctx.fillStyle = "#6d6584";
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if (hash2(x + c, y + r, 4) > 0.25) ctx.fillRect(px + 10 + c * 19, py + 18 + r * 16, 15, 11);
      }
    }
    ctx.fillStyle = "#3c3850";
    ctx.fillRect(px + 6, py + 14, TILE - 12, 5);
  } else if (ch === "S") {
    const glow = 0.5 + Math.sin(time / 400 + x) * 0.2;
    const grad = ctx.createRadialGradient(px + 36, py + 36, 4, px + 36, py + 36, 38);
    grad.addColorStop(0, "rgba(255,214,120," + glow + ")");
    grad.addColorStop(1, "rgba(255,214,120,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = "#3a3325";
    ctx.fillRect(px + 33, py + 30, 6, 30);
    ctx.fillStyle = "#ffd166";
    roundRect(ctx, px + 26, py + 12, 20, 22, 4); ctx.fill();
    ctx.strokeStyle = "#3a3325"; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, "✚", px + 36, py + 66, 14, "#ffe9a8", "center", true);
  } else if (ch === "E") {
    for (let i = 0; i < 9; i++) {
      const ex = px + 8 + hash2(x, y, i + 20) * 56;
      const ey = py + 10 + hash2(y, x, i + 30) * 52;
      const flicker = 0.55 + Math.sin(time / 160 + i * 1.7 + x) * 0.4;
      ctx.fillStyle = "rgba(255," + Math.floor(110 + flicker * 90) + ",40," + flicker + ")";
      ctx.beginPath(); ctx.arc(ex, ey, 3.4, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, "♨", px + TILE - 13, py + 18, 14, "#ffb84d", "center", true);
  }
  ctx.strokeStyle = "rgba(10,12,24,0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// Distinct silhouettes per class so units read at a glance when shrunk.
function drawUnitBody(ctx, unit, cx, cy, time) {
  const c = unit.color, d = unit.dark;
  const bob = Math.sin(time / 420 + unit.id * 1.3) * 1.6;
  cy += bob;
  ctx.save();
  ctx.translate(cx, cy);
  // shadow
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(0, 24 - bob, 17, 6, 0, 0, Math.PI * 2); ctx.fill();

  if (unit.cls === "blade") {
    ctx.fillStyle = d; // cloak
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-15, 22); ctx.lineTo(15, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -14, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#eef2ff"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(24, -16); ctx.stroke(); // sword
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(7, 2); ctx.lineTo(15, 8); ctx.stroke();
  } else if (unit.cls === "archer") {
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(-13, 22); ctx.lineTo(13, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f2c99a"; ctx.beginPath(); ctx.arc(0, -13, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c; // hood
    ctx.beginPath(); ctx.arc(0, -15, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(13, -2, 17, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke(); // bow
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.2;
    const bx = 13 + Math.cos(Math.PI / 2.4) * 17, by = Math.sin(Math.PI / 2.4) * 17;
    ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(bx, by); ctx.stroke();
  } else if (unit.cls === "mage") {
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(-14, 22); ctx.lineTo(14, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f2c99a"; ctx.beginPath(); ctx.arc(0, -11, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c; // tall hat
    ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(13, -16); ctx.lineTo(3, -38); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#6b4423"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(15, 20); ctx.lineTo(18, -18); ctx.stroke(); // staff
    const glow = 0.7 + Math.sin(time / 200 + unit.id) * 0.3;
    ctx.fillStyle = "rgba(255,150,60," + glow + ")";
    ctx.beginPath(); ctx.arc(18, -22, 6, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === "cleric") {
    ctx.fillStyle = "#f5eedd";
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(-14, 22); ctx.lineTo(14, 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = c; ctx.fillRect(-14, 12, 28, 5);
    ctx.fillStyle = "#f2c99a"; ctx.beginPath(); ctx.arc(0, -14, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; // halo
    ctx.beginPath(); ctx.ellipse(0, -27, 11, 4, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillRect(14, -12, 4, 18); ctx.fillRect(9, -7, 14, 4); // lantern cross
  } else if (unit.cls === "husk") {
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.ellipse(0, 4, 16, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(-3, -12, 11, 10, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1a1426";
    ctx.beginPath(); ctx.arc(-7, -13, 2.6, 0, Math.PI * 2); ctx.arc(2, -14, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = d; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(-21, 16); ctx.moveTo(13, 2); ctx.lineTo(21, 14); ctx.stroke();
  } else if (unit.cls === "spitter") {
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.ellipse(0, 8, 15, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c; // swollen sac
    ctx.beginPath(); ctx.ellipse(0, -8, 13, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(220,255,170,0.8)";
    ctx.beginPath(); ctx.arc(-4, -13, 4, 0, Math.PI * 2); ctx.arc(5, -6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#20300f";
    ctx.beginPath(); ctx.ellipse(0, 2, 5, 3.4, 0, 0, Math.PI * 2); ctx.fill(); // mouth
  } else if (unit.cls === "brute") {
    ctx.fillStyle = d;
    roundRect(ctx, -19, -14, 38, 38, 9); ctx.fill();
    ctx.fillStyle = c;
    roundRect(ctx, -15, -20, 30, 24, 8); ctx.fill();
    ctx.strokeStyle = "#e8dcc0"; ctx.lineWidth = 4; ctx.lineCap = "round"; // horns
    ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(-24, -27); ctx.moveTo(14, -16); ctx.lineTo(24, -27); ctx.stroke();
    ctx.fillStyle = "#2a0f08";
    ctx.beginPath(); ctx.arc(-6, -9, 2.8, 0, Math.PI * 2); ctx.arc(6, -9, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-7, 0, 14, 3.4);
    ctx.fillStyle = "rgba(255,120,50,0.85)"; // ember cracks
    ctx.fillRect(-12, 8, 9, 2.6); ctx.fillRect(4, 14, 10, 2.6);
  } else if (unit.cls === "wraith") {
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(-14, 20);
    ctx.quadraticCurveTo(-17, -16, 0, -24);
    ctx.quadraticCurveTo(17, -16, 14, 20);
    ctx.lineTo(8, 12); ctx.lineTo(3, 21); ctx.lineTo(-3, 12); ctx.lineTo(-8, 21);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#12303f";
    ctx.beginPath(); ctx.ellipse(-5, -11, 3, 5, 0, 0, Math.PI * 2); ctx.ellipse(5, -11, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -1, 3.4, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (unit.cls === "warden") {
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(-18, 24); ctx.lineTo(18, 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2e2410"; ctx.beginPath(); ctx.arc(0, -18, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = GOLD; // crown of lanterns
    for (const ox of [-13, 0, 13]) { roundRect(ctx, ox - 5, -40, 10, 13, 3); ctx.fill(); }
    ctx.strokeStyle = "#6b4a08"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-13, -27); ctx.lineTo(13, -27); ctx.stroke();
    ctx.fillStyle = "#ffd166"; ctx.beginPath(); ctx.arc(-5, -18, 2.6, 0, Math.PI * 2); ctx.arc(5, -18, 2.6, 0, Math.PI * 2); ctx.fill();
    const glow = 0.65 + Math.sin(time / 260) * 0.3; // held lantern
    ctx.fillStyle = "rgba(255,190,80," + glow + ")";
    roundRect(ctx, 16, -6, 15, 19, 4); ctx.fill();
    ctx.strokeStyle = "#6b4a08"; ctx.stroke();
  }
  ctx.restore();
}

function drawUnit(ctx, unit, state) {
  const cx = BX + unit.px * TILE + TILE / 2;
  const cy = BY + unit.py * TILE + TILE / 2;
  const isActive = state.activeId === unit.id && state.phase === "battle";
  // team ring
  ctx.beginPath();
  ctx.ellipse(cx, cy + 25, 24, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = unit.side === "hero" ? "rgba(80,170,255,0.4)" : "rgba(255,80,80,0.4)";
  ctx.fill();
  ctx.strokeStyle = unit.side === "hero" ? "#6fc3ff" : "#ff7a6b";
  ctx.lineWidth = isActive ? 3.5 : 2;
  ctx.stroke();
  if (isActive) {
    const pulse = 1 + Math.sin(state.time / 220) * 0.08;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 25, 29 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, "▼", cx, cy - 46 + Math.sin(state.time / 220) * 3, 17, GOLD, "center", true);
  }
  if (unit.flash > 0) {
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.75, unit.flash) + ")";
    ctx.fill();
  }
  drawUnitBody(ctx, unit, cx, cy, state.time);
  if (unit.shield > 0) {
    ctx.beginPath(); ctx.arc(cx, cy - 2, 31, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(140,220,255,0.85)"; ctx.lineWidth = 2.5; ctx.stroke();
    text(ctx, "⛨" + unit.shield, cx + 24, cy - 24, 13, "#aee6ff", "center", true);
  }
  // HP bar
  const bw = 52, bx = cx - bw / 2, by = cy + 30;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  roundRect(ctx, bx - 1, by - 1, bw + 2, 9, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#69d66f" : frac > 0.25 ? "#ffb84d" : "#ff5a4d";
  if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 7, 3); ctx.fill(); }
  text(ctx, unit.hp + "/" + unit.maxHp, cx, by + 7, 10.5, "#fff", "center", true);
  // status pips
  let pip = "";
  if (unit.burning > 0) pip += "♨";
  if (unit.slowed > 0) pip += "❄";
  if (unit.marked > 0) pip += "◎";
  if (pip) text(ctx, pip, cx - 26, cy - 26, 15, "#ffd166", "center", true);
  if (unit.done && state.phase === "battle" && !isActive) {
    ctx.fillStyle = "rgba(10,12,24,0.35)";
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
  }
}

export function buttonRects(state) {
  const rects = [];
  if (state.phase === "title") {
    rects.push({ id: "start", x: 440, y: 548, w: 400, h: 64 });
  } else if (state.phase === "boon") {
    state.boonChoices.forEach((boon, i) => {
      rects.push({ id: "boon" + i, x: 190 + i * 310, y: 300, w: 280, h: 190 });
    });
  } else if (state.phase === "win" || state.phase === "lose") {
    rects.push({ id: "restart", x: 440, y: 520, w: 400, h: 60 });
  } else if (state.phase === "battle") {
    const active = state.units.find((u) => u.id === state.activeId);
    if (active && active.side === "hero") {
      active.abilities.forEach((ability, i) => {
        rects.push({ id: "ability" + i, x: PANEL_X + 16, y: 252 + i * 62, w: 376, h: 54 });
      });
      rects.push({ id: "endturn", x: PANEL_X + 16, y: 446, w: 376, h: 48 });
    }
  }
  return rects;
}

function drawTopBar(ctx, state) {
  panel(ctx, 16, 12, W - 32, 80, "rgba(16,19,34,0.95)");
  text(ctx, "EMBERLINE TACTICS", 34, 44, 25, GOLD, "left", true);
  text(ctx, state.map.name + "  ·  Round " + state.round, 34, 72, 16, DIM);
  const heroes = state.units.filter((u) => u.side === "hero" && u.hp > 0).length;
  const foes = state.units.filter((u) => u.side === "foe" && u.hp > 0).length;
  text(ctx, "Heroes " + heroes + "  vs  Foes " + foes, 470, 44, 18, INK, "left", true);
  text(ctx, state.muted ? "Sound off (M)" : "Sound on (M)", 470, 72, 14, DIM);
  // turn order chips
  text(ctx, "TURN ORDER →", 690, 34, 13, DIM, "left", true);
  const order = state.order
    .map((id) => state.units.find((u) => u.id === id))
    .filter((u) => u && u.hp > 0);
  order.forEach((unit, i) => {
    const x = 690 + i * 52, y = 42;
    const active = unit.id === state.activeId;
    roundRect(ctx, x, y, 46, 42, 9);
    ctx.fillStyle = active ? "#5a4310" : unit.done ? "rgba(60,64,84,0.55)" : "rgba(40,45,72,0.9)";
    ctx.fill();
    ctx.strokeStyle = active ? GOLD : unit.side === "hero" ? "#6fc3ff" : "#ff7a6b";
    ctx.lineWidth = active ? 3 : 1.6;
    ctx.stroke();
    text(ctx, unit.glyph, x + 23, y + 24, 19, unit.color, "center", true);
    text(ctx, unit.hp + "", x + 23, y + 38, 11, INK, "center", true);
  });
}

function drawPanel(ctx, state) {
  const x = PANEL_X, w = W - PANEL_X - 16;
  panel(ctx, x, BY, w, ROWS * TILE);
  const active = state.units.find((u) => u.id === state.activeId);
  const hoverUnit = state.hover
    ? state.units.find((u) => u.hp > 0 && u.x === state.hover.x && u.y === state.hover.y)
    : null;
  const shown = hoverUnit || active;
  if (!shown) return;
  const isActiveHero = active && active.side === "hero" && state.phase === "battle";

  // unit card
  ctx.beginPath(); ctx.arc(x + 42, BY + 42, 27, 0, Math.PI * 2);
  ctx.fillStyle = shown.dark; ctx.fill();
  ctx.strokeStyle = shown.side === "hero" ? "#6fc3ff" : "#ff7a6b";
  ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, shown.glyph, x + 42, BY + 52, 27, shown.color, "center", true);
  const title = shown.side === "hero" ? shown.hero + " · " + shown.name : shown.name;
  text(ctx, title, x + 80, BY + 36, 21, INK, "left", true);
  text(ctx, "HP " + shown.hp + "/" + shown.maxHp +
    (shown.shield ? "  ⛨" + shown.shield : "") +
    "   Move " + shown.move + "   Speed " + shown.speed, x + 80, BY + 60, 15, DIM);
  const statuses = [];
  if (shown.burning > 0) statuses.push("♨ Burning");
  if (shown.slowed > 0) statuses.push("❄ Slowed");
  if (shown.marked > 0) statuses.push("◎ Marked +3");
  if (statuses.length) text(ctx, statuses.join("   "), x + 80, BY + 80, 14, "#ffd166", "left", true);
  wrap(ctx, shown.blurb, x + 16, BY + 102, w - 32, 14.5, DIM, 18);

  if (state.phase === "battle" && active) {
    text(ctx, active.side === "hero"
      ? (state.moved ? "Now strike — or End Turn." : "Blue tiles: move. Then strike.")
      : "Enemy turn — " + active.name + " is thinking…",
      x + 16, BY + 140, 15.5, GOLD, "left", true);
  }

  // ability buttons (active hero) or ability list (anyone else)
  const abilityOwner = isActiveHero ? active : shown;
  abilityOwner.abilities.forEach((ability, i) => {
    const bx = x + 16, by = 252 + i * 62, bw = w - 32, bh = 54;
    const selected = isActiveHero && state.selectedAbility === i && !state.acted;
    const cooling = abilityOwner.cooldowns[ability.id] > 0;
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fillStyle = selected ? "#6b4a10" : cooling ? "rgba(50,54,76,0.8)" : "rgba(38,44,74,0.95)";
    ctx.fill();
    ctx.strokeStyle = selected ? GOLD : "rgba(169,176,201,0.4)";
    ctx.lineWidth = selected ? 3 : 1.4;
    ctx.stroke();
    text(ctx, (i + 1) + "  " + ability.icon + " " + ability.name, bx + 14, by + 24, 17.5,
      cooling ? DIM : INK, "left", true);
    const range = ability.min === ability.max ? "range " + ability.max
      : "range " + ability.min + "–" + ability.max;
    text(ctx, cooling ? "cooldown " + abilityOwner.cooldowns[ability.id]
      : range + (ability.cd ? " · cd " + ability.cd : ""), bx + bw - 12, by + 24, 13.5, GOLD, "right", true);
    text(ctx, ability.text, bx + 14, by + 44, 13, DIM);
  });

  if (isActiveHero) {
    const bx = x + 16, by = 446, bw = w - 32;
    roundRect(ctx, bx, by, bw, 48, 10);
    ctx.fillStyle = state.acted ? "#7a4d10" : "rgba(58,64,98,0.95)";
    ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, state.acted ? "END TURN  (E)  ✓" : "END TURN  (E)", bx + bw / 2, by + 31, 19, INK, "center", true);
  }

  // forecast / terrain box
  const fy = 510;
  if (state.forecastInfo) {
    const { attacker, target, ability, f } = state.forecastInfo;
    panel(ctx, x + 16, fy, w - 32, 104, "rgba(52,26,18,0.95)");
    text(ctx, ability.icon + " " + ability.name + "  →  " + (target.hero || target.name),
      x + 30, fy + 28, 17, GOLD, "left", true);
    if (ability.kind === "heal") {
      text(ctx, "Heal " + Math.abs(ability.dmg) + " HP · certain", x + 30, fy + 56, 19, "#8aff9a", "left", true);
    } else if (ability.kind === "shield" || ability.kind === "mark") {
      text(ctx, ability.text, x + 30, fy + 56, 15, INK);
    } else {
      text(ctx, f.dmg + " damage · " + f.hit + "% hit · " + f.crit + "% crit",
        x + 30, fy + 56, 19, "#ffb09a", "left", true);
      if (f.counter) text(ctx, "Counterattack: " + f.counter + " back", x + 30, fy + 80, 14.5, "#ff8a7a");
    }
    if (f.reasons.length) {
      text(ctx, f.reasons.join(" · "), x + 30, fy + 98, 12.5, DIM);
    }
    void attacker;
  } else if (state.hover) {
    const terrain = TERRAIN[tileAt(state.map, state.hover.x, state.hover.y)];
    panel(ctx, x + 16, fy, w - 32, 104, "rgba(24,30,52,0.95)");
    text(ctx, terrain.name, x + 30, fy + 30, 18, INK, "left", true);
    wrap(ctx, terrain.note, x + 30, fy + 56, w - 60, 14.5, DIM, 19);
  } else {
    panel(ctx, x + 16, fy, w - 32, 104, "rgba(24,30,52,0.95)");
    text(ctx, "Objective", x + 30, fy + 30, 18, GOLD, "left", true);
    wrap(ctx, state.map.goal, x + 30, fy + 56, w - 60, 14.5, DIM, 19);
  }

  // combat log
  const ly = 628;
  state.log.slice(-3).forEach((line, i) => {
    const shown = line.length > 54 ? line.slice(0, 53) + "…" : line;
    text(ctx, "· " + shown, x + 16, ly + i * 19, 13.5, i === 2 ? INK : DIM);
  });
}

function drawOverlays(ctx, state) {
  const active = state.units.find((u) => u.id === state.activeId);
  if (state.phase !== "battle" || !active || active.side !== "hero" || state.busy) return;
  // reachable move tiles
  if (!state.moved) {
    for (const node of state.reachable.values()) {
      if (node.x === active.x && node.y === active.y) continue;
      const px = BX + node.x * TILE, py = BY + node.y * TILE;
      ctx.fillStyle = "rgba(90,170,255,0.17)";
      ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = "rgba(140,205,255,0.75)";
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
    }
    // path preview to hovered tile
    if (state.hover) {
      const node = state.reachable.get(key(state.hover.x, state.hover.y));
      if (node && node.path.length > 1) {
        ctx.strokeStyle = "#ffe9a8";
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        node.path.forEach((p, i) => {
          const cx = BX + p.x * TILE + TILE / 2, cy = BY + p.y * TILE + TILE / 2;
          if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        text(ctx, node.cost + " move", BX + state.hover.x * TILE + TILE / 2,
          BY + state.hover.y * TILE + 16, 13, "#ffe9a8", "center", true);
      }
    }
  }
  // targetable tiles for the chosen ability
  if (!state.acted) {
    for (const t of state.targetTiles) {
      const px = BX + t.x * TILE, py = BY + t.y * TILE;
      const friendly = t.friendly;
      ctx.strokeStyle = friendly ? "#8aff9a" : "#ff5a4d";
      ctx.lineWidth = 3;
      const m = 6, len = 16;
      ctx.beginPath();
      ctx.moveTo(px + m, py + m + len); ctx.lineTo(px + m, py + m); ctx.lineTo(px + m + len, py + m);
      ctx.moveTo(px + TILE - m - len, py + m); ctx.lineTo(px + TILE - m, py + m); ctx.lineTo(px + TILE - m, py + m + len);
      ctx.moveTo(px + TILE - m, py + TILE - m - len); ctx.lineTo(px + TILE - m, py + TILE - m); ctx.lineTo(px + TILE - m - len, py + TILE - m);
      ctx.moveTo(px + m + len, py + TILE - m); ctx.lineTo(px + m, py + TILE - m); ctx.lineTo(px + m, py + TILE - m - len);
      ctx.stroke();
      if (t.aoe) {
        ctx.fillStyle = "rgba(255,110,60,0.20)";
        ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
      }
    }
  }
  // keyboard cursor
  if (state.cursor) {
    const px = BX + state.cursor.x * TILE, py = BY + state.cursor.y * TILE;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.setLineDash([]);
  }
}

function drawEffects(ctx, state) {
  for (const p of state.projectiles) {
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / 500));
    text(ctx, f.text, f.x, f.y, f.size, f.color, "center", true);
  }
  ctx.globalAlpha = 1;
}

function dimScreen(ctx, alpha = 0.62) {
  ctx.fillStyle = "rgba(8,10,20," + alpha + ")";
  ctx.fillRect(0, 0, W, H);
}

function bigButton(ctx, rect, label) {
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  grad.addColorStop(0, "#a86a14");
  grad.addColorStop(1, "#7a4a0c");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 9, 26, "#fff7e6", "center", true);
}

function drawTitle(ctx, state) {
  dimScreen(ctx, 0.55);
  panel(ctx, 240, 86, 800, 540, "rgba(14,17,32,0.94)");
  text(ctx, "EMBERLINE", W / 2, 188, 72, GOLD, "center", true);
  text(ctx, "T A C T I C S", W / 2, 238, 40, INK, "center", true);
  text(ctx, "Four heroes. Three maps. One lantern-lit war against the ash.",
    W / 2, 282, 19, DIM, "center");
  const lines = [
    "⚔  Units act in TURN ORDER (top bar) — move on blue tiles, then strike a red target.",
    "➶  Every attack previews damage, hit %, crit and counterattack before you commit.",
    "🌲 Pinewood cover · ▲ high rock (+range) · ♨ embers burn · ✚ shrines heal · flank for +15 hit.",
    "◎  Combine abilities: Mark → burn → smite. The enemy focuses your wounded — shield them.",
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 338 + i * 36, 17.5, INK, "center"));
  text(ctx, "Mouse or WASD + Enter · 1–3 abilities · E end turn · Tab inspect next hero",
    W / 2, 502, 15, DIM, "center");
  bigButton(ctx, buttonRects(state)[0], "▶  BEGIN THE CAMPAIGN");
}

function drawBoon(ctx, state) {
  dimScreen(ctx, 0.6);
  text(ctx, "MAP CLEARED!", W / 2, 150, 52, GOLD, "center", true);
  text(ctx, "The lanterns flare. Choose one boon for the road ahead:",
    W / 2, 196, 20, INK, "center");
  const rects = buttonRects(state);
  state.boonChoices.forEach((boon, i) => {
    const r = rects[i];
    panel(ctx, r.x, r.y, r.w, r.h, "rgba(24,28,52,0.97)");
    text(ctx, ["✦", "➤", "⚔", "◎"][i % 4], r.x + r.w / 2, r.y + 62, 40, GOLD, "center", true);
    text(ctx, boon.name, r.x + r.w / 2, r.y + 108, 23, INK, "center", true);
    wrap(ctx, boon.text, r.x + 24, r.y + 140, r.w - 48, 16, DIM, 21);
  });
  text(ctx, "Heroes heal 40% between maps. Fallen heroes return, wounded.",
    W / 2, 560, 16, DIM, "center");
}

function drawEnd(ctx, state) {
  dimScreen(ctx, 0.62);
  panel(ctx, 300, 130, 680, 470, "rgba(14,17,32,0.95)");
  if (state.phase === "win") {
    text(ctx, "🏮 THE LANTERNS HOLD", W / 2, 226, 44, GOLD, "center", true);
    text(ctx, "The Warden's light goes out. The emberline is yours.",
      W / 2, 272, 19, INK, "center");
    const stars = state.stars || 1;
    text(ctx, "★".repeat(stars) + "☆".repeat(3 - stars), W / 2, 348, 56, GOLD, "center", true);
    text(ctx, "Finished in " + state.totalRounds + " rounds · " +
      state.units.filter((u) => u.side === "hero" && u.hp > 0).length + " heroes standing",
      W / 2, 400, 18, DIM, "center");
    text(ctx, "Try ?seed=anotherword for a different roll of every die.",
      W / 2, 442, 15, DIM, "center");
  } else {
    text(ctx, "THE ASH PREVAILS", W / 2, 226, 44, "#ff8a7a", "center", true);
    text(ctx, "Your heroes fall on " + state.map.name + ".",
      W / 2, 272, 19, INK, "center");
    text(ctx, "Use pinewood cover, mark the brute, and never end a turn",
      W / 2, 330, 17, DIM, "center");
    text(ctx, "in the open next to three enemies.", W / 2, 358, 17, DIM, "center");
  }
  bigButton(ctx, buttonRects(state)[0], "↻  PLAY AGAIN");
}

export function drawScene(ctx, state) {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#171b30");
  bg.addColorStop(1, "#10131f");
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, W + 40, H + 40);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTile(ctx, state.map, x, y, state.time);
  }
  panel(ctx, BX - 6, BY - 6, COLS * TILE + 12, ROWS * TILE + 12, "rgba(0,0,0,0)");
  drawOverlays(ctx, state);
  const sorted = [...state.units].filter((u) => u.hp > 0).sort((a, b) => a.py - b.py);
  for (const unit of sorted) drawUnit(ctx, unit, state);
  drawEffects(ctx, state);
  drawTopBar(ctx, state);
  drawPanel(ctx, state);

  if (state.banner && state.banner.life > 0) {
    ctx.globalAlpha = Math.min(1, state.banner.life / 400);
    panel(ctx, 290, 300, 500, 76, "rgba(14,17,32,0.92)");
    text(ctx, state.banner.text, 540, 350, 30, GOLD, "center", true);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  if (state.phase === "title") drawTitle(ctx, state);
  else if (state.phase === "boon") drawBoon(ctx, state);
  else if (state.phase === "win" || state.phase === "lose") drawEnd(ctx, state);
}
