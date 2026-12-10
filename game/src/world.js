// world.js — builds the seeded pass: nine connected regions, one quest
// with a true clue, gear placed before the danger it opens, and the
// changed pass you must cross on the way back down.
import { COLS, REGION_W, REGION_H, MAP_W, MAP_H, REGIONS, TERRAIN, GEAR_REGION, QUESTS, FOE_KINDS } from './config.js';
import { makeRng } from './random.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;

// Which of the nine regions (0..8, walking order) a tile belongs to.
export function regionAt(x, y) {
  const gx = Math.min(COLS - 1, Math.floor(x / REGION_W));
  const gy = Math.min(2, Math.floor(y / REGION_H));
  return REGIONS.findIndex((r) => r.gx === gx && r.gy === gy);
}

export function regionCenter(i) {
  const r = REGIONS[i];
  return { x: r.gx * REGION_W + Math.floor(REGION_W / 2), y: r.gy * REGION_H + Math.floor(REGION_H / 2) };
}

export function tileAt(world, x, y) {
  return inBounds(x, y) ? world.tiles[y][x] : '^';
}

export function isWalkable(world, x, y) {
  const t = TERRAIN[tileAt(world, x, y)];
  return !!t && t.walk;
}

// Breadth-first reachability over walkable tiles (hazards count as
// walkable: by the return trip you carry the gear for them).
export function reachable(world, from, to) {
  const seen = new Set([key(from.x, from.y)]);
  const queue = [from];
  while (queue.length) {
    const c = queue.shift();
    if (c.x === to.x && c.y === to.y) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = c.x + dx, ny = c.y + dy;
      if (!seen.has(key(nx, ny)) && isWalkable(world, nx, ny)) {
        seen.add(key(nx, ny));
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return false;
}

function fillRegions(rng, tiles) {
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const r = REGIONS[regionAt(x, y)];
      const roll = rng.next();
      if (roll < 0.10) tiles[y][x] = '^';            // peak rock
      else if (roll < 0.26) tiles[y][x] = r.deco;    // region flavour
      else if (roll < 0.40) tiles[y][x] = ',';
      else tiles[y][x] = '.';
    }
  }
  // Rock walls along region borders; the carved trail punches the gaps,
  // so regions read as separate places joined by narrow passes.
  for (let y = 0; y < MAP_H; y++) for (const bx of [REGION_W, REGION_W * 2]) tiles[y][bx] = '^';
  for (let x = 0; x < MAP_W; x++) for (const by of [REGION_H, REGION_H * 2]) tiles[by][x] = '^';
  for (let x = 0; x < MAP_W; x++) { tiles[0][x] = '^'; tiles[MAP_H - 1][x] = '^'; }
  for (let y = 0; y < MAP_H; y++) { tiles[y][0] = '^'; tiles[y][MAP_W - 1] = '^'; }
}

// Carve an L-shaped trail between two points, recording its tiles.
function carve(tiles, path, a, b) {
  let { x, y } = a;
  const step = () => { tiles[y][x] = '.'; path.add(key(x, y)); };
  step();
  while (x !== b.x) { x += Math.sign(b.x - x); step(); }
  while (y !== b.y) { y += Math.sign(b.y - y); step(); }
}

// A hazard band across a region that the trail must cross: this is the
// gate the matching gear opens. Off-trail tiles of the band stay hazard
// too, so there is no walking around it inside the region.
function hazardBand(tiles, regionIdx, glyph, vertical) {
  const r = REGIONS[regionIdx];
  const x0 = r.gx * REGION_W, y0 = r.gy * REGION_H;
  if (vertical) {
    const bx = x0 + Math.floor(REGION_W / 2);
    for (let y = y0 + 1; y < y0 + REGION_H - 1; y++) tiles[y][bx] = glyph;
  } else {
    const by = y0 + Math.floor(REGION_H / 2);
    for (let x = x0 + 1; x < x0 + REGION_W - 1; x++) tiles[by][x] = glyph;
  }
}

function freeTileNear(rng, world, cx, cy, taken) {
  for (let tries = 0; tries < 200; tries++) {
    const x = cx + rng.range(-5, 5), y = cy + rng.range(-3, 3);
    if (inBounds(x, y) && isWalkable(world, x, y) && !taken.has(key(x, y)) &&
        !TERRAIN[tileAt(world, x, y)].hazard) return { x, y };
  }
  return { x: cx, y: cy };
}

const CLUES = {
  relic: (place) => `Cairn-marks on the trail all point one way: the Sun Relic rests in ${place}. Follow them up.`,
  curse: (place) => `A cold wind carries bell-sound from ${place}: the cursed shrine stands there. That is where the curse is broken.`,
  beast: (place) => `Claw-marks and torn packs litter the trail toward ${place}: the beast dens there. Bring the beast-spear.`,
};

export function buildWorld(seedText) {
  const rng = makeRng(seedText);
  const tiles = Array.from({ length: MAP_H }, () => Array(MAP_W).fill('.'));
  fillRegions(rng, tiles);

  // The one trail: gate -> region centres 1..9 in walking order.
  const path = new Set();
  const exit = { x: 1, y: regionCenter(0).y };
  let prev = exit;
  for (let i = 0; i < 9; i++) { carve(tiles, path, prev, regionCenter(i)); prev = regionCenter(i); }
  tiles[exit.y][exit.x] = '>';
  const start = { x: exit.x + 2, y: exit.y };
  tiles[start.y][start.x] = '.';

  // Gear gates, in climbing order: ice, chasm, dark, mist.
  hazardBand(tiles, 2, '=', true);    // Icefall: needs crampons (found region 2)
  hazardBand(tiles, 3, '_', false);   // Chasm Bridge: needs rope (region 3)
  hazardBand(tiles, 4, '%', true);    // Dark Hollow: needs lantern (region 4)
  hazardBand(tiles, 5, '~', false);   // Mist Shrine: needs ward charm (region 5)

  const world = { tiles, path, exit, start, rng };

  // Gear waits beside the trail, one region before its danger.
  const taken = new Set([key(start.x, start.y), key(exit.x, exit.y)]);
  world.gearItems = Object.entries(GEAR_REGION).map(([id, region]) => {
    const c = regionCenter(region);
    const spot = freeTileNear(rng, world, c.x - 3, c.y + 2, taken);
    taken.add(key(spot.x, spot.y));
    tiles[spot.y][spot.x] = '.';
    return { id, x: spot.x, y: spot.y, taken: false };
  });

  // Exactly one quest per seed, high in the pass, with a true clue.
  const questType = rng.pick(Object.keys(QUESTS));
  const questRegion = rng.range(6, 8);
  const qc = regionCenter(questRegion);
  const objective = freeTileNear(rng, world, qc.x + 2, qc.y - 1, taken);
  taken.add(key(objective.x, objective.y));
  if (questType === 'curse') tiles[objective.y][objective.x] = '+';
  world.quest = {
    type: questType,
    region: questRegion,
    x: objective.x,
    y: objective.y,
    done: false,
    clue: CLUES[questType](`${REGIONS[questRegion].name} (region ${questRegion + 1}/9)`),
  };

  // Ordinary foes: two per region from region 2 up, denser near the top.
  world.foes = [];
  let foeId = 0;
  for (let region = 1; region < 9; region++) {
    const count = region >= 6 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const c = regionCenter(region);
      const spot = freeTileNear(rng, world, c.x, c.y, taken);
      taken.add(key(spot.x, spot.y));
      const kind = FOE_KINDS[(region + i) % FOE_KINDS.length];
      world.foes.push({ id: foeId++, ...kind, maxHp: kind.hp, x: spot.x, y: spot.y, distracted: 0, stunned: 0, alive: true });
    }
  }
  if (questType === 'beast') {
    world.foes.push({
      id: foeId++, glyph: 'B', name: 'the pass beast', hp: 16, maxHp: 16, bite: 4,
      cls: 'f-beast', x: objective.x, y: objective.y, distracted: 0, stunned: 0, alive: true, beast: true,
    });
  }
  return world;
}

// The return journey: the pass you crossed is not the pass you recross.
// Avalanche, broken bridge, spreading mist, fresh foes and a storm that
// eats stamina. Every change is checked so the way home still exists.
export function changePass(world, playerPos) {
  const rng = world.rng;
  const changes = [];

  // Avalanche: bury trail tiles in the Icefall and Storm Ridge, but
  // never the last way through (reachability is re-checked each time).
  let buried = 0;
  for (const k of rng.shuffle([...world.path])) {
    if (buried >= 7) break;
    const [x, y] = k.split(',').map(Number);
    const region = regionAt(x, y);
    if ((region !== 2 && region !== 7) || (x === playerPos.x && y === playerPos.y)) continue;
    const before = world.tiles[y][x];
    world.tiles[y][x] = '#';
    if (reachable(world, playerPos, world.exit)) buried++;
    else world.tiles[y][x] = before;
  }
  if (buried) changes.push(`An avalanche has buried the trail (${buried} tiles of rubble #).`);

  // The bridge over the chasm is broken: trail tiles there are chasm now.
  let broken = 0;
  for (const k of world.path) {
    const [x, y] = k.split(',').map(Number);
    if (regionAt(x, y) === 3 && world.tiles[y][x] === '.') { world.tiles[y][x] = '_'; broken++; }
  }
  if (broken) changes.push('The chasm bridge is broken — cross on your rope (_).');

  // Curse mist spreads downhill into Beast Dens and Dark Hollow.
  let mist = 0;
  for (let tries = 0; tries < 60 && mist < 10; tries++) {
    const region = rng.pick([4, 6]);
    const c = regionCenter(region);
    const x = c.x + rng.range(-6, 6), y = c.y + rng.range(-3, 3);
    if (inBounds(x, y) && world.tiles[y][x] === '.') { world.tiles[y][x] = '~'; mist++; }
  }
  if (mist) changes.push('Curse mist (~) has spread into the lower pass.');

  // Fresh foes move into the lower regions for the walk home.
  let spawned = 0;
  for (let region = 0; region < 5 && spawned < 4; region++) {
    const c = regionCenter(region);
    const spot = freeTileNear(rng, world, c.x, c.y, new Set([key(playerPos.x, playerPos.y)]));
    const kind = FOE_KINDS[region % FOE_KINDS.length];
    world.foes.push({
      id: 1000 + spawned, ...kind, maxHp: kind.hp, x: spot.x, y: spot.y,
      distracted: 0, stunned: 0, alive: true,
    });
    spawned++;
  }
  changes.push('New foes prowl the lower pass, and a storm is rising: it drains stamina as you descend.');
  return changes;
}
