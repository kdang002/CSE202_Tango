# Solstice — Tango Solver Lab

Interactive lab for LinkedIn-style **Tango** puzzles (sun / moon grids).  
Solve boards from **4×4 to 12×12**, and compare search strategies as size grows.

## Requirements

| Need | Notes |
| --- | --- |
| **Node.js** | Version **20** or newer ([nodejs.org](https://nodejs.org/)) |
| **npm** | Comes with Node |
| **Git** | Only if you clone from GitHub |
| **Browser** | Chrome, Firefox, Edge, or Safari |

No Python, no Docker, no API keys, no database.

Check your Node version:

```bash
node -v
```

## Quick start

```bash
git clone https://github.com/kdang002/CSE202_Tango.git
cd CSE202_Tango
npm install
npm run dev
```

Open **http://127.0.0.1:43123**

Stop the server with `Ctrl+C`.

### If you got the zip instead of cloning

```bash
# unzip, then:
cd CSE202_Tango
npm install
npm run dev
```

## What you get

- **Puzzle** tab — generate / edit a board, solve it, see four solver setups side by side  
- **Scaling** tab — run the same four setups on many board sizes and chart the cost  

| Setup | Idea |
| --- | --- |
| Backtrack only | Guess, undo when stuck |
| MRV, no prune | Guess hardest cell first |
| Prune, no memo | Also fill forced cells |
| Full stack | All of the above + remember failed boards |

## Other commands

```bash
npm test          # solver tests
npm run bench     # terminal scaling table
npm run build     # production build
npm run start     # serve production build (after build)
```

## Project layout (short)

```
src/lib/tango/     solver, generator, benchmarks
src/components/    UI
scripts/bench.ts   CLI benchmark
docs/              algorithmic writeup for the course report
```
