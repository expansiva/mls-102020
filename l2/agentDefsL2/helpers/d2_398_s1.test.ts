/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_398_s1.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';

import type { Ns5OntologyAnyEntity } from '/_102035_/l2/solution/types.js';
import { d2BffL4Slice } from '/_102020_/l2/agentDefsL2/helpers/d2Bff.js';

const entities = {
  Client: { record: { fields: {
    details: { fields: {
      person: { fields: { privacyConsent: { type: 'object', of: 'PrivacyConsent' } } },
      base: { fields: { contacts: { type: 'object', of: 'ContactSummary', collection: true, filledBy: 'platform' } } },
    } },
  } } },
} as unknown as Record<string, Ns5OntologyAnyEntity>;

void test('d2_398: only a field someone fills carries the parts of its platform object', () => {
  const slice = d2BffL4Slice(entities, {}, { pageId: 'p', actors: [], reads: [{ entity: 'Client', derived: [], from: [] }], writes: [] }, []);
  const fields = (slice.entities.Client as { fields: Array<{ path: string; shape?: unknown; collection?: boolean }> }).fields;
  const byPath = new Map(fields.map(field => [field.path, field]));
  assert.ok(byPath.get('Client.details.person.privacyConsent')?.shape);
  assert.equal(byPath.get('Client.details.base.contacts')?.shape, undefined);
  assert.equal(byPath.get('Client.details.base.contacts')?.collection, true);
});
