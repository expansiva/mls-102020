/// <mls fileReference="_102047_/l4/mensalidadesAcademia/ontology/Plan.defs.ts" enhancement="_blank"/>

import type { Ns5OntologyEntityV3, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaEntityPlan = {
  "schemaVersion": "2026-09-17-ns5-ontology-v3.1",
  "moduleName": "mensalidadesAcademia",
  "entityId": "Plan",
  "title": "Plano",
  "description": "Plano de mensalidade da academia — mensal, trimestral ou anual — com valor e dia de vencimento.",
  "displayField": "name",
  "relationships": {
    "matriculasDoPlano": {
      "relationshipId": "matriculasDoPlano",
      "to": "Enrollment",
      "via": "Enrollment.planId",
      "cardinality": "1:N",
      "title": "Matrículas do plano",
      "description": "Matrículas realizadas neste plano.",
      "mode": "fk",
      "required": true
    }
  },
  "capabilities": {
    "read.byId": "Lê um plano pelo id, para a matrícula e a mensalidade mostrarem nome, periodicidade, valor e dia de vencimento.",
    "locate.byColumn": "Lista os planos filtrados por periodicidade, para a recepção escolher o plano ao matricular um aluno.",
    "locate.byText": "Busca planos pelo nome digitado, para localizar um plano na lista.",
    "count": "Conta os planos que um filtro seleciona, para o cabeçalho da lista de planos.",
    "create": "Cria um novo plano, para a gerência cadastrar a oferta de mensalidade da academia.",
    "update": "Altera nome, periodicidade, valor ou dia de vencimento de um plano existente.",
    "delete": "Remove um plano que a academia não oferece mais."
  },
  "rules": [],
  "writer": "crud",
  "kind": "entity",
  "class": "supporting",
  "storage": {
    "target": "moduleDatabase",
    "table": "mensalidadesacademia_plan",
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
      "name": {
        "type": "string",
        "required": true,
        "indexed": true,
        "title": "Nome",
        "description": "Nome do plano, como 'Plano Mensal' ou 'Plano Anual'.",
        "maxLength": 120
      },
      "periodicity": {
        "type": "enum",
        "required": true,
        "indexed": true,
        "values": [
          {
            "value": "mensal",
            "title": "Mensal"
          },
          {
            "value": "trimestral",
            "title": "Trimestral"
          },
          {
            "value": "anual",
            "title": "Anual"
          }
        ],
        "title": "Periodicidade",
        "description": "Frequência de cobrança do plano: mensal, trimestral ou anual."
      },
      "details": {
        "type": "object",
        "required": true,
        "title": "Detalhes",
        "description": "Valor e dia de vencimento do plano — dados exibidos, sem filtro.",
        "fields": {
          "value": {
            "type": "money",
            "required": true,
            "title": "Valor",
            "description": "Valor da mensalidade cobrada do aluno neste plano."
          },
          "dueDay": {
            "type": "integer",
            "required": true,
            "title": "Dia de vencimento",
            "description": "Dia do mês em que a mensalidade vence.",
            "min": 1,
            "max": 31
          }
        }
      }
    }
  }
} as const satisfies Ns5Readonly<Ns5OntologyEntityV3>;

export type MensalidadesAcademiaEntityPlanType = typeof mensalidadesAcademiaEntityPlan;

export default mensalidadesAcademiaEntityPlan;
