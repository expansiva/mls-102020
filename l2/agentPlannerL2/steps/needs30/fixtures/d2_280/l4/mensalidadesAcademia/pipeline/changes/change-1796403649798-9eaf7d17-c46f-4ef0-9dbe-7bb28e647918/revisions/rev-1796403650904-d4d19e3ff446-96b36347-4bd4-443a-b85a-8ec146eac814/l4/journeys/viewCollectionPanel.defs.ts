/// <mls fileReference="_102047_/l4/mensalidadesAcademia/journeys/viewCollectionPanel.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const viewCollectionPanelJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "viewCollectionPanel",
  "business": {
    "actorRef": "gerencia",
    "title": "Ver painel de recebimento",
    "goal": "Acompanhar o total a receber, o total recebido e a situação dos alunos",
    "entry": {
      "mode": "coldStart"
    },
    "steps": [
      {
        "stepId": "inspectCollectionTotals",
        "kind": "inspect",
        "entity": "MonthlyFee",
        "title": "Ver recebimento do mês",
        "description": "Mostra o total a receber e o total recebido no mês, sendo o total recebido a soma dos pagamentos registrados."
      },
      {
        "stepId": "inspectStudentSituation",
        "kind": "inspect",
        "entity": "Student",
        "title": "Ver situação dos alunos",
        "description": "Mostra a quantidade de alunos ativos, bloqueados e inadimplentes."
      }
    ],
    "outcome": {
      "statement": "A gerência visualiza o painel com os totais de recebimento e a situação dos alunos.",
      "evidence": [
        "Painel com total a receber, total recebido e quantidades de alunos ativos, bloqueados e inadimplentes."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type ViewCollectionPanelJourneyType = typeof viewCollectionPanelJourney;

export default viewCollectionPanelJourney;
