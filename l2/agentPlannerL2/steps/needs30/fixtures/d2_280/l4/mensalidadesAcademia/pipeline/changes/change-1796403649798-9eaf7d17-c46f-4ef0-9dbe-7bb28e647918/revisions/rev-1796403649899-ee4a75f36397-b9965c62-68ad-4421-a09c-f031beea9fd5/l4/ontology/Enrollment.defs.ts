/// <mls fileReference="_102047_/l4/mensalidadesAcademia/ontology/Enrollment.defs.ts" enhancement="_blank"/>

import type { Ns5OntologyEntityV3, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaEntityEnrollment = {
  "schemaVersion": "2026-09-17-ns5-ontology-v3.1",
  "moduleName": "mensalidadesAcademia",
  "entityId": "Enrollment",
  "title": "Matrícula",
  "description": "Matrícula de um aluno em um plano a partir de uma data; ao ser cancelada, encerra a geração de mensalidades futuras.",
  "displayField": "studentId",
  "relationships": {
    "student": {
      "relationshipId": "matriculas",
      "to": "Student",
      "via": "Enrollment.studentId",
      "cardinality": "N:1",
      "title": "Aluno",
      "description": "Matrícula do aluno na academia; uma matrícula pertence a um aluno.",
      "mode": "fk",
      "direction": "to",
      "required": true
    },
    "plan": {
      "relationshipId": "matriculasDoPlano",
      "to": "Plan",
      "via": "Enrollment.planId",
      "cardinality": "N:1",
      "title": "Plano",
      "description": "Plano contratado na matrícula.",
      "mode": "fk",
      "direction": "to",
      "required": true
    },
    "monthlyFees": {
      "relationshipId": "mensalidades",
      "to": "MonthlyFee",
      "via": "MonthlyFee.enrollmentId",
      "cardinality": "1:N",
      "title": "Mensalidades",
      "description": "Mensalidades geradas para a matrícula.",
      "mode": "fk",
      "required": true
    }
  },
  "capabilities": {
    "read.byId": "Lê uma matrícula quando o id já é conhecido; usado nas telas de detalhe e nas operações que já carregaram a matrícula.",
    "locate.byColumn": "Lista matrículas filtradas por aluno, plano, situação ou data de início, ordenadas e paginadas; usado pela recepção para localizar a matrícula de um aluno.",
    "locate.byText": "Encontra matrículas cujo texto digitado aparece em alguma coluna; usado na busca da lista de matrículas.",
    "count": "Conta as matrículas que um filtro encontra, ignorando a paginação; usado no painel da gerência.",
    "listByForeignKey": "Lista as matrículas que apontam para um aluno ou para um plano; usado nas telas do aluno e do plano.",
    "create": "Cria a matrícula do aluno no plano a partir da data informada; usado pela recepção ao matricular.",
    "update": "Altera parte da matrícula; usado pela recepção para corrigir dados da matrícula.",
    "transition": "Cancela a matrícula, movendo-a para cancelada e encerrando a geração de mensalidades futuras; usado pela recepção.",
    "read.mdmRecord": "Lê o registro mestre do aluno (nome, documento, contato) por trás da matrícula; usado em toda tela que mostra o aluno matriculado."
  },
  "rules": [
    "cancelOnlyActive"
  ],
  "kind": "entity",
  "class": "core",
  "storage": {
    "target": "moduleDatabase",
    "table": "mensalidadesacademia_enrollment",
    "kind": "relational"
  },
  "record": {
    "fields": {
      "id": {
        "type": "uuid",
        "required": true,
        "derived": true,
        "indexed": true,
        "title": "Id"
      },
      "version": {
        "type": "integer",
        "required": true,
        "derived": true
      },
      "studentId": {
        "type": "record",
        "required": true,
        "indexed": true,
        "to": [
          "Student"
        ],
        "title": "Aluno",
        "description": "Aluno matriculado na academia; a matrícula aponta para o registro mestre da pessoa."
      },
      "planId": {
        "type": "record",
        "required": true,
        "indexed": true,
        "to": [
          "Plan"
        ],
        "title": "Plano",
        "description": "Plano contratado na matrícula (mensal, trimestral ou anual), com valor e dia de vencimento."
      },
      "status": {
        "type": "enum",
        "required": true,
        "indexed": true,
        "filledBy": "system",
        "values": [
          {
            "value": "active",
            "title": "Ativa"
          },
          {
            "value": "cancelled",
            "title": "Cancelada"
          }
        ],
        "title": "Situação",
        "description": "Situação da matrícula; ao ser cancelada, a matrícula deixa de gerar mensalidades futuras."
      },
      "startDate": {
        "type": "date",
        "required": true,
        "indexed": true,
        "title": "Data de início",
        "description": "Data a partir da qual o aluno está matriculado no plano; a geração de mensalidades considera as matrículas ativas a partir desta data."
      },
      "details": {
        "type": "object",
        "required": true,
        "title": "Detalhes",
        "description": "Detalhes complementares da matrícula.",
        "fields": {
          "cancelDate": {
            "type": "date",
            "filledBy": "system",
            "title": "Data de cancelamento",
            "description": "Data em que a matrícula foi cancelada; preenchida pelo sistema quando o cancelamento é realizado."
          },
          "cancelReason": {
            "type": "text",
            "title": "Motivo do cancelamento",
            "description": "Motivo informado pela recepção ao cancelar a matrícula."
          }
        }
      }
    }
  },
  "lifecycleStates": [
    {
      "state": "active",
      "reachedBy": "actor"
    },
    {
      "state": "cancelled",
      "reachedBy": "actor"
    }
  ],
  "transitions": [
    {
      "transitionId": "cancel",
      "from": [
        "active"
      ],
      "to": "cancelled",
      "by": [
        "recepcao"
      ],
      "description": "Encerra a matrícula, interrompendo a geração de mensalidades futuras.",
      "payload": [
        "details.cancelReason"
      ],
      "ruleRefs": [
        "cancelOnlyActive"
      ]
    }
  ]
} as const satisfies Ns5Readonly<Ns5OntologyEntityV3>;

export type MensalidadesAcademiaEntityEnrollmentType = typeof mensalidadesAcademiaEntityEnrollment;

export default mensalidadesAcademiaEntityEnrollment;
