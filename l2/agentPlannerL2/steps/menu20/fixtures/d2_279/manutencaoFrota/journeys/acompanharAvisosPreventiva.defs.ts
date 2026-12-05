/// <mls fileReference="_102047_/l4/manutencaoFrota/journeys/acompanharAvisosPreventiva.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const acompanharAvisosPreventivaJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "acompanharAvisosPreventiva",
  "business": {
    "actorRef": "gestor",
    "title": "Acompanhar avisos de preventiva",
    "goal": "Ver os veículos que passaram do km previsto para a próxima preventiva",
    "entry": {
      "mode": "fromNotification"
    },
    "steps": [
      {
        "stepId": "localizarVeiculosEmAtraso",
        "kind": "locate",
        "entity": "Veiculo",
        "title": "Localizar veículos em atraso",
        "description": "Lista os veículos que passaram do km previsto para a próxima preventiva."
      },
      {
        "stepId": "verAvisoPreventiva",
        "kind": "inspect",
        "entity": "Veiculo",
        "title": "Ver aviso de preventiva",
        "description": "Mostra quilometragem atual e km previsto para a próxima preventiva."
      },
      {
        "stepId": "verPlanoPreventivo",
        "kind": "inspect",
        "entity": "PlanoManutencao",
        "title": "Ver plano preventivo",
        "description": "Mostra a periodicidade e a próxima preventiva do plano."
      }
    ],
    "outcome": {
      "statement": "Avisos de preventiva consultados.",
      "evidence": [
        "Relação de veículos com km atual acima do previsto e seus planos de manutenção."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type AcompanharAvisosPreventivaJourneyType = typeof acompanharAvisosPreventivaJourney;

export default acompanharAvisosPreventivaJourney;
