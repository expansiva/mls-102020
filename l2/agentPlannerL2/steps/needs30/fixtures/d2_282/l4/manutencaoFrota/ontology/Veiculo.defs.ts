/// <mls fileReference="_102047_/l4/manutencaoFrota/ontology/Veiculo.defs.ts" enhancement="_blank"/>

import type { Ns5OntologyEntityV3, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const manutencaoFrotaEntityVeiculo = {
  "schemaVersion": "2026-09-17-ns5-ontology-v3.1",
  "moduleName": "manutencaoFrota",
  "entityId": "Veiculo",
  "title": "Veículo",
  "description": "Veículo da frota da transportadora, identificado pela placa, com modelo e ano; recebe abastecimentos, planos de manutenção preventiva e ordens de manutenção. A quilometragem atual é derivada do último abastecimento.",
  "displayField": "details.assetVehicle.plate",
  "relationships": {
    "veiculoMotorista": {
      "relationshipId": "veiculoMotorista",
      "to": "Motorista",
      "via": "Veiculo.details.manutencaoFrota.motoristaId",
      "cardinality": "N:1",
      "title": "Motorista do veículo",
      "description": "Veículo atribuído ao motorista que o dirige; o motorista enxerga somente os veículos atribuídos a ele.",
      "mode": "fk"
    },
    "abastecimentoVeiculo": {
      "relationshipId": "abastecimentoVeiculo",
      "to": "Abastecimento",
      "via": "Abastecimento.veiculoId",
      "cardinality": "1:N",
      "title": "Abastecimentos do veículo",
      "description": "Abastecimentos registrados para o veículo.",
      "mode": "fk",
      "direction": "to",
      "required": true
    },
    "planoVeiculo": {
      "relationshipId": "planoVeiculo",
      "to": "PlanoManutencao",
      "via": "PlanoManutencao.veiculoId",
      "cardinality": "1:N",
      "title": "Plano de manutenção do veículo",
      "description": "Plano de manutenção preventiva definido para o veículo.",
      "mode": "fk",
      "direction": "to",
      "required": true
    },
    "ordemVeiculo": {
      "relationshipId": "ordemVeiculo",
      "to": "OrdemManutencao",
      "via": "OrdemManutencao.veiculoId",
      "cardinality": "1:N",
      "title": "Ordens de manutenção do veículo",
      "description": "Ordens de manutenção abertas para o veículo.",
      "mode": "fk",
      "direction": "to",
      "required": true
    }
  },
  "capabilities": {
    "read.byId": "O motorista e o gestor leem o veículo pelo id já conhecido para conferir placa, modelo, ano e quilometragem.",
    "locate.byName": "O gestor localiza um veículo digitando parte do nome ao cadastrar um plano ou abrir uma ordem.",
    "locate.byTag": "O módulo lista os veículos da frota pela tag manutencaoFrota.Veiculo.",
    "register.createOrAttach": "O gestor cadastra um veículo novo; se já existir, o registro é reutilizado e a tag da frota é aplicada.",
    "edit.platformFields": "O gestor altera placa, modelo, ano e demais campos do veículo.",
    "edit.moduleNamespace": "O módulo grava o motorista atribuído ao veículo no namespace da frota.",
    "inactivate": "O gestor desativa um veículo que saiu da frota, sem apagá-lo.",
    "attach.document": "O gestor anexa foto ou documento do veículo.",
    "comment": "O gestor deixa uma nota no registro do veículo.",
    "audit": "O gestor consulta quem alterou o quê no registro do veículo."
  },
  "rules": [
    "rule-foreign-namespace-refused",
    "rule-delete-blocked-by-relationships",
    "rule-identity-never-in-namespace",
    "motoristaVeSomenteVeiculosAtribuidos",
    "quilometragemAtualIgualUltimoAbastecimento",
    "kmPrevistoProximaPreventivaCalculado",
    "preventivaAtrasadaQuandoKmPassouPrevisto"
  ],
  "writer": "crud",
  "kind": "role",
  "subtype": "AssetVehicle",
  "roleTag": "manutencaoFrota.Veiculo",
  "source": "/_102034_/l4/ontology/mdm.defs.ts",
  "record": {
    "fields": {
      "id": {
        "type": "uuid",
        "required": true,
        "indexed": true,
        "derived": true,
        "description": "mdmId; stable through promotion and merge."
      },
      "version": {
        "type": "integer",
        "required": true,
        "derived": true,
        "writePrecondition": true,
        "description": "Bumped by the engine on every write; optimistic concurrency."
      },
      "details": {
        "type": "object",
        "required": true,
        "description": "The JSONB document, as a map of groups (see groups).",
        "fields": {
          "identification": {
            "type": "object",
            "owner": "platform",
            "fields": {
              "subtype": {
                "type": "enum",
                "required": true,
                "indexed": true,
                "derived": true,
                "values": [
                  {
                    "value": "AssetVehicle",
                    "title": "Veículo"
                  }
                ],
                "description": "Subtipo do registro; para esta função, sempre veículo.",
                "title": "Subtipo"
              },
              "name": {
                "type": "string",
                "required": true,
                "indexed": true,
                "maxLength": 200,
                "description": "Como o veículo é reconhecido na frota; usado para localizar digitando o nome.",
                "title": "Nome"
              },
              "status": {
                "type": "enum",
                "required": true,
                "indexed": true,
                "derived": true,
                "values": [
                  {
                    "value": "Active",
                    "title": "Ativo"
                  },
                  {
                    "value": "Inactive",
                    "title": "Inativo"
                  },
                  {
                    "value": "Merged",
                    "title": "Fundido"
                  },
                  {
                    "value": "Blocked",
                    "title": "Bloqueado"
                  }
                ],
                "title": "Situação",
                "description": "Situação do veículo no cadastro: ativo ou inativo."
              },
              "countryCode": {
                "type": "string",
                "required": true,
                "indexed": true,
                "pattern": "^[A-Z]{2}$",
                "maxLength": 2,
                "default": "US",
                "description": "País do veículo (ISO 3166-1 alpha-2).",
                "title": "País"
              },
              "tags": {
                "type": "string",
                "required": true,
                "collection": true,
                "derived": true,
                "description": "Papéis do veículo nos módulos, como manutencaoFrota.Veiculo.",
                "title": "Tags"
              }
            },
            "description": "Also columns of the index table; that is what makes them filterable and sortable. A field earns a column only when something has to filter or sort by it."
          },
          "base": {
            "type": "object",
            "owner": "platform",
            "fields": {},
            "description": "Camada base do registro; esta função não usa nenhum campo dela."
          },
          "assetVehicle": {
            "type": "object",
            "owner": "platform",
            "fields": {
              "plate": {
                "type": "string",
                "title": "Placa",
                "description": "Placa do veículo, identificador da frota.",
                "required": true
              },
              "model": {
                "type": "string",
                "title": "Modelo",
                "description": "Modelo do veículo.",
                "required": true
              },
              "year": {
                "type": "integer",
                "title": "Ano",
                "description": "Ano de fabricação do veículo.",
                "required": true
              }
            },
            "description": "Cars, trucks, motorcycles, boats."
          },
          "general": {
            "type": "object",
            "owner": "organization",
            "open": true,
            "description": "Camada geral promovida pela organização; apenas leitura."
          },
          "manutencaoFrota": {
            "type": "object",
            "owner": "module",
            "fields": {
              "motoristaId": {
                "type": "record",
                "to": [
                  "Motorista"
                ],
                "title": "Motorista",
                "description": "Motorista ao qual o veículo está atribuído; o motorista enxerga apenas os veículos atribuídos a ele."
              },
              "quilometragemAtual": {
                "type": "integer",
                "derived": true,
                "title": "Quilometragem atual",
                "description": "Quilometragem atual do veículo, igual ao km no painel informado no último abastecimento registrado para ele."
              },
              "kmPrevistoProximaPreventiva": {
                "type": "integer",
                "derived": true,
                "title": "Km previsto para a próxima preventiva",
                "description": "Quilometragem prevista para a próxima manutenção preventiva, calculada a partir da última manutenção e do intervalo em quilômetros do plano preventivo do veículo."
              },
              "preventivaAtrasada": {
                "type": "boolean",
                "derived": true,
                "title": "Preventiva em atraso",
                "description": "Verdadeiro quando a quilometragem atual passou do km previsto para a próxima preventiva, indicando que o veículo precisa de manutenção."
              }
            },
            "description": "O que a manutenção de frota sabe do veículo e ninguém mais precisa."
          }
        }
      }
    }
  }
} as const satisfies Ns5Readonly<Ns5OntologyEntityV3>;

export type ManutencaoFrotaEntityVeiculoType = typeof manutencaoFrotaEntityVeiculo;

export default manutencaoFrotaEntityVeiculo;
