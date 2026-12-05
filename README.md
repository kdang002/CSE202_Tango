# Solstice — Tango Solver Lab

Interactive lab for LinkedIn-style **Tango** puzzles (sun / moon grids).  
Play on the Puzzle tab (**4×4 to 12×12**), and use Scaling to compare search strategies through **20×20**.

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

- **Puzzle** tab — generate / edit a board (size buttons 4×4–12×12), solve it, see four solver setups side by side  
- **Scaling** tab — run the same four setups on many board sizes (up to **20×20**, up to 20 puzzles per size, time limits up to **1 minute**) and chart the cost  

| Setup | Idea |
| --- | --- |
| Backtrack only | Guess, undo when stuck |
| MRV, no prune | Guess hardest cell first |
| Prune, no memo | Also fill forced cells |
| Full stack | All of the above + remember failed boards |

## Deploy (GitHub Pages)

The app is a static export. On push to `main`, GitHub Actions builds `out/` and deploys it.

1. In the repo: **Settings → Pages → Source → GitHub Actions**
2. Push to `main` (or run the **Deploy to GitHub Pages** workflow manually)
3. Open **https://kdang002.github.io/CSE202_Tango/**

Local Pages-style build:

```bash
npm run build:pages
```

## Other commands

```bash
npm test          # solver tests
npm run bench     # terminal scaling table
npm run build     # static export (no /repo base path)
npm run build:pages  # static export with /CSE202_Tango base path
npm run start     # not used for Pages (static host only)
```

`npm run bench -- --max 20` runs the CLI sweep through 20×20.

## Project layout (short)

```
src/lib/tango/     solver, generator, benchmarks
src/components/    UI
scripts/bench.ts   CLI benchmark
docs/              algorithmic writeup for the course report
```
