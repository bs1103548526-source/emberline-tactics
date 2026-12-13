// Board geometry: terrain costs, Dijkstra movement, line of sight, ranges.
import { COLS, ROWS, TERRAIN } from "./data.js";

export const key = (x, y) => x + "," + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tileAt = (map, x, y) => map.rows[y][x];
export const terrainAt = (map, x, y) => TERRAIN[tileAt(map, x, y)];

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Every tile a unit can end its move on, with the cheapest path to each.
// Enemies block passage; allies can be passed through but not stopped on.
export function reachableTiles(map, units, unit, movePoints) {
  const best = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] });
  const queue = [best.get(start)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const terrain = terrainAt(map, x, y);
      if (terrain.cost >= 99) continue;
      const occupant = unitAt(units, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.cost;
      if (cost > movePoints) continue;
      const k = key(x, y);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      best.set(k, node);
      queue.push(node);
    }
  }
  // Cannot stop on an occupied tile (other than your own start).
  for (const [k, node] of [...best]) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

// Walls block shots; forests and hills do not (they give cover instead).
export function hasLineOfSight(map, a, b) {
  let x = a.x, y = a.y;
  const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
  const adx = Math.abs(b.x - a.x), ady = Math.abs(b.y - a.y);
  let err = adx - ady;
  for (let guard = 0; guard < 64; guard++) {
    if (x === b.x && y === b.y) return true;
    const e2 = 2 * err;
    if (e2 > -ady) { err -= ady; x += dx; }
    if (e2 < adx) { err += adx; y += dy; }
    if ((x !== b.x || y !== b.y) && tileAt(map, x, y) === "#") return false;
  }
  return true;
}

export function tilesInRange(map, unit, ability) {
  const out = [];
  const hillBonus = tileAt(map, unit.x, unit.y) === "H" && ability.max > 1 ? 1 : 0;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= ability.min && d <= ability.max + hillBonus) out.push({ x, y, d });
    }
  }
  return out;
}

// Flanking: an ally of the attacker stands on the far side of the target.
export function isFlanked(units, attacker, target) {
  const dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
  if (dx === 0 && dy === 0) return false;
  const beyond = unitAt(units, target.x + dx, target.y + dy);
  return Boolean(beyond && beyond.side === attacker.side && beyond !== attacker);
}

export function plusTiles(center) {
  return [center, { x: center.x + 1, y: center.y }, { x: center.x - 1, y: center.y },
    { x: center.x, y: center.y + 1 }, { x: center.x, y: center.y - 1 }]
    .filter((t) => inBoard(t.x, t.y));
}
