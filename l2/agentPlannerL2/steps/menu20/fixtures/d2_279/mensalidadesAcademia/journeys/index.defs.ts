/// <mls fileReference="_102047_/l4/mensalidadesAcademia/journeys/index.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyIndexArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaJourneyIndex = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "moduleName": "mensalidadesAcademia",
  "journeys": [
    {
      "journeyId": "enrollStudent",
      "actorRef": "recepcao",
      "title": "Matricular aluno em plano"
    },
    {
      "journeyId": "registerPayment",
      "actorRef": "recepcao",
      "title": "Registrar pagamento"
    },
    {
      "journeyId": "trackStudentSituation",
      "actorRef": "recepcao",
      "title": "Acompanhar situação do aluno"
    },
    {
      "journeyId": "generateMonthlyFees",
      "actorRef": "gerencia",
      "title": "Gerar mensalidades do mês"
    },
    {
      "journeyId": "viewCollectionPanel",
      "actorRef": "gerencia",
      "title": "Ver painel de recebimento"
    },
    {
      "journeyId": "cancelEnrollment",
      "actorRef": "recepcao",
      "title": "Cancelar matrícula"
    }
  ],
  "systemDecisions": []
} as const satisfies Ns5Readonly<Ns5JourneyIndexArtifact>;

export type MensalidadesAcademiaJourneyIndexType = typeof mensalidadesAcademiaJourneyIndex;

export default mensalidadesAcademiaJourneyIndex;
