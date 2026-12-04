/// <mls fileReference="_102020_/l2/agentDefsL2/steps/bff55/d2_266_s3.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { bffSchemaFor, d2BffApproved, d2BffContextFrom, type D2BffContext } from '/_102020_/l2/agentDefsL2/steps/bff55/run.js';

// d2_266 s3: the journey-step check runs with the first checks, and continuesIn lists the journey pages of the page.
const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../helpers/fixtures/d2_266');
const json = <T>(name: string): T => JSON.parse(readFileSync(path.join(FIXTURE, name), 'utf8')) as T;
const cases = json<{
  unserved: number;
  withFormat: string[];
  served: { organism: string; endpoint: string; steps: string[] };
  enumAbsent: string[];
}>('s3Cases.json');
const page = d2BffContextFrom(json('s3PageInput.json')) as D2BffContext;
const orden = d2BffContextFrom(json('s1ContextInput.json')) as D2BffContext;

function verdict(context: D2BffContext, raw: unknown): string {
  const warn = console.warn;
  console.warn = () => {};
  try { d2BffApproved(context, raw); return 'ACCEPTED'; } catch (error) { return (error as Error).message; } finally { console.warn = warn; }
}

function codes(message: string): string[] {
  return message === 'ACCEPTED' ? [] : message.split(' | ').map(part => part.split(':')[0]);
}

void test('d2_266 s3: the first answer names the unserved steps together with format and coverage', () => {
  const found = codes(verdict(page, json('s3First.json')));
  for (const code of cases.withFormat) assert.ok(found.includes(code), found.join(','));
  assert.equal(found.filter(code => code === 'D2_SHARED_V2_JOURNEY_UNSERVED').length, cases.unserved);
});

void test('d2_266 s3: the second answer keeps the same journey refusal', () => {
  const found = codes(verdict(page, json('s3Second.json')));
  assert.deepEqual([...new Set(found)], ['D2_SHARED_V2_JOURNEY_UNSERVED']);
  assert.equal(found.length, cases.unserved);
});

void test('d2_266 s3: serving each step with an organism of the page is accepted', () => {
  const raw = json<{ bindings: { journeys: Array<Record<string, unknown>> } }>('s3Second.json');
  raw.bindings.journeys = [
    ...raw.bindings.journeys,
    ...cases.served.steps.map(step => ({ step, endpoints: [cases.served.endpoint], organisms: [cases.served.organism], continuesIn: '' })),
  ];
  assert.equal(verdict(page, raw), 'ACCEPTED');
});

void test('d2_266 s3: continuesIn lists the journey pages of the page, not every menu page', () => {
  const schema = bffSchemaFor(orden) as { properties: { bindings: { properties: { journeys: { items: { properties: { continuesIn: { enum: string[] } } } } } } } };
  const values = schema.properties.bindings.properties.journeys.items.properties.continuesIn.enum;
  assert.ok(values.includes(''));
  for (const pageId of cases.enumAbsent) assert.equal(values.includes(pageId), false, pageId);
});
