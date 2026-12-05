/// <mls fileReference="_102047_/l4/ordenServicio/journeys/analizarPresupuestar.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const analizarPresupuestarJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "analizarPresupuestar",
  "business": {
    "actorRef": "tecnico",
    "title": "Analizar y registrar presupuesto",
    "goal": "Registrar el diagnóstico, las piezas necesarias con costo interno y el valor del presupuesto.",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "localizarOrden",
        "kind": "locate",
        "entity": "OrdenServicio",
        "title": "Localizar orden",
        "description": "Buscar la orden pendiente de análisis."
      },
      {
        "stepId": "inspeccionarAparato",
        "kind": "inspect",
        "entity": "OrdenServicio",
        "title": "Inspeccionar aparato",
        "description": "Revisar el defecto informado, las fotos y los datos del aparato."
      },
      {
        "stepId": "registrarPresupuesto",
        "kind": "act",
        "entity": "OrdenServicio",
        "effect": "transition",
        "transitionRef": "presupuestar",
        "title": "Registrar diagnóstico y presupuesto",
        "description": "Registrar el diagnóstico, las piezas necesarias con costo interno y el valor del presupuesto, dejando la orden presupuestada."
      }
    ],
    "outcome": {
      "statement": "La orden queda presupuestada y el presupuesto disponible para el cliente.",
      "evidence": [
        "Diagnóstico, piezas con costo interno y valor del presupuesto registrados."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type AnalizarPresupuestarJourneyType = typeof analizarPresupuestarJourney;

export default analizarPresupuestarJourney;
