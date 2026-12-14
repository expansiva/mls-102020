/// <mls fileReference="_102020_/l2/agentSkillFolder.test.ts" enhancement="_blank"/>

/**
 * Each listed agent keeps a people-facing `skill/README.md`. Production `.ts`
 * under `l2/` must not read that folder (prompt, cache key, or folder load).
 * `skills/` (plural) and the molecule `shortName: 'skill'` stay allowed.
 */

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const L2_ROOT = dirname(fileURLToPath(import.meta.url));
const AGENTS = [
  'agentDefsL2',
  'agentPlannerL2',
  'agentMaterializeL2',
  'agentNewReleaseL2',
  'agentAssistant',
] as const;

function skipDir(name: string): boolean {
  return name === 'node_modules' || name === 'obj' || name === 'dist' || name === '.git' || name.startsWith('.');
}

function isSkippedTs(rel: string): boolean {
  if (rel.endsWith('.test.ts')) return true;
  const parts = rel.split('/');
  return parts.includes('fixtures');
}

function walkTs(dir: string, out: string[]): void {
  for (const entry of readdirSync(dir)) {
    if (skipDir(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkTs(full, out);
      continue;
    }
    if (!entry.endsWith('.ts') || entry.endsWith('.d.ts')) continue;
    const rel = relative(L2_ROOT, full).replace(/\\/g, '/');
    if (isSkippedTs(rel)) continue;
    out.push(full);
  }
}

function lineHasQuotedSkillSlash(line: string): boolean {
  return line.includes("'/skill/'") || line.includes('"/skill/"');
}

function lineHasAgentSkillFolder(line: string): boolean {
  for (const agent of AGENTS) {
    if (line.includes(`folder: '${agent}/skill'`) || line.includes(`folder: "${agent}/skill"`)) return true;
  }
  return false;
}

function isSingularSkillArg(line: string, needle: string): boolean {
  let from = 0;
  while (from < line.length) {
    const i = line.indexOf(needle, from);
    if (i < 0) return false;
    const after = line[i + needle.length] ?? '';
    if (after !== 's') return true;
    from = i + 1;
  }
  return false;
}

function lineHasReadP2Skill(line: string): boolean {
  return isSingularSkillArg(line, "readP2AgentText('skill") || isSingularSkillArg(line, 'readP2AgentText("skill');
}

function lineHasUnquotedSkillPath(line: string): boolean {
  let from = 0;
  while (from < line.length) {
    const i = line.indexOf('/skill/', from);
    if (i < 0) return false;
    const before = i > 0 ? line[i - 1] : '';
    if (before !== 's') return true;
    from = i + 1;
  }
  return false;
}

function findSkillReads(): string[] {
  const files: string[] = [];
  walkTs(L2_ROOT, files);
  const hits: string[] = [];
  for (const full of files) {
    const rel = `l2/${relative(L2_ROOT, full).replace(/\\/g, '/')}`;
    const lines = readFileSync(full, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (
        lineHasQuotedSkillSlash(line) ||
        lineHasAgentSkillFolder(line) ||
        lineHasReadP2Skill(line) ||
        lineHasUnquotedSkillPath(line)
      ) {
        hits.push(`${rel}:${i + 1} reads the skill folder`);
      }
    });
  }
  return hits.sort();
}

function missingSkillReadmes(): string[] {
  const missing: string[] = [];
  for (const agent of AGENTS) {
    const file = join(L2_ROOT, agent, 'skill', 'README.md');
    const rel = `l2/${agent}/skill/README.md`;
    if (!existsSync(file)) {
      missing.push(`${agent} has no ${rel}`);
      continue;
    }
    const text = readFileSync(file, 'utf8').trim();
    if (text.length === 0) missing.push(`${agent} has empty ${rel}`);
  }
  return missing;
}

test('each listed agent has a non-empty l2/<agent>/skill/README.md', () => {
  const missing = missingSkillReadmes();
  assert.deepEqual(missing, [], missing.join('\n'));
});

test('no production l2 .ts reads the skill folder', () => {
  const hits = findSkillReads();
  assert.deepEqual(hits, [], hits.join('\n'));
});
