# agentDefsL2 — explicação para quem não leu o código

Documentação para pessoas e para agentes de outras filas. **Nenhum código lê esta pasta**, e ela não entra em
prompt nem em chave de cache. O que o modelo lê fica em `../skills/` e nos `prompt.md` dos passos: não
confundir. Quem muda o agente, ou o código comum que ele usa (`l2/helpers/needs/`, `l2/helpers/defsInput/`),
atualiza este arquivo no mesmo commit.

## 1. O que recebe e o que escreve

**Recebe** (de `l4/<mod>/` e do pool do planner, no projeto do módulo):
- o L4 do módulo: `module`, `access` (atores e grants), `ontology/*` (entidades, campos, relações,
  transições, capacidades), `journeys/*`, `rules`, `workflows`, `integration`;
- o plano das telas, de um de dois lugares. O código decide pelo que existe no módulo:
  - **com `l4/<mod>/frontend_web.json`**: ele e o `tobe_frontend_web.json`, e nada do `pool/`. O `helpers/defsInput/fromPlan.ts`
    monta em memória o menu, as necessidades, o esforço e o backend (vazio) nas formas do pool. Organismos: um por ato
    `see`, um `form` por entidade que cria ou altera informando algo, um `actions` por entidade com os outros atos (na
    tabela `CRUD`, eles ficam na lista). Gravação: a que o `from` do ato cita, nunca o `effect` do passo;
    grava toda capacidade que não é só de leitura (a mesma regra do plano): `create` e `register.*` criam, `delete`
    apaga, o resto (`link.contact`, `unlink`, o que o catálogo ganhar) altera o registro. Dois ou mais atos `do` da
    tela que gravam o mesmo registro do mesmo jeito (fora transição) são gravações separadas, `Entidade.update+<actionId>`:
    um botão, um comando e uma rota por ato. Essa chave leva só o `actionId`, no lugar dos nomes das conexões. Um ato
    sozinho mantém a chave sem sufixo. `tobe_`:
    `create`, `change`, `remove`; sem tarefa, a página está pronta se os quatro defs dela existem. A página do plano vai no pedido do pages50 e do bff55
    (chave `plan`);
  - com o `frontend_web.json`, o L2 não abre `l4/<mod>/backend.json`. A forma do cadastro sai do L4, por `planRegisters`
    (`registersFromL4`). `does` e `refuses` não entram no pedido do pages50 nem do bff55;
  - **sem ele**: `l4/<mod>/pool/l2/web/menu.json` (páginas, árvore do menu, `meta.journeys`, `meta.records`,
    `meta.processes`), `needs.json`, `backend.json` e `effort.json`;
- numa mudança do L4 planejada no pool, `l4/<mod>/pool/l2/web/l4diff.json`: os campos que o L4 ganhou (só para dizer ao
  modelo por que a página está sendo refeita);
- o catálogo de moléculas do Studio (para escolher o componente de cada organismo).

**Escreve** (em `l2/<mod>/`):

| arquivo | o que é | quem lê depois |
|---|---|---|
| `pipeline/agentDefsL2/input.json`, `inputReport.json` | o retrato da entrada e os problemas (`info`/`review`/`error`) | este agente (passos seguintes) |
| `pipeline/agentDefsL2/page11Needs/<page><Device>.json` | campos e gravações que cada organismo usa (interno) | bff55, finalize80 |
| `web/desktop/page11/<page>.defs.ts`, `web/mobile/page11/<page>.defs.ts` | o rascunho da página: intenção, seções, organismos, moléculas | agentMaterializeL2 |
| `pipeline/agentDefsL2/bff/<page>.json` | o desenho do BFF da página: endpoints, ligações, origem de cada campo | shared60, contracts70 (código) |
| `web/shared/<page>.defs.ts` | o que a página e o BFF combinam (parâmetros de entrada, formulários, recargas) | agentMaterializeL2 |
| `web/contracts/<page>.defs.ts` | o contrato da página com o backend: rotas (cmd/qry), entradas, saídas, JSDoc | **o L1** (agentDefsL1) e o agentMaterializeL2 |
| `pipeline/agentDefsL2/<passo>/` | recibos de cada passo (hashes, custo, respostas) | este agente, para reaproveitar |
| `improve.defs.ts` | o caderno do l2 para o Improve: o que o L4 não diz ou contradiz e o que foi decidido | o agente do Improve |

O contrato é o ponto de troca com o L1: muda só com decisão do Wagner.

**Data de criação.** Depois do cabeçalho `/// <mls …>` o def pode trazer uma linha `// createdAt: <ISO>`. Quem lê a página, o shared e o contrato aceita o arquivo com ou sem ela e segue com o mesmo conteúdo. "Saiu igual" e a conferência com o recibo comparam os dois lados sem essa linha; o recibo guarda o hash do texto sem a data. Pedido ao modelo que leva o arquivo inteiro sai sem ela. Quem gera o def grava `// createdAt:`; a data só muda quando o conteúdo muda, e nada decide por ela.

**Página de Configurações com cadastros** (`registers` na página do `frontend_web.json`): os quatro defs saem por código,
sem modelo (`helpers/d2Register.ts` e `d2RegisterWrite.ts`), da descrição lida dos `registers` que `planRegisters` monta
(`registersFromL4`) e do `frontend_web.json`, por `l2/helpers/registers/`. Não há desenho de BFF nem pergunta.

- O page11 tem uma seção e um organismo `kind: "register"` por cadastro, na ordem da tela; a molécula diz onde se edita
  (`ml-inline-edit-table`, na linha; `ml-record-form-table`, ficha) pela primeira da lista, e `molecules` traz todas as
  que a tela usa (`registerPageMolecules`, de `helpers/registers/pageSource.ts`): o gate das telas não aceita outra.
  O rascunho de necessidades vai vazio.
- O contrato tem uma rota por operação do cadastro (a rota que `planRegisters` monta), com os tipos por campo, `<Entidade>Row`
  e `<Entidade>Refusal`. `rules` da rota e do shared da página de cadastro ficam `[]`. O ator é o do passo do L4; os grants são os dele
  sobre a entidade.
- Acesso fechado por padrão (regra combinada com o L1): conta o grant do ator que cita a entidade, tem `dataScope.mode`
  e não é `aggregateOnly` nem `summaryOnly`. Sem nenhum, ou com algum que não seja `organization` (`public` também não),
  a página falha com `D2_REGISTER_GRANT` e não grava def.
- Cada passo grava o seu def e o seu recibo, como nas outras páginas; o mesmo L4 não grava nada de novo.
- `shared.defs`: a lista é `onLoad`; há um estado por cadastro, com o nome que o programa da tela publica
  (`helpers/registers/stateNames.ts`, a única fonte dos dois).
- A tela mostra mais do que os defs dizem (a pergunta de confirmação, o nome da página): no fluxo completo o plano
  decide. Página com cadastros que a rodada escreve tem o shared e as telas apagados no pages50, tenha o def mudado ou
  não; a que o plano não escreve, ou sem nenhum cadastro que ainda caiba, fica como está. `/pages` e `/rederive` só apagam quando o def muda.
- Ação do modelo (`does`) numa página com cadastros não sai na tela: linha `error` `page:<id>`, `todo: generator`, com
  as ações.
- Referência de dentro de objeto entra em `labels` e na `key` de `options` pelo caminho com ponto (`consent.by`).
- Tarefas: a da página vence (`create` é nova, mesmo com cadastro mudado). Sem tarefa `page:`, qualquer tarefa
  `register:<Entidade>` de um cadastro que a página mostra a refaz (`helpers/defsInput/fromPlan.ts`).
- Campo ou cadastro que não cabe é uma linha `register:<Entidade>` no log; a página sai com os outros. Página sem
  nenhum cadastro que caiba fica sem defs, só com as linhas, e as outras telas seguem.

## O log e o que falha

**Tela que muda e falha volta a ser a de antes** (só no fluxo completo). O input20 guarda em
`pipeline/agentDefsL2/before/<página>.json` os quatro defs e os gerados dela (`helpers/d2Before.ts`), antes de qualquer
escrita e antes de gravar o `input.json`; rodada retomada não regrava. Guarda a tela que muda, a que era pronta e é
refeita, e a que ainda tem arquivo gerado no disco (a reposta que se pede de novo depois do fechamento). O finalize80 repõe o que havia, apaga o que não havia, e a linha diz que a tela
segue como era. Tela sem os quatro defs não passa por isso. Página que mostra cadastro com linha aberta não conta como
pronta. Um entry10 reiniciado depois de terminar não abre a execução. No `why` vão só os códigos; o `todo` é `again` no
limite de tentativas e nos códigos de rodada, `l4` nos do L4 (listas em `helpers/d2Log.ts`) e `generator` no resto.

`l4/<mod>/log_l2.json`, pelas funções de `_102035_/l2/solution/log/store`. O entry10 abre a execução com o `taskId`
(`/force` limpa as linhas do agente); o input20 tira as linhas das páginas que a rodada refaz (só no fluxo completo),
das que saíram do plano e a `module`. O que falha vira linha na hora, uma por item (`page:<id>`,
`register:<Entidade>`), com o título da tela e, no `why`, só o estágio e os códigos. Tela recusada em um estágio não é
pedida nos seguintes. O finalize80 termina concluído com pendências, apaga a pasta e fecha a execução; o input20 não
dá por pronta a página com linha aberta, então pedir de novo a refaz. Só o passo final (finalize80; contracts70 no
`/rederive`) leva texto em `result`, e a primeira linha conta as linhas do log. O agente só para sem L4 ou plano, sem
os passos da rodada ou sem conseguir gravar (linha `module`, quando dá para gravar). `helpers/d2Log.ts`; o que o
materializador pode usar está em `l2/helpers/moduleLogL2.ts`.
O L2 não exige `l4/<mod>/backend.json`. Com página de cadastro no plano, a tela sai sem esse arquivo. `D2_INPUT_BACKEND_MISSING` saiu.

O painel dos módulos (`aura/helpers/modulesDashboardCore.ts`) conta por esse log, e pelo `log_l1.json`: cada linha
`error` ou `abend` é uma pendência da etapa, no lugar das faltas do `moduleGaps` do mesmo `item` (falta sem `item`
some quando há linhas); falta que nenhuma linha nomeia continua contando. `warning` não conta. Com execução aberta a
etapa fica "em andamento", sem número; log ilegível deixa a etapa como formato desconhecido; sem log, como antes.

## 2. Conceitos (o que é, o que não é, quem escreve, quem lê)

- **Capacidade (capability)** — função de acesso aos dados de uma entidade (`create`, `update`,
  `read.byId`, `locate.byColumn`, `sequence.next`, `link.contact`…).
  - **O id vem do catálogo da plataforma** (`mls-102034/l4/ontology/mdm.defs.ts` e `tdm.defs.ts`), e a
    frase ao lado explica a função.
  - **Não é** a lista do que a pessoa faz: quem age vem do `access` (grants) e das jornadas.
  - **Quem escreve:** o NS5, no L4.
  - **Quem lê só o id, por código:** as necessidades (`create`/`register.*`/`update`/`edit.platformFields`),
    `sequence.next` (entrada do formulário), `link.contact` (canal de contato).
  - **Quem lê a frase, por modelo:** pages50 e bff55, no recorte do L4 da página. A frase entra na chave
    desses dois passos: mudar a frase reabre as páginas que tocam a entidade.
- **Grant** — o que um ator pode ver e gravar de uma entidade: `disclosure` (campos), `dataScope` (`own`
  ou todos), `aggregateOnly` (só totais).
  - **Quem escreve:** o NS5. **Quem lê:** código (atores da página, campos visíveis); o modelo recebe os
    atores e os campos já filtrados.
  - O modelo **não escolhe** ator nem permissão.
  - Quem só tem grant `aggregateOnly` na entidade pode ver um total dela (origem `aggregate`), nunca um campo de
    registro (origem `field`).
- **Campo que a pessoa não digita (`filledBy`)** — marca do L4 na folha: `system` ou `platform` (a plataforma
  preenche) e `module` (o fluxo do módulo preenche). As três valem o mesmo aqui: o campo fica fora do formulário e
  da entrada do comando, e pode aparecer como leitura. A marca de um grupo não esconde os filhos.
  - **Quem escreve:** o NS5. **Quem lê:** código (`l2/helpers/defsInput/filledBy.ts`).
- **Jornada e passo** — o que um ator faz, em ordem. `act` com `effect` (create, update, transition,
  delete) vira gravação; `locate`/`inspect` viram leitura; `decide` vira transição; `explain` é só
  intenção para o texto de ajuda e não vira gravação nem leitura.
  - **Quem escreve:** o NS5 ou o New Release. **Quem lê:** código (necessidades) e o modelo do bff55 (ligação
    de cada passo a organismo e endpoint; `continuesIn` quando o passo continua noutra página).
- **Onboarding** — jornada do L4 reconhecida pelo id **e** pela forma: `aboutModule` só com passos `explain`, ou
  `gettingStarted…` na mesma `entity`, com um ou mais `explain` e, no máximo, um `act` `create` no fim. Fica fora dos
  defs: a jornada inteira sai da entrada (`input.json`), mesmo com o `act`, e não gera necessidade. Fora dessa forma,
  é jornada de negócio. **Quem lê:** código (`l2/helpers/onboardingJourneys.ts`).
- **Necessidade (need)** — o que cada página lê e grava, com a origem (`journey:<id>/<passo>`,
  `organism:form`, `process:<id>`) e os atores.
  - **Quem escreve:** código, no input20, recalculado a cada rodada a partir do L4 e do menu (ou do `frontend_web.json`, onde
    ele existe: aí as duas regras de formulário abaixo não se aplicam, só o `from` grava).
  - **Não é** desenho: o modelo não acrescenta nem tira necessidade. Toda gravação da necessidade tem de virar
    comando, e nenhum comando pode ficar fora dela (gates do page11 e do bff55).
  - Uma página grava pelos passos da jornada **e** pelo formulário: com formulário, mantém os registros que o menu
    lhe deu em `meta.records` (tenha ou não jornada), conforme as capacidades.
  - Um cadastro (`writer: crud`) com capacidade de alterar, fora de `meta.records`, que nenhuma página alteraria e que uma jornada cria, ganha o `update` na primeira página com formulário dessa jornada, com origem `organism:form`.
  - Transição com `by` vazio é movida por um processo: nenhuma página a dispara.
- **`rules` na pergunta dos grupos** (pages50, a primeira) — em página com plano, a pergunta leva a chave `rules` uma vez,
  a mesma lista que o desenho já recebe. Sem regra, sem chave. Sem frase nova. `refuses` saiu da pergunta.
- **page11** — o rascunho da página por dispositivo: intenção, seções, organismos e moléculas. **Não** traz
  campo, rota nem regra; isso fica no page11Needs (interno) e no BFF. O modelo recebe a lista das relações que o
  formulário pode escolher (por exemplo, o fornecedor de um produto).
- **Modelo conhecido antes** — cada tela de Configurações do plano, ainda por criar, recebe o modelo de tabelas base
  (`masterDataManagement/baseTablesWorkspace`). O código a reconhece pelas jornadas que cita (`planSettingsActor`), não pelo id: `settings`, um id composto, ou outro. Uma tela comum cujo id começa com `settings` não o recebe. A categoria fica fixa, e as duas chamadas de moléculas levam o texto
  do modelo, a segunda com a descrição de cada molécula. Sem o modelo no `experienceIndex.json`, vale o padrão de hoje. Tela por alterar conserva o modelo com que foi aceita.
- **Desenho do BFF** — por página: endpoints `cmd` (com `writes: "Entidade.operação"`) e `qry`, e as
  ligações (o que alimenta cada organismo, o que um comando recarrega, como uma seleção se resolve, que
  organismo e endpoint servem cada passo de jornada), com a **origem** de cada campo.
  - **Quem escreve:** o modelo, no bff55. **Quem confere:** código (só fatos: cobertura, entrada de cada
    gravação, origem visível aos atores, nada fora do plano).
  - **Entrada do comando:** só o mínimo da gravação. Criar: os obrigatórios do L4 que o formulário daquele botão
    edita. Alterar: `id` e `version`. Transição: o payload dela, mais `id` e `version`. Sistema de fora: as entradas
    da conexão. O que mais o formulário edita tem de ir em algum comando dele: campo que nenhum botão leva é recusado
    (`D2_BFF_FORM_FIELD_UNSENT`).
  - **Quem chama** vem no contexto do `execBff`; a página não o pede como entrada.
  - **O que o pages50 e o bff55 veem além dos campos** (o mesmo recorte do L4): um campo que é objeto da plataforma (`of` em `mdm.types`) leva `shape`
    (as partes, com `required`, `values`, descrição e `collection`; campo que a plataforma preenche fica sem `shape`); a entidade com `link.contact` leva `contactChannel`
    (o que se digita: `contactType`, `value`); o id de `rules` que é regra da plataforma leva o texto em
    `platformRules` da entidade (fora de `rules`: rota não cita). Só no bff55, o ator da página com `personEntity` vai em
    `actorPersons`, e o grant leva `anchorEntity`; essa entidade não entra em `entities`. Tudo isto entra no
    `unitInputHash` dos dois passos: página aprovada antes, que tenha algum deles, é refeita.
  - **Contato em página com plano** (`link.contact`): o ato do comando é o do sufixo da chave ou, sem sufixo, o que
    cria o registro ou o que o grava por `link.contact`. Se o ato cita `link.contact`, a folha que o modelo apontou para
    o grupo de contatos vira `contacts: ContactChannelInput[]`, obrigatória ou opcional como ele escreveu; sem folha, a
    entrada fica como veio. Se não cita, nenhum `contacts` é acrescentado, nem no cadastro, e a folha de texto com essa
    origem (o telefone a encerrar) mantém nome e tipo, sem a origem. Página sem plano: `contacts` opcional em todo criar
    e alterar da entidade.
  - **Código completa o desenho:** uma lista que só traria `id` e campos calculados ganha o campo com que a pessoa
    reconhece o registro (`displayField`), se todos os atores da página o veem.
- **Shared e contrato** — derivados **por código** do desenho aprovado (shared60, contracts70). O contrato diz
  o que a página precisa, **não de onde vem**: origem e meta não chegam a ele; de onde vem é do L1.
  - Num comando de **alterar**, o campo opcional aceita `null`: ausente mantém o valor, `null` esvazia. Criar,
    transição e consulta não têm `null` por isso.
  - **Tirar da lista vira recarga:** o shared não tira linha de um estado. Para cada `updates` de modo `remove` de um
    comando, ele recarrega a consulta sem paginação que repõe o estado (`replace`); sem ela, a consulta de origem do
    estado, mesmo paginada.
- **Âncora `approved`** — o desenho anterior aprovado vai junto ao modelo quando a página reabre. Ele
  mantém nomes e forma; sem a âncora o contrato inteiro mudaria e o L1 teria de mudar.
- **Recibo e reaproveitamento** — cada unidade guarda o hash da entrada (`unitInputHash`), do prompt
  (`promptHash`; numa página com plano, o do bff55 inclui o texto que acompanha o plano; página que o plano ainda vai criar não parte de versão aprovada) e, no pages50, de `../skills/` (`skillHash`) e do template. Mesma entrada: sem chamada de modelo.
  - No bff55 a resposta gravada passa de novo pelo código de hoje: igual, nada é escrito; diferente, o desenho é
    regravado sem modelo; recusada, a página volta ao modelo. É assim que um conserto de código chega a uma página
    pronta, enquanto a entrada for a mesma.
  - Os textos (`description`) do esquema da ferramenta e a razão da regeração não entram nas chaves: mudá-los não
    refaz página.
  - Arquivo alterado fora do recibo (`sourceHash` diferente) é pendência da página no finalize80.

## O que está feito e o que se apaga

- **Quem decide é o arquivo do módulo, nunca o recibo.** Uma tela com os quatro defs (desktop, mobile, shared e
  contrato) conta como feita: um `create` não a refaz. Falta um, ou há um `change`, entra. Uma rodada aberta que a
  tinha na lista continua com ela.
- **`/force` refaz tudo** (só o módulo, sem `/pages` nem `/rederive`): apaga os defs e o que a rodada gravou.
- **Tela que o plano tira (`remove`)** sai inteira no finalize80 `complete` (com ou sem pendências) do fluxo completo, antes de a pasta do agente
  ser limpa: `.defs.ts`, `.ts`, `.test.ts` e `Dts.txt` dela em `web/contracts`, `web/shared` e `web/<aparelho>/pageNN`. `blocked`,
  `/pages` e `/rederive` não apagam; o que não está no disco não é erro; uma falha ao apagar falha o passo, com o
  caminho, e a pasta fica. Uma tela pronta cujo page11 navega para a que sai é refeita (`toUpdate`, motivo
  `the page <id> was removed; drop the navigation to it`, em `why` na página do retrato): o input20 lê os dois page11 dela para saber.
- **Tela que muda conserva os nomes**, também com a pasta do agente já limpa. Só para página que a rodada toma como
  mudança (`toUpdate`); `create` e `/force` não levam nada de antes. No pages50, sem os rascunhos de necessidades, o
  `approved` são os dois page11 do disco, sem `needs`; o `why` da tarefa `change` (ou o da tela retirada) é o primeiro
  motivo, e as gravações de antes saem de `requests` do `web/shared/<p>.defs.ts`. No bff55, sem desenho aprovado, o
  pedido leva `previousContract` (o `web/contracts/<p>.defs.ts` do disco) e a frase que manda manter os nomes; fica
  fora da chave de reuso. Quando o `why` da tela `toUpdate` cita itens do `l4diff.json`, o pages50 põe `changes` e
  `changesHow` ao lado de `reason` na regeração, e o bff55 põe as mesmas chaves ao lado de `previousContract`, fora
  do `unitInput`. Tela nova e `why` sem item não levam as chaves. Sem o def de agora também não há `changes`. O reparo usa a mesma função.
- **Def que muda apaga o `.ts`** gerado dele, antes de o def ser gravado: o page11 apaga a tela daquele aparelho;
  shared ou contrato apagam o shared, o `Dts.txt` e todas as telas da página. Texto igual não apaga nada.
- **Tela refeita sozinha não perde quem a abre** (shared60): quando uma tela pronta, fora da rodada, tem `navigate`
  (não `backTo…`) para ela no page11 desktop, os parâmetros `select:` do `web/shared/<p>.defs.ts` do disco continuam,
  se o organismo deles ainda existe. O que a rodada deriva vence, e um filtro dela com o mesmo nome também. Sem tela
  pronta que a abra, o shared do disco não é lido.
- **Ao terminar inteiro** (fluxo completo, finalize80 `complete`, caderno gravado) o agente apaga a própria pasta
  `pipeline/agentDefsL2/`, e `pipeline/` se ficar vazia. Pasta presente é rodada que não terminou, e a retomada usa
  os recibos. Pendência de página não segura a pasta. `/pages`, relatório `blocked` (faltam os passos da rodada) e caderno que falhou deixam a pasta. O que não der para apagar sai na
  mensagem do passo. `/rederive` sem pasta recusa.
- **O `tobe_frontend_web.json` sai inteiro** no mesmo fecho, depois de registrar as falhas, repor as telas que
  falharam e tirar as que saíram do plano, e antes de limpar a pasta. É a lista do que fazer: terminou, o arquivo
  não fica vazio, some. As notas do plano vão ao caderno uma vez. `/pages` e `/rederive` não mexem nele.
- **Tela que não saiu deixa a tarefa dela** nesse arquivo: a que a corrida já tinha, ou uma nova, com o mesmo `do`
  e o mesmo `why` com que ela entrou (`create` ou `change`; sem `why`, o texto da falha). Entram a tela que falhou
  e a que os cadastros largaram. Tela que saiu com um campo de cadastro que não coube, ou com uma ação de fora,
  conta como feita: a tarefa sai e a linha do log fica. Falha sem tela (só do compilador) não vira tarefa; fica na
  linha `module` do log. `register:` e `menu` não ficam: a tarefa da tela já refaz os cadastros dela.
- **O arquivo fica** quando o caderno não gravou, ou quando apagar a lista falhou. A pasta da corrida fica junto, e
  repetir continua dali.
  Os `warnings` do relatório vão no passo `result` final, depois da linha do resumo.

## 3. Passos

| passo | o que decide | código ou modelo |
|---|---|---|
| entry10 | lê o pedido (`all`, `/pages`, `/rederive`, `/force`) | código |
| input20 | monta o retrato da entrada e recalcula as necessidades; problemas vão ao `inputReport.json` | código |
| pages50 | o page11 de cada página (desktop e mobile) e os rascunhos de necessidades por organismo | **modelo**, com gate e um reparo; página com cadastros: código |
| bff55 | o desenho do BFF de cada página | **modelo**, com gate e um reparo; página com cadastros não passa |
| shared60 | o shared de cada página, transcrito do desenho | código |
| contracts70 | o contrato de cada página, com JSDoc e sem meta | código |
| finalize80 | compila no Studio (page11 nos dois dispositivos, shared e contrato), registra a posse dos arquivos e grava o caderno do Improve | código |

`/pages` para no page11 (`entry10 → input20 → pages50 → finalize80`). `/rederive` refaz só os contratos a
partir do BFF aprovado, sem modelo. `contracts30` e `finalize60` não são passos do fluxo: o primeiro só é usado por
testes, e do segundo o finalize80 usa o código de compilação.

As perguntas do pages50 e do bff55 levam o pedido original (`request`, o `sourcePrompt` do módulo) e pedem `notes`
(o que o L4 não diz ou contradiz sobre o negócio; o desenho que cabe ao agente não é anotação). A pergunta do pages50
leva também os textos das regras que tocam a tela (`rules`, fora da chave da página; sem regra, sem a chave). Nenhum
artefato nem chave vê as `notes`; o pedido de reparo mostra as da tentativa recusada. O finalize80, também com o
relatório `blocked`, lê as respostas aceitas (menu, telas, rotas) e o `fieldOrigins` do recibo e grava o caderno. Cada
chamada aceita grava a sua: a tela e a origem de campo, em toda página aprovada no pages50; as rotas, em toda página de
bff55 aceito, mesmo com shared ou contrato recusado. Chamada recusada não grava nem apaga o que estava. Só regrava a
unidade que mudou. Página fora do menu perde as anotações. Falha do caderno vira `warnings` no `report.json`, nunca
falha da rodada.

## 4. O que ele não faz, e de quem é

- **Não muda o L4** (o What, pelo NS5 e pelo New Release). L4 que não permite implementar é pedido ao dono.
- **Não planeja páginas nem menu** (o agentPlannerL2).
- **Não escreve o código das telas** (o agentMaterializeL2, a partir do page11, do shared e do contrato).
- **Não decide de onde vem o dado** nem implementa rota (o L1, a partir do contrato).
- **Não escolhe ator nem permissão**: vêm do `access` do L4.
- **Não gera texto de ajuda** (o help65, no agentMaterializeL2).
