#!/usr/bin/env node
/**
 * type-placement (bin) — shared-type placement check for THE CURRENT package.
 *
 * The per-package runner over type-placement-core: flags a type declared in
 * the package's types.ts that one module or none imports (demote it to its
 * user). WARN-tier and advisory: the boundary cases (public-api types) are
 * judgment, so findings exit 0 unless --fail is passed. Rides the `lint`
 * command in the command hierarchy (custom/index.mjs).
 *
 * Usage:
 *   type-placement [--fail]
 */

import { readFileSync } from 'fs';
import { relative, resolve } from 'path';
import { analyzeTypePlacementPackage } from './type-placement-core.mjs';

const c = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m',
};

const pkgDir = process.cwd();
let pkgName = pkgDir;
try {
  pkgName = JSON.parse(readFileSync(resolve(pkgDir, 'package.json'), 'utf8')).name ?? pkgDir;
} catch {
  // no manifest: the analysis below still runs on the dir; label falls back to the path.
}

const failMode = process.argv.slice(2).includes('--fail');
const r = analyzeTypePlacementPackage(pkgDir);

if (r.error) {
  console.error(`${c.red}type-placement ${pkgName}: ${r.error}${c.reset}`);
  process.exit(2);
}
if (r.skipped) {
  console.log(`${c.dim}type-placement ${pkgName}: skipped (${r.reason})${c.reset}`);
  process.exit(0);
}

const verdict = r.flagged.length ? c.yellow : c.green;
console.log(`${c.bold}type-placement${c.reset} ${pkgName} ${c.dim}(${r.types.length} types in ${relative(pkgDir, r.typesFile)})${c.reset} ${verdict}${r.flagged.length ? '~' : '✓'}${c.reset}`);
for (const t of r.flagged) {
  const who = t.importers.length ? `only ${t.importers.join(', ')}` : 'no module';
  console.log(`  ${c.yellow}${t.name}${c.reset} ${c.dim}— ${who} imports it; demote it to its user (or widen its use)${c.reset}`);
}

process.exit(failMode && r.flagged.length > 0 ? 1 : 0);
