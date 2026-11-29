// The two-phase search. Phase 1 walks the cube into the subgroup G2 (edges
// oriented, corners oriented, slice edges home) guided by the twist/flip
// pruning tables; phase 2 finishes inside G2 with the permutation tables.
// Around that core sits the part the house baseline does not do: after the
// first solution, the search keeps re-aiming at one move shorter — every
// split of the target length between the phases, both for the cube and for
// its inverse — until a fixed node budget runs out. The budget counts nodes,
// never the clock, so two runs of the same entry answer byte for byte.
import { TABLES, PHASE2_MOVES, twistCoord, flipCoord, sliceCoord, cornPermCoord, edgePermCoord, slice2Coord } from "./coords.js";
import { applyMoves, invertSequence } from "./cubie.js";

class BudgetOut extends Error {}

const OPP = [3, 4, 5, 0, 1, 2];
function faceOf(m) { return (m / 3) | 0; }

// A move may follow another unless it repeats the same face, or turns the
// opposite face in the non-canonical order (U before D, R before L, F
// before B write every sequence exactly once).
function moveAllowed(m, prev) {
  if (prev < 0) return true;
  const f = faceOf(m), pf = faceOf(prev);
  if (f === pf) return false;
  if (OPP[f] === pf && f > pf) return false;
  return true;
}

function h1(tw, fl, sl) {
  const a = TABLES.pruneTwistSlice[tw * 495 + sl];
  const b = TABLES.pruneFlipSlice[fl * 495 + sl];
  return a > b ? a : b;
}
function h2(cp, ep, s2) {
  const a = TABLES.pruneCornSlice[cp * 24 + s2];
  const b = TABLES.pruneEdgeSlice[ep * 24 + s2];
  return a > b ? a : b;
}

// Enumerate phase-1 paths of exactly `depth` moves ending in G2.
// visit(path) returns true to stop the enumeration early.
function enumeratePhase1(cube, depth, budget, visit) {
  const path = [];
  let stopped = false;
  const dfs = (tw, fl, sl, prev, left) => {
    if (stopped || budget.left <= 0) { stopped = true; return; }
    budget.left--;
    if (left === 0) {
      if (tw === 0 && fl === 0 && sl === 0) {
        if (visit(path.slice())) stopped = true;
      }
      return;
    }
    if (h1(tw, fl, sl) > left) return;
    for (let m = 0; m < 18; m++) {
      if (!moveAllowed(m, prev)) continue;
      path.push(m);
      dfs(TABLES.twistMove[tw * 18 + m], TABLES.flipMove[fl * 18 + m], TABLES.sliceMove[sl * 18 + m], m, left - 1);
      path.pop();
      if (stopped) return;
    }
  };
  dfs(twistCoord(cube), flipCoord(cube), sliceCoord(cube), -1, depth);
}

// Phase 2: IDA* up to `limit` moves. Returns the move list or null.
function solvePhase2(cp, ep, s2, limit, budget) {
  const path = [];
  let found = null;
  const dfs = (cp, ep, s2, prev, left) => {
    if (found || budget.left <= 0) return;
    budget.left--;
    if (cp === 0 && ep === 0 && s2 === 0) { found = path.slice(); return; }
    if (left === 0 || h2(cp, ep, s2) > left) return;
    for (const m of PHASE2_MOVES) {
      if (!moveAllowed(m, prev)) continue;
      path.push(m);
      dfs(TABLES.cornMove[cp * 18 + m], TABLES.edgeMove[ep * 18 + m], TABLES.slice2Move[s2 * 18 + m], m, left - 1);
      path.pop();
      if (found) return;
    }
  };
  dfs(cp, ep, s2, -1, limit);
  return found;
}

// Try to complete a full solution of at most `total` moves. Returns the
// solution or null. Phase-1 endpoints are capped: past a few hundred, the
// remaining splits matter more than more endpoints of this one.
function attemptTotal(cube, total, budget) {
  const start = h1(twistCoord(cube), flipCoord(cube), sliceCoord(cube));
  let answer = null;
  const d1Lo = Math.max(start, total - 16);
  const d1Hi = Math.min(total, start + 8);
  for (let d1 = d1Lo; d1 <= d1Hi && !answer; d1++) {
    let endpoints = 0;
    enumeratePhase1(cube, d1, budget, (p1) => {
      endpoints++;
      const mid = applyMoves(cube, p1);
      const rest = solvePhase2(cornPermCoord(mid), edgePermCoord(mid), slice2Coord(mid), total - d1, budget);
      if (rest) { answer = p1.concat(rest); return true; }
      return endpoints >= 400;
    });
  }
  return answer;
}

// The first solution, found the plain way: shortest phase 1, then phase 2
// with room to spare.
function firstSolution(cube, budget) {
  const start = h1(twistCoord(cube), flipCoord(cube), sliceCoord(cube));
  for (let d1 = start; d1 <= start + 6; d1++) {
    let answer = null;
    enumeratePhase1(cube, d1, budget, (p1) => {
      const mid = applyMoves(cube, p1);
      const cp = cornPermCoord(mid), ep = edgePermCoord(mid), s2 = slice2Coord(mid);
      for (let lim = h2(cp, ep, s2); lim <= 30 - d1; lim++) {
        const rest = solvePhase2(cp, ep, s2, lim, budget);
        if (rest) { answer = p1.concat(rest); return true; }
        if (budget.left <= 0) return true;
      }
      return false;
    });
    if (answer) return answer;
    if (budget.left <= 0) return null;
  }
  return null;
}

// Solve one cube within a node budget: first solution, then one move
// shorter at a time until the budget is spent. The first solution gets only
// a small slice of the budget — it just has to exist; the shortening loop
// is where nodes turn into points.
export function solveCube(cube, nodeBudget) {
  const firstCap = Math.min(nodeBudget, 1_200_000);
  const firstBudget = { left: firstCap };
  const first = firstSolution(cube, firstBudget);
  if (!first) return null;
  const budget = { left: nodeBudget - (firstCap - firstBudget.left) };
  let best = first;
  const floor = h1(twistCoord(cube), flipCoord(cube), sliceCoord(cube));
  for (let total = best.length - 1; total >= floor && budget.left > 0; total--) {
    const shorter = attemptTotal(cube, total, budget);
    if (shorter) best = shorter;
  }
  return best;
}

// Solve from both sides: the inverse cube's solution, inverted, solves the
// original — and the two searches rarely agree on length, so keep the
// shorter. The budget splits evenly.
export function solveBothWays(cube, nodeBudget) {
  const half = Math.floor(nodeBudget / 2);
  const fwd = solveCube(cube, half);
  const inv = solveCube(cube.invert(), nodeBudget - half);
  const invSol = inv ? invertSequence(inv) : null;
  if (fwd && invSol) return invSol.length < fwd.length ? invSol : fwd;
  return fwd ?? invSol;
}
