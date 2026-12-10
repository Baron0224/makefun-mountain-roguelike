// render.js — draws the pass as coloured ASCII and keeps every fact a
// player (or judge) needs on screen: seed, region, quest, clue, gear,
// vitals, the nine-region mini-map, the log and the encounter prompt.
import { MAP_W, MAP_H, REGIONS, TERRAIN, GEAR, QUESTS, CREDITS } from './config.js';
import { regionAt, tileAt } from './world.js';
import { encounterOptions, terrainNote } from './combat.js';

const $ = (id) => document.getElementById(id);
let cells = [];

export function buildMap() {
  const map = $('map');
  map.innerHTML = '';
  cells = [];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const s = document.createElement('span');
      s.className = 'cell';
      map.appendChild(s);
      cells.push(s);
    }
  }
  $('credits').textContent = CREDITS;
}

function bar(value, max, cls) {
  const filled = Math.max(0, Math.round((value / max) * 10));
  return `<span class="bar ${cls}">${'█'.repeat(filled)}${'░'.repeat(10 - filled)}</span>`;
}

function renderPanel(state) {
  const region = regionAt(state.player.x, state.player.y);
  const quest = QUESTS[state.world.quest.type];
  const gearRows = Object.entries(GEAR).map(([id, g]) => {
    const have = state.gear.has(id);
    return `<div class="gear ${have ? 'have' : 'missing'}">${have ? '✓' : '·'} <b>${g.glyph}</b> ${g.label} <span class="dim">— ${g.opens}</span></div>`;
  }).join('');
  $('panel').innerHTML = `
    <div class="p-row"><span class="p-label">SEED</span> <b class="seed">${state.seed}</b>
      <span class="phase">${state.phase === 'return' ? '▼ RETURN — pass changed' : '▲ OUTWARD'}</span></div>
    <div class="p-row"><span class="p-label">REGION</span> <b>${region + 1}/9 · ${REGIONS[region].name}</b></div>
    <div class="p-row quest"><span class="p-label">QUEST</span> <b>${quest.title}</b>${state.world.quest.done ? ' <span class="done">— DONE, get home!</span>' : ''}<br>
      <span class="dim">${quest.goal}</span></div>
    <div class="p-row clue"><span class="p-label">CLUE</span> ${state.world.quest.clue}</div>
    <div class="p-row"><span class="p-label">GEAR CARRIED</span>${gearRows}</div>
    <div class="p-row vitals">
      <div>HP <b>${Math.max(0, state.hp)}/${state.maxHp}</b> ${bar(state.hp, state.maxHp, 'hp')}</div>
      <div>Stamina <b>${state.stamina}/${state.maxStamina}</b> ${bar(state.stamina, state.maxStamina, 'stam')}</div>
      <div>Rations <b>${state.rations}</b> <span class="dim">(R = eat, +6 HP)</span> · Turns <b>${state.turns}</b> · Foes bested <b>${state.foesBested}</b></div>
    </div>`;
}

function renderMinimap(state) {
  const here = regionAt(state.player.x, state.player.y);
  const cellsHtml = REGIONS.map((r, i) => {
    const cls = ['mm-cell', i === here ? 'mm-here' : '', state.visited.has(i) ? 'mm-seen' : ''].join(' ');
    const mark = i === state.world.quest.region ? '★' : state.visited.has(i) ? '✓' : '·';
    return `<div class="${cls}" style="grid-column:${r.gx + 1};grid-row:${r.gy + 1}">${i + 1}<small>${mark}</small></div>`;
  }).join('');
  $('minimap').innerHTML = `<div class="mm-title">THE PASS — 9 REGIONS <span class="dim">(★ quest)</span></div><div class="mm-grid">${cellsHtml}</div>`;
}

function renderMap(state) {
  const here = regionAt(state.player.x, state.player.y);
  const foeAt = new Map();
  for (const f of state.world.foes) if (f.alive) foeAt.set(f.x + ',' + f.y, f);
  const gearAt = new Map();
  for (const g of state.world.gearItems) if (!g.taken) gearAt.set(g.x + ',' + g.y, g);
  const q = state.world.quest;

  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const cell = cells[y * MAP_W + x];
      const tile = tileAt(state.world, x, y);
      let glyph = tile;
      let cls = 'cell ' + (TERRAIN[tile] ? TERRAIN[tile].cls : '');
      if (regionAt(x, y) !== here) cls += ' far';
      if (x === q.x && y === q.y && !q.done && q.type === 'relic') { glyph = '★'; cls = 'cell t-relic'; }
      const gear = gearAt.get(x + ',' + y);
      if (gear) { glyph = GEAR[gear.id].glyph; cls = 'cell t-gear'; }
      const foe = foeAt.get(x + ',' + y);
      if (foe) { glyph = foe.glyph; cls = 'cell ' + foe.cls + (foe.distracted > 0 ? ' distracted' : ''); }
      if (x === state.player.x && y === state.player.y) { glyph = '@'; cls = 'cell player'; }
      if (cell.textContent !== glyph) cell.textContent = glyph;
      if (cell.className !== cls) cell.className = cls;
    }
  }
}

function renderEncounter(state) {
  const box = $('encounter');
  const foe = state.encounter;
  if (!foe || !foe.alive) { box.hidden = true; box.innerHTML = ''; return; }
  const options = encounterOptions(state, foe).map((o, i) =>
    `<button class="opt" data-choice="${o.id}"><b>${i + 1}. ${o.label}</b><span>${o.detail}</span></button>`).join('');
  box.hidden = false;
  box.innerHTML = `
    <div class="enc-title">⚔ ENCOUNTER — ${foe.name} <span class="dim">(HP ${foe.hp}/${foe.maxHp}, bite ${foe.bite})</span></div>
    <div class="enc-note">${terrainNote(state.world, foe).text}</div>
    <div class="enc-opts">${options}</div>
    <div class="enc-foot">Press 1–3 or click. Or move away to flee — it may bite as you go.</div>`;
}

function renderOverlay(state) {
  const box = $('overlay');
  if (!state.over) { box.hidden = true; return; }
  const q = QUESTS[state.world.quest.type];
  const won = state.over === 'won';
  box.hidden = false;
  box.innerHTML = `
    <div class="end-card ${won ? 'won' : 'dead'}">
      <div class="end-art">${won ? '   /\\  ★  /\\\n  /  \\ @ /  \\\n /____\\|/____\\' : '   /\\     /\\\n  /  \\ † /  \\\n /____\\|/____\\'}</div>
      <h2>${won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU'}</h2>
      <p class="end-line">${won
        ? `Quest complete: <b>${q.title}</b> — and you crossed the changed pass home.`
        : `You died in ${REGIONS[regionAt(state.player.x, state.player.y)].name}. Quest ${state.world.quest.done ? 'was done, but the way home killed you' : 'failed'}: <b>${q.title}</b>.`}</p>
      <table class="end-stats">
        <tr><td>Outcome</td><td><b>${won ? 'VICTORY' : 'DEATH'}</b></td></tr>
        <tr><td>Quest</td><td>${q.title} — ${state.world.quest.done ? 'done' : 'not done'}</td></tr>
        <tr><td>Turns</td><td>${state.turns}</td></tr>
        <tr><td>Regions visited</td><td>${state.visited.size}/9</td></tr>
        <tr><td>Foes bested</td><td>${state.foesBested}</td></tr>
        <tr><td>Gear carried</td><td>${[...state.gear].map((id) => GEAR[id].label).join(', ') || 'none'}</td></tr>
        <tr><td>Seed</td><td><b>${state.seed}</b></td></tr>
      </table>
      <p class="dim">Enter a seed below and press New Run to climb again — same seed, same mountain.</p>
    </div>`;
}

export function render(state) {
  renderMap(state);
  renderPanel(state);
  renderMinimap(state);
  renderEncounter(state);
  renderOverlay(state);
  $('log').innerHTML = state.log.slice(-4).map((l) => `<div>${l}</div>`).join('');
  const banner = $('banner');
  if (state.banner) { banner.hidden = false; banner.textContent = state.banner; }
  else banner.hidden = true;
}
