/// <mls fileReference="_102047_/l2/manutencaoFrota/web/shared/manutencao_veiculo.defs.ts" enhancement="_blank"/>

export const definition = {
  "entry": {
    "params": {
      "veiculoId": {
        "type": "string",
        "sources": [
          "url",
          "localStorage"
        ],
        "effect": "filter:detalheVeiculo",
        "persist": true,
        "required": true,
        "choice": "listVeiculo"
      }
    }
  },
  "requests": {
    "getManutencaoVeiculo": {
      "kind": "qry",
      "trigger": "onLoad",
      "returns": [
        "id",
        "plate",
        "model",
        "year",
        "quilometragemAtual",
        "planos",
        "ordens",
        "avisoPreventiva"
      ]
    },
    "cadastrarPlano": {
      "kind": "cmd",
      "trigger": "cadastrarPlano",
      "returns": [
        "id",
        "veiculoId",
        "tipo",
        "intervalo",
        "kmProximaPreventiva"
      ],
      "writes": "PlanoManutencao.create",
      "refreshes": [
        "getManutencaoVeiculo"
      ]
    },
    "abrirOrdem": {
      "kind": "cmd",
      "trigger": "abrirOrdem",
      "returns": [
        "id",
        "veiculoId",
        "planoManutencaoId",
        "motivo",
        "dataEntrada",
        "dataSaida",
        "oficina",
        "descricao",
        "custo",
        "kmEntrada"
      ],
      "writes": "OrdemManutencao.create"
    },
    "listVeiculo": {
      "kind": "qry",
      "trigger": "onLoad",
      "returns": [
        "options"
      ]
    }
  },
  "states": {
    "plate": {
      "source": "getManutencaoVeiculo.plate",
      "description": "the plate that getManutencaoVeiculo returns",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    "model": {
      "source": "getManutencaoVeiculo.model",
      "description": "the model that getManutencaoVeiculo returns",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    "year": {
      "source": "getManutencaoVeiculo.year",
      "description": "the year that getManutencaoVeiculo returns",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    "quilometragemAtual": {
      "source": "getManutencaoVeiculo.quilometragemAtual",
      "description": "the quilometragemAtual that getManutencaoVeiculo returns",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    "planos": {
      "source": "getManutencaoVeiculo.planos",
      "description": "the list of Plano de manutenção preventiva de um veículo, com a periodicidade por quilometragem ou por tempo.",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    "ordens": {
      "source": "getManutencaoVeiculo.ordens",
      "description": "the list of Ordem de manutenção de um veículo, com motivo, oficina, descrição, custo, quilometragem de entrada e datas.",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    "avisoPreventiva": {
      "source": "getManutencaoVeiculo.avisoPreventiva",
      "description": "the avisoPreventiva that getManutencaoVeiculo returns",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    "id": {
      "source": "getManutencaoVeiculo.id",
      "description": "the id that getManutencaoVeiculo returns",
      "organisms": [
        "formularioManutencao"
      ]
    },
    "options": {
      "source": "listVeiculo.options",
      "description": "",
      "organisms": [
        "detalheVeiculo"
      ]
    }
  },
  "journeys": [
    {
      "step": "abrirOrdemManutencao/abrirOrdem",
      "organisms": [
        "acoesManutencao",
        "formularioManutencao"
      ]
    },
    {
      "step": "abrirOrdemManutencao/conferirVeiculo",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    {
      "step": "abrirOrdemManutencao/selecionarVeiculo",
      "organisms": [],
      "continuesIn": "veiculos_da_frota_selecao"
    },
    {
      "step": "cadastrarPlanoPreventiva/cadastrarPlano",
      "organisms": [
        "acoesManutencao",
        "formularioManutencao"
      ]
    },
    {
      "step": "cadastrarPlanoPreventiva/conferirVeiculo",
      "organisms": [
        "detalheVeiculo"
      ]
    },
    {
      "step": "cadastrarPlanoPreventiva/selecionarVeiculo",
      "organisms": [],
      "continuesIn": "veiculos_da_frota_selecao"
    },
    {
      "step": "tratarAvisoPreventiva/abrirOrdemPreventiva",
      "organisms": [
        "acoesManutencao",
        "formularioManutencao"
      ]
    },
    {
      "step": "tratarAvisoPreventiva/conferirVeiculoNotificado",
      "organisms": [
        "detalheVeiculo"
      ]
    }
  ],
  "rules": [
    "dataSaidaAposDataEntrada",
    "motivoCoerenteComPlano",
    "planoPreventivaPeriodicidadePorKmOuMeses",
    "quilometragemAtualIgualKmPainelAbastecimentoMaisRecente",
    "veiculoAlemKmProximaPreventiva"
  ],
  "access": {
    "actors": [
      "gestor"
    ],
    "grants": [
      "gerirCadastrosFrota",
      "gerirManutencao"
    ]
  },
  "requiredLabels": {
    "pt-BR": {
      "ui.manutencaoFrota.manutencao_veiculo.abrirOrdemDraft.dataEntrada": "Data de entrada",
      "ui.manutencaoFrota.manutencao_veiculo.abrirOrdemDraft.details.descricao": "Descrição",
      "ui.manutencaoFrota.manutencao_veiculo.abrirOrdemDraft.details.oficina": "Oficina",
      "ui.manutencaoFrota.manutencao_veiculo.abrirOrdemDraft.motivo": "Motivo",
      "ui.manutencaoFrota.manutencao_veiculo.abrirOrdemDraft.veiculoId": "Veículo",
      "ui.manutencaoFrota.manutencao_veiculo.cadastrarPlanoDraft.details.periodicidade.intervalo": "Intervalo",
      "ui.manutencaoFrota.manutencao_veiculo.cadastrarPlanoDraft.details.periodicidade.tipo": "Tipo de periodicidade",
      "ui.manutencaoFrota.manutencao_veiculo.cadastrarPlanoDraft.veiculoId": "Veículo",
      "ui.manutencaoFrota.manutencao_veiculo.veiculoId": "Veículo"
    }
  },
  "ruleLabels": {
    "pt-BR": {
      "dataSaidaAposDataEntrada": "A data de saída da ordem de manutenção, quando informada, deve ser posterior à data de entrada.",
      "motivoCoerenteComPlano": "O motivo da ordem de manutenção deve ser coerente com o plano: ordens por vencimento de preventiva referenciam o plano vencido e ordens por defeito não referenciam plano.",
      "planoPreventivaPeriodicidadePorKmOuMeses": "A periodicidade da manutenção preventiva é contada por quilometragem ou por tempo, com o intervalo na unidade correspondente.",
      "quilometragemAtualIgualKmPainelAbastecimentoMaisRecente": "A quilometragem atual do veículo é a quilometragem do painel do abastecimento mais recente registrado para o veículo.",
      "veiculoAlemKmProximaPreventiva": "O sistema avisa por plano de manutenção: para cada plano por quilometragem do veículo com o km previsto da próxima preventiva (details.kmProximaPreventiva), avisa quando a quilometragem atual do veículo ultrapassa esse km, informando qual plano venceu. Plano por quilometragem sem km previsto não gera aviso e plano por tempo fica fora desta regra."
    }
  }
} as const;
