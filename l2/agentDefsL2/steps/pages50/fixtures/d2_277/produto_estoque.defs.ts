/// <mls fileReference="_102047_/l2/controleEstoque/web/shared/produto_estoque.defs.ts" enhancement="_blank"/>

export const definition = {
  "entry": {
    "params": {
      "productId": {
        "type": "string",
        "sources": [
          "url"
        ],
        "effect": "select:saldoProduto",
        "persist": false,
        "required": true
      }
    }
  },
  "requests": {
    "lerProdutoEstoque": {
      "kind": "qry",
      "trigger": "onLoad",
      "returns": [
        "saldoProduto",
        "dadosProduto",
        "movimentacoes"
      ]
    },
    "listarMovimentacoesProduto": {
      "kind": "qry",
      "trigger": "listarMovimentacoesProduto",
      "returns": [
        "movimentacoes"
      ]
    },
    "registrarMovimentacao": {
      "kind": "cmd",
      "trigger": "registrarMovimentacao",
      "returns": [
        "movimentacao"
      ],
      "writes": "StockMovement.create"
    }
  },
  "states": {
    "saldoProduto": {
      "source": "lerProdutoEstoque.saldoProduto",
      "description": "Situação de estoque do produto: saldo atual e se está abaixo do saldo mínimo.",
      "organisms": [
        "acaoReposicao",
        "formMovimentacao",
        "saldoProduto"
      ]
    },
    "dadosProduto": {
      "source": "lerProdutoEstoque.dadosProduto",
      "description": "Dados de identificação do produto e saldo mínimo.",
      "organisms": [
        "acaoReposicao",
        "dadosProduto",
        "formMovimentacao"
      ]
    },
    "movimentacoes": {
      "source": "lerProdutoEstoque.movimentacoes",
      "description": "the list of Movimentação de estoque exibida no histórico do produto.",
      "organisms": [
        "movimentacoesProduto"
      ]
    }
  },
  "journeys": [
    {
      "step": "atenderAvisoEstoqueMinimo/conferirSaldoMinimo",
      "organisms": [
        "saldoProduto",
        "dadosProduto"
      ]
    },
    {
      "step": "atenderAvisoEstoqueMinimo/registrarReposicao",
      "organisms": [
        "formMovimentacao",
        "acaoReposicao"
      ]
    },
    {
      "step": "consultarSaldoProduto/localizarProduto",
      "organisms": [],
      "continuesIn": "produto_estoque"
    },
    {
      "step": "consultarSaldoProduto/verSaldoMinimo",
      "organisms": [
        "saldoProduto",
        "dadosProduto"
      ]
    },
    {
      "step": "registrarEntrada/localizarProduto",
      "organisms": [],
      "continuesIn": "produto_estoque"
    },
    {
      "step": "registrarEntrada/registrarEntrada",
      "organisms": [
        "formMovimentacao"
      ]
    },
    {
      "step": "registrarSaida/conferirSaldoAtual",
      "organisms": [
        "saldoProduto",
        "dadosProduto"
      ]
    },
    {
      "step": "registrarSaida/localizarProduto",
      "organisms": [],
      "continuesIn": "produto_estoque"
    },
    {
      "step": "registrarSaida/registrarSaida",
      "organisms": [
        "formMovimentacao"
      ]
    }
  ],
  "rules": [
    "currentStockIsNetMovement",
    "positiveQuantity",
    "stockBelowMinimum",
    "sufficientStock"
  ],
  "access": {
    "actors": [
      "estoquista"
    ],
    "grants": [
      "operarEstoque"
    ]
  }
} as const;
