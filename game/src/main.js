// Emberline Tactics — game state, turn flow, input and animation.
// A complete turn-based tactics campaign: 4 heroes, 3 maps, initiative
// turn order, terrain cover/high ground, damage forecasts, enemy AI.
import { MAPS, CLASSES, ABILITIES, BOONS, COLS, ROWS } from "./data.js";
import { reachableTiles, hasLineOfSight, tilesInRange, dist, key, plusTiles, unitAt, tileAt } from "./board.js";
import { forecast, applyDamage } from "./combat.js";
import { planEnemyTurn } from "./ai.js";
import { drawScene, buttonRects, BX, BY, TILE, W, H } from "./render.js";
import { makeRng } from "./rng.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const rng = makeRng(params.get("seed") || "emberline");
const shotMode = params.get("shot");

let nextId = 1;
function makeUnit(cls, side, x, y, carry) {
  const base = CLASSES[cls];
  const maxHp = carry ? carry.maxHp : base.hp;
  return {
    id: nextId++, cls, side, x, y, px: x, py: y,
    name: base.name, hero: base.hero || null,
    hp: carry ? Math.max(1, Math.min(maxHp, carry.hp)) : base.hp,
    maxHp, move: base.move + (side === "hero" ? state.boons.boots || 0 : 0),
    speed: base.speed, color: base.color, dark: base.dark, glyph: base.glyph,
    blurb: base.blurb,
    abilities: base.abilities.map((id) => ({ ...ABILITIES[id], id })),
    cooldowns: {}, shield: 0, burning: 0, slowed: 0, marked: 0,
    done: false, flash: 0,
  };
}

const state = {
  phase: "title", map: MAPS[0], mapIndex: 0, units: [], order: [],
  activeId: null, round: 1, totalRounds: 0, moved: false, acted: false,
  selectedAbility: 0, reachable: new Map(), targetTiles: [],
  hover: null, cursor: null, forecastInfo: null, log: [],
  particles: [], floaters: [], projectiles: [], banner: null,
  busy: false, shake: 0, time: 0, muted: false, frozen: false,
  boons: { edge: 0, focus: 0, boots: 0 }, boonChoices: [], stars: 0,
  heroCarry: null,
};

function log(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
}
function banner(text) { state.banner = { text, life: 1500 }; }
function active() { return state.units.find((u) => u.id === state.activeId) || null; }
function alive(side) { return state.units.filter((u) => u.side === side && u.hp > 0); }
function sleep(ms) { return new Promise((r) => setTimeout(r, state.frozen ? 0 : ms)); }
function tileCenter(x, y) { return { x: BX + x * TILE + TILE / 2, y: BY + y * TILE + TILE / 2 }; }

function spawnParticles(x, y, color, n = 16, speed = 130) {
  const c = tileCenter(x, y);
  for (let i = 0; i < n; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const v = rng.range(speed * 0.3, speed);
    state.particles.push({
      x: c.x, y: c.y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
      life: rng.range(350, 800), maxLife: 800, size: rng.range(2, 5), color,
    });
  }
}
function floater(x, y, text, color = "#fff", size = 22) {
  const c = tileCenter(x, y);
  state.floaters.push({ x: c.x, y: c.y - 34, text, color, size, life: 1300 });
}

// ---------- campaign / map setup ----------
function startCampaign() {
  state.boons = { edge: 0, focus: 0, boots: 0 };
  state.heroCarry = null;
  state.totalRounds = 0;
  startMap(0);
}

function startMap(index) {
  state.mapIndex = index;
  state.map = MAPS[index];
  state.units = [];
  for (const [cls, x, y] of state.map.heroes) {
    state.units.push(makeUnit(cls, "hero", x, y, state.heroCarry && state.heroCarry[cls]));
  }
  for (const [cls, x, y] of state.map.foes) {
    state.units.push(makeUnit(cls, "foe", x, y, null));
  }
  state.round = 1;
  state.log = [];
  log(state.map.name + " — " + state.map.goal);
  state.phase = "battle";
  beginRound(true);
  banner(state.map.name);
}

function beginRound(first = false) {
  if (!first) { state.round++; state.totalRounds++; }
  else state.totalRounds++;
  for (const u of state.units) u.done = false;
  state.order = state.units
    .filter((u) => u.hp > 0)
    .sort((a, b) => (b.speed - (b.slowed > 0 ? 2 : 0)) - (a.speed - (a.slowed > 0 ? 2 : 0))
      || (a.side === b.side ? a.id - b.id : a.side === "hero" ? -1 : 1))
    .map((u) => u.id);
  const firstUnit = state.units.find((u) => u.id === state.order[0]);
  startTurn(firstUnit);
}

function refreshReachable() {
  const unit = active();
  if (!unit || unit.side !== "hero" || state.moved) {
    state.reachable = new Map();
    return;
  }
  const movePoints = Math.max(1, unit.move - (unit.slowed > 0 ? 2 : 0));
  state.reachable = reachableTiles(state.map, state.units, unit, movePoints);
}

function abilityTargets(unit, ability) {
  const targets = [];
  if (!unit || state.acted || unit.cooldowns[ability.id] > 0) return targets;
  const inRange = tilesInRange(state.map, unit, ability);
  const rangeKeys = new Set(inRange.map((t) => key(t.x, t.y)));
  if (ability.kind === "nova") {
    for (const t of inRange) {
      if (tileAt(state.map, t.x, t.y) === "#") continue;
      if (dist(unit, t) > 1 && !hasLineOfSight(state.map, unit, t)) continue;
      const catchesFoe = plusTiles(t).some((p) => {
        const u = unitAt(state.units, p.x, p.y);
        return u && u.side !== unit.side;
      });
      if (catchesFoe) targets.push({ x: t.x, y: t.y, friendly: false });
    }
    return targets;
  }
  for (const other of state.units) {
    if (other.hp <= 0) continue;
    const friendly = other.side === unit.side;
    if (ability.kind === "heal" || ability.kind === "shield") {
      if (!friendly) continue;
      if (ability.kind === "heal" && other.hp >= other.maxHp && other !== unit) continue;
    } else if (friendly) continue;
    if (!rangeKeys.has(key(other.x, other.y))) continue;
    if (dist(unit, other) > 1 && !hasLineOfSight(state.map, unit, other)) continue;
    if (ability.id === "dash" && !dashLanding(unit, other)) continue;
    targets.push({ x: other.x, y: other.y, friendly, unitId: other.id });
  }
  return targets;
}

function dashLanding(unit, target) {
  const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: target.x + dx, y: target.y + dy }))
    .filter((p) => p.x >= 0 && p.y >= 0 && p.x < COLS && p.y < ROWS)
    .filter((p) => tileAt(state.map, p.x, p.y) !== "#" && tileAt(state.map, p.x, p.y) !== "~")
    .filter((p) => { const u = unitAt(state.units, p.x, p.y); return !u || u === unit; })
    .sort((a, b) => dist(unit, a) - dist(unit, b));
  return spots[0] || null;
}

function refreshTargets() {
  const unit = active();
  state.targetTiles = [];
  state.forecastInfo = null;
  if (!unit || unit.side !== "hero" || state.phase !== "battle") return;
  const ability = unit.abilities[state.selectedAbility];
  state.targetTiles = abilityTargets(unit, ability);
  // Nova splash preview follows the hovered tile.
  if (ability.kind === "nova" && state.hover
      && state.targetTiles.some((t) => t.x === state.hover.x && t.y === state.hover.y)) {
    for (const p of plusTiles(state.hover)) {
      if (!state.targetTiles.some((t) => t.x === p.x && t.y === p.y)) {
        state.targetTiles.push({ x: p.x, y: p.y, friendly: false, aoe: true });
      }
    }
  }
  if (state.hover) {
    const target = unitAt(state.units, state.hover.x, state.hover.y);
    const valid = state.targetTiles.some((t) => t.x === state.hover.x && t.y === state.hover.y && !t.aoe);
    if (target && valid) {
      state.forecastInfo = {
        attacker: unit, target, ability,
        f: forecast(state.map, state.units, unit, target, ability, state.boons),
      };
    } else if (ability.kind === "nova" && valid) {
      const caught = plusTiles(state.hover)
        .map((p) => unitAt(state.units, p.x, p.y))
        .filter((u) => u && u.side !== unit.side);
      if (caught.length) {
        state.forecastInfo = {
          attacker: unit, target: caught[0], ability,
          f: forecast(state.map, state.units, unit, caught[0], ability, state.boons),
        };
      }
    }
  }
}

function startTurn(unit) {
  if (!unit) return;
  state.activeId = unit.id;
  state.moved = false;
  state.acted = false;
  state.selectedAbility = 0;
  state.cursor = { x: unit.x, y: unit.y };
  for (const id of Object.keys(unit.cooldowns)) {
    if (unit.cooldowns[id] > 0) unit.cooldowns[id]--;
  }
  // start-of-turn terrain and status ticks, with the reason on screen
  const tile = tileAt(state.map, unit.x, unit.y);
  if (tile === "S" && unit.hp > 0) {
    const healed = Math.min(5, unit.maxHp - unit.hp);
    if (healed > 0) {
      unit.hp += healed;
      floater(unit.x, unit.y, "✚ +" + healed + " shrine", "#8aff9a", 18);
      log((unit.hero || unit.name) + " rests at the shrine (+" + healed + ").");
    }
  }
  if (tile === "E") {
    applyDamage(unit, 3);
    floater(unit.x, unit.y, "♨ -3 embers", "#ffb84d", 18);
    log((unit.hero || unit.name) + " stands in the ember bed (-3).");
  }
  if (unit.burning > 0) {
    applyDamage(unit, 3);
    unit.burning--;
    floater(unit.x, unit.y, "♨ -3 burn", "#ff9a5c", 18);
    log((unit.hero || unit.name) + " burns (-3).");
  }
  refreshReachable();
  refreshTargets();
  if (checkEnd()) return;
  if (unit.hp <= 0) { endTurn(); return; }
  if (unit.side === "foe" && state.phase === "battle" && !state.frozen) {
    state.busy = true;
    setTimeout(() => runEnemyTurn(unit), state.frozen ? 0 : 620);
  } else {
    state.busy = false;
    sfx.turn();
  }
}

function endTurn() {
  const unit = active();
  if (unit) {
    unit.done = true;
    if (unit.slowed > 0) unit.slowed--;
    if (unit.marked > 0) unit.marked--;
  }
  state.forecastInfo = null;
  if (checkEnd()) return;
  const nextIdInOrder = state.order.find((id) => {
    const u = state.units.find((x) => x.id === id);
    return u && u.hp > 0 && !u.done;
  });
  if (nextIdInOrder === undefined) {
    banner("Round " + (state.round + 1));
    beginRound(false);
  } else {
    startTurn(state.units.find((u) => u.id === nextIdInOrder));
  }
}

function checkEnd() {
  if (state.phase !== "battle") return true;
  if (alive("foe").length === 0) {
    state.busy = true;
    if (state.mapIndex >= MAPS.length - 1) {
      state.phase = "win";
      const heroesStanding = alive("hero").length;
      state.stars = heroesStanding >= 4 && state.totalRounds <= 16 ? 3
        : heroesStanding >= 2 ? 2 : 1;
      sfx.win();
      try {
        const wins = Number(localStorage.getItem("emberline-wins") || 0) + 1;
        localStorage.setItem("emberline-wins", String(wins));
      } catch { /* private mode: no persistence, still a win */ }
    } else {
      // carry heroes forward, healed 40%, fallen return at 30%
      state.heroCarry = {};
      for (const hero of state.units.filter((u) => u.side === "hero")) {
        const healed = hero.hp > 0
          ? Math.min(hero.maxHp, hero.hp + Math.ceil(hero.maxHp * 0.4))
          : Math.ceil(hero.maxHp * 0.3);
        state.heroCarry[hero.cls] = { hp: healed, maxHp: hero.maxHp };
      }
      const pool = [...BOONS];
      state.boonChoices = [];
      while (state.boonChoices.length < 3) {
        state.boonChoices.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
      }
      state.phase = "boon";
      sfx.win();
    }
    return true;
  }
  if (alive("hero").length === 0) {
    state.phase = "lose";
    state.busy = true;
    sfx.lose();
    return true;
  }
  return false;
}

// ---------- movement & attacks ----------
async function animateMove(unit, path) {
  state.busy = true;
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const steps = state.frozen ? 1 : 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * (s / steps);
      unit.py = from.y + (to.y - from.y) * (s / steps);
      await sleep(16);
    }
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.px = unit.x;
  unit.py = unit.y;
  state.busy = false;
}

async function animateProjectile(from, to, color) {
  if (state.frozen) return;
  const a = tileCenter(from.x, from.y), b = tileCenter(to.x, to.y);
  const projectile = { x: a.x, y: a.y - 14, vx: 0, vy: 0, color };
  state.projectiles.push(projectile);
  const steps = 13;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    projectile.x = a.x + (b.x - a.x) * t;
    projectile.y = (a.y - 14) + (b.y - 14 - (a.y - 14)) * t - Math.sin(t * Math.PI) * 34;
    projectile.vx = (b.x - a.x) / steps * 4;
    projectile.vy = (b.y - a.y) / steps * 4;
    await sleep(16);
  }
  state.projectiles = state.projectiles.filter((p) => p !== projectile);
}

async function dealHit(attacker, target, ability, opts = {}) {
  const f = forecast(state.map, state.units, attacker, target, ability, state.boons);
  const name = attacker.hero || attacker.name;
  const targetName = target.hero || target.name;
  if (!rng.chance(f.hit)) {
    floater(target.x, target.y, "MISS", "#cfd6f2", 24);
    const why = f.reasons.find((r) => r.includes("cover")) || "the shot goes wide";
    log(name + "'s " + ability.name + " misses " + targetName + " — " + why + ".");
    sfx.miss();
    spawnParticles(target.x, target.y, "#cfd6f2", 7, 80);
    return false;
  }
  const crit = rng.chance(f.crit);
  const raw = crit ? Math.ceil(f.dmg * 1.5) : f.dmg;
  const dealt = applyDamage(target, raw);
  target.flash = 0.8;
  state.shake = crit ? 9 : 5;
  floater(target.x, target.y, (crit ? "CRIT -" : "-") + dealt, crit ? "#ffd166" : "#ff9a8a", crit ? 30 : 24);
  log(name + " hits " + targetName + " for " + dealt + (crit ? " (crit!)" : "") + ".");
  sfx.hit();
  if (crit) sfx.crit();
  spawnParticles(target.x, target.y, ability.id === "bolt" || ability.kind === "nova" ? "#ff9a3c" : "#ffd9c9", crit ? 26 : 16);
  if (ability.id === "bolt") target.burning = Math.max(target.burning, 2);
  if (ability.kind === "slow") target.slowed = Math.max(target.slowed, 1);
  if (ability.kind === "drain" && dealt > 0) {
    const healed = Math.ceil(dealt / 2);
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + healed);
    floater(attacker.x, attacker.y, "+" + healed + " drained", "#a8e6ff", 17);
  }
  if (target.hp <= 0) {
    floater(target.x, target.y, "☠ DOWN", "#ffffff", 26);
    log(targetName + " falls!");
    sfx.death();
    spawnParticles(target.x, target.y, target.color, 30, 170);
  }
  await sleep(240);
  // counterattack, half damage, if the defender still stands in reach
  if (!opts.noCounter && target.hp > 0 && attacker.hp > 0 && f.counter) {
    const basic = target.abilities[0];
    if (dist(attacker, target) >= basic.min && dist(attacker, target) <= basic.max) {
      if (rng.chance(80)) {
        const back = applyDamage(attacker, f.counter);
        attacker.flash = 0.7;
        floater(attacker.x, attacker.y, "-" + back + " counter", "#ffb09a", 19);
        log(targetName + " counterattacks for " + back + ".");
        sfx.hit();
        if (attacker.hp <= 0) {
          floater(attacker.x, attacker.y, "☠ DOWN", "#ffffff", 26);
          log(name + " falls to the counter!");
          sfx.death();
        }
      } else {
        floater(attacker.x, attacker.y, "counter misses", "#cfd6f2", 16);
      }
      await sleep(220);
    }
  }
  return true;
}

async function executeAbility(unit, ability, targetTile) {
  state.busy = true;
  state.acted = true;
  if (ability.cd > 0) unit.cooldowns[ability.id] = ability.cd;
  const name = unit.hero || unit.name;
  const target = unitAt(state.units, targetTile.x, targetTile.y);

  if (ability.kind === "heal" && target) {
    const healed = Math.min(Math.abs(ability.dmg), target.maxHp - target.hp);
    target.hp += healed;
    floater(target.x, target.y, "✚ +" + healed, "#8aff9a", 26);
    log(name + " mends " + (target.hero || target.name) + " (+" + healed + ").");
    sfx.heal();
    spawnParticles(target.x, target.y, "#8aff9a", 18, 90);
    await sleep(320);
  } else if (ability.kind === "shield" && target) {
    target.shield = Math.max(target.shield, 8);
    floater(target.x, target.y, "⛨ shield 8", "#aee6ff", 21);
    log(name + " shields " + (target.hero || target.name) + ".");
    sfx.shield();
    spawnParticles(target.x, target.y, "#aee6ff", 16, 90);
    await sleep(320);
  } else if (ability.kind === "mark" && target) {
    target.marked = 2;
    floater(target.x, target.y, "◎ MARKED", "#ffd166", 22);
    log(name + " marks " + (target.hero || target.name) + " — it takes +3 per hit.");
    sfx.select();
    spawnParticles(target.x, target.y, "#ffd166", 14, 90);
    await sleep(300);
  } else if (ability.kind === "nova") {
    sfx.fire();
    spawnParticles(targetTile.x, targetTile.y, "#ff9a3c", 34, 210);
    state.shake = 8;
    log(name + " unleashes " + ability.name + "!");
    const caught = plusTiles(targetTile)
      .map((p) => unitAt(state.units, p.x, p.y))
      .filter((u) => u && u.side !== unit.side && u.hp > 0);
    await sleep(200);
    for (const victim of caught) await dealHit(unit, victim, ability, { noCounter: true });
  } else if (ability.kind === "aoe") {
    sfx.swing();
    log(name + " whirls!");
    spawnParticles(unit.x, unit.y, "#ffe9a8", 26, 190);
    const caught = state.units.filter((u) => u.side !== unit.side && u.hp > 0 && dist(unit, u) === 1);
    await sleep(200);
    for (const victim of caught) await dealHit(unit, victim, ability, { noCounter: true });
  } else if (target) {
    if (ability.id === "dash") {
      const landing = dashLanding(unit, target);
      if (landing) await animateMove(unit, [{ x: unit.x, y: unit.y }, landing]);
      state.moved = true;
      sfx.swing();
    } else if (dist(unit, target) > 1) {
      sfx.shoot();
      await animateProjectile(unit, target, ability.id === "bolt" ? "#ff9a3c" : "#ffe9a8");
      if (ability.id === "bolt") sfx.fire();
    } else {
      sfx.swing();
    }
    await dealHit(unit, target, ability);
    if (ability.kind === "pierce") {
      const stepX = Math.sign(target.x - unit.x), stepY = Math.sign(target.y - unit.y);
      const behind = unitAt(state.units, target.x + stepX, target.y + stepY);
      if (behind && behind.side !== unit.side && behind.hp > 0) {
        floater(behind.x, behind.y, "pierced!", "#ffe9a8", 18);
        await dealHit(unit, behind, ability, { noCounter: true });
      }
    }
  }
  state.busy = false;
  refreshReachable();
  refreshTargets();
  if (checkEnd()) return;
  if (unit.hp <= 0) endTurn();
}

async function runEnemyTurn(unit) {
  if (state.phase !== "battle" || unit.hp <= 0) { state.busy = false; return; }
  const plan = planEnemyTurn(state.map, state.units, unit, state.boons);
  if (plan && plan.spot && (plan.spot.x !== unit.x || plan.spot.y !== unit.y)) {
    await animateMove(unit, plan.spot.path);
    state.moved = true;
  }
  await sleep(180);
  if (plan && plan.ability && plan.target && plan.target.hp > 0 && unit.hp > 0) {
    const ability = unit.abilities.find((a) => a.id === plan.ability.id) || plan.ability;
    await executeAbility(unit, ability, { x: plan.target.x, y: plan.target.y });
  }
  await sleep(220);
  state.busy = false;
  if (state.phase === "battle") endTurn();
}

// ---------- input ----------
function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const mx = (event.clientX - rect.left) * (W / rect.width);
  const my = (event.clientY - rect.top) * (H / rect.height);
  return { mx, my, x: Math.floor((mx - BX) / TILE), y: Math.floor((my - BY) / TILE) };
}

async function clickTile(x, y) {
  const unit = active();
  if (state.phase !== "battle" || state.busy || !unit || unit.side !== "hero") return;
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
  const ability = unit.abilities[state.selectedAbility];
  const isTarget = state.targetTiles.some((t) => t.x === x && t.y === y && !t.aoe);
  if (isTarget && !state.acted) {
    await executeAbility(unit, ability, { x, y });
    return;
  }
  const node = state.reachable.get(key(x, y));
  if (node && !state.moved && (x !== unit.x || y !== unit.y)) {
    state.moved = true;
    await animateMove(unit, node.path);
    state.cursor = { x, y };
    refreshReachable();
    refreshTargets();
    return;
  }
  const clicked = unitAt(state.units, x, y);
  if (clicked) {
    state.hover = { x, y };
    sfx.select();
    refreshTargets();
  }
}

canvas.addEventListener("mousemove", (event) => {
  const { x, y } = tileFromEvent(event);
  const next = x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
  if (JSON.stringify(next) !== JSON.stringify(state.hover)) {
    state.hover = next;
    refreshTargets();
  }
});

canvas.addEventListener("click", async (event) => {
  const { mx, my, x, y } = tileFromEvent(event);
  for (const rect of buttonRects(state)) {
    if (mx >= rect.x && mx <= rect.x + rect.w && my >= rect.y && my <= rect.y + rect.h) {
      await pressButton(rect.id);
      return;
    }
  }
  await clickTile(x, y);
});

async function pressButton(id) {
  if (id === "start" || id === "restart") {
    sfx.select();
    startCampaign();
    return;
  }
  if (id.startsWith("boon")) {
    const boon = state.boonChoices[Number(id.slice(4))];
    if (boon.id === "vigor") {
      for (const cls of Object.keys(state.heroCarry)) {
        state.heroCarry[cls].maxHp += 6;
        state.heroCarry[cls].hp += 6;
      }
    } else if (boon.id === "boots") state.boons.boots++;
    else if (boon.id === "edge") state.boons.edge += 2;
    else if (boon.id === "focus") state.boons.focus += 10;
    log("Boon chosen: " + boon.name + ".");
    sfx.heal();
    startMap(state.mapIndex + 1);
    return;
  }
  if (id.startsWith("ability")) {
    const unit = active();
    if (unit && unit.side === "hero" && !state.busy) {
      state.selectedAbility = Number(id.slice(7));
      sfx.select();
      refreshTargets();
    }
    return;
  }
  if (id === "endturn" && !state.busy) {
    const unit = active();
    if (unit && unit.side === "hero") endTurn();
  }
}

window.addEventListener("keydown", async (event) => {
  const k = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) event.preventDefault();
  if (k === "m") {
    setMuted(!isMuted());
    state.muted = isMuted();
    return;
  }
  if (state.phase === "title" && (k === "enter" || k === " ")) { startCampaign(); return; }
  if ((state.phase === "win" || state.phase === "lose") && k === "enter") { startCampaign(); return; }
  if (state.phase !== "battle" || state.busy) return;
  const unit = active();
  if (!unit || unit.side !== "hero") return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    const [dx, dy] = moves[k];
    const base = state.cursor || { x: unit.x, y: unit.y };
    state.cursor = {
      x: Math.max(0, Math.min(COLS - 1, base.x + dx)),
      y: Math.max(0, Math.min(ROWS - 1, base.y + dy)),
    };
    state.hover = { ...state.cursor };
    refreshTargets();
  } else if (k === "enter" || k === " ") {
    if (state.cursor) await clickTile(state.cursor.x, state.cursor.y);
  } else if (k === "e") {
    endTurn();
  } else if (["1", "2", "3"].includes(k)) {
    state.selectedAbility = Number(k) - 1;
    sfx.select();
    refreshTargets();
  } else if (k === "tab") {
    event.preventDefault();
    const heroes = alive("hero");
    const idx = heroes.findIndex((h) => state.hover && h.x === state.hover.x && h.y === state.hover.y);
    const nextHero = heroes[(idx + 1) % heroes.length];
    if (nextHero) {
      state.cursor = { x: nextHero.x, y: nextHero.y };
      state.hover = { x: nextHero.x, y: nextHero.y };
      refreshTargets();
    }
  } else if (k === "escape") {
    state.selectedAbility = 0;
    refreshTargets();
  }
});

// ---------- screenshot staging (real game states, frozen for capture) ----------
function stageShot(mode) {
  state.frozen = true;
  if (mode === "cover" || mode === "battle") {
    startMap(0);
    state.banner = null;
    // mid-battle positions: bridge contested, statuses live
    const place = (cls, x, y, hp) => {
      const u = state.units.find((unit) => unit.cls === cls);
      u.x = x; u.y = y; u.px = x; u.py = y;
      if (hp) u.hp = hp;
      return u;
    };
    place("blade", 5, 3, 26);
    const archer = place("archer", 3, 2, 24);
    place("mage", 2, 5, 19);
    place("cleric", 3, 4, 27);
    const husks = state.units.filter((u) => u.cls === "husk");
    husks[0].x = 6; husks[0].y = 3; husks[0].px = 6; husks[0].py = 3; husks[0].hp = 11; husks[0].marked = 2;
    husks[1].x = 7; husks[1].y = 4; husks[1].px = 7; husks[1].py = 4; husks[1].burning = 2;
    husks[2].x = 8; husks[2].y = 5; husks[2].px = 8; husks[2].py = 5;
    const spitters = state.units.filter((u) => u.cls === "spitter");
    spitters[0].x = 9; spitters[0].y = 2; spitters[0].px = 9; spitters[0].py = 2;
    spitters[1].x = 9; spitters[1].y = 1; spitters[1].px = 9; spitters[1].py = 1;
    state.round = 2;
    state.order = [...state.units].sort((a, b) => b.speed - a.speed).map((u) => u.id);
    state.activeId = archer.id;
    state.moved = false;
    state.acted = false;
    state.selectedAbility = 0; // Long Shot: range overlay + forecast on the marked husk
    state.hover = { x: 6, y: 3 };
    state.cursor = { x: 6, y: 3 };
    state.log = [
      "Sola's Ember Bolt sets an Ash Husk burning.",
      "Wren marks the bridge husk — it takes +3 per hit.",
      "Kael holds the bridge. Your move, Wren.",
    ];
    spawnParticles(6, 3, "#ffd166", 12, 90);
    floater(6, 3, "◎ MARKED", "#ffd166", 20);
    refreshReachable();
    refreshTargets();
  } else if (mode === "nova") {
    startMap(1);
    state.banner = null;
    const place = (cls, x, y, hp, nth = 0) => {
      const u = state.units.filter((unit) => unit.cls === cls)[nth];
      u.x = x; u.y = y; u.px = x; u.py = y;
      if (hp) u.hp = hp;
      return u;
    };
    place("blade", 5, 4, 21);
    place("archer", 3, 3, 17);
    const mage = place("mage", 4, 5, 22);
    place("cleric", 4, 3, 24);
    place("brute", 6, 4, 29);
    place("husk", 6, 3, 13, 0);
    place("husk", 6, 5, 18, 1);
    place("wraith", 8, 5, 20, 0);
    place("wraith", 9, 1, 20, 1);
    place("spitter", 10, 6, 16);
    state.round = 3;
    state.order = [...state.units].sort((a, b) => b.speed - a.speed).map((u) => u.id);
    state.activeId = mage.id;
    state.moved = true;
    state.acted = false;
    state.selectedAbility = 1; // Cinder Nova splash preview on the brute cluster
    state.hover = { x: 6, y: 4 };
    state.cursor = { x: 6, y: 4 };
    state.log = [
      "A Pale Wraith drains Mira — shield her next.",
      "Kael is flanked in the pines. Break the line, Sola.",
      "Cinder Nova will catch three foes in the plus.",
    ];
    spawnParticles(6, 4, "#ff9a3c", 22, 160);
    floater(5, 4, "-8 flanked!", "#ff9a8a", 20);
    refreshReachable();
    refreshTargets();
  } else if (mode === "boon") {
    startMap(0);
    state.banner = null;
    state.boonChoices = [BOONS[0], BOONS[2], BOONS[1]];
    state.phase = "boon";
  } else if (mode === "boss") {
    startMap(2);
    state.banner = null;
    const place = (cls, x, y, hp, nth = 0) => {
      const u = state.units.filter((unit) => unit.cls === cls)[nth];
      u.x = x; u.y = y; u.px = x; u.py = y;
      if (hp) u.hp = hp;
      return u;
    };
    const blade = place("blade", 5, 3, 28);
    place("archer", 3, 5, 24);
    place("mage", 7, 5, 18);
    const cleric = place("cleric", 6, 6, 27);
    cleric.shield = 8;
    const warden = place("warden", 5, 2, 39);
    warden.marked = 2;
    warden.burning = 1;
    place("brute", 4, 3, 31);
    place("wraith", 3, 2, 14, 0);
    place("wraith", 7, 2, 20, 1);
    place("spitter", 2, 1, 16, 0);
    place("spitter", 8, 1, 9, 1);
    state.round = 4;
    state.order = [...state.units].sort((a, b) => b.speed - a.speed).map((u) => u.id);
    state.activeId = blade.id;
    state.moved = false;
    state.acted = false;
    state.selectedAbility = 0;
    state.hover = { x: 4, y: 3 };
    state.cursor = { x: 4, y: 3 };
    state.log = [
      "Wren marks the Lantern Warden. Sola sets it burning.",
      "Mira shields herself — Lantern Wrath is coming.",
      "Kael: finish the brute, or dash at the Warden?",
    ];
    spawnParticles(5, 2, "#ff9a3c", 18, 130);
    floater(5, 1, "♨ ◎", "#ffd166", 20);
    refreshReachable();
    refreshTargets();
  }
  state.busy = false;
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last);
  last = now;
  state.time = now;
  if (!state.frozen) {
    for (const p of state.particles) {
      p.x += p.vx * dt / 1000;
      p.y += p.vy * dt / 1000;
      p.vy += 260 * dt / 1000;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const f of state.floaters) { f.y -= dt * 0.045; f.life -= dt; }
    state.floaters = state.floaters.filter((f) => f.life > 0);
    if (state.banner) state.banner.life -= dt;
    state.shake = Math.max(0, state.shake - dt * 0.03);
    for (const u of state.units) u.flash = Math.max(0, u.flash - dt / 300);
  }
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}

if (shotMode) stageShot(shotMode);
else startMap(0), state.phase = "title", state.banner = null;
window.__game = state;
window.__shotReady = true;
requestAnimationFrame(frame);
