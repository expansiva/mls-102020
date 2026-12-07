/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/requestMethod.ts" enhancement="_blank"/>

// The public method that serves a request. The request id stays the route key (input20 matches it to the
// contract). When that id is also a state id, the method cannot have the same name in TypeScript (decision 144).

import type { L2SharedDefinition } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';

/** `f_<requestId>` when `requestId` is also a state id; the id itself otherwise. The case of the id is kept. */
export function m4RequestMethod(shared: Pick<L2SharedDefinition, 'states'>, requestId: string): string {
  return Object.prototype.hasOwnProperty.call(shared.states, requestId) ? `f_${requestId}` : requestId;
}
