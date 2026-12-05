/*
 * Sudoku engine — puzzle generation and solving.
 * Pure functions, no DOM. Loaded by the browser (window.SudokuEngine)
 * and requirable from Node for tests.
 */
(function (root) {
  'use strict';

  var SIZE = 9;
  var CELLS = 81;
  var CLUES = { easy: 45, medium: 36, hard: 30, expert: 25 };

  function idx(r, c) {
    return r * 9 + c;
  }

  function boxOf(r, c) {
    return Math.floor(r / 3) * 3 + Math.floor(c / 3);
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  function peers(i) {
    var r = Math.floor(i / 9);
    var c = i % 9;
    var out = [];
    var seen = {};
    function add(k) {
      if (k !== i && !seen[k]) {
        seen[k] = true;
        out.push(k);
      }
    }
    for (var k = 0; k < 9; k++) {
      add(idx(r, k));
      add(idx(k, c));
    }
    var br = Math.floor(r / 3) * 3;
    var bc = Math.floor(c / 3) * 3;
    for (var rr = br; rr < br + 3; rr++) {
      for (var cc = bc; cc < bc + 3; cc++) add(idx(rr, cc));
    }
    return out;
  }

  function buildMasks(grid) {
    var rows = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    var cols = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    var boxes = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (var r = 0; r < 9; r++) {
      for (var c = 0; c < 9; c++) {
        var v = grid[idx(r, c)];
        if (!v) continue;
        var bit = 1 << v;
        rows[r] |= bit;
        cols[c] |= bit;
        boxes[boxOf(r, c)] |= bit;
      }
    }
    return { rows: rows, cols: cols, boxes: boxes };
  }

  // Counts solutions, stopping at `limit` (2 is enough to test uniqueness).
  function countSolutions(grid, limit) {
    limit = limit || 2;
    var g = grid.slice();
    var m = buildMasks(g);
    var rows = m.rows;
    var cols = m.cols;
    var boxes = m.boxes;
    var count = 0;

    function search() {
      var best = -1;
      var bestUsed = 0;
      var bestCount = 10;

      for (var i = 0; i < CELLS; i++) {
        if (g[i]) continue;
        var r = Math.floor(i / 9);
        var c = i % 9;
        var used = rows[r] | cols[c] | boxes[boxOf(r, c)];
        var n = 0;
        for (var v = 1; v <= 9; v++) {
          if (!(used & (1 << v))) n++;
        }
        if (n < bestCount) {
          bestCount = n;
          best = i;
          bestUsed = used;
          if (n <= 1) break;
        }
      }

      if (best === -1) {
        count++;
        return count >= limit;
      }
      if (bestCount === 0) return false;

      var br = Math.floor(best / 9);
      var bc = best % 9;
      var bb = boxOf(br, bc);

      for (var val = 1; val <= 9; val++) {
        var bit = 1 << val;
        if (bestUsed & bit) continue;
        g[best] = val;
        rows[br] |= bit;
        cols[bc] |= bit;
        boxes[bb] |= bit;
        if (search()) return true;
        g[best] = 0;
        rows[br] &= ~bit;
        cols[bc] &= ~bit;
        boxes[bb] &= ~bit;
      }
      return false;
    }

    search();
    return count;
  }

  // Builds a complete, valid, randomized grid.
  function generateSolvedGrid() {
    var g = new Array(CELLS).fill(0);
    var m = buildMasks(g);
    var rows = m.rows;
    var cols = m.cols;
    var boxes = m.boxes;

    function fill(pos) {
      if (pos === CELLS) return true;
      var r = Math.floor(pos / 9);
      var c = pos % 9;
      var b = boxOf(r, c);
      var digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      for (var k = 0; k < 9; k++) {
        var v = digits[k];
        var bit = 1 << v;
        if ((rows[r] | cols[c] | boxes[b]) & bit) continue;
        g[pos] = v;
        rows[r] |= bit;
        cols[c] |= bit;
        boxes[b] |= bit;
        if (fill(pos + 1)) return true;
        g[pos] = 0;
        rows[r] &= ~bit;
        cols[c] &= ~bit;
        boxes[b] &= ~bit;
      }
      return false;
    }

    fill(0);
    return g;
  }

  /*
   * Builds a puzzle with a unique solution by removing cells from a full grid
   * and putting each one back if the puzzle stops being uniquely solvable.
   */
  function makePuzzle(difficulty) {
    var target = CLUES[difficulty] || CLUES.medium;
    var solution = generateSolvedGrid();
    var puzzle = solution.slice();
    var order = shuffle(Array.from({ length: CELLS }, function (_, i) { return i; }));
    var clues = CELLS;

    for (var k = 0; k < order.length; k++) {
      if (clues <= target) break;
      var i = order[k];
      var saved = puzzle[i];
      puzzle[i] = 0;
      if (countSolutions(puzzle, 2) !== 1) {
        puzzle[i] = saved;
      } else {
        clues--;
      }
    }

    return {
      puzzle: puzzle,
      solution: solution,
      clues: clues,
      difficulty: difficulty
    };
  }

  // True when no digit repeats in any row, column or box.
  function isConsistent(grid) {
    for (var r = 0; r < 9; r++) {
      for (var c = 0; c < 9; c++) {
        var v = grid[idx(r, c)];
        if (!v) continue;
        for (var k = 0; k < 9; k++) {
          if (k !== c && grid[idx(r, k)] === v) return false;
          if (k !== r && grid[idx(k, c)] === v) return false;
        }
        var br = Math.floor(r / 3) * 3;
        var bc = Math.floor(c / 3) * 3;
        for (var rr = br; rr < br + 3; rr++) {
          for (var cc = bc; cc < bc + 3; cc++) {
            if ((rr !== r || cc !== c) && grid[idx(rr, cc)] === v) return false;
          }
        }
      }
    }
    return true;
  }

  function isComplete(grid) {
    for (var i = 0; i < CELLS; i++) {
      if (!grid[i]) return false;
    }
    return true;
  }

  var api = {
    SIZE: SIZE,
    CELLS: CELLS,
    CLUES: CLUES,
    idx: idx,
    boxOf: boxOf,
    peers: peers,
    countSolutions: countSolutions,
    generateSolvedGrid: generateSolvedGrid,
    makePuzzle: makePuzzle,
    isConsistent: isConsistent,
    isComplete: isComplete
  };

  root.SudokuEngine = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);