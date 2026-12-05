/// <mls fileReference="_102047_/l4/mensalidadesAcademia/ontology/Payment.defs.ts" enhancement="_blank"/>

import type { Ns5OntologyEntityV3, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaEntityPayment = {
  "schemaVersion": "2026-09-17-ns5-ontology-v3.1",
  "moduleName": "mensalidadesAcademia",
  "entityId": "Payment",
  "title": "Pagamento",
  "description": "Pagamento registrado para uma mensalidade, com data, valor e forma, baixando a mensalidade.",
  "displayField": "paidAt",
  "relationships": {
    "pagamentoDaMensalidade": {
      "relationshipId": "pagamentoDaMensalidade",
      "to": "MonthlyFee",
      "via": "Payment.monthlyFeeId",
      "cardinality": "1:1",
      "title": "Mensalidade",
      "description": "Pagamento que baixa a mensalidade; uma mensalidade em aberto ainda não possui pagamento.",
      "mode": "fk",
      "direction": "to"
    }
  },
  "capabilities": {
    "create": "Registra um pagamento com data, valor e forma, baixando a mensalidade; usado pela recepção ao receber o valor do aluno.",
    "read.byId": "Lê um pagamento quando o id já é conhecido; usado pela recepção ao conferir um pagamento já registrado.",
    "locate.byColumn": "Lista pagamentos filtrados por data ou por mensalidade; usado pela recepção e pela gerência ao acompanhar os recebimentos.",
    "listByForeignKey": "Lista os pagamentos que apontam para uma mensalidade; usado ao abrir a mensalidade para ver sua baixa.",
    "count": "Conta os pagamentos que um filtro seleciona; usado pela gerência para totalizar os recebimentos no painel.",
    "uniqueKey": "Recusa uma segunda baixa para a mesma mensalidade, garantindo um único pagamento por mensalidade.",
    "update": "Corrige um pagamento registrado com erro; usado pela recepção para ajustar data, valor ou forma.",
    "attach.document": "Anexa o comprovante do pagamento; usado pela recepção para guardar o recibo junto do pagamento."
  },
  "rules": [
    "valorPagamentoPositivo"
  ],
  "kind": "entity",
  "class": "event",
  "storage": {
    "target": "moduleDatabase",
    "table": "mensalidadesacademia_payment",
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
      "monthlyFeeId": {
        "type": "record",
        "required": true,
        "indexed": true,
        "to": [
          "MonthlyFee"
        ],
        "title": "Mensalidade",
        "description": "A mensalidade que este pagamento baixa; uma mensalidade em aberto ainda não possui pagamento."
      },
      "paidAt": {
        "type": "timestamp",
        "required": true,
        "indexed": true,
        "title": "Data do pagamento",
        "description": "Data em que o pagamento foi realizado."
      },
      "details": {
        "type": "object",
        "required": true,
        "title": "Detalhes",
        "description": "Valor e forma do pagamento.",
        "fields": {
          "amount": {
            "type": "money",
            "required": true,
            "title": "Valor",
            "description": "Valor pago, correspondente ao valor da mensalidade."
          },
          "form": {
            "type": "enum",
            "required": true,
            "values": [
              {
                "value": "pix",
                "title": "Pix"
              },
              {
                "value": "cash",
                "title": "Dinheiro"
              },
              {
                "value": "credit",
                "title": "Cartão de crédito"
              },
              {
                "value": "debit",
                "title": "Cartão de débito"
              },
              {
                "value": "transfer",
                "title": "Transferência"
              }
            ],
            "title": "Forma de pagamento",
            "description": "Como o pagamento foi feito."
          }
        }
      }
    }
  },
  "uniqueKeys": [
    [
      "monthlyFeeId"
    ]
  ]
} as const satisfies Ns5Readonly<Ns5OntologyEntityV3>;

export type MensalidadesAcademiaEntityPaymentType = typeof mensalidadesAcademiaEntityPayment;

export default mensalidadesAcademiaEntityPayment;
