// main.js — game state and the turn loop. The mountain calls: climb
// nine regions, do the seed's one quest, then cross the changed pass
// home. Death ends the run; the gate ends it in victory.
import { REGIONS, TERRAIN, GEAR, QUESTS, PLAYER } from './config.js';
import { makeRng } from './random.js';
import { buildWorld, changePass, regionAt, tileAt, isWalkable } from './world.js';
import { encounterOptions, resolveChoice, foeBite } from './combat.js';
import { buildMap, render } from './render.js';
import { bindInput } from './input.js';

let state = null;

function newState(seed) {
  const world = buildWorld(seed);
  return {
    seed, world,
    rng: makeRng(seed + '::play'),
    player: { ...world.start },
    hp: PLAYER.hp, maxHp: PLAYER.hp,
    stamina: PLAYER.stamina, maxStamina: PLAYER.stamina,
    rations: PLAYER.rations,
    gear: new Set(),
    visited: new Set([0]),
    turns: 0, foesBested: 0,
    phase: 'outward', encounter: null, over: null,
    banner: null, braced: false, objectiveReady: false,
    log: [
      `The mountain calls. Seed ${seed}: ${QUESTS[world.quest.type].title}.`,
      'Climb the nine regions (arrows / WASD). Gear gates the dangers — read the panel.',
      'When a foe corners you, you choose how the fight goes: 1 / 2 / 3.',
    ],
  };
}

function say(line) { state.log.push(line); }

function adjacentFoe() {
  return state.world.foes.find((f) => f.alive && f.distracted <= 0 && f.stunned <= 0 &&
    Math.abs(f.x - state.player.x) + Math.abs(f.y - state.player.y) === 1) || null;
}

function checkDeath() {
  if (state.hp <= 0 && !state.over) {
    state.over = 'dead';
    state.encounter = null;
    say('Darkness. The pass keeps another climber.');
  }
}

function completeObjective() {
  const q = state.world.quest;
  if (q.done) return;
  q.done = true;
  state.phase = 'return';
  const changes = changePass(state.world, state.player);
  state.banner = '⚠ THE PASS HAS CHANGED — avalanche, broken bridge, storm. Get back to the gate (>)!';
  say(`Quest done: ${QUESTS[q.type].title}. Now the hard part: the way home.`);
  for (const c of changes) say(c);
}

function foeTurn() {
  const p = state.player;
  for (const foe of state.world.foes) {
    if (!foe.alive) continue;
    if (foe.distracted > 0) { foe.distracted--; continue; }
    if (foe.stunned > 0) { foe.stunned--; continue; }
    const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (dist === 1) {
      if (state.encounter !== foe) { const lines = []; foeBite(state, foe, lines); lines.forEach(say); }
    } else if (dist <= 6) {
      // Greedy step toward you; foes shun hazard tiles and each other.
      const steps = [[Math.sign(p.x - foe.x), 0], [0, Math.sign(p.y - foe.y)]]
        .filter(([dx, dy]) => dx || dy)
        .sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
      for (const [dx, dy] of steps) {
        const nx = foe.x + dx, ny = foe.y + dy;
        const blocked = state.world.foes.some((f) => f.alive && f !== foe && f.x === nx && f.y === ny);
        if (isWalkable(state.world, nx, ny) && !TERRAIN[tileAt(state.world, nx, ny)].hazard &&
            !(nx === p.x && ny === p.y) && !blocked) { foe.x = nx; foe.y = ny; break; }
      }
    }
  }
}

function endTurn() {
  state.turns++;
  if (state.phase === 'return' && state.turns % 6 === 0) {
    if (state.stamina > 0) { state.stamina--; say('The storm claws at you. (-1 stamina)'); }
    else { state.hp--; say('The storm is killing you slowly. (-1 HP — eat, rest, move!)'); }
  }
  foeTurn();
  checkDeath();
  if (!state.over) state.encounter = adjacentFoe();
  render(state);
}

function move(dx, dy) {
  if (!state || state.over) return;
  const nx = state.player.x + dx, ny = state.player.y + dy;
  const foe = state.world.foes.find((f) => f.alive && f.x === nx && f.y === ny);
  if (foe) { state.encounter = foe; render(state); return; }

  const tile = tileAt(state.world, nx, ny);
  const terrain = TERRAIN[tile];
  if (!terrain || !terrain.walk) {
    say(`Blocked: ${terrain ? terrain.name : 'rock'} (${tile}). The trail goes around.`);
    render(state);
    return;
  }
  if (terrain.hazard && !state.gear.has(terrain.hazard)) {
    say(`⛔ ${terrain.name} (${tile}) bars the way. You need the ${GEAR[terrain.hazard].label} (${GEAR[terrain.hazard].glyph}) first — it waits lower in the pass.`);
    render(state);
    return;
  }

  if (state.encounter) { // fleeing an encounter
    const lines = [];
    if (state.rng.chance(0.6)) foeBite(state, state.encounter, lines);
    else lines.push(`You slip away from the ${state.encounter.name} clean!`);
    lines.forEach(say);
    state.encounter = null;
  }
  state.banner = null;
  state.player = { x: nx, y: ny };
  const region = regionAt(nx, ny);
  if (!state.visited.has(region)) {
    state.visited.add(region);
    say(`Region ${region + 1}/9 — ${REGIONS[region].name}.`);
  }
  if (terrain.hazard) say(`Your ${GEAR[terrain.hazard].label.toLowerCase()} carries you over the ${terrain.name}.`);

  for (const item of state.world.gearItems) {
    if (!item.taken && item.x === nx && item.y === ny) {
      item.taken = true;
      state.gear.add(item.id);
      say(`✦ Picked up the ${GEAR[item.id].label} (${GEAR[item.id].glyph}) — opens ${GEAR[item.id].opens}.`);
    }
  }

  const q = state.world.quest;
  if (!q.done && nx === q.x && ny === q.y && q.type !== 'beast') {
    say(q.type === 'relic' ? '✦ The Sun Relic is in your pack, warm as noon.' : '✦ You speak the old words; the shrine bell cracks. The curse breaks!');
    completeObjective();
  }
  if (tile === '>') {
    if (q.done) {
      state.over = 'won';
      state.encounter = null;
      say('Through the gate, alive, quest done. The mountain lets you go.');
      render(state);
      return;
    }
    say('The gate. Leaving now means the quest fails — the mountain is up there.');
  }
  if (state.objectiveReady && !q.done) { state.objectiveReady = false; completeObjective(); }
  endTurn();
}

function chooseById(id) {
  if (!state || state.over || !state.encounter) return;
  const foe = state.encounter;
  state.banner = null;
  resolveChoice(state, foe, id).forEach(say);
  state.encounter = null;
  if (state.objectiveReady && !state.world.quest.done) { state.objectiveReady = false; completeObjective(); }
  endTurn();
}

function choose(index) {
  if (!state || !state.encounter) return;
  const options = encounterOptions(state, state.encounter);
  if (options[index]) chooseById(options[index].id);
}

function wait() {
  if (!state || state.over) return;
  state.stamina = Math.min(state.maxStamina, state.stamina + 2);
  say('You rest a turn, breathing thin air. (+2 stamina)');
  endTurn();
}

function eat() {
  if (!state || state.over) return;
  if (state.rations <= 0) { say('No rations left. The mountain provides nothing.'); render(state); return; }
  state.rations--;
  state.hp = Math.min(state.maxHp, state.hp + 6);
  say(`You eat a ration. (+6 HP, ${state.rations} left)`);
  endTurn();
}

function startRun(seed) {
  state = newState(seed);
  document.getElementById('seed-input').value = seed;
  render(state);
}

function newRun() {
  const input = document.getElementById('seed-input').value.trim();
  startRun(input || 'FALCON-' + Math.floor(Math.random() * 900 + 100));
}

// Deterministic scenes for screenshots (?shot=cover|encounter|return|end):
// real game state, arranged so each required thing is on screen.
function shotScene(kind) {
  if (kind === 'encounter') {
    state.gear = new Set(['crampons', 'rope', 'lantern']);
    for (const g of state.world.gearItems) if (state.gear.has(g.id)) g.taken = true;
    state.visited = new Set([0, 1, 2, 3]);
    state.turns = 47; state.hp = 18; state.foesBested = 2;
    // Stand a foe at a chasm edge in Chasm Bridge, you beside it.
    let placed = false;
    for (let y = 1; y < 26 && !placed; y++) for (let x = 1; x < 41 && !placed; x++) {
      if (tileAt(state.world, x, y) === '_' && regionAt(x, y) === 3 &&
          isWalkable(state.world, x, y - 1) && isWalkable(state.world, x - 1, y - 1) &&
          !TERRAIN[tileAt(state.world, x, y - 1)].hazard) {
        const foe = state.world.foes.find((f) => f.alive && !f.beast);
        foe.x = x; foe.y = y - 1; foe.hp = foe.maxHp;
        state.player = { x: x - 1, y: y - 1 };
        state.encounter = foe;
        placed = true;
      }
    }
    say('The trail narrows at the chasm — and something is waiting on it.');
  } else if (kind === 'return') {
    state.gear = new Set(['crampons', 'rope', 'lantern', 'ward', 'spear']);
    for (const g of state.world.gearItems) g.taken = true;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    state.turns = 131; state.hp = 15; state.stamina = 7; state.rations = 1; state.foesBested = 5;
    const q = state.world.quest;
    for (const f of state.world.foes) if (f.beast) { f.alive = false; f.hp = 0; }
    state.player = { x: q.x, y: q.y };
    completeObjective();
    state.player = { x: 20, y: 4 }; // Storm Ridge, looking down the changed pass
    if (!isWalkable(state.world, 20, 4)) state.world.tiles[4][20] = '.';
  } else if (kind === 'end') {
    state.gear = new Set(['crampons', 'rope', 'lantern', 'ward', 'spear']);
    for (const g of state.world.gearItems) g.taken = true;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    state.turns = 168; state.hp = 9; state.stamina = 4; state.rations = 0; state.foesBested = 6;
    state.world.quest.done = true;
    for (const f of state.world.foes) if (f.beast) { f.alive = false; f.hp = 0; }
    state.phase = 'return';
    changePass(state.world, state.player);
    state.player = { ...state.world.exit };
    state.over = 'won';
    say('Through the gate, alive, quest done. The mountain lets you go.');
  }
  render(state);
}

const params = new URLSearchParams(location.search);
buildMap();
startRun(params.get('seed') || 'FALCON-97');
bindInput({ move, choose, chooseById, wait, eat, newRun });
const shot = params.get('shot');
if (shot && shot !== 'cover') shotScene(shot);
