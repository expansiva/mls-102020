# agentAssistant — explicação para quem não leu o código

Documentação para pessoas e para agentes de outras filas. **Nenhum código lê esta pasta.** O que o modelo lê
fica nos `.md` de `../steps/` (`prompt.md`, `manual.md`, `envelope.md`). Quem muda o agente atualiza este
arquivo no mesmo commit. Exemplos de uso e o mapa dos arquivos estão no `../README.md`.

## 1. O que recebe e o que escreve

**Recebe:**
- uma frase do usuário, no painel de mensagens do app gerado, na VM do runtime;
- os arquivos gerados do app, lidos do Studio: `l5/project.json`, os contratos das páginas
  (`web/contracts/*.defs.ts`) e os defs do L4 (jornadas, telas, regras, quem faz o quê);
- os dados do app, pelas consultas de lista do próprio app (`/execBff`, na mesma origem, com a sessão do
  usuário).

**Escreve:** nada em disco. Executa comandos do app pelo `/execBff`, depois da confirmação, e mostra
respostas na tela.

## 2. Conceitos

- **Catálogo** — os comandos e consultas que o app tem, montados por código a partir dos contratos (código em
  `l2/helpers/assistantCatalog/`, comum com o gerador do L1). **Não é** lista escrita à mão: o agente é
  genérico e serve a qualquer app gerado.
- **Interpretar** — o modelo escolhe o comando (ou consulta, ou pergunta de manual) que casa com a frase e os
  valores citados. A escolha é conferida por gate contra o catálogo.
- **Rodada de esclarecimento** — o agente procura os registros citados pelas consultas do app, pergunta só o
  que falta ou é ambíguo, e pede confirmação. Nada é enviado antes da confirmação. A primeira falha para o
  resto.
- **Manual** — a pergunta "como faço…" é respondida a partir dos defs do app, sem executar nada.
- **Permissão** — vem da sessão do usuário no `/execBff`; o agente não decide acesso.

## 3. Passos

| passo | o que decide | código ou modelo |
|---|---|---|
| raiz | guarda a frase e o projeto; planta o `interpret` | código |
| interpret | que comando, consulta ou pergunta; os valores citados | **modelo**, com gate |
| ask | procura registros, pergunta o que falta, confirma e executa | código conduz; **modelo** escreve a pergunta |
| answer | a tela de resposta (dado, mensagem ou manual) | **modelo** escreve o texto |

## 4. O que ele não faz, e de quem é

- **Não funciona no Studio**: lá não há `/execBff` (termina com `BFF_UNAVAILABLE`).
- **Não cria rota nem comando**: usa só o que o contrato e o backend já têm (o agentDefsL2 e o L1).
- **Não decide permissão** (a sessão e os grants, no servidor).
- **Não muda o app gerado**: só executa ações dele.
