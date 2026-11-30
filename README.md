# Solstice — Tango Solver Lab

An interactive lab for solving [LinkedIn Tango](https://www.linkedin.com/games/tango)-style puzzles from 4×4 to 12×12, and for measuring how different search strategies scale with board size.

## What's inside

- **Puzzle tab**: pick a board size (even sizes, 4×4 to 12×12), generate a random puzzle with exactly one solution, edit cells and = / × marks, and solve it. Every solve also runs four solver setups on the same board and compares them.
- **Scaling tab**: builds several random puzzles at every size, solves each with all four setups, and charts the median nodes and time against board size.

All solving runs in a web worker, so the page stays responsive and long runs can be cancelled.

## The solver

| Setup | What it does |
| --- | --- |
| Backtrack only | Fill cells left to right, undo when a rule breaks |
| MRV, no prune | Always fill the cell with the fewest legal options next |
| Prune, no memo | MRV plus placing every forced symbol before guessing |
| Full stack | All of the above plus a memory of board states that already failed |

Each legality check takes the same time on any board size: row and column counts are kept up to date as cells change, the no-three rule only looks two cells either way, and = / × marks are indexed per cell. Failed states are stored by a Zobrist hash.

**Nodes** (how many times the solver stopped to try something) is the fair cost measure. Fast solves are repeated and averaged, because browsers round timers to about 0.1 ms.

## Puzzle generation

1. Start from a checkerboard (a valid Tango board) and apply random 2×2 swaps that keep every rule satisfied, which gives a random full solution.
2. Add random = / × marks based on that solution.
3. Solve while looking for two solutions. While a second one exists, reveal a cell where it disagrees with the intended answer. Repeat until only one solution remains.

Generation is seeded, so the same seed always gives the same puzzle.

## Rules

- Fill every cell with a sun or a moon
- No three identical symbols in a row, across or down
- Each row and column has as many suns as moons, so the side length must be even
- `=` means same symbol, `×` means different symbols

## Run locally

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:43123](http://127.0.0.1:43123).

## Scripts

- `npm run dev`: development server on port 43123
- `npm run build` / `npm run start`: production build and server
- `npm run lint`: ESLint
- `npm test`: solver and generator tests
- `npm run bench -- --max 12 --trials 5 --seed 1 --density 0.25 --time 2000`: the scaling benchmark in the terminal
