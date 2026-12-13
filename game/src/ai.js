// Enemy brain: it reads the board, focuses the weak, and uses its specials.
import { reachableTiles, dist, tileAt, plusTiles } from "./board.js";
import { forecast } from "./combat.js";

// Score every (destination, ability, target) the enemy could take this turn
// and return the best plan. expected damage, kills and focus fire all count.
export function planEnemyTurn(map, units, enemy, boons) {
  const heroes = units.filter((u) => u.side === "hero" && u.hp > 0);
  if (!heroes.length) return null;
  const movePoints = Math.max(1, enemy.move - (enemy.slowed > 0 ? 2 : 0));
  const spots = [...reachableTiles(map, units, enemy, movePoints).values()];
  let best = null;

  const consider = (score, plan) => {
    if (!best || score > best.score) best = { score, ...plan };
  };

  for (const spot of spots) {
    const ghost = { ...enemy, x: spot.x, y: spot.y };
    for (const ability of enemy.abilities) {
      if (enemy.cooldowns[ability.id] > 0) continue;
      if (ability.kind === "nova") {
        for (const hero of heroes) {
          const d = dist(ghost, hero);
          if (d < ability.min || d > ability.max) continue;
          const caught = heroes.filter((h) =>
            plusTiles(hero).some((t) => t.x === h.x && t.y === h.y));
          let score = 0;
          for (const h of caught) {
            const f = forecast(map, units, ghost, h, ability, boons);
            score += (f.dmg * f.hit) / 100 + (f.dmg >= h.hp ? 14 : 0);
          }
          if (caught.length >= 2) score += 6; // splash is worth saving for
          consider(score, { spot, ability, target: hero });
        }
        continue;
      }
      for (const hero of heroes) {
        const d = dist(ghost, hero);
        if (d < ability.min || d > ability.max) continue;
        const f = forecast(map, units, ghost, hero, ability, boons);
        let score = (f.dmg * f.hit) / 100;
        if (f.dmg >= hero.hp) score += 16;              // finish them
        score += (30 - hero.hp) * 0.12;                  // focus the wounded
        if (hero.cls === "cleric" || hero.cls === "mage") score += 2.5;
        if (tileAt(map, spot.x, spot.y) === "F") score += 1.2; // take cover
        if (tileAt(map, spot.x, spot.y) === "H") score += 1.2; // take high rock
        if (tileAt(map, spot.x, spot.y) === "E") score -= 3;   // avoid embers
        consider(score, { spot, ability, target: hero });
      }
    }
    // No attack from here: value closing on the nearest hero, in cover.
    const nearest = Math.min(...heroes.map((h) => dist(spot, h)));
    let advance = -nearest * 1.4;
    if (tileAt(map, spot.x, spot.y) === "F") advance += 1.5;
    if (tileAt(map, spot.x, spot.y) === "E") advance -= 4;
    consider(advance, { spot, ability: null, target: null });
  }
  return best;
}
