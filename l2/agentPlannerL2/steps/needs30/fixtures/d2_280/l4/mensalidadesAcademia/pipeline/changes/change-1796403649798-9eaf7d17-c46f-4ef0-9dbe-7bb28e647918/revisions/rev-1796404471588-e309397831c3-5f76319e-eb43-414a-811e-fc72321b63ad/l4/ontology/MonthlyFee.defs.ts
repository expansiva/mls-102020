/// <mls fileReference="_102047_/l4/mensalidadesAcademia/ontology/MonthlyFee.defs.ts" enhancement="_blank"/>

import type { Ns5OntologyEntityV3, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaEntityMonthlyFee = {
  "schemaVersion": "2026-09-17-ns5-ontology-v3.1",
  "moduleName": "mensalidadesAcademia",
  "entityId": "MonthlyFee",
  "title": "Mensalidade",
  "description": "Mensalidade do mês gerada para uma matrícula ativa, com o valor do plano e o vencimento; fica vencida se não paga após o vencimento.",
  "displayField": "reference",
  "relationships": {
    "enrollment": {
      "relationshipId": "mensalidades",
      "to": "Enrollment",
      "via": "MonthlyFee.enrollmentId",
      "cardinality": "N:1",
      "title": "Matrícula",
      "description": "Matrícula que originou a mensalidade; determina o aluno e o plano.",
      "mode": "fk",
      "direction": "to",
      "required": true
    },
    "payment": {
      "relationshipId": "pagamentoDaMensalidade",
      "to": "Payment",
      "via": "Payment.monthlyFeeId",
      "cardinality": "1:1",
      "title": "Pagamento",
      "description": "Pagamento que baixa a mensalidade; ausente enquanto a mensalidade está em aberto.",
      "mode": "fk"
    }
  },
  "capabilities": {
    "read.byId": "Lê uma mensalidade pelo id já conhecido; findOne por id na tabela; usada pela recepção e pela gerência ao conferir uma mensalidade localizada.",
    "locate.byColumn": "Lista mensalidades filtrando por colunas indexadas — matrícula, mês de referência, vencimento; findMany com where e orderBy; usada pela recepção para encontrar a mensalidade do aluno.",
    "count": "Conta as mensalidades que atendem a um filtro, ignorando a página; count() com o mesmo where; usada no painel de recebimento.",
    "listByForeignKey": "Lista as mensalidades de uma matrícula; findMany({ where: { enrollmentId } }); usada pela recepção ao acompanhar a situação do aluno.",
    "create": "Gera uma nova mensalidade para uma matrícula ativa, com o valor do plano e o vencimento; insert({ record }); usada pela gerência ao gerar as mensalidades do mês.",
    "update": "Ajusta parte de uma mensalidade, como vencimento ou valor; update({ where, patch }); usada pela gerência para corrigir uma mensalidade.",
    "delete": "Remove fisicamente uma mensalidade gerada por engano; delete({ where }); usada pela gerência.",
    "uniqueKey": "Recusa uma segunda mensalidade da mesma matrícula no mesmo mês de referência; índice único sobre (enrollmentId, referenceMonth); imposto pelo motor na escrita.",
    "sequence.next": "Emite o próximo número da referência da mensalidade; mdm_number_sequence com chave mensalidadesAcademia.MonthlyFee; usada na geração.",
    "transaction": "Gera todas as mensalidades do mês em uma única transação, tudo ou nada; runInTransaction; usada pela gerência para não gerar parcialmente.",
    "comment": "Deixa uma nota na mensalidade, por exemplo um acordo de negociação; mdm_comment ancorado na linha; usada pela recepção e pela gerência.",
    "attach.document": "Anexa um arquivo à mensalidade, como um comprovante ou acordo; mdm_attachment ancorado na linha; usada pela recepção e pela gerência."
  },
  "rules": [
    "uniqueMonthlyFeePerEnrollment",
    "overdueWhenUnpaidPastDue",
    "paidWhenPaymentRegistered"
  ],
  "kind": "entity",
  "class": "core",
  "storage": {
    "target": "moduleDatabase",
    "table": "mensalidadesacademia_monthlyfee",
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
      "enrollmentId": {
        "type": "record",
        "required": true,
        "indexed": true,
        "filledBy": "system",
        "to": [
          "Enrollment"
        ],
        "title": "Matrícula",
        "description": "Matrícula da qual a mensalidade foi gerada; determina o aluno e o plano."
      },
      "reference": {
        "type": "string",
        "required": true,
        "unique": true,
        "indexed": true,
        "filledBy": "system",
        "title": "Referência",
        "description": "Número da mensalidade, emitido pela sequência de números no momento da geração."
      },
      "referenceMonth": {
        "type": "string",
        "required": true,
        "indexed": true,
        "title": "Mês de referência",
        "description": "Mês (competência) ao qual a mensalidade se refere, no formato AAAA-MM; informado pela gerência ao gerar as mensalidades do mês.",
        "pattern": "^\\d{4}-\\d{2}$"
      },
      "dueDate": {
        "type": "date",
        "required": true,
        "indexed": true,
        "filledBy": "system",
        "title": "Vencimento",
        "description": "Data de vencimento, calculada a partir do dia de vencimento do plano e do mês de referência."
      },
      "details": {
        "type": "object",
        "required": true,
        "filledBy": "system",
        "title": "Detalhes",
        "description": "Documento JSONB com o que é apenas exibido; guarda o valor da mensalidade.",
        "fields": {
          "value": {
            "type": "money",
            "required": true,
            "filledBy": "system",
            "title": "Valor",
            "description": "Valor da mensalidade, copiado do valor do plano no momento da geração."
          },
          "situation": {
            "type": "enum",
            "derived": true,
            "title": "Situação",
            "description": "Situação da mensalidade, calculada na leitura: aberta quando não há pagamento e o vencimento ainda não chegou; vencida quando não há pagamento e o vencimento já passou; paga quando há pagamento registrado.",
            "values": [
              {
                "value": "open",
                "title": "Em aberto",
                "description": "Sem pagamento e vencimento ainda não vencido."
              },
              {
                "value": "overdue",
                "title": "Vencida",
                "description": "Sem pagamento e vencimento anterior a hoje."
              },
              {
                "value": "paid",
                "title": "Paga",
                "description": "Com pagamento registrado."
              }
            ]
          }
        }
      }
    }
  },
  "uniqueKeys": [
    [
      "enrollmentId",
      "referenceMonth"
    ]
  ]
} as const satisfies Ns5Readonly<Ns5OntologyEntityV3>;

export type MensalidadesAcademiaEntityMonthlyFeeType = typeof mensalidadesAcademiaEntityMonthlyFee;

export default mensalidadesAcademiaEntityMonthlyFee;
