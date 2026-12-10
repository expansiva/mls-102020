/// <mls fileReference="_102020_/l2/helpers/defsInput/unseenByRole.test.ts" enhancement="_blank"/>

import assert from 'node:assert/strict';
import test from 'node:test';
import type { PathGrant } from '/_102020_/l2/helpers/defsInput/grantDisclosure.js';
import { unseenByRoleFields } from '/_102020_/l2/helpers/defsInput/unseenByRole.js';

const grant = (allowed: string[]): PathGrant => ({
  actorRef: 'motorista', entityRefs: ['Veiculo'], disclosure: { mode: 'fieldsOnly', allowedFields: allowed },
});

void test('d2_347: a derived leaf carries its description as the calculation, and a stored leaf does not', () => {
  const fields = [
    { path: 'Veiculo.details.manutencaoFrota.quilometragemAtual', description: 'current km', derived: true },
    { path: 'Veiculo.details.manutencaoFrota.kmPrevistoProximaPreventiva', description: 'next service km', derived: true },
    { path: 'Veiculo.details.manutencaoFrota.observacao', description: 'stored note' },
    { path: 'Veiculo.id', description: 'id', derived: true },
  ];
  // The caller drops object nodes before this list. general is absent here on purpose: the walk test lives with the callers.
  const hidden = unseenByRoleFields(fields, ['motorista'], [grant(['Veiculo.details.manutencaoFrota.quilometragemAtual'])]);
  assert.deepEqual(hidden, [
    { path: 'Veiculo.details.manutencaoFrota.kmPrevistoProximaPreventiva', calculation: 'next service km' },
    { path: 'Veiculo.details.manutencaoFrota.observacao' },
  ]);
  assert.equal(unseenByRoleFields(fields, ['motorista'], undefined).length, 0);
});
