const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'engine.js');
const src = fs.readFileSync(file, 'utf8');
const engine = eval(src + '; module.exports');

let ok = true;
function check(name, cond, extra) {
  if (!cond) {
    ok = false;
    console.log('FAIL', name, extra || '');
  } else {
    console.log('pass', name, extra || '');
  }
}

// solved grid is valid and complete
const g = engine.generateSolvedGrid();
check('solved grid complete', engine.isComplete(g) && g.every(v => v >= 1 && v <= 9));
check('solved grid consistent', engine.isConsistent(g));
check('solved grid has one solution', engine.countSolutions(g, 2) === 1);

// puzzles are unique-solvable and match the target clue count
for (const diff of ['easy', 'medium', 'hard', 'expert']) {
  const t0 = Date.now();
  const p = engine.makePuzzle(diff);
  const ms = Date.now() - t0;
  const clues = p.puzzle.filter(v => v !== 0).length;
  check(`${diff}: clues ${clues} (target ${engine.CLUES[diff]}) in ${ms}ms`, clues <= engine.CLUES[diff] + 8 && clues >= engine.CLUES[diff] - 1);
  check(`${diff}: unique solution`, engine.countSolutions(p.puzzle, 2) === 1);
  check(`${diff}: solution solves puzzle`, p.solution.every((v, i) => p.puzzle[i] === 0 || p.puzzle[i] === v));
  check(`${diff}: solution valid`, engine.isComplete(p.solution) && engine.isConsistent(p.solution));
}

// consistency checker actually rejects bad boards
const bad = engine.generateSolvedGrid();
bad[0] = bad[1] || 1;
check('isConsistent rejects duplicates', !engine.isConsistent(bad));

// peers
const pr = engine.peers(40);
check('peers count is 20', pr.length === 20, String(pr.length));
check('peers excludes self', pr.indexOf(40) === -1);
check('peers has unique entries', new Set(pr).size === pr.length);

console.log(ok ? 'ALL OK' : 'FAILURES');
process.exit(ok ? 0 : 1);