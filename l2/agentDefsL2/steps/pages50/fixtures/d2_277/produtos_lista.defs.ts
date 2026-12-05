/// <mls fileReference="_102047_/l2/controleEstoque/web/shared/produtos_lista.defs.ts" enhancement="_blank"/>

export const definition = {
  "entry": {
    "params": {
      "productId": {
        "type": "string",
        "sources": [
          "url"
        ],
        "effect": "select:listaProdutos",
        "persist": false,
        "required": false
      }
    }
  },
  "requests": {
    "listarProdutos": {
      "kind": "qry",
      "trigger": "onLoad",
      "returns": [
        "items"
      ]
    },
    "buscarProdutos": {
      "kind": "qry",
      "trigger": "buscarProdutos",
      "returns": [
        "items"
      ]
    },
    "criarProduto": {
      "kind": "cmd",
      "trigger": "criarProduto",
      "returns": [
        "product"
      ],
      "writes": "Product.create"
    }
  },
  "states": {
    "items": {
      "source": "listarProdutos.items",
      "description": "the list of Produto do estoque com identificação, SKU, saldo mínimo, saldo atual e situação de estoque mínimo.",
      "organisms": [
        "listaProdutos"
      ]
    },
    "selectedProduct": {
      "source": "entry.params.productId",
      "description": "the id of the Product selected in listaProdutos",
      "organisms": [
        "listaProdutos"
      ]
    }
  },
  "journeys": [
    {
      "step": "cadastrarProduto/localizarProduto",
      "organisms": [
        "listaProdutos"
      ]
    },
    {
      "step": "cadastrarProduto/cadastrarProduto",
      "organisms": [
        "listaProdutos"
      ]
    }
  ],
  "rules": [
    "currentStockIsNetMovement",
    "stockBelowMinimum"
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
