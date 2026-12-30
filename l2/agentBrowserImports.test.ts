/// <mls fileReference="_102020_/l2/agentBrowserImports.test.ts" enhancement="_blank"/>

// The L2 agents run in the browser. One import that the browser cannot load, anywhere in the graph, keeps the
// whole agent from opening; the server command accepts it, so nothing else notices. This guard only READS.

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const PROJECT_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const MONOREPO_ROOT = dirname(PROJECT_ROOT);
const AGENTS = ['agentPlannerL2', 'agentDefsL2', 'agentMaterializeL2', 'agentNewReleaseL2', 'agentEffortL2'] as const;

type Read = (file: string) => string;
const readDisk: Read = file => readFileSync(file, 'utf8');
const shown = (file: string): string => relative(MONOREPO_ROOT, file).replace(/\\/g, '/');
const rootOf = (agent: string): string => join(PROJECT_ROOT, 'l2', agent, `${agent}.ts`);

/** The only packages the Studio loads. */
const studioLoads = (specifier: string): boolean => specifier === 'lit' || specifier.startsWith('lit/');

/** What the compiled file still imports: `import type` is gone, a literal `import('…')` stays. */
function runtimeImports(source: string): string[] {
  const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, experimentalDecorators: true } }).outputText;
  return ts.preProcessFile(js, true, true).importedFiles.map(item => item.fileName);
}

/** The path on disk of a project import, or null for a package. */
function projectTarget(specifier: string, from: string): string | null {
  const absolute = /^\/_(\d+)_\/(.+)$/u.exec(specifier);
  if (absolute) return join(MONOREPO_ROOT, `mls-${absolute[1]}`, absolute[2]);
  return specifier.startsWith('.') ? resolve(dirname(from), specifier) : null;
}

function sourceFile(target: string): string | null {
  const candidates = [target.replace(/\.js$/u, '.ts'), `${target}.ts`, target];
  return candidates.find(file => existsSync(file) && statSync(file).isFile()) ?? null;
}

function walk(roots: string[], read: Read = readDisk): { seen: Set<string>; errors: string[] } {
  const chains = new Map<string, string[]>(roots.map(file => [file, [shown(file)]]));
  const queue = [...roots];
  const errors: string[] = [];
  for (let next = 0; next < queue.length; next += 1) {
    const file = queue[next];
    const chain = chains.get(file)!;
    for (const specifier of runtimeImports(read(file))) {
      const fail = (why: string): void => { errors.push(`${why}: ${[...chain, specifier].join(' -> ')}`); };
      if (specifier.startsWith('node:') || isBuiltin(specifier)) { fail('Node module'); continue; }
      const target = projectTarget(specifier, file);
      if (!target) {
        if (!studioLoads(specifier)) fail('package the Studio does not load');
        continue;
      }
      if (basename(target).startsWith('nodejs')) { fail('nodejs file'); continue; }
      const found = sourceFile(target);
      if (!found) { fail('missing file'); continue; }
      if (chains.has(found) || !/\.[jt]s$/u.test(found)) continue;
      chains.set(found, [...chain, shown(found)]);
      queue.push(found);
    }
  }
  return { seen: new Set(queue), errors };
}

/** The entry agent and every step agent file, so a step the entry does not import by a literal is walked too. */
function agentRoots(agent: string): string[] {
  const steps = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }) : []).flatMap(entry => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'fixtures' ? [] : steps(full);
    return /^agent[A-Z][A-Za-z0-9]*\.ts$/u.test(entry.name) ? [full] : [];
  });
  return [rootOf(agent), ...steps(join(PROJECT_ROOT, 'l2', agent, 'steps'))];
}

test('the L2 agents import nothing the browser cannot load', () => {
  const { errors } = walk(AGENTS.flatMap(agentRoots));
  assert.deepEqual(errors, [], `\n${errors.join('\n')}\n`);
});

test('a Node import put in a file in the middle of the path is reported with the path', () => {
  const middle = join(PROJECT_ROOT, 'l2', 'agentMaterializeL2', 'steps', 'nav67', 'agentM4Nav.ts');
  const { errors } = walk([rootOf('agentMaterializeL2')], file => (file === middle ? `import 'fs';\n${readDisk(file)}` : readDisk(file)));
  const hit = errors.filter(line => line.endsWith(' -> fs'));
  assert.equal(hit.length, 1, errors.join('\n'));
  assert.match(hit[0], /agentMaterializeL2\.ts -> mls-102020\/l2\/agentMaterializeL2\/steps\/nav67\/agentM4Nav\.ts -> fs$/u);
});

test('a package put in the middle of the path is reported with the path, lit is not', () => {
  const middle = join(PROJECT_ROOT, 'l2', 'agentMaterializeL2', 'steps', 'nav67', 'agentM4Nav.ts');
  // Each import is used, otherwise the compiler drops it.
  const added = "import ts from 'typescript';\nimport { property } from 'lit/decorators.js';\nts; property;\n";
  const read: Read = file => (file === middle ? `${added}${readDisk(file)}` : readDisk(file));
  assert.ok(runtimeImports(read(middle)).includes('lit/decorators.js'));
  const { errors } = walk([rootOf('agentMaterializeL2')], read);
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.match(errors[0], /^package the Studio does not load: .*agentMaterializeL2\.ts -> mls-102020\/l2\/agentMaterializeL2\/steps\/nav67\/agentM4Nav\.ts -> typescript$/u);
});
