// Emberline Tactics data: classes, abilities, terrain and the three maps.
// Everything here is original — names, numbers and maps written for this game.

export const COLS = 11;
export const ROWS = 8;

export const TERRAIN = {
  ".": { name: "Meadow", cost: 1, cover: 0, note: "Open ground." },
  F: { name: "Pinewood", cost: 2, cover: 25, note: "Cover: attackers suffer -25 hit. Costs 2 to enter." },
  H: { name: "High rock", cost: 2, cover: 10, note: "High ground: +1 range, +2 damage, +10 hit. Costs 2." },
  "~": { name: "River", cost: 99, cover: 0, note: "Impassable water. Use the bridge." },
  B: { name: "Bridge", cost: 1, cover: 0, note: "A narrow crossing. Hold it." },
  "#": { name: "Ruined wall", cost: 99, cover: 0, note: "Blocks movement and shots." },
  S: { name: "Lantern shrine", cost: 1, cover: 0, note: "Start your turn here: heal 5." },
  E: { name: "Ember bed", cost: 1, cover: 0, note: "Start your turn here: burn for 3. Fire mages love it." },
};

export const ABILITIES = {
  slash:   { name: "Slash",        icon: "⚔", min: 1, max: 1, dmg: 9,  hit: 90, cd: 0, kind: "hit",   text: "9 damage, melee." },
  dash:    { name: "Dash Strike",  icon: "➤", min: 1, max: 2, dmg: 7,  hit: 90, cd: 2, kind: "hit",   text: "Leap to a foe within 2 and strike for 7." },
  whirl:   { name: "Whirlwind",    icon: "✦", min: 1, max: 1, dmg: 6,  hit: 85, cd: 3, kind: "aoe",   text: "6 damage to every adjacent enemy." },
  shot:    { name: "Long Shot",    icon: "➶", min: 2, max: 4, dmg: 8,  hit: 85, cd: 0, kind: "hit",   text: "8 damage at range 2–4. +1 range from high rock." },
  pierce:  { name: "Piercing Arrow", icon: "⟡", min: 2, max: 4, dmg: 6, hit: 85, cd: 3, kind: "pierce", text: "6 damage through the target to the foe behind it." },
  mark:    { name: "Hunter's Mark", icon: "◎", min: 1, max: 4, dmg: 0, hit: 100, cd: 2, kind: "mark", text: "Mark a foe: it takes +3 from every hit for 2 rounds." },
  bolt:    { name: "Ember Bolt",   icon: "✺", min: 1, max: 3, dmg: 8,  hit: 85, cd: 0, kind: "hit",   text: "8 damage and Burn (3 at turn start, 2 rounds)." },
  nova:    { name: "Cinder Nova",  icon: "☀", min: 1, max: 3, dmg: 6,  hit: 80, cd: 3, kind: "nova",  text: "6 damage in a plus around the target tile." },
  frost:   { name: "Rime Snare",   icon: "❄", min: 1, max: 3, dmg: 4,  hit: 90, cd: 2, kind: "slow",  text: "4 damage and Slow: -2 move next turn." },
  mend:    { name: "Mend",         icon: "✚", min: 0, max: 3, dmg: -11, hit: 100, cd: 0, kind: "heal", text: "Heal an ally (or yourself) for 11." },
  smite:   { name: "Lantern Smite", icon: "✧", min: 1, max: 3, dmg: 7, hit: 90, cd: 0, kind: "hit",   text: "7 damage; +4 against burning foes." },
  aegis:   { name: "Aegis",        icon: "⛨", min: 0, max: 3, dmg: 0,  hit: 100, cd: 2, kind: "shield", text: "Give an ally an 8-point shield." },
  claw:    { name: "Claw",         icon: "☠", min: 1, max: 1, dmg: 6,  hit: 85, cd: 0, kind: "hit",   text: "7 damage, melee." },
  spit:    { name: "Ash Spit",     icon: "☣", min: 2, max: 3, dmg: 5,  hit: 80, cd: 0, kind: "slow",  text: "6 damage and Slow." },
  slam:    { name: "Slam",         icon: "⬢", min: 1, max: 1, dmg: 11, hit: 75, cd: 0, kind: "hit",   text: "11 damage, melee. Slow and heavy." },
  drain:   { name: "Wraith Drain", icon: "◐", min: 1, max: 2, dmg: 6,  hit: 90, cd: 0, kind: "drain", text: "6 damage; the wraith heals for half." },
  lantern: { name: "Lantern Wrath", icon: "♜", min: 1, max: 3, dmg: 9, hit: 85, cd: 2, kind: "nova",  text: "9 damage in a plus around the target." },
};

export const CLASSES = {
  blade:  { name: "Blade",  hero: "Kael",  hp: 40, move: 5, speed: 8, color: "#ffb84d", dark: "#8a4d12", glyph: "⚔", abilities: ["slash", "dash", "whirl"], blurb: "Front line. Dash in, whirl out." },
  archer: { name: "Archer", hero: "Wren",  hp: 28, move: 5, speed: 10, color: "#7ee08a", dark: "#1f5c2e", glyph: "➶", abilities: ["shot", "pierce", "mark"], blurb: "Range 2–4. Mark, then delete." },
  mage:   { name: "Mage",   hero: "Sola",  hp: 26, move: 4, speed: 6, color: "#ff7a59", dark: "#7c2413", glyph: "✺", abilities: ["bolt", "nova", "frost"], blurb: "Burn, blast, snare. Fragile." },
  cleric: { name: "Cleric", hero: "Mira",  hp: 32, move: 4, speed: 7, color: "#ffe9a8", dark: "#8a6d1f", glyph: "✚", abilities: ["mend", "smite", "aegis"], blurb: "Heals, shields, smites the burning." },
  husk:   { name: "Ash Husk", hp: 18, move: 4, speed: 5, color: "#b8a6d9", dark: "#463a63", glyph: "☠", abilities: ["claw"], blurb: "Shambles in and claws." },
  spitter:{ name: "Ash Spitter", hp: 16, move: 4, speed: 7, color: "#9fd66b", dark: "#3d5c1e", glyph: "☣", abilities: ["spit"], blurb: "Spits slowing ash from range." },
  brute:  { name: "Cinder Brute", hp: 38, move: 3, speed: 3, color: "#e0654f", dark: "#5c1e12", glyph: "⬢", abilities: ["slam"], blurb: "Huge, slow, hits like a door." },
  wraith: { name: "Pale Wraith", hp: 20, move: 6, speed: 11, color: "#a8e6ff", dark: "#24506b", glyph: "◐", abilities: ["drain"], blurb: "Fast. Drains life to mend itself." },
  warden: { name: "Lantern Warden", hp: 52, move: 4, speed: 6, color: "#ffd166", dark: "#6b4a08", glyph: "♜", abilities: ["lantern", "slam"], blurb: "Boss. Lantern Wrath clears a plus." },
};

export const MAPS = [
  {
    name: "1 · The Bridge of Embers",
    goal: "Defeat every ash creature. Hold the bridge — or rush it.",
    rows: [
      "..F...~..F.",
      ".H....~....",
      "....F.B..F.",
      "..S...B....",
      "....F.B..H.",
      ".F....~....",
      "....E.~.F..",
      "..H...~....",
    ],
    heroes: [["blade", 1, 3], ["archer", 0, 2], ["mage", 0, 5], ["cleric", 1, 4]],
    foes: [["husk", 8, 2], ["husk", 9, 4], ["spitter", 10, 3], ["husk", 8, 5], ["spitter", 9, 1]],
  },
  {
    name: "2 · Pinewood Ambush",
    goal: "Wraiths hunt your back line. Pinewood cover is your friend.",
    rows: [
      ".F..F..F..F",
      "..F.##..F..",
      "F...##.H.F.",
      "..S....E...",
      ".H..F...F..",
      "..F...##...",
      "F....F.##.F",
      ".F..H...F..",
    ],
    heroes: [["blade", 2, 4], ["archer", 1, 3], ["mage", 1, 5], ["cleric", 2, 3]],
    foes: [["wraith", 9, 1], ["husk", 8, 3], ["brute", 9, 4], ["spitter", 10, 6], ["wraith", 8, 6], ["husk", 7, 2]],
  },
  {
    name: "3 · The Lantern Warden",
    goal: "Break the Warden and its court. Mark it, burn it, smite it.",
    rows: [
      "..H..S..H..",
      ".F...#...F.",
      "....E.E....",
      ".#.......#.",
      "....F.F....",
      ".F.......F.",
      "..H..S..H..",
      "...........",
    ],
    heroes: [["blade", 4, 6], ["archer", 3, 7], ["mage", 6, 7], ["cleric", 6, 6]],
    foes: [["warden", 5, 1], ["wraith", 3, 2], ["wraith", 7, 2], ["brute", 5, 3], ["spitter", 2, 1], ["spitter", 8, 1]],
  },
];

export const BOONS = [
  { id: "vigor", name: "Ember Vigor", text: "Every hero +6 max HP and heals 6." },
  { id: "boots", name: "Swift Boots", text: "Every hero +1 move, forever." },
  { id: "edge", name: "Keen Edge", text: "Every hero +2 damage on every hit." },
  { id: "focus", name: "Lantern Focus", text: "Every hero +10 hit chance." },
];
