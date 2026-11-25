/**
 * type-placement-core.mjs — shared-type placement analysis for one package.
 *
 * The discipline: only shared
 * types live in a package's `types.ts`; a type used in one place stays local
 * to that place. "Shared" is approximately "referenced by two or more
 * modules", so the mechanical half flags a type declared in `types.ts` that
 * one module or none imports (demote it to its user). The boundary cases
 * (public-api types, promote-to-shared) are judgment, so this is warn-tier:
 * a prompt for review, not a gate. Pure analysis; the `type-placement` bin
 * runs it against the cwd package.
 *
 * Scan model (cheap + regex, like readme-core): the shallowest
 * `types.ts` under `src/` is THE shared file; importers are the other src
 * modules whose relative imports resolve to it. A namespace import
 * (`import * as types`) or bare `export *` re-export counts the module as
 * an importer of every declared type.
 */

import { existsSync, readdirSync, readFileSync } from 'fs';
import { basename, dirname, relative, resolve } from 'path';

// Pure auditors

/** Exported type-ish declarations in a types.ts source: interface / type / enum. */
export function declaredTypeNames(source) {
  const names = [];
  const re = /^export\s+(?:declare\s+)?(?:interface|type|(?:const\s+)?enum)\s+([A-Za-z_$][\w$]*)/gm;
  let m;
  while ((m = re.exec(source)) !== null) names.push(m[1]);
  return names;
}

/** `import`/`export ... from` refs in a module source: [{ spec, names, namespace }]. */
export function importRefs(source) {
  const refs = [];
  const re = /(?:import|export)\s+(?:type\s+)?(?:(\*)(?:\s+as\s+[A-Za-z_$][\w$]*)?|\{([^}]*)\})\s+from\s+(['"])([^'"]+)\3/g;
  let m;
  while ((m = re.exec(source)) !== null) {
    const names = m[2]
      ? m[2].split(',')
        .map((s) => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim())
        .filter((s) => s.length > 0)
      : [];
    refs.push({ spec: m[4], names, namespace: m[1] === '*' });
  }
  return refs;
}

// Package analysis

function walkTs(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = resolve(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTs(p));
    else if (entry.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

// does `spec` (relative, extensionless or .js/.ts) resolve to `typesFile`?
function resolvesToTypes(importerFile, spec, typesFile) {
  if (!spec.startsWith('.')) return false;
  const base = resolve(dirname(importerFile), spec.replace(/\.(ts|js)$/, ''));
  return `${base}.ts` === typesFile;
}

/**
 * Analyze one package dir. Returns `{ error }` on a missing package dir,
 * `{ skipped, reason }` when there is no src/ or no types.ts to audit, else
 * `{ typesFile, types: [{ name, importers }], flagged }` where `flagged`
 * is the subset with <= 1 importing module.
 */
export function analyzeTypePlacementPackage(pkgDir) {
  if (!existsSync(pkgDir)) {
    return { error: `package dir not found: ${pkgDir}` };
  }
  const srcDir = resolve(pkgDir, 'src');
  if (!existsSync(srcDir)) {
    return { skipped: true, reason: 'no src/' };
  }
  const tsFiles = walkTs(srcDir);
  const typesFiles = tsFiles
    .filter((f) => basename(f) === 'types.ts')
    .sort((a, b) => a.split('/').length - b.split('/').length);
  if (typesFiles.length === 0) {
    return { skipped: true, reason: 'no types.ts' };
  }
  const typesFile = typesFiles[0];
  const declared = declaredTypeNames(readFileSync(typesFile, 'utf8'));

  const importersByType = new Map(declared.map((name) => [name, new Set()]));
  for (const file of tsFiles) {
    if (file === typesFile) continue;
    const rel = relative(pkgDir, file);
    for (const ref of importRefs(readFileSync(file, 'utf8'))) {
      if (!resolvesToTypes(file, ref.spec, typesFile)) continue;
      const touched = ref.namespace ? declared : ref.names.filter((n) => importersByType.has(n));
      for (const name of touched) importersByType.get(name).add(rel);
    }
  }

  const types = declared.map((name) => ({
    name,
    importers: [...importersByType.get(name)].sort(),
  }));
  return {
    typesFile,
    types,
    flagged: types.filter((t) => t.importers.length <= 1),
  };
}
