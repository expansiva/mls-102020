/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/needs30/fixtures/d2_282/l4/mensalidadesAcademia/access.defs.ts" enhancement="_blank"/>

export const mensalidadesAcademiaAccess = {
  "schemaVersion": "2026-09-12-ns5-access-v3",
  "moduleName": "mensalidadesAcademia",
  "actors": [
    { "actorId": "gerencia", "kind": "internal", "title": "Gerência" }
  ],
  "grants": [
    {
      "grantId": "verPlano",
      "actorRef": "gerencia",
      "title": "Ver plano",
      "entityRefs": ["Plan"],
      "dataScope": { "mode": "organization", "description": "Os planos." },
      "disclosure": { "mode": "fullRecord", "description": "O registro do plano." }
    }
  ]
};
