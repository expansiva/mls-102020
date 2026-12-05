/// <mls fileReference="_102047_/l4/manutencaoFrota/journeys/abrirOrdemManutencao.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const abrirOrdemManutencaoJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "abrirOrdemManutencao",
  "business": {
    "actorRef": "gestor",
    "title": "Abrir ordem de manutenção",
    "goal": "Abrir uma ordem quando o plano vence ou quando há defeito",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "selecionarVeiculo",
        "kind": "locate",
        "entity": "Veiculo",
        "title": "Selecionar veículo",
        "description": "Localiza o veículo que precisa de manutenção."
      },
      {
        "stepId": "verPlanoEavisos",
        "kind": "inspect",
        "entity": "Veiculo",
        "title": "Ver plano e avisos",
        "description": "Confere o plano preventivo e se o km previsto foi ultrapassado."
      },
      {
        "stepId": "abrirOrdem",
        "kind": "act",
        "entity": "OrdemManutencao",
        "effect": "create",
        "title": "Abrir ordem",
        "description": "Registra oficina, descrição, custo e datas de entrada e saída, por vencimento do plano ou por defeito."
      }
    ],
    "outcome": {
      "statement": "Ordem de manutenção aberta para o veículo.",
      "evidence": [
        "Ordem com oficina, descrição, custo e datas de entrada e saída vinculada ao veículo."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type AbrirOrdemManutencaoJourneyType = typeof abrirOrdemManutencaoJourney;

export default abrirOrdemManutencaoJourney;
