# agentPlannerL2 — explicação para quem não leu o código

Documentação para pessoas e para agentes de outras filas. **Nenhum código lê esta pasta**, e ela não entra
em prompt nem em chave. O que o modelo lê fica em `../skills/menu.md`, `../skills/workspaces.md` e nos
`prompt.md` dos passos: não confundir. A ordem dos passos é `../docs/flow.json`, lido só pelo teste
`flowContract.test.ts`.
Quem muda o agente, ou o código comum que ele usa (`l2/helpers/needs/`, `l2/helpers/defsInput/`), atualiza este
arquivo no mesmo commit.

`helpers/needs` também exporta `pushRead`, `pushWrite` e `finishPage` para `helpers/defsInput/fromPlan.ts`, que monta
a entrada dos defs a partir do `frontend_web.json` (d2_393). O que o planner faz não mudou.
Desde a d2_415 essa entrada não lê o `backend.json` do L4 (`l4/<mod>/backend.json`); o planner também não mudou. O
`backend.json` citado abaixo é o do pool (`pool/l2/web/`), que o L1 manda.

## 1. O que recebe e o que escreve

**Recebe:**
- o L4 do módulo pronto (`l4/<mod>/`, `pipeline.json` com `status: complete`): jornadas, `access` (atores e
  grants), ontologia, `workflows` (processos), `integration` (sistemas de fora);
- as mensagens em `l4/<mod>/pool/l2/` (do L4, ou do L1 com o `backend.json`);
- as telas que o módulo já tem, na navegação do `l5/config.json`; no `/candidate` sem telas, o menu aceito do módulo
  vigente (a resposta aceita em `l4/<mod>/pool/l2/responses/menu20/` e o `l4/<mod>/pool/l2/web/menu.json`, só leitura);
- no `/candidate`, o `l4diff.json` da revisão (`pool/l2/web/`): o que mudou no L4.

**Escreve:**

| arquivo | o que é | quem lê depois |
|---|---|---|
| `l4/<mod>/pool/l2/web/menu.json` | o plano das telas: árvore (hubs, páginas, organismos), `authorities` (quem vê o quê) e `meta` | agentDefsL2, agentMaterializeL2 (finalize70, help65), **o L1** (agentDefsL1) |
| `l4/<mod>/pool/l1/web/needs.json` + mensagem ao L1 | o que cada página lê e grava (entidade + operação) | o L1 (planejamento) |
| `l4/<mod>/pool/l2/web/effort.json` + mensagem ao L4 | o esforço final: telas + backend | o L4 (aceite do esforço) |
| `l2/<mod>/pipeline/pipeline.json` | o estado da rodada | este agente |

O `menu.json` e o `needs.json` são lidos pelo L1: mudar a forma deles é contrato, decisão do Wagner.
O planejamento vive só no pool: nada é escrito em `l2/<mod>/web/`.

## 2. Conceitos (o que é, o que não é, quem escreve, quem lê)

- **Árvore do menu** — `hub` (agrupa, tem `context` = uma entidade do L4), `page` (tem `organisms[]`: lista,
  formulário, detalhe, resumo, `inbox`, `alerts`…) e `group`. São no máximo três níveis, e o terceiro só tem páginas. **Não é** o desenho da página: o arranjo é do
  agentDefsL2. **Quem escreve:** o modelo (menu20). **Quem lê:** DefsL2, MaterializeL2 e DefsL1.
- **`authorities`** — visibilidade: que ator vê que nó (um hub dá acesso aos filhos). **Não é** permissão de
  dado: essa vem dos grants do L4.
- **`meta.journeys`** — em que página(s) cada jornada acontece. Toda jornada do L4 tem de aparecer. Uma
  página com jornada grava pelo que a jornada diz.
- **`meta.records`** — cadastros que o formulário de uma página mantém, tenha ela jornada ou não
  (`{ Entidade: [páginas] }`). Os
  candidatos saem de `writer: 'crud'` com grant (`recordsKept`); o modelo escolhe a página. O gate não
  exige que todo candidato apareça.
- **`meta.processes`** — em que página cada processo do `workflows` aparece.
- **`action`** — `new | change | keep | remove`, posto por código comparando com o que já é tela.
- **Seleção do hub** — a página em que a pessoa escolhe o registro de que o hub trata. A regra é por jornada: a
  que tem `locate` naquela entidade, de um ator que escolhe e com página dentro do hub, **já começa** quando ela
  mesma cita uma página que o ator vê, que lista e que não age sobre um registro já escolhido, dentro ou fora do
  hub. A lista de outra jornada não conta. Se alguma não começa, o código cria `<hub>_selecao` e a põe no
  `meta.journeys` **só das que não começam**, numa tela só. O texto é o do hub quando todas passam por ela; senão,
  as `description` do passo `locate` das que ela atende (não vai ao pedido do modelo). Um ator que escolhe sem
  jornada que localize ali segue a regra antiga: dispensa uma filha que já lista para um `locate`, ou uma página de
  `locate` fora do hub que ele vê. Uma filha que cria a entidade dispensa a tela. O gate usa a mesma regra.
- **Onboarding** — jornada do L4 que só explica o módulo ou o primeiro cadastro. É reconhecida pelo id **e** pela
  forma: `aboutModule` com todos os passos `explain`; `gettingStarted…` com todos os passos na mesma `entity`, um ou
  mais `explain` e, no máximo, um `act` com `effect: create`, que é o último. Sai do planejamento (menu e
  necessidades). Fora dessa forma, é jornada de negócio e segue como as outras. Quando um `gettingStarted…` cria o
  registro, o pedido humano do menu ganha, depois dos candidatos, a seção `## Records to set up before the first
  use`, uma linha `- <Entidade> actor=<ator>` por registro, na ordem das jornadas. Só entra o registro que está em `recordsKept` (o que `meta.records` aceita). Sem
  nenhum, o pedido não muda.
  **Quem escreve:** o What. **Quem lê:** código (`l2/helpers/onboardingJourneys.ts`).
- **Telas atuais** — quando o módulo já tem telas, elas vão ao modelo com a ordem de manter ids, rótulos e textos e
  mudar só o que o L4 mudou. O item "Sobre" que o materializador escreve (`onboarding: "about"` no `l5`) não é tela:
  fica de fora.
  No `/candidate` sem telas, a referência é o menu aceito do módulo vigente. O menu20 manda, com a mesma ordem e fora da
  chave de reaproveitamento, `tree`, `authorities` e `meta` da **resposta aceita** (`responses/menu20/`: `input.json` dá a
  tentativa, o veredito é `accepted`, a chave não é comparada), na forma que o modelo devolve. Nunca o `menu.json`, que
  já traz o que o código acrescenta; sem resposta aceita, não há bloco. O effort40 toma como atuais as páginas do
  `menu.json`, onde os ids são os finais. Com telas no `l5`, só elas valem.
- **Diff do L4** — só no `/candidate`, com ou sem telas: depois das telas atuais ou do menu aceito, o menu20 manda a
  seção `## The l4 diff of this release` com os `items` do `l4diff.json` da revisão, como estão. Fica fora da chave de
  reaproveitamento. Sem arquivo ou sem itens, não há seção. Fora do `/candidate` o arquivo não é lido pelo menu: o que sobra no
  módulo vigente é de uma rodada antiga. O agentDefsL2, numa tela `toUpdate`, lê os itens que o `why` cita e manda o antes e o depois ao desenho e às rotas, também fora da chave. **Quem escreve:** o What. **Quem lê:** menu20, effort40 e o agentDefsL2. O alcance de uma mudança é do `agentEffortL2`.
- **Candidatos** — hubs, páginas (entidade × ator), `recordsKept` e o que o ator precisa ver além das
  jornadas, calculados por código e mostrados ao modelo como **sugestão, não resposta**.
- **Capacidade** — função de acesso aos dados, com id do catálogo da plataforma. O planner **não vê a frase**:
  o modelo recebe só as marcas da entidade. O código lê só o id nas necessidades: `create`/`register.*` e
  `update`/`edit.platformFields` decidem a gravação do formulário; `aggregate.byWindow` marca a entidade como
  ddm.
- **Necessidade (needs30)** — por página: leituras e gravações, cada uma com a origem e os atores.
  - **Jornada:** `act` com `effect` → gravação; `locate`/`inspect` → leitura; `decide` → transição;
    `explain` é ignorado (só serve ao texto de ajuda). Transição com `by` vazio é movida por um processo: nenhum
    ator a dispara.
  - **Formulário:** numa página com formulário, com ou sem jornada, para as entidades em `meta.records` dela,
    conforme as capacidades. Soma-se ao que a jornada grava. Um cadastro (`writer: crud`) com capacidade de alterar, fora de `meta.records`, que nenhuma página alteraria e que uma jornada cria, ganha o `update` na primeira página com formulário dessa jornada, com origem `organism:form`.
  - **Processo:** leitura das entidades do processo.
  - Os atores da gravação do formulário são os da página com grant na entidade que não seja `aggregateOnly` (o
    grant não distingue ler de gravar). Um ator de gravação que não está na página gera
    `P2_NEEDS_WRITE_ACTOR_OFF_PAGE` só no console; se não sobra nenhum, `P2_NEEDS_WRITE_ACTORS_EMPTY` para a rodada.
  - O agentDefsL2 recalcula as necessidades a cada rodada com este mesmo código: corrigir o needs30 não
    exige rodar o planner de novo.
- **Reaproveitamento** — só no menu20. A chave cobre os dados que o modelo lê (L4, candidatos, listas de ids e telas
  atuais). Entrada igual: a resposta aceita é aplicada de novo pelo código de hoje, sem modelo. O `prompt.md`, as
  `../skills/` e o esquema **não** entram na chave: mudá-los não refaz o menu. Se o código de hoje recusa a resposta
  gravada, o modelo é chamado.
- **Anotações** — a ferramenta do menu20 pede `notes`, para o caderno do Improve (`../helpers/improveNotes.ts`,
  em `l2/helpers`); resposta sem o campo continua valendo. Fica só na resposta gravada: não vai ao `menu.json`, ao rascunho nem à chave. Quem a leva ao caderno
  é o finalize80 do agentDefsL2.

## 3. Passos

| passo | o que decide | código ou modelo |
|---|---|---|
| entry10 | pega a mensagem do pool, separa menu × esforço, abre o pipeline (na conversa do menu, um novo no lugar do anterior) | código |
| menu20 | a árvore, `authorities` e `meta` | **modelo** (uma chamada, até 2 reparos), com gate; sem chamada se a entrada é a mesma |
| needs30 | o que cada página lê e grava; manda a mensagem ao L1 | código |
| effort40 | junta telas e backend no esforço; manda a mensagem ao L4; fecha o pipeline | código |
| workspaces20 | (fora do fluxo; o código fica no disco) | modelo |

**`frontend20` (ligado ao despacho; quem o cria é o `agentPlannerL4 /l4files`, que ainda não existe):** passo ao lado dos
de cima, fora do `flow.json`; `@@agentPlannerL2 <mod>` não o monta. Recebe `{ moduleName, l4Files: true, round, file,
candidate }`, `planId` `frontend20`, `frontend20-2` ou `frontend20-3`; não usa a mensagem do pool nem o `pipeline.json`
do planner. `candidate` é a raiz da versão, já resolvida: com ele tudo é lido e gravado lá (L4, plano, `pool/`); vazio é o
módulo, e a raiz não passa do passo. Lê o L4 inteiro (`steps/frontend20/wholeL4.ts`), guarda a resposta crua em
`pool/l2/responses/frontend20/`, confere o plano inteiro com o `mls-102035` e devolve o problema ao modelo até duas
vezes (sem lugar: uma vez, depois vira aviso; na revisão, o que o pedido já mostrou como sem lugar conta como essa vez, e
só o que a resposta deixou sem lugar volta). Aceito, grava **só o arquivo da volta**, `pool/l2/frontend20/round-<n>.json`: `plan`
(`frontend`, `pages`, `withoutScreen`), `notes`, `changed`, `replies`, `removed: [{ id, why }]` (tela: `pageId`; ação:
`pageId.actionId`) e `warnings`. Nenhum dos quatro arquivos do plano é tocado: quem grava a definição e as tarefas é o
`mls-102035`, no fim da conversa. A 2ª e a 3ª volta leem o plano do `round-<n-1>.json`; sem ele, param com o nome do arquivo.
Falha não grava o arquivo da volta. Anota uma linha `error` em `l4/<mod>/log_l2.json` (agente `agentPlannerL2`, item `module`, `todo: again`, sem `command`): o plano das telas parou naquela volta. A volta aceita tira a linha; se não havia linha, o log não é criado. Tentativa nova (`transport`, `repair`), volta com `candidate` e erro que só pausa a tarefa não anotam. Sem `l4Files: true` ou sem nome de módulo válido, também não. O texto sai na língua do módulo. Log que não se grava não muda o resultado: na falha o aviso vai no fim da mensagem; no sucesso a volta fica gravada.

**Cadastros saem por código** (d2_409, `registerPages.ts`): vale quando uma jornada `settings` tem passo `crud` ou
`crudDeactivate`; sem isso, os pedidos são os mesmos, byte a byte.
- O modelo não lê esses passos (a jornada que só tinha eles sai também do índice). O pedido ganha a seção
  `# Records code already keeps`, com os registros. Só as capacidades da plataforma deles não pedem lugar no plano;
  as `<módulo>.<nome>` seguem cobradas, e a seção diz o mesmo.
- Cadastro que não coube na forma (a falta vai ao log): o passo também sai do L4 do modelo e as capacidades da
  plataforma não são cobradas; o nome dele não entra na seção.
- Sem nenhum outro passo de Configurações, saem do prompt: em `prompt.md`, "a screen that only keeps the records that work
  uses comes last"; em `rules.md`, "The screens of Settings are the exception" e o item "The journeys whose `group` is
  `settings`…". Frase que mudou de texto para a rodada, com o nome dela (`prompt.ts`).
- A tela de cada ator sai de `planRegisters` (`mls-102035`): `label` = `settingsLabel` (`registerTexts.ts`; com dois perfis, leva o
  perfil), título e objetivo da jornada no `explain`, `shows` e `does` vazios e
  `registers` (`title`, `singular`, `explain`, `confirm`). Entra no `plan.pages` da volta, depois da conferência.
- Se sobrar passo de Configurações que não é cadastro, o modelo o planeja como antes; os `registers` entram na tela dele, com o
  `label` do código.
- Na revisão e nas voltas 2 e 3, o modelo não vê a tela do código nem, na revisão, a mudança que é só de cadastro.
- Depois do plano, a tarefa `register:<Entidade>` de um cadastro que a página mostra põe a página em `toUpdate` nos
  defs; a tarefa da própria página vence (`helpers/defsInput/fromPlan.ts`).

**Forma do plano** (d2_392, l4_p4_444): a tela tem `explain: { short, more }` (sem `description` nem `help`); `shows` é
`entity` + `fields`; a ação não tem texto nem ator, que vêm do passo citado em `steps`, e tem `order` (campos do L4) e
`detail`; `informs[].what` só quando `field` é nulo. A ferramenta é estrita, então a resposta traz sempre todos os campos;
`plan.ts` (`planFromAnswer`) tira os vazios antes da conferência, e um `what` ao lado de `field` sai com aviso.

**Uma tela de Configurações por ator** que tem jornada `settings`, no fim do menu, só com os passos dele. Com um ator o id é `settings`; com mais, `settings` e o id do ator. A tela se reconhece pelas jornadas que cita, não pelo id. A jornada de `group: "about"` não tem tela nem ação.

As `notes` das respostas aceitas vão em `notes` do arquivo da volta, somadas volta a volta. A 2ª e a 3ª voltas as mostram
em `# Notes already left`, para o modelo escrever só o que elas não dizem. O resultado do passo diz quantas há e o assunto.

Acertos da primeira prova paga (d2_387, 23/12/2026): o pedido de correção leva as anotações (`notes`) da resposta
recusada e pede para mantê-las, menos a que a correção resolver; o esquema diz o formato de `fields`, `field`, `from`,
`steps` e `icon`; `rules.md` diz o que não entra em `withoutScreen`; ícone que o Lucide não tem é gravado vazio, com aviso `P2_FRONTEND_ICON` no round.

- **1ª volta sem `file`:** do zero (`prompt.md` + `rules.md`, como decidir). Quem diz se pode é o `planFromScratchRefusal` do
  `mls-102035`: sem definição, ou com toda tela ainda por criar, pode; com item pronto, recusa.
- **1ª volta com `file` (`l2/frontend20/changes-1.json`, o que mudou no L4):** revisão (`revision.ts`: `revise.md` +
  `rules.md`, `revision.schema.json`). Leva o L4 novo, o plano de antes, o que mudou e o que deixou de valer; volta só a
  tela que muda, página que não veio é a mesma, e ação só sai com motivo (`removeActs`). L4 sem mudança e plano sem erro:
  grava o arquivo da volta sem chamar o modelo. O plano de antes é o `frontend_web.json`, **também com telas prontas**
  (d2_397: New Release num módulo que já existe): a recusa do plano do zero não vale aqui. As `notes` são só desta
  conversa: as do `tobe_frontend_web.json` não vêm. Tela que sai vai em `removed` com o motivo.
- **2ª e 3ª:** `pool/l2/frontend20/open-<n>.json` e o plano que já existe (`rounds.ts`: troca só as páginas devolvidas). A oferta
  de busca ou filtro aceita vira linha de `informs` da ação, não só texto em `detail`; a ordem vai em `order`. Problema só de `replies` volta ao modelo enquanto há correção; na última, a volta é gravada com o aviso, e a ação que saiu sem réplica vai em `removed` com o motivo escrito pelo código.

O que entra em `changed` é o `changedPlanActions` do `mls-102035` (`solution/plan/changed.ts`), nas três formas, com o
`planBroughtEntities`.

Sobre telas prontas, a tarefa `change` da tela de plano igual cujo L4 mudou não sai daqui: quem escreve as tarefas é o
`mls-102035`, no fim da conversa.

`/candidate` faz o mesmo numa cópia do L4 em mudança (New Release), sem tocar no canônico. Se o módulo ainda não tem
telas, ele pode reaproveitar o menu aceito do módulo atual.

## 4. O que ele não faz, e de quem é

- **Não muda o L4** (o What). Se o L4 não permite implementar, é pedido ao dono.
- **Não lê `l1/`**: o L4 é a única fonte de sentido de negócio.
- **Não desenha a página nem o BFF** (o agentDefsL2) e **não escreve código** (o agentMaterializeL2).
- **Não decide permissão de dado** (grants do L4) nem de onde vem o dado (o L1).
- **Não guarda mensagem respondida**: depois de escrever a resposta (needs30, effort40), registra e apaga do pool a
  mensagem que a pediu. `menu.json`, `needs.json` e `effort.json` ficam.
