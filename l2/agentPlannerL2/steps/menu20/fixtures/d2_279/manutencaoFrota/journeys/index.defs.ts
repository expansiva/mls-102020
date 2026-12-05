/// <mls fileReference="_102047_/l4/manutencaoFrota/journeys/index.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyIndexArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const manutencaoFrotaJourneyIndex = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "moduleName": "manutencaoFrota",
  "journeys": [
    {
      "journeyId": "verVeiculosAtribuidos",
      "actorRef": "motorista",
      "title": "Ver meus veículos"
    },
    {
      "journeyId": "registrarAbastecimento",
      "actorRef": "motorista",
      "title": "Registrar abastecimento"
    },
    {
      "journeyId": "cadastrarPlanoManutencao",
      "actorRef": "gestor",
      "title": "Cadastrar plano de manutenção"
    },
    {
      "journeyId": "abrirOrdemManutencao",
      "actorRef": "gestor",
      "title": "Abrir ordem de manutenção"
    },
    {
      "journeyId": "acompanharAvisosPreventiva",
      "actorRef": "gestor",
      "title": "Acompanhar avisos de preventiva"
    },
    {
      "journeyId": "registrarSaidaOficina",
      "actorRef": "gestor",
      "title": "Registrar saída da oficina"
    }
  ],
  "systemDecisions": []
} as const satisfies Ns5Readonly<Ns5JourneyIndexArtifact>;

export type ManutencaoFrotaJourneyIndexType = typeof manutencaoFrotaJourneyIndex;

export default manutencaoFrotaJourneyIndex;
