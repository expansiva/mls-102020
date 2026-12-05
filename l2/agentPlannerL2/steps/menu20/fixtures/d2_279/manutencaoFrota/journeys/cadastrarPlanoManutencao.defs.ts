/// <mls fileReference="_102047_/l4/manutencaoFrota/journeys/cadastrarPlanoManutencao.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const cadastrarPlanoManutencaoJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "cadastrarPlanoManutencao",
  "business": {
    "actorRef": "gestor",
    "title": "Cadastrar plano de manutenção",
    "goal": "Definir a manutenção preventiva de um veículo a cada N km ou N meses",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "selecionarVeiculo",
        "kind": "locate",
        "entity": "Veiculo",
        "title": "Selecionar veículo",
        "description": "Localiza o veículo que receberá o plano preventivo."
      },
      {
        "stepId": "verDadosVeiculo",
        "kind": "inspect",
        "entity": "Veiculo",
        "title": "Ver dados do veículo",
        "description": "Mostra placa, modelo, ano e quilometragem atual."
      },
      {
        "stepId": "definirPeriodicidade",
        "kind": "act",
        "entity": "PlanoManutencao",
        "effect": "create",
        "title": "Definir periodicidade",
        "description": "Cadastra o plano preventivo com intervalo em km ou em meses."
      }
    ],
    "outcome": {
      "statement": "Plano de manutenção preventiva cadastrado para o veículo.",
      "evidence": [
        "Plano com periodicidade em km ou em meses vinculado ao veículo."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type CadastrarPlanoManutencaoJourneyType = typeof cadastrarPlanoManutencaoJourney;

export default cadastrarPlanoManutencaoJourney;
