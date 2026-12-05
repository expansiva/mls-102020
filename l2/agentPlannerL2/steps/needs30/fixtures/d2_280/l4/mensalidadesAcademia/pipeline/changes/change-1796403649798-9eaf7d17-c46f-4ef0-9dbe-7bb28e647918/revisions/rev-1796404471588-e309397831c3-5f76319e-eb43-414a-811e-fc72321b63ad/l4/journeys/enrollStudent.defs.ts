/// <mls fileReference="_102047_/l4/mensalidadesAcademia/journeys/enrollStudent.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const enrollStudentJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "enrollStudent",
  "business": {
    "actorRef": "recepcao",
    "title": "Matricular aluno em plano",
    "goal": "Matricular um aluno em um plano a partir de uma data",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "locateStudent",
        "kind": "locate",
        "entity": "Student",
        "title": "Localizar aluno",
        "description": "Encontra o aluno pelo documento ou nome; se não existir, é cadastrado na matrícula."
      },
      {
        "stepId": "inspectPlan",
        "kind": "inspect",
        "entity": "Plan",
        "title": "Escolher plano",
        "description": "Confere os planos disponíveis, com periodicidade, valor e dia de vencimento."
      },
      {
        "stepId": "createEnrollment",
        "kind": "act",
        "entity": "Enrollment",
        "effect": "create",
        "title": "Matricular aluno",
        "description": "Cria a matrícula do aluno no plano escolhido a partir da data informada."
      }
    ],
    "outcome": {
      "statement": "O aluno fica matriculado no plano a partir da data informada e passa a receber mensalidades.",
      "evidence": [
        "Matrícula ativa com o plano e a data de início registrados."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type EnrollStudentJourneyType = typeof enrollStudentJourney;

export default enrollStudentJourney;
