/// <mls fileReference="_102020_/l2/helpers/toolDescriptions.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildToolSchemas } from '/_102020_/l2/helpers/toolSchemasForTest.js';

const TOOLS = ['submitP2Menu', 'submitD2Pages', 'submitD2MoleculeGroups', 'submitD2FieldOrigins', 'submitD2Bff', 'submitSharedTs', 'submitPageTs', 'submitPageReview', 'submitHelp'];

function missingDescriptions(schema: unknown): string[] {
  const missing: string[] = [];
  const visit = (node: unknown, at: string): void => {
    if (Array.isArray(node)) { node.forEach((item, index) => visit(item, `${at}[${index}]`)); return; }
    if (!node || typeof node !== 'object') return;
    const record = node as Record<string, unknown>;
    if (record.properties && typeof record.properties === 'object' && !Array.isArray(record.properties)) {
      for (const [key, value] of Object.entries(record.properties as Record<string, unknown>)) {
        const description = value && typeof value === 'object' ? (value as Record<string, unknown>).description : undefined;
        if (typeof description !== 'string' || !description.trim()) missing.push(`${at}.${key}`);
        visit(value, `${at}.${key}`);
      }
    }
    for (const key of ['items', 'anyOf', 'oneOf', 'allOf', '$defs', 'definitions', 'additionalProperties']) {
      if (record[key]) visit(record[key], `${at}<${key}>`);
    }
  };
  visit(schema, '');
  return missing;
}

void test('d2_368 s4d3: every property of the nine tool schemas has a description', async () => {
  const schemas = await buildToolSchemas();
  assert.deepEqual(Object.keys(schemas).sort(), [...TOOLS].sort());
  const missing = Object.entries(schemas).flatMap(([name, schema]) => missingDescriptions(schema).map(path => `${name}${path}`));
  assert.deepEqual(missing, []);
});
