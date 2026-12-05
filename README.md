# Sudoku

A dependency-free Sudoku game in a single static page. Every puzzle is generated
in the browser with a **unique** solution, so the board is always fair to solve.

## Features

- **Four difficulties** — easy (45 clues), medium (36), hard (30), expert (25).
- **Unique solutions** — cells are removed from a full grid one at a time and put
  back whenever the puzzle stops having exactly one solution.
- **Pencil notes** — toggle notes and mark candidates in a cell.
- **Hints** — reveal the selected cell, or a random unsolved one.
- **Undo** — every placement, note and hint can be stepped back.
- **Conflict highlighting** — clashing digits turn red as you type.
- **Check mode** — mark entries that disagree with the solution.
- **Timers and best times** — per-difficulty bests, stored locally.
- **Autosave** — closing the tab resumes the same game, timer included.
- **Keyboard and touch** — play with a number pad or the keyboard.

## Play

**[kush-cod3r.github.io/sudoku](https://kush-cod3r.github.io/sudoku/)** — nothing to install.

Or open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8080
# then visit http://localhost:8080
```

No build step, no install, no network requests.

### Keyboard

| Key | Action |
| --- | --- |
| `1`–`9` | Place a digit (or a note, in notes mode) |
| `Backspace` / `Delete` / `0` | Erase the selected cell |
| Arrows | Move the selection |
| `N` | Toggle notes mode |
| `H` | Hint |
| `U` | Undo |
| `C` | Toggle check mode |

Click any cell to select it; the number pad and buttons do the rest on a phone.

## Project layout

| File | Purpose |
| --- | --- |
| `index.html` | Markup and controls |
| `style.css` | Dark theme, responsive board |
| `engine.js` | Pure puzzle logic: generation, uniqueness, validation. No DOM. |
| `script.js` | Game state, rendering, input, autosave |
| `test/` | Node tests for the engine and a headless run of the UI |

## Tests

```sh
npm test
# or, without npm:
node test/engine.test.js && node test/ui.test.js
```

`engine.test.js` checks the generated grids and puzzles for validity and
uniqueness, and times generation per difficulty (a few milliseconds each).
`ui.test.js` stubs a minimal DOM, runs `script.js` for real, fills the board from
the solution and asserts that readonly cells hold, conflicts clear and the win
is detected.

## License

MIT