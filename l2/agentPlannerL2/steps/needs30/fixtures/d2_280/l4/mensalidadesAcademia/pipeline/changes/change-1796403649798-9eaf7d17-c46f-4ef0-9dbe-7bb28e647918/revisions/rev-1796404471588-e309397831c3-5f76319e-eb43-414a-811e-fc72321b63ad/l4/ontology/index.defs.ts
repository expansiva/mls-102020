/// <mls fileReference="_102047_/l4/mensalidadesAcademia/ontology/index.defs.ts" enhancement="_blank"/>

import type { Ns5OntologyIndexV3, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaOntologyIndex = {
  "schemaVersion": "2026-09-17-ns5-ontology-v3.1",
  "moduleName": "mensalidadesAcademia",
  "businessDomain": "Academia de ginástica que matricula alunos em planos e gera mensalidades mensais, registra pagamentos e acompanha recebimento, inadimplência e bloqueio de alunos.",
  "platformOntology": "/_102034_/l4/ontology/mdm.defs.ts",
  "moduleNamespace": {
    "key": "mensalidadesAcademia",
    "description": "Branch details.mensalidadesAcademia of the master records this module has a role on; only this module writes it."
  },
  "entities": [
    {
      "entityId": "Student",
      "kind": "role",
      "subtype": "Person"
    },
    {
      "entityId": "Plan",
      "kind": "entity",
      "class": "supporting"
    },
    {
      "entityId": "Enrollment",
      "kind": "entity",
      "class": "core"
    },
    {
      "entityId": "MonthlyFee",
      "kind": "entity",
      "class": "core"
    },
    {
      "entityId": "Payment",
      "kind": "entity",
      "class": "event"
    }
  ],
  "relationships": [
    {
      "relationshipId": "matriculas",
      "from": "Student",
      "to": "Enrollment",
      "type": "oneToMany",
      "required": true,
      "mode": "fk",
      "description": "Matrículas do aluno na academia.",
      "field": "Enrollment.studentId"
    },
    {
      "relationshipId": "matriculasDoPlano",
      "from": "Plan",
      "to": "Enrollment",
      "type": "oneToMany",
      "required": true,
      "mode": "fk",
      "description": "Matrículas realizadas em um plano.",
      "field": "Enrollment.planId"
    },
    {
      "relationshipId": "mensalidades",
      "from": "Enrollment",
      "to": "MonthlyFee",
      "type": "oneToMany",
      "required": true,
      "mode": "fk",
      "description": "Mensalidades geradas para a matrícula.",
      "field": "MonthlyFee.enrollmentId"
    },
    {
      "relationshipId": "pagamentoDaMensalidade",
      "from": "MonthlyFee",
      "to": "Payment",
      "type": "oneToOne",
      "required": false,
      "mode": "fk",
      "description": "Pagamento que baixa a mensalidade; uma mensalidade em aberto ainda não possui pagamento.",
      "field": "Payment.monthlyFeeId"
    }
  ]
} as const satisfies Ns5Readonly<Ns5OntologyIndexV3>;

export type MensalidadesAcademiaOntologyIndexType = typeof mensalidadesAcademiaOntologyIndex;

export default mensalidadesAcademiaOntologyIndex;
