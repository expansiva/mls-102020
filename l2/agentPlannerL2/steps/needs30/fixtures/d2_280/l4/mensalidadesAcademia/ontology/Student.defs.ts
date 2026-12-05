/// <mls fileReference="_102047_/l4/mensalidadesAcademia/ontology/Student.defs.ts" enhancement="_blank"/>

import type { Ns5OntologyEntityV3, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const mensalidadesAcademiaEntityStudent = {
  "schemaVersion": "2026-09-17-ns5-ontology-v3.1",
  "moduleName": "mensalidadesAcademia",
  "entityId": "Student",
  "title": "Aluno",
  "description": "Aluno da academia, matriculado em um plano para receber mensalidades mensais.",
  "displayField": "details.identification.name",
  "relationships": {
    "matriculas": {
      "relationshipId": "matriculas",
      "to": "Enrollment",
      "via": "Enrollment.studentId",
      "cardinality": "1:N",
      "title": "Matrículas",
      "description": "Matrículas do aluno na academia; todo aluno possui ao menos uma matrícula.",
      "mode": "fk",
      "required": true
    }
  },
  "capabilities": {
    "read.byId": "Lê os dados de um aluno pelo mdmId quando a tela de matrícula, mensalidade ou pagamento já possui o registro.",
    "locate.byName": "A recepção encontra o aluno pelo nome ao matricular ou consultar a situação.",
    "locate.byDocument": "A recepção encontra o aluno pelo CPF para deduplicar antes de cadastrar na matrícula.",
    "locate.byTag": "Lista os alunos da academia pela tag de papel mensalidadesAcademia.Student para gerar mensalidades e montar o painel.",
    "register.createOrAttach": "Cria a pessoa como aluno quando não existe, ou vincula o papel, no ato da matrícula.",
    "edit.platformFields": "A recepção mantém nome, documento e demais campos de identificação do aluno.",
    "link.contact": "A recepção vincula telefone, WhatsApp ou e-mail de contato do aluno.",
    "comment": "A recepção deixa observações sobre o aluno.",
    "inactivate": "Desativa o registro do aluno sem apagar quando ele deixa a academia.",
    "audit": "Mostra quem alterou o quê e quando nos dados do aluno."
  },
  "rules": [
    "rule-identity-never-in-namespace",
    "rule-foreign-namespace-refused",
    "rule-person-privacy-consent-required-br-eu",
    "blockAfterTwoOverdueFees"
  ],
  "kind": "role",
  "subtype": "Person",
  "roleTag": "mensalidadesAcademia.Student",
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
                    "value": "Person",
                    "title": "Pessoa"
                  }
                ],
                "description": "Subtipo de nível 1 do registro; sempre Pessoa para o aluno.",
                "title": "Subtipo"
              },
              "name": {
                "type": "string",
                "required": true,
                "indexed": true,
                "maxLength": 200,
                "description": "Nome pelo qual o aluno é reconhecido e localizado na recepção.",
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
                    "title": "Mesclado"
                  },
                  {
                    "value": "Blocked",
                    "title": "Bloqueado"
                  }
                ],
                "title": "Status",
                "description": "Status do registro no MDM; diferente da situação de inadimplência do aluno, que é derivada das mensalidades."
              },
              "docType": {
                "type": "enum",
                "indexed": true,
                "values": [
                  {
                    "value": "CPF",
                    "title": "CPF"
                  },
                  {
                    "value": "Passport",
                    "title": "Passaporte"
                  },
                  {
                    "value": "Other",
                    "title": "Outro"
                  }
                ],
                "title": "Tipo de documento",
                "description": "Tipo do documento nacional do aluno; CPF para residentes no Brasil."
              },
              "docId": {
                "type": "string",
                "indexed": true,
                "description": "Número do documento do aluno, usado para deduplicar antes de cadastrar na matrícula.",
                "title": "Número do documento"
              },
              "countryCode": {
                "type": "string",
                "required": true,
                "indexed": true,
                "pattern": "^[A-Z]{2}$",
                "maxLength": 2,
                "default": "US",
                "description": "País do aluno (ISO 3166-1 alpha-2); determina as regras de consentimento LGPD/GDPR.",
                "title": "País"
              },
              "tags": {
                "type": "string",
                "required": true,
                "collection": true,
                "derived": true,
                "description": "Papéis de módulo do registro, escritos pelo motor ao anexar o papel de aluno.",
                "title": "Papéis"
              }
            },
            "description": "Colunas de índice do registro do aluno no MDM."
          },
          "base": {
            "type": "object",
            "owner": "platform",
            "fields": {
              "contacts": {
                "type": "object",
                "required": true,
                "collection": true,
                "of": "ContactSummary",
                "derived": true,
                "description": "Resumo dos canais de contato vinculados por HasContact; um contato é um registro, nunca um texto neste documento.",
                "title": "Contatos"
              }
            },
            "description": "O que todo registro tem, qualquer que seja o subtipo."
          },
          "person": {
            "type": "object",
            "owner": "platform",
            "fields": {
              "privacyConsent": {
                "type": "object",
                "of": "PrivacyConsent",
                "description": "Consentimento LGPD/GDPR; obrigatório para residentes no Brasil ou na UE.",
                "title": "Consentimento de privacidade"
              }
            },
            "description": "Dados de pessoa física do aluno."
          },
          "general": {
            "type": "object",
            "owner": "organization",
            "open": true,
            "description": "Campos promovidos pela organização quando mais de um módulo precisou; o módulo lê e não declara o esquema."
          },
          "mensalidadesAcademia": {
            "type": "object",
            "owner": "module",
            "fields": {
              "active": {
                "type": "boolean",
                "derived": true,
                "title": "Aluno ativo",
                "description": "Verdadeiro quando o aluno possui uma matrícula ativa, ou seja, não cancelada; é o aluno que recebe a mensalidade do mês."
              },
              "delinquent": {
                "type": "boolean",
                "derived": true,
                "title": "Inadimplente",
                "description": "Verdadeiro quando o aluno possui ao menos uma mensalidade vencida, isto é, não paga após o vencimento."
              },
              "blocked": {
                "type": "boolean",
                "derived": true,
                "title": "Bloqueado",
                "description": "Verdadeiro quando o aluno possui duas ou mais mensalidades vencidas; o aluno bloqueado não pode entrar até regularizar os pagamentos."
              }
            },
            "description": "Espaço próprio do módulo mensalidadesAcademia. Vazio: matrícula, mensalidades e pagamentos são entidades próprias do módulo, e a situação de inadimplência e bloqueio é derivada das mensalidades."
          }
        }
      }
    }
  }
} as const satisfies Ns5Readonly<Ns5OntologyEntityV3>;

export type MensalidadesAcademiaEntityStudentType = typeof mensalidadesAcademiaEntityStudent;

export default mensalidadesAcademiaEntityStudent;
