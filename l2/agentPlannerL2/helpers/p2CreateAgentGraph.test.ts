/// <mls fileReference="_102020_/l2/agentPlannerL2/helpers/p2CreateAgentGraph.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const P2_ROOT = path.resolve(HERE, '..');
const MLS_BASE = path.resolve(P2_ROOT, '../../..');
const ENTRY = path.join(P2_ROOT, 'agentPlannerL2.ts');

const IMPORT_FROM = /\b(?:import|export)\s+(type\s+)?(?:([\s\S]*?)\s+from\s+)?['"]([^'"]+)['"]/g;
const FORBIDDEN_GLOBALS = /\b(?:window|document|indexedDB)\b|\bmls\.editor\b/g;
const ALLOWED_102035 = new Set([
  '/_102035_/l2/solution/pool.js',
  '/_102035_/l2/solution/fs.js',
  '/_102035_/l2/solution/types.js',
  '/_102035_/l2/solution/ontologyPaths.js',
  // p2_34: the pool's one type (lists and versions of menu/needs/backend/effort); it imports nothing.
  '/_102035_/l2/solution/poolPlan.js',
  // d2_161: the Lucide name list the menu20 checks icons against; data only, it imports nothing.
  '/_102035_/l2/solution/lucideIcons.js',
  // d2_311: the one reader of workflows.defs.ts. Pure, no node: and no fs.
  '/_102035_/l2/solution/workflowTasks.js',
  '/_102035_/l2/solution/plan/changed.js',
  // d2_384: the types, check, marks and files of the four plan files (frontend20). No node:.
  '/_102035_/l2/solution/plan/types.js',
  '/_102035_/l2/solution/plan/check.js',
  '/_102035_/l2/solution/plan/marks.js',
  '/_102035_/l2/solution/plan/files.js',
  // d2_403: the settings-page reader; plan/check.js and plan/marks.js already import it, and it only imports plan/types.js and types.
  '/_102035_/l2/solution/plan/actors.js',
  // d2_409: the registers built from the L4 and their standard sentences (frontend20). Pure, no node:.
  '/_102035_/l2/solution/plan/registers.js',
  '/_102035_/l2/solution/plan/registerTexts.js',
]);

type Offence = { file: string; reason: string };

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function isTypeOnlyClause(clause: string | undefined, typeKeyword: string | undefined): boolean {
  if (typeKeyword) return true;
  if (!clause) return false;
  const trimmed = clause.trim();
  if (trimmed.startsWith('type ') || trimmed.startsWith('type\t')) return true;
  const inner = trimmed.match(/^\{([\s\S]*)\}$/);
  if (!inner) return false;
  const specs = inner[1].split(',').map(part => part.trim()).filter(Boolean);
  return specs.length > 0 && specs.every(spec => /^type\s/.test(spec));
}

function staticImportSpecifiers(source: string): string[] {
  const text = stripComments(source);
  const specs: string[] = [];
  IMPORT_FROM.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = IMPORT_FROM.exec(text))) {
    if (isTypeOnlyClause(match[2], match[1])) continue;
    specs.push(match[3]);
  }
  return specs;
}

function forbiddenImportReason(spec: string): string | null {
  if (/(?:^|\/)monaco(?:-editor)?(?:\/|$)/.test(spec)) return `static import of monaco (${spec})`;
  if (spec === 'lit' || spec.startsWith('lit/')) return `static import of lit (${spec})`;
  if (/(?:^|\/)widgets\//.test(spec)) return `static import of widgets (${spec})`;
  if (spec.includes('collabMessagesHelper')) return `static import of collabMessagesHelper (${spec})`;
  if (spec.includes('mls.editor')) return `static import of mls.editor (${spec})`;
  if (spec.includes('/l1/')) return `static import of l1 (${spec})`;
  if (spec.includes('/_102021_/')) return `static import of 102021 (${spec})`;
  if (spec.includes('agentMaterializeL2')) return `static import of agentMaterializeL2 (${spec})`;
  if (spec.startsWith('/_102035_/') && !ALLOWED_102035.has(spec)) {
    return `static import of 102035 outside solution/{pool,fs,types} (${spec})`;
  }
  return null;
}

function resolveInProject(fromFile: string, spec: string): string | null {
  let candidate: string | null = null;
  if (spec.startsWith('/_102020_/')) {
    candidate = path.join(MLS_BASE, 'mls-102020', spec.replace(/^\/_102020_\//, '').replace(/\.js$/, '.ts'));
  } else if (spec.startsWith('.')) {
    candidate = path.resolve(path.dirname(fromFile), spec.replace(/\.js$/, '.ts'));
  }
  if (!candidate) return null;
  if (!existsSync(candidate)) return null;
  const rel = path.relative(P2_ROOT, candidate);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return candidate;
}

function stripStrings(source: string): string {
  return source
    .replace(/`(?:\\[\s\S]|[^`\\])*`/g, '""')
    .replace(/'(?:\\.|[^'\\])*'/g, '""')
    .replace(/"(?:\\.|[^"\\])*"/g, '""');
}

function globalOffences(source: string): string[] {
  const scanned = stripStrings(stripComments(source));
  const found: string[] = [];
  FORBIDDEN_GLOBALS.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = FORBIDDEN_GLOBALS.exec(scanned))) found.push(match[0]);
  return found;
}

function relP2(file: string): string {
  return path.relative(P2_ROOT, file).replace(/\\/g, '/');
}

function walkCreateAgentGraph(entry = ENTRY): { files: string[]; offences: Offence[] } {
  const queue = [entry];
  const seen = new Set<string>();
  const files: string[] = [];
  const offences: Offence[] = [];

  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    files.push(file);
    const source = readFileSync(file, 'utf8');
    for (const spec of staticImportSpecifiers(source)) {
      const reason = forbiddenImportReason(spec);
      if (reason) offences.push({ file: relP2(file), reason });
      const next = resolveInProject(file, spec);
      if (next) queue.push(next);
    }
    for (const ident of globalOffences(source)) {
      offences.push({ file: relP2(file), reason: `prompt-hook graph uses ${ident}` });
    }
  }

  return { files, offences };
}

void test('createAgent static graph stays inside agentPlannerL2 and the three solution modules', () => {
  assert.equal(existsSync(ENTRY), true, `missing ${ENTRY}`);
  const { files, offences } = walkCreateAgentGraph();
  const rels = files.map(relP2);
  assert.ok(rels.includes('agentPlannerL2.ts'), 'entry must be in the graph');
  assert.ok(rels.includes('helpers/p2Core.ts'), 'p2Core must be in the graph');
  assert.ok(rels.includes('steps/entry10/agentP2Entry.ts'), 'entry10 must be in the graph');
  assert.ok(rels.includes('steps/menu20/agentP2Menu.ts'), 'menu20 must be in the graph');
  assert.ok(rels.includes('steps/workspaces20/agentP2Workspaces.ts'), 'workspaces20 must be in the graph');
  assert.ok(!rels.some(file => file.includes('agentMaterializeL2')), 'agentMaterializeL2 leaked into the graph');
  assert.deepEqual(offences, [], offences.map(item => `${item.file}: ${item.reason}`).join('\n'));
});

void test('guard goes red on a forbidden 102035 import and on window', () => {
  const poisoned = [
    'import { createAgent } from "/_102035_/l2/agentNewSolution5/agentNewSolution5.js";',
    'import { addMessage } from "/_102025_/l2/collabMessagesHelper.js";',
    'export function beforeP2EntryPromptStep() { return window.location; }',
  ].join('\n');
  const importHits = staticImportSpecifiers(poisoned)
    .map(forbiddenImportReason)
    .filter((reason): reason is string => Boolean(reason));
  assert.ok(importHits.some(reason => reason.includes('102035 outside')), importHits.join('\n'));
  assert.ok(importHits.some(reason => reason.includes('collabMessagesHelper')), importHits.join('\n'));
  assert.deepEqual(globalOffences(poisoned), ['window']);
});
