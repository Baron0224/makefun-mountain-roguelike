// input.js — keyboard turns and clickable buttons. Everything funnels
// into the handlers main.js passes in; this file owns no game state.

const MOVE_KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

export function bindInput(handlers) {
  window.addEventListener('keydown', (ev) => {
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) {
      if (ev.key === 'Enter') handlers.newRun();
      return;
    }
    const move = MOVE_KEYS[ev.key];
    if (move) { ev.preventDefault(); handlers.move(move[0], move[1]); return; }
    if (ev.key === '1' || ev.key === '2' || ev.key === '3') handlers.choose(Number(ev.key) - 1);
    else if (ev.key === '.' || ev.key === ' ') { ev.preventDefault(); handlers.wait(); }
    else if (ev.key === 'r' || ev.key === 'R') handlers.eat();
    else if (ev.key === 'n' || ev.key === 'N') handlers.newRun();
  });

  // Encounter option buttons (rebuilt each render, so delegate).
  document.getElementById('encounter').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-choice]');
    if (btn) handlers.chooseById(btn.dataset.choice);
  });

  // On-screen pad for mouse players.
  document.getElementById('pad').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'up') handlers.move(0, -1);
    else if (act === 'down') handlers.move(0, 1);
    else if (act === 'left') handlers.move(-1, 0);
    else if (act === 'right') handlers.move(1, 0);
    else if (act === 'wait') handlers.wait();
    else if (act === 'eat') handlers.eat();
    else if (act === 'c1') handlers.choose(0);
    else if (act === 'c2') handlers.choose(1);
    else if (act === 'c3') handlers.choose(2);
  });

  document.getElementById('new-run').addEventListener('click', () => handlers.newRun());
}
