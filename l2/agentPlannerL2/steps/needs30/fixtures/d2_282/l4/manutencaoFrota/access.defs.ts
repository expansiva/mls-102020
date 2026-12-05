/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/needs30/fixtures/d2_282/l4/manutencaoFrota/access.defs.ts" enhancement="_blank"/>

export const manutencaoFrotaAccess = {
  "schemaVersion": "2026-09-12-ns5-access-v3",
  "moduleName": "manutencaoFrota",
  "actors": [
    { "actorId": "gestor", "kind": "internal", "title": "Gestor" }
  ],
  "grants": [
    {
      "grantId": "verVeiculo",
      "actorRef": "gestor",
      "title": "Ver veículo",
      "entityRefs": ["Veiculo"],
      "dataScope": { "mode": "organization", "description": "A frota." },
      "disclosure": { "mode": "fullRecord", "description": "O registro do veículo." }
    }
  ]
};
