[![Bounty](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=referral&utm_campaign=badge)
[![Rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/fahrezigalib-hue/rubiks-cube-solver/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=referral&utm_campaign=badge)
[![Reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/fahrezigalib-hue/rubiks-cube-solver/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=referral&utm_campaign=badge)

# Rubik's Cube Solver

A two-phase Rubik's Cube solver in dependency-free Node, written for
make.fun's "Build the best Rubik's Cube solver" bounty ($175 in USDC).

`main.ts` reads each scrambled cube under `/input/<id>/cube.txt` and writes
`/output/<id>/solution.txt`. The solver:

- models the cube as cubies (corner/edge permutation + orientation) and
  compresses states into Kociemba coordinates — twist, flip and slice for
  phase 1; corner permutation, edge permutation and slice permutation for
  phase 2 — with move and pruning tables built by breadth-first search at
  start-up;
- finds a first solution the plain two-phase way, then keeps re-aiming the
  search at one move shorter, over every split of the target length
  between the two phases;
- searches the cube and its inverse and keeps the shorter answer;
- budgets the search in nodes, never by the clock, so repeated runs answer
  byte for byte.

On the kit's practice set (scrambles of 16–18 moves, par 14–16) it scores
**653,274 / 1,000,000**, against the house two-phase baseline's 564,967 —
solutions of 16–21 moves against the baseline's 21–22.

Layout: `main.ts` is the hand-in; `src/cubie.js` the cubie model,
`src/coords.js` the coordinates and tables, `src/search.js` the search.
