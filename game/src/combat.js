// combat.js — ordinary encounters are a choice, not a dice roll you
// watch. Strike, shove (terrain decides what that means), or spend a
// ration to walk away. Every option states its trade-off up front and
// really changes how the fight ends.
import { TERRAIN } from './config.js';
import { tileAt, isWalkable } from './world.js';

// What the ground under and around the foe offers you.
export function terrainNote(world, foe) {
  const here = TERRAIN[tileAt(world, foe.x, foe.y)];
  let ledge = false;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (tileAt(world, foe.x + dx, foe.y + dy) === '_') ledge = true;
  }
  if (ledge) return { ledge: true, slippery: true, text: `The ${foe.name} stands at a chasm edge (_): a shove could end it.` };
  if (here && here.slippery) return { ledge: false, slippery: true, text: `The ${foe.name} stands on ${here.name}: footing is treacherous, a shove bites.` };
  return { ledge: false, slippery: false, text: `Firm ground under the ${foe.name}: a shove only buys space.` };
}

function strikeDamage(state, foe) {
  let dmg = 3;
  if (state.gear.has('spear')) dmg += foe.beast ? 4 : 2;
  return dmg;
}

// The three options shown in the encounter prompt, trade-offs included.
export function encounterOptions(state, foe) {
  const note = terrainNote(state.world, foe);
  const shove = note.ledge
    ? '70% it falls into the chasm and dies · costs 2 stamina'
    : note.slippery
      ? '70% it crashes down: 4 damage + stunned 2 turns · costs 2 stamina'
      : 'pushes it back 1 tile, stunned 1 turn, no damage · costs 2 stamina';
  const third = state.rations > 0
    ? { id: 'ration', label: 'Throw a ration', detail: `it gorges for 3 turns, you walk free · lose 1 ration (${state.rations} left)` }
    : { id: 'brace', label: 'Brace & breathe', detail: 'regain 3 stamina, its next bite is halved · it still bites now' };
  return [
    { id: 'strike', label: `Strike${state.gear.has('spear') ? ' (beast-spear)' : ''}`, detail: `75% hit for ${strikeDamage(state, foe)} damage · a miss lets it bite (${foe.bite})` },
    { id: 'shove', label: 'Shove', detail: shove },
    third,
  ];
}

// A foe's bite, honouring distraction, stun and a braced player.
export function foeBite(state, foe, log) {
  if (!foe.alive || foe.distracted > 0 || foe.stunned > 0) return;
  let dmg = foe.bite;
  if (state.braced) { dmg = Math.ceil(dmg / 2); state.braced = false; }
  state.hp -= dmg;
  log.push(`The ${foe.name} bites you for ${dmg}. (HP ${Math.max(0, state.hp)})`);
}

function kill(state, foe, log, how) {
  foe.alive = false;
  foe.hp = 0;
  state.foesBested++;
  log.push(how);
  if (foe.beast) state.objectiveReady = true;
}

// Resolve the player's chosen option. Returns log lines; the caller
// then runs the foe turn for anything still standing next to you.
export function resolveChoice(state, foe, choiceId) {
  const rng = state.rng;
  const log = [];
  const note = terrainNote(state.world, foe);

  if (choiceId === 'strike') {
    if (rng.chance(0.75)) {
      const dmg = strikeDamage(state, foe);
      foe.hp -= dmg;
      log.push(`Your strike lands: ${dmg} damage to the ${foe.name} (HP ${Math.max(0, foe.hp)}/${foe.maxHp}).`);
      if (foe.hp <= 0) kill(state, foe, log, `The ${foe.name} is bested. The trail is yours.`);
      else foeBite(state, foe, log);
    } else {
      log.push(`Your strike whistles past the ${foe.name}!`);
      foeBite(state, foe, log);
    }
  } else if (choiceId === 'shove') {
    if (state.stamina < 2) {
      state.hp -= 1;
      log.push('You shove on empty lungs: the effort tears something. (-1 HP)');
    }
    state.stamina = Math.max(0, state.stamina - 2);
    if (note.ledge && rng.chance(0.7)) {
      kill(state, foe, log, `Shoved! The ${foe.name} topples into the chasm and is gone. Terrain did the killing.`);
    } else if (note.slippery && rng.chance(0.7)) {
      foe.hp -= 4;
      foe.stunned = 2;
      log.push(`Shoved! The ${foe.name} crashes on the loose ground: 4 damage, stunned 2 turns.`);
      if (foe.hp <= 0) kill(state, foe, log, `The ${foe.name} does not get up.`);
    } else {
      // Push it one tile directly away from you, if the ground allows.
      const dx = Math.sign(foe.x - state.player.x), dy = Math.sign(foe.y - state.player.y);
      const nx = foe.x + dx, ny = foe.y + dy;
      if (isWalkable(state.world, nx, ny) && tileAt(state.world, nx, ny) !== '_') { foe.x = nx; foe.y = ny; }
      foe.stunned = Math.max(foe.stunned, 1);
      log.push(`You shove the ${foe.name} back a step; it reels, stunned 1 turn. Space bought, no blood.`);
    }
  } else if (choiceId === 'ration') {
    state.rations--;
    foe.distracted = 3;
    log.push(`You toss a ration. The ${foe.name} falls on it, distracted 3 turns — walk past, free.`);
  } else if (choiceId === 'brace') {
    state.stamina = Math.min(state.maxStamina, state.stamina + 3);
    state.braced = true;
    log.push('You brace behind your pack and breathe. (+3 stamina, next bite halved)');
    foeBite(state, foe, log);
  }
  return log;
}
