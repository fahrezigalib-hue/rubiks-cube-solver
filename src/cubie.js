// The cubie cube: eight corners and twelve edges, each with a permutation
// and an orientation, in Kociemba's order (corners URF UFL ULB UBR DFR DLF
// DBL DRB; edges UR UF UL UB DR DF DL DB FR FL BL BR). Moves are cubie
// products; the six quarter turns below are the whole geometry of the cube,
// and everything else in the entry is bookkeeping built on top of them.
export const CORNER_NAMES = ["URF", "UFL", "ULB", "UBR", "DFR", "DLF", "DBL", "DRB"];
export const EDGE_NAMES = ["UR", "UF", "UL", "UB", "DR", "DF", "DL", "DB", "FR", "FL", "BL", "BR"];

const SOLVED_CP = [0, 1, 2, 3, 4, 5, 6, 7];
const SOLVED_EP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const ZERO8 = [0, 0, 0, 0, 0, 0, 0, 0];
const ZERO12 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

// The six clockwise quarter turns as (cp, co, ep, eo) images of the solved cube.
const BASE_MOVES = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: ZERO8, ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: ZERO12 }, // U
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: ZERO12 }, // R
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] }, // F
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: ZERO8, ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: ZERO12 }, // D
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: ZERO12 }, // L
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] }, // B
];

export class Cubie {
  constructor(cp = SOLVED_CP.slice(), co = ZERO8.slice(), ep = SOLVED_EP.slice(), eo = ZERO12.slice()) {
    this.cp = cp; this.co = co; this.ep = ep; this.eo = eo;
  }

  clone() { return new Cubie(this.cp.slice(), this.co.slice(), this.ep.slice(), this.eo.slice()); }

  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  // this = this * m (apply m after this), the standard cubie product.
  multiply(m) {
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let i = 0; i < 8; i++) {
      cp[i] = this.cp[m.cp[i]];
      co[i] = (this.co[m.cp[i]] + m.co[i]) % 3;
    }
    for (let i = 0; i < 12; i++) {
      ep[i] = this.ep[m.ep[i]];
      eo[i] = (this.eo[m.ep[i]] + m.eo[i]) % 2;
    }
    this.cp = cp; this.co = co; this.ep = ep; this.eo = eo;
    return this;
  }

  // The inverse cube: solving it and inverting the answer solves this one.
  invert() {
    const inv = new Cubie();
    for (let i = 0; i < 8; i++) inv.cp[this.cp[i]] = i;
    for (let i = 0; i < 8; i++) inv.co[i] = (3 - this.co[inv.cp[i]]) % 3;
    for (let i = 0; i < 12; i++) inv.ep[this.ep[i]] = i;
    for (let i = 0; i < 12; i++) inv.eo[i] = this.eo[inv.ep[i]];
    return inv;
  }
}

// All 18 moves: for each face, quarter / half / counter-quarter.
export const MOVES = [];
export const MOVE_NAMES = [];
{
  const faceLetters = ["U", "R", "F", "D", "L", "B"];
  for (let f = 0; f < 6; f++) {
    const base = new Cubie(BASE_MOVES[f].cp.slice(), BASE_MOVES[f].co.slice(), BASE_MOVES[f].ep.slice(), BASE_MOVES[f].eo.slice());
    const half = base.clone().multiply(base);
    const counter = half.clone().multiply(base);
    MOVES.push(base, half, counter);
    MOVE_NAMES.push(faceLetters[f], faceLetters[f] + "2", faceLetters[f] + "'");
  }
}

export function applyMoves(cube, moveIdxs) {
  const out = cube.clone();
  for (const m of moveIdxs) out.multiply(MOVES[m]);
  return out;
}

// The inverse of a move sequence, as a sequence: reverse it and flip each
// quarter turn (half turns are their own inverse).
export function invertSequence(moveIdxs) {
  const out = [];
  for (let i = moveIdxs.length - 1; i >= 0; i--) {
    const m = moveIdxs[i];
    const face = Math.floor(m / 3), kind = m % 3;
    out.push(face * 3 + (kind === 0 ? 2 : kind === 2 ? 0 : 1));
  }
  return out;
}

// ---- facelets -> cubies ------------------------------------------------------
// The 54-letter string in the order U1..U9 R1..R9 F1..F9 D1..D9 L1..L9 B1..B9.
// Each corner/edge lists its facelet indices in the cube's own frame, with the
// U/D-coloured facelet of a corner (the F/B-coloured one of an edge) first.
const CORNER_FACELETS = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const CORNER_COLORS = [
  ["U", "R", "F"], ["U", "F", "L"], ["U", "L", "B"], ["U", "B", "R"],
  ["D", "F", "R"], ["D", "L", "F"], ["D", "B", "L"], ["D", "R", "B"],
];
const EDGE_FACELETS = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];
const EDGE_COLORS = [
  ["U", "R"], ["U", "F"], ["U", "L"], ["U", "B"], ["D", "R"], ["D", "F"],
  ["D", "L"], ["D", "B"], ["F", "R"], ["F", "L"], ["B", "L"], ["B", "R"],
];

export function fromFacelets(str) {
  if (str.length !== 54) return null;
  const cube = new Cubie();
  for (let i = 0; i < 8; i++) {
    const fl = CORNER_FACELETS[i];
    const cols = [str[fl[0]], str[fl[1]], str[fl[2]]];
    // Orientation: the slot (0, 1 or 2) holding this corner's U/D colour.
    let ori = -1;
    for (let k = 0; k < 3; k++) if (cols[k] === "U" || cols[k] === "D") ori = k;
    if (ori < 0) return null;
    const want = [cols[ori], cols[(ori + 1) % 3], cols[(ori + 2) % 3]];
    let found = -1;
    for (let c = 0; c < 8; c++) {
      if (CORNER_COLORS[c][0] === want[0] && CORNER_COLORS[c][1] === want[1] && CORNER_COLORS[c][2] === want[2]) found = c;
    }
    if (found < 0) return null;
    cube.cp[i] = found;
    cube.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const fl = EDGE_FACELETS[i];
    const cols = [str[fl[0]], str[fl[1]]];
    // The cubie is the one whose two colours are these two, in any order;
    // orientation is 0 when the first facelet holds the cubie's primary
    // colour (its U/D colour, or its F/B colour for the four middle edges).
    let found = -1;
    for (let e = 0; e < 12; e++) {
      const [p, q] = EDGE_COLORS[e];
      if ((p === cols[0] && q === cols[1]) || (p === cols[1] && q === cols[0])) found = e;
    }
    if (found < 0) return null;
    cube.ep[i] = found;
    cube.eo[i] = cols[0] === EDGE_COLORS[found][0] ? 0 : 1;
  }
  return cube;
}
