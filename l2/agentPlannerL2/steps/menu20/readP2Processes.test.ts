/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/menu20/readP2Processes.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { readP2Processes } from '/_102020_/l2/agentPlannerL2/steps/menu20/contracts.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKFLOWS = path.join(HERE, 'fixtures/workflows.defs.ts');

function extractDefsJson(source: string): unknown {
  const assignment = source.search(/export\s+const\s+[A-Za-z_$][A-Za-z0-9_$]*\s*=/);
  const start = source.indexOf('{', Math.max(0, assignment));
  if (assignment < 0 || start < 0) throw new Error('no json object in defs');
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') { inString = true; continue; }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return JSON.parse(source.slice(start, index + 1));
    }
  }
  throw new Error('unbalanced defs json');
}

void test('readP2Processes returns the processes of a real workflows file', () => {
  const processes = readP2Processes(extractDefsJson(readFileSync(WORKFLOWS, 'utf8')));
  assert.ok(processes.length > 0);
  assert.equal(processes[0]?.processId, 'lembrarGeracaoMensalidades');
  assert.equal(processes[0]?.trigger.kind, 'scheduled');
});

void test('readP2Processes throws when the workflows version is not the one the reader accepts', () => {
  const file = extractDefsJson(readFileSync(WORKFLOWS, 'utf8')) as { schemaVersion: string };
  file.schemaVersion = '1999-01-01-ns5-workflows-v0';
  assert.throws(
    () => readP2Processes(file),
    (error: unknown) => {
      const message = error instanceof Error ? error.message : '';
      return message.startsWith('P2_WORKFLOWS_UNREADABLE:') && message.includes('1999-01-01-ns5-workflows-v0');
    },
  );
});
