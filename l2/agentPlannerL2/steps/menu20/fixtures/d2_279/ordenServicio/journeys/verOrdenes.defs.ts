/// <mls fileReference="_102047_/l4/ordenServicio/journeys/verOrdenes.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const verOrdenesJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "verOrdenes",
  "business": {
    "actorRef": "cliente",
    "title": "Ver mis órdenes",
    "goal": "Consultar sus propias órdenes con estado, diagnóstico y valor del presupuesto.",
    "entry": {
      "mode": "coldStart"
    },
    "steps": [
      {
        "stepId": "listarOrdenes",
        "kind": "locate",
        "entity": "OrdenServicio",
        "title": "Ver mis órdenes",
        "description": "Ver la lista de sus propias órdenes de servicio."
      },
      {
        "stepId": "verDetalleOrden",
        "kind": "inspect",
        "entity": "OrdenServicio",
        "title": "Ver detalle de la orden",
        "description": "Ver el estado, el diagnóstico y el valor del presupuesto de una orden."
      }
    ],
    "outcome": {
      "statement": "El cliente consulta el estado, el diagnóstico y el valor del presupuesto de sus propias órdenes.",
      "evidence": [
        "Lista de órdenes propias visible con estado, diagnóstico y valor del presupuesto."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type VerOrdenesJourneyType = typeof verOrdenesJourney;

export default verOrdenesJourney;
