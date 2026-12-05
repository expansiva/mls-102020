/// <mls fileReference="_102047_/l4/manutencaoFrota/journeys/registrarSaidaOficina.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const registrarSaidaOficinaJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "registrarSaidaOficina",
  "business": {
    "actorRef": "gestor",
    "title": "Registrar saída da oficina",
    "goal": "Atualizar a ordem com a data de saída e o custo final",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "localizarOrdemAberta",
        "kind": "locate",
        "entity": "OrdemManutencao",
        "title": "Localizar ordem aberta",
        "description": "Localiza a ordem de manutenção que aguarda saída."
      },
      {
        "stepId": "verDadosOrdem",
        "kind": "inspect",
        "entity": "OrdemManutencao",
        "title": "Ver dados da ordem",
        "description": "Mostra oficina, descrição, custo e datas de entrada e saída."
      },
      {
        "stepId": "informarSaidaCusto",
        "kind": "act",
        "entity": "OrdemManutencao",
        "effect": "transition",
        "title": "Informar saída e custo",
        "description": "Registra a data de saída e o custo final da ordem.",
        "transitionRef": "registrarSaida"
      }
    ],
    "outcome": {
      "statement": "Ordem de manutenção atualizada com saída e custo final.",
      "evidence": [
        "Ordem com data de saída e custo final registrados."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type RegistrarSaidaOficinaJourneyType = typeof registrarSaidaOficinaJourney;

export default registrarSaidaOficinaJourney;
