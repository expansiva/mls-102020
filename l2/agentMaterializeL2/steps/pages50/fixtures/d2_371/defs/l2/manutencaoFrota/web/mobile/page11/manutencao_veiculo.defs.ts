/// <mls fileReference="_102047_/l2/manutencaoFrota/web/mobile/page11/manutencao_veiculo.defs.ts" enhancement="_blank"/>

export const definition = {
  "template": {
    "category": "_102020_/l4/collabux/templates/assetManagement/page21.md",
    "experience": "assetRegistry"
  },
  "intent": "Ficha de manutenção do veículo em fluxo único para telas estreitas por volta de 390px, permanecendo utilizável também em 360px e 430px: o gestor de frota confere placa, modelo, ano e quilometragem atual, acompanha os planos e as ordens do veículo e, a partir do aviso de limite da preventiva, cadastra o plano preventivo ou abre a ordem por vencimento ou por defeito.",
  "sections": [
    {
      "id": "situacaoVeiculo",
      "priority": "primary",
      "purpose": "Apresenta a identificação e a situação do veículo — placa, modelo, ano e quilometragem atual — com seus planos e ordens, e destaca o aviso quando a quilometragem ultrapassa a prevista para a preventiva, para o gestor decidir com base no estado atual.",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    {
      "id": "manutencao",
      "priority": "main",
      "purpose": "Reúne as ações para cadastrar o plano preventivo ou abrir a ordem de manutenção e o formulário para definir o intervalo em km ou meses ou informar a oficina, a descrição, o custo e as datas de entrada e saída.",
      "organisms": [
        "acoesManutencao",
        "formularioManutencao"
      ]
    }
  ],
  "organisms": {
    "detalheVeiculo": {
      "kind": "detail",
      "text": "Confira a placa, o modelo, o ano e a quilometragem atual do veículo. Veja os planos e as ordens do veículo e, quando o limite da preventiva por quilometragem for ultrapassado, confira o aviso e compare a quilometragem atual com a prevista.",
      "intents": []
    },
    "acoesManutencao": {
      "kind": "list",
      "text": "Cadastre um plano preventivo ou abra uma ordem por vencimento da preventiva ou por defeito. Se chegou pelo aviso, abra a ordem preventiva do veículo notificado.",
      "intents": [
        {
          "id": "cadastrarPlano",
          "kind": "submit"
        },
        {
          "id": "abrirOrdem",
          "kind": "submit"
        }
      ]
    },
    "formularioManutencao": {
      "kind": "form",
      "text": "No plano, defina o intervalo em quilômetros ou em meses. Na ordem, informe a oficina, a descrição, o custo e as datas de entrada e saída.",
      "intents": []
    }
  },
  "molecules": {
    "detalheVeiculo": [
      {
        "role": "planosOrdens",
        "preferred": "groupviewdata--ml-vertical-record-list",
        "alternative": "groupviewdata--ml-card-grid"
      },
      {
        "role": "avisoLimitePreventiva",
        "preferred": "groupnotifyuser--ml-notify-banner",
        "alternative": "groupnotifyuser--ml-alert-modal"
      },
      {
        "role": "comparativoQuilometragem",
        "preferred": "groupviewmetric--ml-metric-big-number",
        "alternative": "groupviewmetric--ml-metric-trend-compare"
      }
    ],
    "acoesManutencao": [
      {
        "role": "acoesManutencao",
        "preferred": "grouptriggeraction--ml-button-standard",
        "alternative": "grouptriggeraction--ml-button-group"
      }
    ],
    "formularioManutencao": [
      {
        "role": "intervaloPeriodicidade",
        "preferred": "groupenternumber--ml-number-input",
        "alternative": "groupenternumber--ml-number-stepper"
      },
      {
        "role": "tipoPeriodicidade",
        "preferred": "groupselectone--ml-segmented-control",
        "alternative": "groupselectone--ml-radio-group"
      },
      {
        "role": "motivoOrdem",
        "preferred": "groupselectone--ml-segmented-control",
        "alternative": "groupselectone--ml-radio-group"
      },
      {
        "role": "oficina",
        "preferred": "groupentertext--ml-enter-text",
        "alternative": "groupentertext--ml-floating-text-input"
      },
      {
        "role": "descricao",
        "preferred": "groupentertext--ml-multiline-text",
        "alternative": "groupentertext--ml-enter-text"
      },
      {
        "role": "custo",
        "preferred": "groupentermoney--ml-enter-money-br",
        "alternative": "groupentermoney--ml-currency-input"
      },
      {
        "role": "datasEntradaSaida",
        "preferred": "groupenterdateinterval--ml-date-range-dual-calendar",
        "alternative": "groupenterdateinterval--ml-date-interval-presets"
      }
    ]
  }
} as const;
