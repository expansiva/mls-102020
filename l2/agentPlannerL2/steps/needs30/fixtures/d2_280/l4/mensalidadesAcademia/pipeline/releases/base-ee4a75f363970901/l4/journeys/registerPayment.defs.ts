/// <mls fileReference="_102047_/l4/mensalidadesAcademia/journeys/registerPayment.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const registerPaymentJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "registerPayment",
  "business": {
    "actorRef": "recepcao",
    "title": "Registrar pagamento",
    "goal": "Registrar o pagamento de uma mensalidade",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "locateMonthlyFee",
        "kind": "locate",
        "entity": "MonthlyFee",
        "title": "Localizar mensalidade",
        "description": "Encontra a mensalidade do aluno para receber o pagamento."
      },
      {
        "stepId": "inspectMonthlyFee",
        "kind": "inspect",
        "entity": "MonthlyFee",
        "title": "Conferir mensalidade",
        "description": "Confere o valor, o vencimento e a situação da mensalidade."
      },
      {
        "stepId": "createPayment",
        "kind": "act",
        "entity": "Payment",
        "effect": "create",
        "title": "Registrar pagamento",
        "description": "Registra o pagamento com data, valor e forma, baixando a mensalidade."
      }
    ],
    "outcome": {
      "statement": "O pagamento fica registrado e a mensalidade é baixada.",
      "evidence": [
        "Pagamento registrado com data, valor e forma; mensalidade marcada como paga."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type RegisterPaymentJourneyType = typeof registerPaymentJourney;

export default registerPaymentJourney;
