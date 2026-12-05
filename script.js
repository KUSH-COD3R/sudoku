/* Sudoku — interface, input handling and saved games. */
(function () {
  'use strict';

  var Engine = window.SudokuEngine;
  var boardEl = document.getElementById('board');
  var padEl = document.getElementById('pad');
  var timerEl = document.getElementById('timer');
  var leftEl = document.getElementById('left');
  var bestEl = document.getElementById('best');
  var messageEl = document.getElementById('message');
  var difficultyEl = document.getElementById('difficulty');
  var notesBtn = document.getElementById('notes-toggle');
  var checkBtn = document.getElementById('check');

  var SAVE_KEY = 'sudoku.game.v2';
  var BEST_KEY = 'sudoku.best.v2';
  var cells = [];
  var state = null;
  var noteMode = false;
  var checking = false;
  var ticker = null;
  var messageTimer = null;

  function formatTime(total) {
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    var mm = (m < 10 ? '0' : '') + m;
    var ss = (s < 10 ? '0' : '') + s;
    return h ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* storage full or disabled: the game still works, it just won't resume */
    }
  }

  function flash(text) {
    messageEl.textContent = text;
    if (messageTimer) clearTimeout(messageTimer);
    messageTimer = setTimeout(function () {
      if (!state || !state.finished) messageEl.textContent = '';
    }, 2500);
  }

  function buildBoard() {
    for (var i = 0; i < 81; i++) {
      var r = Math.floor(i / 9);
      var c = i % 9;
      var root = document.createElement('button');
      root.type = 'button';
      root.className = 'cell';
      root.setAttribute('role', 'gridcell');
      if (c === 2 || c === 5) root.classList.add('right-strong');
      if (r === 2 || r === 5) root.classList.add('bottom-strong');

      var value = document.createElement('span');
      value.className = 'value';

      var notes = document.createElement('span');
      notes.className = 'notes';
      for (var n = 1; n <= 9; n++) {
        var digit = document.createElement('span');
        digit.textContent = String(n);
        notes.appendChild(digit);
      }

      root.appendChild(value);
      root.appendChild(notes);
      (function (index) {
        root.addEventListener('click', function () {
          selectCell(index);
        });
      })(i);
      boardEl.appendChild(root);
      cells.push({ root: root, value: value, notes: notes });
    }
  }

  function buildPad() {
    for (var n = 1; n <= 9; n++) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pad-btn';
      btn.textContent = String(n);
      (function (digit) {
        btn.addEventListener('click', function () {
          placeDigit(digit);
        });
      })(n);
      padEl.appendChild(btn);
    }
  }

  function peersCache() {
    var cache = [];
    for (var i = 0; i < 81; i++) cache.push(Engine.peers(i));
    return cache;
  }
  var PEERS = peersCache();

  function conflicts(values) {
    var seen = {};
    for (var i = 0; i < 81; i++) {
      var v = values[i];
      if (!v) continue;
      var key = v;
      (seen[key] = seen[key] || []).push(i);
    }
    var bad = new Set();
    Object.keys(seen).forEach(function (key) {
      var list = seen[key];
      for (var a = 0; a < list.length; a++) {
        for (var b = a + 1; b < list.length; b++) {
          if (PEERS[list[a]].indexOf(list[b]) !== -1) {
            bad.add(list[a]);
            bad.add(list[b]);
          }
        }
      }
    });
    return bad;
  }

  function updateTimer() {
    timerEl.textContent = formatTime(state ? state.elapsed : 0);
    var best = readJson(BEST_KEY, {})[state ? state.difficulty : 'medium'];
    bestEl.textContent = best ? formatTime(best) : '—';
  }

  function render() {
    if (!state) return;
    var sel = state.selected;
    var selVal = sel != null ? state.values[sel] : 0;
    var bad = conflicts(state.values);

    for (var i = 0; i < 81; i++) {
      var cell = cells[i];
      var v = state.values[i];
      var given = state.given[i];

      cell.root.classList.toggle('given', given);
      cell.root.classList.toggle('selected', i === sel);
      cell.root.classList.toggle(
        'peer',
        sel != null && i !== sel && PEERS[sel].indexOf(i) !== -1
      );
      cell.root.classList.toggle('same', v !== 0 && v === selVal && i !== sel);
      cell.root.classList.toggle('conflict', bad.has(i));
      cell.root.classList.toggle(
        'wrong',
        checking && v !== 0 && !given && v !== state.solution[i]
      );
      cell.root.classList.toggle('hinted', !given && v !== 0 && v === state.solution[i] && state.hinted[i]);

      cell.value.textContent = v ? String(v) : '';
      cell.notes.classList.toggle('hidden', v !== 0 || state.notes[i].length === 0);
      for (var n = 1; n <= 9; n++) {
        cell.notes.children[n - 1].classList.toggle('on', state.notes[i].indexOf(n) !== -1);
      }
    }

    notesBtn.classList.toggle('active', noteMode);
    checkBtn.classList.toggle('active', checking);
    boardEl.classList.toggle('solved', !!state.finished);

    var filled = 0;
    for (var k = 0; k < 81; k++) if (state.values[k]) filled++;
    leftEl.textContent = filled + '/81';
    updateTimer();
  }

  function pushHistory() {
    state.history.push({
      values: state.values.slice(),
      notes: state.notes.map(function (n) { return n.slice(); }),
      hinted: state.hinted.slice(),
      hints: state.hints
    });
    if (state.history.length > 200) state.history.shift();
  }

  function persist() {
    if (!state) return;
    writeJson(SAVE_KEY, {
      puzzle: state.puzzle,
      solution: state.solution,
      values: state.values,
      notes: state.notes,
      given: state.given,
      hinted: state.hinted,
      difficulty: state.difficulty,
      elapsed: state.elapsed,
      hints: state.hints,
      finished: state.finished,
      selected: state.selected
    });
  }

  function selectCell(i) {
    if (!state) return;
    state.selected = i;
    render();
  }

  function placeDigit(n) {
    if (!state || state.finished) return;
    var i = state.selected;
    if (i == null) return;
    if (state.given[i]) {
      flash('That number is part of the puzzle');
      return;
    }

    pushHistory();

    if (noteMode) {
      var notes = state.notes[i];
      var at = notes.indexOf(n);
      if (at !== -1) {
        notes.splice(at, 1);
      } else {
        notes.push(n);
        notes.sort(function (a, b) { return a - b; });
      }
      state.values[i] = 0;
      state.hinted[i] = false;
    } else if (state.values[i] === n) {
      state.values[i] = 0;
      state.hinted[i] = false;
    } else {
      state.values[i] = n;
      state.notes[i] = [];
      state.hinted[i] = false;
      var near = PEERS[i];
      for (var p = 0; p < near.length; p++) {
        var peerNotes = state.notes[near[p]];
        var k = peerNotes.indexOf(n);
        if (k !== -1) peerNotes.splice(k, 1);
      }
    }

    checking = false;
    render();
    persist();
    checkWin();
  }

  function erase() {
    if (!state || state.finished) return;
    var i = state.selected;
    if (i == null || state.given[i]) return;
    if (!state.values[i] && !state.notes[i].length) return;
    pushHistory();
    state.values[i] = 0;
    state.notes[i] = [];
    state.hinted[i] = false;
    checking = false;
    render();
    persist();
  }

  function toggleNotes() {
    noteMode = !noteMode;
    render();
  }

  function toggleCheck() {
    if (!state || state.finished) return;
    checking = !checking;
    render();
  }

  function hint() {
    if (!state || state.finished) return;
    var i = state.selected;
    var needs = i == null || state.values[i] === state.solution[i];
    if (needs) {
      var empties = [];
      for (var k = 0; k < 81; k++) {
        if (state.values[k] !== state.solution[k]) empties.push(k);
      }
      if (!empties.length) return;
      i = empties[Math.floor(Math.random() * empties.length)];
    }

    pushHistory();
    state.values[i] = state.solution[i];
    state.notes[i] = [];
    state.hinted[i] = true;
    state.selected = i;
    state.hints += 1;
    checking = false;
    render();
    persist();
    checkWin();
  }

  function undo() {
    if (!state || !state.history.length) return;
    var snap = state.history.pop();
    state.values = snap.values.slice();
    state.notes = snap.notes.map(function (n) { return n.slice(); });
    state.hinted = snap.hinted.slice();
    state.hints = snap.hints;
    checking = false;
    render();
    persist();
  }

  function recordBest(difficulty, seconds) {
    var best = readJson(BEST_KEY, {});
    var improved = !best[difficulty] || seconds < best[difficulty];
    if (improved) {
      best[difficulty] = seconds;
      writeJson(BEST_KEY, best);
    }
    return improved;
  }

  function checkWin() {
    var complete = true;
    for (var i = 0; i < 81; i++) {
      if (state.values[i] !== state.solution[i]) {
        complete = false;
        break;
      }
    }
    if (!complete) return;

    state.finished = true;
    checking = false;
    var improved = recordBest(state.difficulty, state.elapsed);
    var hintText = state.hints
      ? ' with ' + state.hints + ' hint' + (state.hints > 1 ? 's' : '')
      : '';
    if (messageTimer) clearTimeout(messageTimer);
    messageEl.textContent =
      'Solved in ' + formatTime(state.elapsed) + hintText +
      (improved ? ' — new best!' : '');
    render();
    persist();
  }

  function newGame(difficulty) {
    difficultyEl.value = difficulty;
    messageEl.textContent = 'Generating…';
    boardEl.classList.remove('solved');

    // Let the message paint before the generator blocks the thread.
    setTimeout(function () {
      var generated = Engine.makePuzzle(difficulty);
      var puzzle = generated.puzzle;
      var firstEmpty = puzzle.indexOf(0);
      state = {
        puzzle: puzzle,
        solution: generated.solution,
        values: puzzle.slice(),
        notes: [],
        given: puzzle.map(function (v) { return v !== 0; }),
        hinted: new Array(81).fill(false),
        difficulty: difficulty,
        elapsed: 0,
        hints: 0,
        history: [],
        finished: false,
        selected: firstEmpty === -1 ? 0 : firstEmpty
      };
      for (var i = 0; i < 81; i++) state.notes.push([]);
      noteMode = false;
      checking = false;
      messageEl.textContent = '';
      startTicker();
      render();
      persist();
    }, 40);
  }

  function startTicker() {
    if (ticker) return;
    ticker = setInterval(function () {
      if (!state || state.finished) return;
      state.elapsed += 1;
      updateTimer();
      if (state.elapsed % 5 === 0) persist();
    }, 1000);
  }

  function restore() {
    var saved = readJson(SAVE_KEY, null);
    if (!saved || !Array.isArray(saved.puzzle) || saved.puzzle.length !== 81 ||
        !Array.isArray(saved.solution) || saved.solution.length !== 81) {
      return false;
    }
    var notes = Array.isArray(saved.notes) ? saved.notes : [];
    state = {
      puzzle: saved.puzzle.slice(),
      solution: saved.solution.slice(),
      values: saved.values.slice(),
      notes: [],
      given: saved.given ? saved.given.slice() : saved.puzzle.map(function (v) { return v !== 0; }),
      hinted: saved.hinted ? saved.hinted.slice() : new Array(81).fill(false),
      difficulty: saved.difficulty || 'medium',
      elapsed: saved.elapsed || 0,
      hints: saved.hints || 0,
      history: [],
      finished: !!saved.finished,
      selected: saved.selected != null ? saved.selected : 0
    };
    for (var i = 0; i < 81; i++) {
      state.notes.push(Array.isArray(notes[i]) ? notes[i].slice() : []);
    }
    difficultyEl.value = state.difficulty;
    startTicker();
    render();
    return true;
  }

  function move(delta) {
    if (!state) return;
    var i = state.selected == null ? 0 : state.selected;
    var r = Math.floor(i / 9);
    var c = i % 9;
    if (delta === -1) {
      state.selected = r * 9 + (c === 0 ? 8 : c - 1);
    } else if (delta === 1) {
      state.selected = r * 9 + (c === 8 ? 0 : c + 1);
    } else {
      var step = delta === -9 ? -1 : 1;
      state.selected = ((r + step + 9) % 9) * 9 + c;
    }
    render();
  }

  document.addEventListener('keydown', function (e) {
    if (!state) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key >= '1' && e.key <= '9') {
      placeDigit(Number(e.key));
      e.preventDefault();
      return;
    }

    switch (e.key) {
      case 'Backspace':
      case 'Delete':
      case '0':
        erase();
        e.preventDefault();
        break;
      case 'ArrowUp':
        move(-9);
        e.preventDefault();
        break;
      case 'ArrowDown':
        move(9);
        e.preventDefault();
        break;
      case 'ArrowLeft':
        move(-1);
        e.preventDefault();
        break;
      case 'ArrowRight':
        move(1);
        e.preventDefault();
        break;
      case 'n':
      case 'N':
        toggleNotes();
        break;
      case 'h':
      case 'H':
        hint();
        break;
      case 'u':
      case 'U':
        undo();
        break;
      case 'c':
      case 'C':
        toggleCheck();
        break;
      default:
        break;
    }
  });

  document.getElementById('new-game').addEventListener('click', function () {
    newGame(difficultyEl.value);
  });
  difficultyEl.addEventListener('change', function () {
    newGame(difficultyEl.value);
  });
  notesBtn.addEventListener('click', toggleNotes);
  document.getElementById('erase').addEventListener('click', erase);
  document.getElementById('hint').addEventListener('click', hint);
  document.getElementById('undo').addEventListener('click', undo);
  checkBtn.addEventListener('click', toggleCheck);

  buildBoard();
  buildPad();
  if (!restore()) newGame('medium');
})();