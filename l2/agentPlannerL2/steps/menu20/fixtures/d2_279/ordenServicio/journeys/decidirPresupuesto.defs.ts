/// <mls fileReference="_102047_/l4/ordenServicio/journeys/decidirPresupuesto.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const decidirPresupuestoJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "decidirPresupuesto",
  "business": {
    "actorRef": "cliente",
    "title": "Aprobar o rechazar presupuesto",
    "goal": "Revisar el presupuesto de la orden y aprobarlo o rechazarlo.",
    "entry": {
      "mode": "fromNotification"
    },
    "steps": [
      {
        "stepId": "revisarPresupuesto",
        "kind": "inspect",
        "entity": "OrdenServicio",
        "title": "Revisar presupuesto",
        "description": "Revisar el diagnóstico y el valor del presupuesto de la orden."
      },
      {
        "stepId": "decidir",
        "kind": "decide",
        "entity": "OrdenServicio",
        "title": "Decidir presupuesto",
        "description": "Elegir entre aprobar o rechazar el presupuesto."
      },
      {
        "stepId": "aprobar",
        "kind": "act",
        "entity": "OrdenServicio",
        "effect": "transition",
        "transitionRef": "aprobar",
        "title": "Aprobar presupuesto",
        "description": "Aprobar el presupuesto para que el técnico realice la reparación.",
        "decisionRef": "decidir"
      },
      {
        "stepId": "rechazar",
        "kind": "act",
        "entity": "OrdenServicio",
        "effect": "transition",
        "transitionRef": "rechazar",
        "title": "Rechazar presupuesto",
        "description": "Rechazar el presupuesto; la orden se cierra como rechazada y el aparato queda disponible para retiro.",
        "decisionRef": "decidir"
      }
    ],
    "outcome": {
      "statement": "El presupuesto queda aprobado o rechazado y la orden avanza según la decisión.",
      "evidence": [
        "Decisión del presupuesto registrada; la orden pasa a aprobada o a rechazada."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type DecidirPresupuestoJourneyType = typeof decidirPresupuestoJourney;

export default decidirPresupuestoJourney;
