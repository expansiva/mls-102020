/// <mls fileReference="_102047_/l4/mensalidadesAcademia/integration.defs.ts" enhancement="_blank"/>

import type { Ns5IntegrationArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaIntegration = {
  "schemaVersion": "2026-11-17-ns5-integration-v3",
  "moduleName": "mensalidadesAcademia",
  "inbound": [],
  "outbound": [
    {
      "id": "matriculaRealizada",
      "kind": "event",
      "to": "any",
      "event": "matriculaRealizada",
      "on": "Enrollment.create",
      "description": "Quando a recepção matricula um aluno em um plano a partir de uma data, publica a matrícula criada para que outros módulos possam reagir.",
      "entityRefs": [
        "Enrollment"
      ]
    },
    {
      "id": "matriculaCancelada",
      "kind": "event",
      "to": "any",
      "event": "matriculaCancelada",
      "on": "Enrollment.cancel",
      "description": "Quando o aluno cancela a matrícula, publica o cancelamento, que encerra a geração de mensalidades futuras.",
      "entityRefs": [
        "Enrollment"
      ]
    },
    {
      "id": "mensalidadeGerada",
      "kind": "event",
      "to": "any",
      "event": "mensalidadeGerada",
      "on": "MonthlyFee.create",
      "description": "Quando a gerência gera as mensalidades do mês para os alunos ativos, publica cada mensalidade criada com o valor do plano e o dia de vencimento.",
      "entityRefs": [
        "MonthlyFee"
      ]
    },
    {
      "id": "pagamentoRegistrado",
      "kind": "event",
      "to": "any",
      "event": "pagamentoRegistrado",
      "on": "Payment.create",
      "description": "Quando a recepção registra um pagamento com data, valor e forma, publica o pagamento que baixa a mensalidade.",
      "entityRefs": [
        "Payment"
      ]
    }
  ],
  "plugins": []
} as const satisfies Ns5Readonly<Ns5IntegrationArtifact>;

export type MensalidadesAcademiaIntegrationType = typeof mensalidadesAcademiaIntegration;

export default mensalidadesAcademiaIntegration;
