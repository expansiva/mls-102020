/// <mls fileReference="_102047_/l4/ordenServicio/journeys/repararOrden.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const repararOrdenJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "repararOrden",
  "business": {
    "actorRef": "tecnico",
    "title": "Reparar y marcar lista",
    "goal": "Realizar la reparación, registrar el trabajo realizado y marcar la orden como lista.",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "localizarOrden",
        "kind": "locate",
        "entity": "OrdenServicio",
        "title": "Localizar orden",
        "description": "Buscar la orden aprobada pendiente de reparación."
      },
      {
        "stepId": "revisarDiagnostico",
        "kind": "inspect",
        "entity": "OrdenServicio",
        "title": "Revisar diagnóstico",
        "description": "Revisar el diagnóstico y el presupuesto aprobado."
      },
      {
        "stepId": "marcarLista",
        "kind": "act",
        "entity": "OrdenServicio",
        "effect": "transition",
        "transitionRef": "marcarLista",
        "title": "Registrar trabajo y marcar lista",
        "description": "Registrar el trabajo realizado y marcar la orden como lista para entrega."
      }
    ],
    "outcome": {
      "statement": "La orden queda lista y disponible para la entrega.",
      "evidence": [
        "Trabajo realizado registrado y orden en estado lista."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type RepararOrdenJourneyType = typeof repararOrdenJourney;

export default repararOrdenJourney;
