// Headless smoke test for the sudoku UI: stubs just enough DOM to run script.js.
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..');

const engine = require(path.join(base, 'engine.js'));

function makeClassList() {
  const set = new Set();
  return {
    add(...names) { names.forEach((n) => set.add(n)); },
    remove(...names) { names.forEach((n) => set.delete(n)); },
    contains(name) { return set.has(name); },
    toggle(name, force) {
      if (force === undefined) {
        if (set.has(name)) { set.delete(name); return false; }
        set.add(name);
        return true;
      }
      if (force) set.add(name); else set.delete(name);
      return !!force;
    }
  };
}

function makeEl(tag) {
  const el = {
    tagName: tag.toUpperCase(),
    children: [],
    classList: makeClassList(),
    dataset: {},
    style: {},
    value: '',
    textContent: '',
    listeners: {},
    appendChild(child) { this.children.push(child); return child; },
    setAttribute() {},
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    click() { (this.listeners.click || []).forEach((fn) => fn({ target: el })); }
  };
  return el;
}

const byId = new Map();
const documentEl = {
  listeners: {},
  getElementById(id) {
    if (!byId.has(id)) byId.set(id, makeEl(id === 'board' || id === 'pad' ? 'div' : 'button'));
    return byId.get(id);
  },
  createElement(tag) { return makeEl(tag); },
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
};

const store = new Map();
const localStorageStub = {
  getItem(k) { return store.has(k) ? store.get(k) : null; },
  setItem(k, v) { store.set(k, String(v)); },
  removeItem(k) { store.delete(k); }
};

globalThis.window = globalThis;
globalThis.document = documentEl;
globalThis.localStorage = localStorageStub;
globalThis.setTimeout = (fn) => { fn(); return 1; };
globalThis.clearTimeout = () => {};
globalThis.setInterval = () => 1;
globalThis.clearInterval = () => {};

eval(fs.readFileSync(path.join(base, 'script.js'), 'utf8'));

let ok = true;
function check(name, cond, extra) {
  console.log(cond ? 'pass' : 'FAIL', name, extra || '');
  if (!cond) ok = false;
}

const board = documentEl.getElementById('board');
check('board has 81 cells', board.children.length === 81, String(board.children.length));
check('pad has 9 buttons', documentEl.getElementById('pad').children.length === 9);

const saved = JSON.parse(store.get('sudoku.game.v2') || 'null');
check('game was generated and saved', !!saved);
check('saved puzzle has 81 cells', saved && saved.puzzle.length === 81);

function press(key) {
  (documentEl.listeners.keydown || []).forEach((fn) =>
    fn({ key, target: { tagName: 'BODY' }, preventDefault() {} })
  );
}

// Given cells must not be overwritable.
const givenIdx = saved.given.findIndex((g) => g);
const givenDigit = saved.values[givenIdx];
board.children[givenIdx].click();
press(String(givenDigit === 9 ? 1 : 9));
let after = JSON.parse(store.get('sudoku.game.v2'));
check('given cell is read-only', after.values[givenIdx] === givenDigit);

// Fill in the whole board from the solution, as a player would.
for (let i = 0; i < 81; i++) {
  if (saved.given[i]) continue;
  board.children[i].click();
  press(String(saved.solution[i]));
}

const done = JSON.parse(store.get('sudoku.game.v2'));
check('board filled from solution', done.values.every((v, i) => v === saved.solution[i]));
check('win detected', done.finished === true);
check(
  'win message shown',
  /Solved in/.test(documentEl.getElementById('message').textContent),
  documentEl.getElementById('message').textContent
);
check('no conflict classes left', board.children.every((c) => !c.classList.contains('conflict')));
const bestMap = JSON.parse(store.get('sudoku.best.v2') || '{}');
check('best time recorded', Object.prototype.hasOwnProperty.call(bestMap, 'medium'));

console.log(ok ? 'ALL OK' : 'FAILURES');
process.exit(ok ? 0 : 1);