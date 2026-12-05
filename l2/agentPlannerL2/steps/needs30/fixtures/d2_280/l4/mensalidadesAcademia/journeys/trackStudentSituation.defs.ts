/// <mls fileReference="_102047_/l4/mensalidadesAcademia/journeys/trackStudentSituation.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const trackStudentSituationJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "trackStudentSituation",
  "business": {
    "actorRef": "recepcao",
    "title": "Acompanhar situação do aluno",
    "goal": "Consultar a situação das mensalidades de um aluno",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "locateStudent",
        "kind": "locate",
        "entity": "Student",
        "title": "Localizar aluno",
        "description": "Encontra o aluno para consultar sua situação."
      },
      {
        "stepId": "inspectMonthlyFees",
        "kind": "inspect",
        "entity": "MonthlyFee",
        "title": "Ver mensalidades do aluno",
        "description": "Lista as mensalidades do aluno com vencimento, valor e situação."
      }
    ],
    "outcome": {
      "statement": "A recepção visualiza a situação atual das mensalidades do aluno.",
      "evidence": [
        "Relação de mensalidades do aluno com a situação de cada uma."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type TrackStudentSituationJourneyType = typeof trackStudentSituationJourney;

export default trackStudentSituationJourney;
