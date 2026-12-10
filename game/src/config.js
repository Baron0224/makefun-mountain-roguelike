// config.js — names, glyphs, gear and quest tables for the pass.
// Pure data: no state lives here, every other module reads from it.

// The pass is a 3x3 grid of regions, walked in a snake: 1-2-3 across
// the foothills, 4-5-6 back across the middle heights, 7-8-9 to the top.
export const COLS = 3;
export const ROWS = 3;
export const REGION_W = 14;
export const REGION_H = 9;
export const MAP_W = COLS * REGION_W; // 42
export const MAP_H = ROWS * REGION_H; // 27

// Region index 0..8 in walking order; gx/gy is its cell in the 3x3 grid.
export const REGIONS = [
  { name: 'Pinefoot Gate', gx: 0, gy: 2, ground: '.', deco: 'T', decoName: 'pine' },
  { name: 'Scree Steps', gx: 1, gy: 2, ground: '.', deco: ':', decoName: 'scree' },
  { name: 'The Icefall', gx: 2, gy: 2, ground: '.', deco: '=', decoName: 'ice' },
  { name: 'Chasm Bridge', gx: 2, gy: 1, ground: '.', deco: ':', decoName: 'scree' },
  { name: 'Dark Hollow', gx: 1, gy: 1, ground: '.', deco: '%', decoName: 'dark' },
  { name: 'Mist Shrine', gx: 0, gy: 1, ground: '.', deco: '~', decoName: 'mist' },
  { name: 'Beast Dens', gx: 0, gy: 0, ground: '.', deco: 'T', decoName: 'pine' },
  { name: 'Storm Ridge', gx: 1, gy: 0, ground: '.', deco: ':', decoName: 'scree' },
  { name: 'The Summit', gx: 2, gy: 0, ground: '.', deco: '*', decoName: 'snow' },
];

// Terrain glyphs. `hazard` names the gear that makes the tile safe;
// without it the tile refuses you and says what you need.
export const TERRAIN = {
  '.': { name: 'trail', walk: true, cls: 't-trail' },
  ',': { name: 'grass', walk: true, cls: 't-grass' },
  'T': { name: 'pine', walk: false, cls: 't-pine' },
  '^': { name: 'peak rock', walk: false, cls: 't-rock' },
  ':': { name: 'scree', walk: true, cls: 't-scree', slippery: true },
  '=': { name: 'ice slope', walk: true, cls: 't-ice', hazard: 'crampons', slippery: true },
  '%': { name: 'dark cave', walk: true, cls: 't-dark', hazard: 'lantern' },
  '~': { name: 'curse mist', walk: true, cls: 't-mist', hazard: 'ward' },
  '_': { name: 'chasm', walk: true, cls: 't-chasm', hazard: 'rope' },
  '*': { name: 'snowfield', walk: true, cls: 't-snow' },
  '#': { name: 'avalanche rubble', walk: false, cls: 't-rubble' },
  '>': { name: 'pass gate (exit)', walk: true, cls: 't-gate' },
  '+': { name: 'shrine', walk: true, cls: 't-shrine' },
};

// Gear found in the pass. Each piece opens one kind of danger; the
// beast-spear instead turns the beast quest from suicide into a fight.
export const GEAR = {
  crampons: { glyph: 'c', label: 'Crampons', opens: 'ice slopes (=)' },
  rope: { glyph: 'r', label: 'Climbing rope', opens: 'chasms (_)' },
  lantern: { glyph: 'l', label: 'Storm lantern', opens: 'dark caves (%)' },
  ward: { glyph: 'v', label: 'Ward charm', opens: 'curse mist (~)' },
  spear: { glyph: '/', label: 'Beast-spear', opens: 'the beast (B): +4 damage' },
};

// Where each piece waits: always at least one region before the danger
// it opens, so the pass can be crossed in order but not rushed blind.
export const GEAR_REGION = { crampons: 1, rope: 2, lantern: 3, ward: 4, spear: 5 };

// The seed picks exactly one of these quests.
export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    goal: 'Take the Sun Relic (*) from its cairn, then return to the gate.',
  },
  curse: {
    title: 'Break the Pass Curse',
    goal: 'Reach the cursed shrine (+), break the curse, then return to the gate.',
  },
  beast: {
    title: 'Drive Out the Beast',
    goal: 'Slay the pass beast (B) — bring the beast-spear — then return to the gate.',
  },
};

// Ordinary foes of the pass. `bite` is damage per hit on you.
export const FOE_KINDS = [
  { glyph: 'w', name: 'pass wolf', hp: 6, bite: 2, cls: 'f-wolf' },
  { glyph: 'b', name: 'toll bandit', hp: 8, bite: 3, cls: 'f-bandit' },
  { glyph: 'g', name: 'crag goat', hp: 5, bite: 2, cls: 'f-goat' },
  { glyph: 's', name: 'mist wraith', hp: 7, bite: 3, cls: 'f-wraith' },
];

export const PLAYER = { hp: 22, stamina: 10, rations: 3 };
export const CREDITS = 'Art: original ASCII, drawn in code — no external assets. Code & design: original, written for this bounty.';
