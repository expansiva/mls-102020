/// <mls fileReference="_102047_/l4/ordenServicio/journeys/index.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyIndexArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const ordenServicioJourneyIndex = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "moduleName": "ordenServicio",
  "journeys": [
    {
      "journeyId": "abrirOrden",
      "actorRef": "recepcionista",
      "title": "Abrir orden de servicio"
    },
    {
      "journeyId": "entregarOrden",
      "actorRef": "recepcionista",
      "title": "Entregar aparato y finalizar"
    },
    {
      "journeyId": "analizarPresupuestar",
      "actorRef": "tecnico",
      "title": "Analizar y registrar presupuesto"
    },
    {
      "journeyId": "repararOrden",
      "actorRef": "tecnico",
      "title": "Reparar y marcar lista"
    },
    {
      "journeyId": "decidirPresupuesto",
      "actorRef": "cliente",
      "title": "Aprobar o rechazar presupuesto"
    },
    {
      "journeyId": "verOrdenes",
      "actorRef": "cliente",
      "title": "Ver mis órdenes"
    }
  ],
  "systemDecisions": []
} as const satisfies Ns5Readonly<Ns5JourneyIndexArtifact>;

export type OrdenServicioJourneyIndexType = typeof ordenServicioJourneyIndex;

export default ordenServicioJourneyIndex;
