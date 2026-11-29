// Coordinates and tables for the two-phase search. A cube state compresses
// into small integers — corner twist (2187), edge flip (2048), the slice
// combination (495), and in phase 2 the corner and edge permutations
// (40320 each) with the slice permutation (24) — and every move becomes a
// table lookup. The pruning tables are breadth-first distances from the
// solved coordinate, built once at start-up: they are what makes the
// depth-first search below honest about how far away a state still is.
import { Cubie, MOVES } from "./cubie.js";

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const BINOM = [];
for (let n = 0; n <= 12; n++) {
  BINOM.push([]);
  for (let k = 0; k <= 12; k++) {
    BINOM[n].push(k > n ? 0 : k === 0 || k === n ? 1 : BINOM[n - 1][k - 1] + BINOM[n - 1][k]);
  }
}

export function twistCoord(c) {
  let x = 0;
  for (let i = 0; i < 7; i++) x = x * 3 + c.co[i];
  return x;
}
export function flipCoord(c) {
  let x = 0;
  for (let i = 0; i < 11; i++) x = x * 2 + c.eo[i];
  return x;
}
// Rank of the set of positions holding the eight UD edges (indices 0..7).
// The solved cube has them at positions 0..7, which ranks to 0 — exactly the
// phase-1 goal for this coordinate.
export function sliceCoord(c) {
  let x = 0, k = 0;
  for (let i = 0; i < 12; i++) {
    if (c.ep[i] < 8) { x += BINOM[i][k + 1]; k++; }
  }
  return x;
}
function permCoord(p) {
  let x = 0;
  for (let i = 0; i < p.length; i++) {
    let smaller = 0;
    for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) smaller++;
    x += smaller * FACT[p.length - 1 - i];
  }
  return x;
}
export function cornPermCoord(c) { return permCoord(c.cp); }
export function edgePermCoord(c) { return permCoord(c.ep.slice(0, 8)); }
export function slice2Coord(c) { return permCoord(c.ep.slice(8).map((e) => e - 8)); }

function coordToPerm(coord, n) {
  const p = new Array(n);
  const avail = Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const idx = Math.floor(coord / f);
    coord -= idx * f;
    p[i] = avail.splice(idx, 1)[0];
  }
  return p;
}

// A representative cubie carrying exactly one coordinate, so a move table is
// just "apply the move, read the coordinate back".
function twistCube(coord) {
  const c = new Cubie();
  for (let i = 6; i >= 0; i--) { c.co[i] = coord % 3; coord = Math.floor(coord / 3); }
  c.co[7] = (3 - (c.co.slice(0, 7).reduce((a, b) => a + b, 0) % 3)) % 3;
  return c;
}
function flipCube(coord) {
  const c = new Cubie();
  let sum = 0;
  for (let i = 10; i >= 0; i--) { c.eo[i] = coord % 2; sum += c.eo[i]; coord = Math.floor(coord / 2); }
  c.eo[11] = sum % 2;
  return c;
}
function sliceCube(coord) {
  // Invert sliceCoord greedily: the largest UD position takes the largest
  // binomial term not exceeding what is left of the rank, and so on down.
  const c = new Cubie();
  const isUD = new Array(12).fill(false);
  let hi = 11;
  for (let j = 7; j >= 0; j--) {
    let p = hi;
    while (BINOM[p][j + 1] > coord) p--;
    isUD[p] = true;
    coord -= BINOM[p][j + 1];
    hi = p - 1;
  }
  let ud = 0, sl = 8;
  for (let i = 0; i < 12; i++) c.ep[i] = isUD[i] ? ud++ : sl++;
  return c;
}

export const TABLES = {};

export function initTables() {
  const T = TABLES;
  // Move tables for the phase-1 coordinates.
  T.twistMove = new Int32Array(2187 * 18);
  for (let x = 0; x < 2187; x++) {
    const c = twistCube(x);
    for (let m = 0; m < 18; m++) T.twistMove[x * 18 + m] = twistCoord(c.clone().multiply(MOVES[m]));
  }
  T.flipMove = new Int32Array(2048 * 18);
  for (let x = 0; x < 2048; x++) {
    const c = flipCube(x);
    for (let m = 0; m < 18; m++) T.flipMove[x * 18 + m] = flipCoord(c.clone().multiply(MOVES[m]));
  }
  T.sliceMove = new Int32Array(495 * 18);
  for (let x = 0; x < 495; x++) {
    const c = sliceCube(x);
    for (let m = 0; m < 18; m++) T.sliceMove[x * 18 + m] = sliceCoord(c.clone().multiply(MOVES[m]));
  }
  // Move tables for the phase-2 coordinates (permutations).
  T.cornMove = new Int32Array(40320 * 18);
  for (let x = 0; x < 40320; x++) {
    const p = coordToPerm(x, 8);
    for (let m = 0; m < 18; m++) {
      const q = new Array(8);
      for (let i = 0; i < 8; i++) q[i] = p[MOVES[m].cp[i]];
      T.cornMove[x * 18 + m] = permCoord(q);
    }
  }
  T.edgeMove = new Int32Array(40320 * 18);
  for (let x = 0; x < 40320; x++) {
    const p = coordToPerm(x, 8);
    for (let m = 0; m < 18; m++) {
      const q = new Array(8);
      for (let i = 0; i < 8; i++) q[i] = p[MOVES[m].ep[i]];
      T.edgeMove[x * 18 + m] = permCoord(q);
    }
  }
  T.slice2Move = new Int32Array(24 * 18);
  for (let x = 0; x < 24; x++) {
    const p = coordToPerm(x, 4);
    for (let m = 0; m < 18; m++) {
      // The slice edges under a move: their images within the slice slots.
      const img = MOVES[m].ep.slice(8);
      const q = new Array(4);
      for (let i = 0; i < 4; i++) q[i] = p[img[i] - 8] !== undefined && img[i] >= 8 ? p[img[i] - 8] : -1;
      // Only phase-2 moves keep slice edges inside the slice; other moves
      // are never queried for this table in phase 2, so store 0 for them.
      T.slice2Move[x * 18 + m] = q.includes(-1) ? 0 : permCoord(q);
    }
  }
  T.pruneTwistSlice = bfsPrune(2187, 495, T.twistMove, T.sliceMove, ALL18);
  T.pruneFlipSlice = bfsPrune(2048, 495, T.flipMove, T.sliceMove, ALL18);
  T.pruneCornSlice = bfsPrune(40320, 24, T.cornMove, T.slice2Move, PHASE2_MOVES);
  T.pruneEdgeSlice = bfsPrune(40320, 24, T.edgeMove, T.slice2Move, PHASE2_MOVES);
  return T;
}

export const ALL18 = Array.from({ length: 18 }, (_, i) => i);
export const PHASE2_MOVES = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16];

// Breadth-first distances over the product of two coordinates.
function bfsPrune(nA, nB, moveA, moveB, moves) {
  const dist = new Uint8Array(nA * nB).fill(255);
  const queue = new Int32Array(nA * nB);
  let qh = 0, qt = 0;
  dist[0] = 0;
  queue[qt++] = 0;
  while (qh < qt) {
    const cur = queue[qh++];
    const a = Math.floor(cur / nB), b = cur % nB;
    const d = dist[cur] + 1;
    for (const m of moves) {
      const nxt = moveA[a * 18 + m] * nB + moveB[b * 18 + m];
      if (dist[nxt] === 255) {
        dist[nxt] = d;
        queue[qt++] = nxt;
      }
    }
  }
  return dist;
}
