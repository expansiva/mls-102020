/// <mls fileReference="_102047_/l4/manutencaoFrota/access.defs.ts" enhancement="_blank"/>

import type { Ns5AccessArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const manutencaoFrotaAccess = {
  "schemaVersion": "2026-09-12-ns5-access-v3",
  "moduleName": "manutencaoFrota",
  "actors": [
    {
      "actorId": "motorista",
      "kind": "internal",
      "origin": "named",
      "title": "Motorista",
      "description": "Registra abastecimentos (data, litros, valor, km no painel) dos veículos que dirige e visualiza apenas os veículos atribuídos a ele.",
      "personEntity": "Motorista"
    },
    {
      "actorId": "gestor",
      "kind": "internal",
      "origin": "named",
      "title": "Gestor de Frota",
      "description": "Cadastra planos de manutenção preventiva por veículo (a cada N km ou a cada N meses) e abre ordens de manutenção quando o plano vence ou quando há defeito, acompanhando os avisos de km previsto para a próxima preventiva.",
      "personEntity": ""
    }
  ],
  "grants": [
    {
      "grantId": "motoristaVeiculos",
      "actorRef": "motorista",
      "title": "Veículos atribuídos",
      "description": "Permite ao motorista localizar e consultar placa, modelo, ano e quilometragem atual apenas dos veículos atribuídos a ele.",
      "entityRefs": [
        "Veiculo"
      ],
      "dataScope": {
        "mode": "custom",
        "description": "Somente os veículos cujo motorista atribuído é o Motorista da sessão (o campo motoristaId do veículo referencia o motorista logado); o motorista enxerga apenas os veículos atribuídos a ele."
      },
      "disclosure": {
        "mode": "fieldsOnly",
        "description": "O motorista lê somente o nome, a placa, o modelo, o ano e a quilometragem atual do veículo; não vê planos, ordens nem avisos de preventiva.",
        "allowedFields": [
          "Veiculo.details.identification.name",
          "Veiculo.details.assetVehicle.plate",
          "Veiculo.details.assetVehicle.model",
          "Veiculo.details.assetVehicle.year",
          "Veiculo.details.manutencaoFrota.quilometragemAtual"
        ]
      }
    },
    {
      "grantId": "motoristaAbastecimentos",
      "actorRef": "motorista",
      "title": "Abastecimentos dos veículos que dirijo",
      "description": "Permite ao motorista registrar data, litros, valor e km no painel nos abastecimentos dos veículos que dirige e consultar somente os registros desses veículos.",
      "entityRefs": [
        "Abastecimento"
      ],
      "dataScope": {
        "mode": "custom",
        "description": "Somente os abastecimentos cujo veículo está atribuído ao Motorista da sessão; o motorista alcança os registros dos veículos que dirige."
      },
      "disclosure": {
        "mode": "fullRecord",
        "description": "O motorista lê integralmente os abastecimentos dos veículos que dirige: data, litros, valor e km no painel."
      }
    },
    {
      "grantId": "gestorFrota",
      "actorRef": "gestor",
      "title": "Gestão da frota",
      "description": "Permite ao gestor de frota cadastrar e consultar veículos, planos de manutenção preventiva e ordens de manutenção de toda a organização.",
      "entityRefs": [
        "Veiculo",
        "PlanoManutencao",
        "OrdemManutencao"
      ],
      "dataScope": {
        "mode": "organization",
        "description": "Todos os veículos, planos de manutenção preventiva e ordens de manutenção da organização."
      },
      "disclosure": {
        "mode": "fullRecord",
        "description": "O gestor lê integralmente os veículos, os planos de manutenção preventiva e as ordens de manutenção."
      }
    },
    {
      "grantId": "gestorMotoristas",
      "actorRef": "gestor",
      "title": "Atribuição de motoristas",
      "description": "Permite ao gestor escolher os motoristas na lista de usuários da organização e atribuí-los aos veículos da frota.",
      "entityRefs": [
        "Motorista"
      ],
      "dataScope": {
        "mode": "organization",
        "description": "Motoristas da organização, escolhidos na lista de usuários."
      },
      "disclosure": {
        "mode": "fieldsOnly",
        "description": "O gestor lê apenas o nome e a situação do motorista para selecioná-lo e atribuí-lo; não acessa dados pessoais.",
        "allowedFields": [
          "Motorista.details.identification.name",
          "Motorista.details.identification.status"
        ]
      }
    }
  ]
} as const satisfies Ns5Readonly<Ns5AccessArtifact>;

export type ManutencaoFrotaAccessType = typeof manutencaoFrotaAccess;

export default manutencaoFrotaAccess;
