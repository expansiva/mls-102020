/// <mls fileReference="_102047_/l4/manutencaoFrota/journeys/verVeiculosAtribuidos.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const verVeiculosAtribuidosJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "verVeiculosAtribuidos",
  "business": {
    "actorRef": "motorista",
    "title": "Ver meus veículos",
    "goal": "Consultar os veículos atribuídos ao motorista logado",
    "entry": {
      "mode": "coldStart"
    },
    "steps": [
      {
        "stepId": "localizarVeiculos",
        "kind": "locate",
        "entity": "Veiculo",
        "title": "Localizar veículos atribuídos",
        "description": "Lista somente os veículos atribuídos ao motorista logado."
      },
      {
        "stepId": "verDadosVeiculo",
        "kind": "inspect",
        "entity": "Veiculo",
        "title": "Ver dados do veículo",
        "description": "Mostra placa, modelo, ano e quilometragem atual do veículo."
      }
    ],
    "outcome": {
      "statement": "Veículos atribuídos ao motorista consultados.",
      "evidence": [
        "Lista de veículos atribuídos com placa, modelo, ano e quilometragem atual."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type VerVeiculosAtribuidosJourneyType = typeof verVeiculosAtribuidosJourney;

export default verVeiculosAtribuidosJourney;
