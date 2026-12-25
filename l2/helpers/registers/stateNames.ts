/// <mls fileReference="_102020_/l2/helpers/registers/stateNames.ts" enhancement="_blank"/>

// The name of the state of each register (l2_d2_409): the screen program keeps one state per register
// (`ui.<module>.<page>.<name>`) and `web/shared/<page>.defs.ts` declares the same ones. Both ask here.

export function registerStateName(entity: string): string {
  return entity;
}
