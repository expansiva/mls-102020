/// <mls fileReference="_102047_/l4/mensalidadesAcademia/journeys/generateMonthlyFees.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const generateMonthlyFeesJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "generateMonthlyFees",
  "business": {
    "actorRef": "gerencia",
    "title": "Gerar mensalidades do mês",
    "goal": "Gerar as mensalidades do mês para todos os alunos ativos",
    "entry": {
      "mode": "coldStart"
    },
    "steps": [
      {
        "stepId": "inspectActiveStudents",
        "kind": "inspect",
        "entity": "Student",
        "title": "Conferir alunos ativos",
        "description": "Lista os alunos ativos que receberão a mensalidade no mês."
      },
      {
        "stepId": "generateMonthlyFees",
        "kind": "act",
        "entity": "MonthlyFee",
        "effect": "create",
        "title": "Gerar mensalidades do mês",
        "description": "Gera uma mensalidade por aluno ativo com o valor do plano e o dia de vencimento."
      }
    ],
    "outcome": {
      "statement": "Uma mensalidade é gerada para cada aluno ativo, com o valor do plano e o vencimento do mês.",
      "evidence": [
        "Mensalidades do mês geradas para todos os alunos ativos."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type GenerateMonthlyFeesJourneyType = typeof generateMonthlyFeesJourney;

export default generateMonthlyFeesJourney;
