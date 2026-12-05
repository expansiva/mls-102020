/// <mls fileReference="_102047_/l4/ordenServicio/journeys/abrirOrden.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const abrirOrdenJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "abrirOrden",
  "business": {
    "actorRef": "recepcionista",
    "title": "Abrir orden de servicio",
    "goal": "Registrar la orden de servicio con el cliente, el aparato, el defecto informado y las fotos.",
    "entry": {
      "mode": "coldStart"
    },
    "steps": [
      {
        "stepId": "localizarCliente",
        "kind": "locate",
        "entity": "Cliente",
        "title": "Localizar cliente",
        "description": "Buscar el cliente por documento o contacto para vincularlo a la orden."
      },
      {
        "stepId": "registrarOrden",
        "kind": "act",
        "entity": "OrdenServicio",
        "effect": "create",
        "title": "Registrar orden",
        "description": "Crear la orden con el aparato, el defecto informado y las fotos, y vincularla al cliente."
      }
    ],
    "outcome": {
      "statement": "La orden queda abierta y disponible para el análisis del técnico.",
      "evidence": [
        "Orden de servicio creada con el cliente, el aparato, el defecto informado y las fotos."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type AbrirOrdenJourneyType = typeof abrirOrdenJourney;

export default abrirOrdenJourney;
