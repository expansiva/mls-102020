/// <mls fileReference="_102020_/l2/agentSkillFolder.test.ts" enhancement="_blank"/>

/**
 * Each listed agent keeps a people-facing `skill/README.md`. Production `.ts`
 * under `l2/` must not read that folder (prompt, cache key, or folder load).
 * `skills/` (plural) and the molecule `shortName: 'skill'` stay allowed.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const L2_ROOT = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(L2_ROOT);
const AGENTS = [
  'agentDefsL2',
  'agentPlannerL2',
  'agentMaterializeL2',
  'agentNewReleaseL2',
  'agentAssistant',
  'agentEffortL2',
] as const;

const SHARED_HELPERS: Record<(typeof AGENTS)[number], readonly string[]> = {
  agentDefsL2: ['needs', 'defsInput', 'sharedV2', 'contractV2'],
  agentPlannerL2: ['needs', 'defsInput'],
  agentMaterializeL2: ['defsInput', 'sharedV2'],
  agentNewReleaseL2: [],
  agentAssistant: ['assistantCatalog'],
  agentEffortL2: [],
};

const EXCLUDE_GLOBS = [
  '**/fixtures/**',
  '**/*.test.ts',
  '**/README.md',
  '**/readme.md',
  '**/CHANGELOG.md',
  '**/docs/**',
];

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

function git(args: string[]): string {
  return execFileSync('git', ['-C', REPO, ...args], {
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** Reason after `skill: unchanged, `, or null when the line is missing or has no reason. */
export function skillUnchangedReason(message: string): string | null {
  for (const line of message.split(/\r?\n/)) {
    const match = /^skill: unchanged, (.+)$/.exec(line.trim());
    if (match && match[1].trim().length > 0) return match[1].trim();
  }
  return null;
}

function lastSkillCommit(agent: (typeof AGENTS)[number], endRev: string): string {
  return git(['log', '-1', '--format=%H', endRev, '--', `l2/${agent}/skill/README.md`]).trim();
}

/** Commits listed in `.git/shallow`: parents are absent, so they are not the skill commit. */
function shallowBoundaryCommits(): Set<string> {
  const printed = git(['rev-parse', '--git-path', 'shallow']).trim();
  const path = isAbsolute(printed) ? printed : join(REPO, printed);
  if (!existsSync(path)) return new Set();
  return new Set(
    readFileSync(path, 'utf8')
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line.length > 0),
  );
}

function gitSkipReason(endRev: string): string | null {
  if (!existsSync(join(REPO, '.git'))) return 'mls-102020 sem histórico git (pasta sem .git)';
  let shallow = false;
  try {
    shallow = git(['rev-parse', '--is-shallow-repository']).trim() === 'true';
  } catch {
    return 'mls-102020 sem histórico git (git rev-parse falhou)';
  }
  if (!shallow) return null;
  const boundary = shallowBoundaryCommits();
  for (const agent of AGENTS) {
    const skill = lastSkillCommit(agent, endRev);
    if (!skill || boundary.has(skill)) return `clone raso sem o commit da skill de ${agent}`;
  }
  return null;
}

/**
 * Commits in `(last skill README of agent)..endRev` that change the agent or its shared helpers
 * and whose message has no `skill: unchanged, <motivo>` line.
 */
export function agentCommitsWithoutSkillLine(endRev: string): string[] {
  const problems: string[] = [];
  for (const agent of AGENTS) {
    const skill = lastSkillCommit(agent, endRev);
    if (!skill) {
      problems.push(`${agent}: nenhum commit tocou l2/${agent}/skill/README.md até ${endRev}`);
      continue;
    }
    const paths = [`l2/${agent}`, ...SHARED_HELPERS[agent].map(name => `l2/helpers/${name}`)];
    const excludes = EXCLUDE_GLOBS.map(glob => `:(exclude,glob)${glob}`);
    const raw = git(['log', `--format=%H%x1f%B%x1e`, `${skill}..${endRev}`, '--', ...paths, ...excludes]);
    for (const record of raw.split('\x1e')) {
      if (!record.trim()) continue;
      const [hash, body = ''] = record.replace(/^\n/, '').split('\x1f');
      if (!hash || skillUnchangedReason(body)) continue;
      const title = body.split(/\r?\n/, 1)[0]?.trim() || '(sem título)';
      problems.push(
        `${agent} ${hash.slice(0, 8)} ${title}: atualizar l2/${agent}/skill/README.md; ou, no próximo commit, pôr a linha \`skill: unchanged, <motivo>\`.`,
      );
    }
  }
  return problems;
}

test('a commit that changes an agent updates its skill or says why not', t => {
  const skip = gitSkipReason('HEAD');
  if (skip) {
    t.skip(skip);
    return;
  }
  assert.equal(skillUnchangedReason('skill: unchanged'), null);
  assert.equal(skillUnchangedReason('skill: unchanged,'), null);
  assert.equal(skillUnchangedReason('feat: x\n\nskill: unchanged, o contrato não mudou\n'), 'o contrato não mudou');
  const problems = agentCommitsWithoutSkillLine('HEAD');
  assert.deepEqual(problems, [], problems.join('\n'));
});
