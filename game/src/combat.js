// Combat maths: the forecast the player reads is the roll the game makes.
import { tileAt, terrainAt, isFlanked, dist } from "./board.js";

export function forecast(map, units, attacker, target, ability, boons) {
  const reasons = [];
  let hit = ability.hit;
  let dmg = ability.dmg;
  if (attacker.side === "hero") {
    dmg += boons.edge || 0;
    hit += boons.focus || 0;
  }
  const atkTile = tileAt(map, attacker.x, attacker.y);
  const defTile = tileAt(map, target.x, target.y);
  if (atkTile === "H" && ability.max > 1) {
    dmg += 2; hit += 10;
    reasons.push("High ground +2 dmg, +10 hit");
  }
  const cover = terrainAt(map, target.x, target.y).cover;
  if (cover > 0 && ability.max > 1) {
    hit -= cover;
    reasons.push(terrainAt(map, target.x, target.y).name + " cover -" + cover + " hit");
  }
  if (isFlanked(units, attacker, target)) {
    hit += 15; dmg += 2;
    reasons.push("Flanked! +15 hit, +2 dmg");
  }
  if (target.marked > 0 && dmg > 0) {
    dmg += 3;
    reasons.push("Hunter's Mark +3 dmg");
  }
  if (ability.id === "smite" && target.burning > 0) {
    dmg += 4;
    reasons.push("Burning target +4 dmg");
  }
  if (ability.id === "bolt" && atkTile === "E") {
    dmg += 3;
    reasons.push("Standing in embers +3 dmg");
  }
  if (defTile === "H" && ability.max === 1) {
    hit -= 10;
    reasons.push("Target holds high rock -10 hit");
  }
  hit = Math.max(5, Math.min(100, hit));
  const crit = dmg > 0 ? 10 : 0;
  // Counterattack: a surviving defender with a melee/ranged basic in reach.
  let counter = null;
  if (dmg > 0 && target.hp > dmg) {
    const basic = target.abilities[0];
    const d = dist(attacker, target);
    if (d >= basic.min && d <= basic.max && basic.dmg > 0) {
      counter = Math.ceil(basic.dmg / 2);
    }
  }
  return { hit, dmg, crit, counter, reasons };
}

export function applyDamage(target, amount) {
  let left = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed;
    left -= absorbed;
  }
  target.hp = Math.max(0, target.hp - left);
  return left;
}
