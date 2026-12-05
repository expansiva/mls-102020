/// <mls fileReference="_102047_/l4/mensalidadesAcademia/workflows.defs.ts" enhancement="_blank"/>

import type { Ns5WorkflowsArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaWorkflows = {
  "schemaVersion": "2026-09-17-ns5-workflows-v3",
  "moduleName": "mensalidadesAcademia",
  "processes": [
    {
      "processId": "monthlyFeeGeneration",
      "title": "Geração mensal de mensalidades",
      "description": "A cada mês, a gerência gera as mensalidades do mês para todos os alunos ativos, uma por aluno, com o valor do plano e o vencimento.",
      "trigger": {
        "kind": "scheduled",
        "schedule": "todo mês"
      },
      "tasks": [
        {
          "taskId": "generateMonthlyFees",
          "kind": "alert",
          "actorRef": "gerencia",
          "next": [],
          "description": "Todo mês, a gerência executa a jornada generateMonthlyFees e gera as mensalidades do mês para todos os alunos ativos, uma por aluno, com o valor do plano e o dia de vencimento."
        }
      ],
      "room": "exclusive",
      "functions": [
        {
          "functionId": "openMonthlyGeneration",
          "description": "Chamado pelo agendamento para abrir a ocorrência mensal de geração de mensalidades: pede ao cm a mensagem de origem e a tarefa que referencia a ocorrência, abre a ocorrência para a gerência e retorna a tarefa; chamada repetida devolve a mesma ocorrência sem duplicar."
        },
        {
          "functionId": "completeMonthlyGeneration",
          "description": "Chamado pela gerência, pela tela ou pelo cm, ao concluir a geração das mensalidades do mês: registra o progresso, encerra a ocorrência e pede ao cm para notificar; chamada repetida não duplica o registro."
        },
        {
          "functionId": "resolveMonthlyGenerationPerson",
          "description": "Decide quem é a pessoa da gerência responsável pela tarefa do mês quando a ocorrência é aberta e retorna o ator responsável para o cm notificar."
        }
      ]
    }
  ],
  "journeyDecisions": [
    {
      "journeyId": "enrollStudent",
      "inProcess": false
    },
    {
      "journeyId": "registerPayment",
      "inProcess": false
    },
    {
      "journeyId": "trackStudentSituation",
      "inProcess": false
    },
    {
      "journeyId": "generateMonthlyFees",
      "inProcess": true,
      "processId": "monthlyFeeGeneration"
    },
    {
      "journeyId": "viewCollectionPanel",
      "inProcess": false
    },
    {
      "journeyId": "cancelEnrollment",
      "inProcess": false
    }
  ]
} as const satisfies Ns5Readonly<Ns5WorkflowsArtifact>;

export type MensalidadesAcademiaWorkflowsType = typeof mensalidadesAcademiaWorkflows;

export default mensalidadesAcademiaWorkflows;
