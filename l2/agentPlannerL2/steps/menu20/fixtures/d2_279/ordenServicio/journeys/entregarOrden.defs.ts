/// <mls fileReference="_102047_/l4/ordenServicio/journeys/entregarOrden.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const entregarOrdenJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "entregarOrden",
  "business": {
    "actorRef": "recepcionista",
    "title": "Entregar aparato y finalizar",
    "goal": "Entregar el aparato al cliente y finalizar la orden.",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "localizarOrden",
        "kind": "locate",
        "entity": "OrdenServicio",
        "title": "Localizar orden",
        "description": "Buscar la orden lista para entrega."
      },
      {
        "stepId": "revisarOrden",
        "kind": "inspect",
        "entity": "OrdenServicio",
        "title": "Revisar orden",
        "description": "Verificar que la orden está lista y revisar sus datos."
      },
      {
        "stepId": "finalizarOrden",
        "kind": "act",
        "entity": "OrdenServicio",
        "effect": "transition",
        "transitionRef": "entregar",
        "title": "Finalizar entrega",
        "description": "Registrar la entrega del aparato y finalizar la orden."
      }
    ],
    "outcome": {
      "statement": "La orden queda finalizada y el aparato entregado al cliente.",
      "evidence": [
        "Orden en estado finalizado con la entrega registrada."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type EntregarOrdenJourneyType = typeof entregarOrdenJourney;

export default entregarOrdenJourney;
