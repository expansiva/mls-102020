/// <mls fileReference="_102047_/l4/manutencaoFrota/journeys/registrarAbastecimento.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const registrarAbastecimentoJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "registrarAbastecimento",
  "business": {
    "actorRef": "motorista",
    "title": "Registrar abastecimento",
    "goal": "Registrar um abastecimento do veículo que dirijo",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "selecionarVeiculo",
        "kind": "locate",
        "entity": "Veiculo",
        "title": "Selecionar veículo",
        "description": "Seleciona um dos veículos atribuídos ao motorista."
      },
      {
        "stepId": "conferirQuilometragem",
        "kind": "inspect",
        "entity": "Veiculo",
        "title": "Conferir quilometragem atual",
        "description": "Confere placa e quilometragem atual antes de informar o abastecimento."
      },
      {
        "stepId": "informarAbastecimento",
        "kind": "act",
        "entity": "Abastecimento",
        "effect": "create",
        "title": "Informar abastecimento",
        "description": "Registra data, litros, valor e km no painel do abastecimento."
      }
    ],
    "outcome": {
      "statement": "Abastecimento registrado para o veículo dirigido.",
      "evidence": [
        "Abastecimento com data, litros, valor e km no painel vinculado ao veículo."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type RegistrarAbastecimentoJourneyType = typeof registrarAbastecimentoJourney;

export default registrarAbastecimentoJourney;
