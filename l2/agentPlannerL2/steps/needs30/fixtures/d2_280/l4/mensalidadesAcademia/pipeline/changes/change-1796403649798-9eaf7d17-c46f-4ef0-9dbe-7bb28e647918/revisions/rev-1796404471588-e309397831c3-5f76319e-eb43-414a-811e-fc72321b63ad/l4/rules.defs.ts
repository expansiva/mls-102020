/// <mls fileReference="_102047_/l4/mensalidadesAcademia/rules.defs.ts" enhancement="_blank"/>

import type { Ns5RulesArtifactV2, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaRules = {
  "schemaVersion": "2026-09-16-ns5-rules-v2",
  "moduleName": "mensalidadesAcademia",
  "rules": {
    "cancelOnlyActive": "A matrícula somente pode ser cancelada quando está ativa; o cancelamento interrompe a geração de mensalidades futuras.",
    "blockAfterTwoOverdueFees": "O aluno com duas ou mais mensalidades vencidas fica bloqueado e não pode entrar até regularizar os pagamentos.",
    "uniqueMonthlyFeePerEnrollment": "É gerada no máximo uma mensalidade por matrícula em cada mês de referência.",
    "overdueWhenUnpaidPastDue": "A mensalidade sem pagamento fica vencida quando a data de vencimento já passou.",
    "paidWhenPaymentRegistered": "A mensalidade fica paga quando há um pagamento registrado para ela.",
    "valorPagamentoPositivo": "O valor do pagamento registrado deve ser positivo."
  }
} as const satisfies Ns5Readonly<Ns5RulesArtifactV2>;

export type MensalidadesAcademiaRulesType = typeof mensalidadesAcademiaRules;

export default mensalidadesAcademiaRules;
