// Rubik's Cube solver — make.fun hand-in (Node 22, no dependencies).
// Reads every instance under /input/<id>/cube.txt (a 54-letter facelet
// string) and writes /output/<id>/solution.txt: a move sequence in the
// half-turn metric that solves the cube, as short as the search can make
// it inside a fixed node budget. The budget counts search nodes, never the
// clock, so the two grading runs answer byte for byte.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fromFacelets, MOVE_NAMES } from "./src/cubie.js";
import { initTables } from "./src/coords.js";
import { solveBothWays } from "./src/search.js";

const I = process.env.MAKEFUN_INPUT_DIR ?? "/input";
const O = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
// Search nodes per cube, split across the cube and its inverse. Calibrated
// so the whole set of ten finishes well inside the run's wall budget.
const NODE_BUDGET = 9_000_000;

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = fromFacelets(readFileSync(join(I, id, "cube.txt"), "utf8").trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const solution = solveBothWays(cube, NODE_BUDGET);
  if (!solution) throw new Error(`${id}: no solution found`);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, "solution.txt"), solution.map((m) => MOVE_NAMES[m]).join(" ") + "\n");
}
