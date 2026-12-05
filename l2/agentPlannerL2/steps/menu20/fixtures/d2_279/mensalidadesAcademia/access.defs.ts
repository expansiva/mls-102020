/// <mls fileReference="_102047_/l4/mensalidadesAcademia/access.defs.ts" enhancement="_blank"/>

import type { Ns5AccessArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaAccess = {
  "schemaVersion": "2026-09-12-ns5-access-v3",
  "moduleName": "mensalidadesAcademia",
  "actors": [
    {
      "actorId": "recepcao",
      "kind": "internal",
      "origin": "named",
      "title": "Recepção",
      "description": "Profissional da academia que matricula alunos em planos, registra pagamentos e acompanha a situação das mensalidades.",
      "personEntity": ""
    },
    {
      "actorId": "gerencia",
      "kind": "internal",
      "origin": "named",
      "title": "Gerência",
      "description": "Responsável pela academia que gera as mensalidades do mês e acompanha o painel de recebimento, inadimplência e alunos bloqueados.",
      "personEntity": ""
    }
  ],
  "grants": [
    {
      "grantId": "recepcaoOperacaoAcademia",
      "actorRef": "recepcao",
      "title": "Operação da academia",
      "description": "Permite à recepção localizar alunos, consultar planos, matricular e cancelar matrículas, registrar pagamentos e acompanhar a situação das mensalidades.",
      "entityRefs": [
        "Student",
        "Plan",
        "Enrollment",
        "MonthlyFee",
        "Payment"
      ],
      "dataScope": {
        "mode": "organization",
        "description": "Todos os registros da academia, sem restrição por pessoa."
      },
      "disclosure": {
        "mode": "fullRecord",
        "description": "A recepção lê o registro completo de alunos, planos, matrículas, mensalidades e pagamentos para operar o atendimento diário."
      }
    },
    {
      "grantId": "gerenciaAdministracaoAcademia",
      "actorRef": "gerencia",
      "title": "Administração da academia",
      "description": "Permite à gerência administrar os planos, gerar as mensalidades do mês e acompanhar o painel de recebimento e a situação dos alunos.",
      "entityRefs": [
        "Student",
        "Plan",
        "MonthlyFee"
      ],
      "dataScope": {
        "mode": "organization",
        "description": "Todos os registros da academia."
      },
      "disclosure": {
        "mode": "fullRecord",
        "description": "A gerência lê o registro completo de alunos, planos e mensalidades para gerir a operação."
      }
    },
    {
      "grantId": "gerenciaEstatisticaPayment",
      "actorRef": "gerencia",
      "title": "Total recebido no painel",
      "description": "Totais e contagens dos pagamentos, para o total recebido no mês no painel de recebimento.",
      "entityRefs": [
        "Payment"
      ],
      "dataScope": {
        "mode": "organization",
        "description": "Todos os registros da academia."
      },
      "disclosure": {
        "mode": "aggregateOnly",
        "description": "Totais e contagens dos pagamentos, para o total recebido no mês no painel de recebimento."
      }
    },
    {
      "grantId": "gerenciaEstatisticaEnrollment",
      "actorRef": "gerencia",
      "title": "Quantidade de alunos ativos",
      "description": "Totais e contagens de matrículas para mostrar a quantidade de alunos ativos no painel de recebimento.",
      "entityRefs": [
        "Enrollment"
      ],
      "dataScope": {
        "mode": "organization",
        "description": "Todos os registros da academia."
      },
      "disclosure": {
        "mode": "aggregateOnly",
        "description": "Totais e contagens de matrículas para mostrar a quantidade de alunos ativos no painel de recebimento."
      }
    }
  ]
} as const satisfies Ns5Readonly<Ns5AccessArtifact>;

export type MensalidadesAcademiaAccessType = typeof mensalidadesAcademiaAccess;

export default mensalidadesAcademiaAccess;
