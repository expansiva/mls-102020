/// <mls fileReference="_102047_/l4/mensalidadesAcademia/journeys/cancelEnrollment.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const cancelEnrollmentJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "cancelEnrollment",
  "business": {
    "actorRef": "recepcao",
    "title": "Cancelar matrícula",
    "goal": "Cancelar a matrícula do aluno e encerrar a geração de mensalidades futuras",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "locateEnrollment",
        "kind": "locate",
        "entity": "Enrollment",
        "title": "Localizar matrícula",
        "description": "Encontra a matrícula do aluno a ser cancelada."
      },
      {
        "stepId": "inspectEnrollment",
        "kind": "inspect",
        "entity": "Enrollment",
        "title": "Conferir matrícula",
        "description": "Confere o plano e a situação da matrícula antes de cancelar."
      },
      {
        "stepId": "cancelEnrollment",
        "kind": "act",
        "entity": "Enrollment",
        "effect": "transition",
        "transitionRef": "cancel",
        "title": "Cancelar matrícula",
        "description": "Encerra a matrícula, interrompendo a geração de mensalidades futuras."
      }
    ],
    "outcome": {
      "statement": "A matrícula é encerrada e o aluno deixa de receber mensalidades futuras.",
      "evidence": [
        "Matrícula cancelada; nenhuma mensalidade futura gerada para o aluno."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type CancelEnrollmentJourneyType = typeof cancelEnrollmentJourney;

export default cancelEnrollmentJourney;
