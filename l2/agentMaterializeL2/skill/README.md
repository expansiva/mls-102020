# agentMaterializeL2 — explicação para quem não leu o código

Documentação para pessoas e para agentes de outras filas. **Nenhum código lê esta pasta**, e ela não entra em
prompt nem em chave. O que o modelo lê fica nos `prompt.md`/`promptRepair.md` dos passos e no recorte do L4
(`helpers/l4/context.ts`). Quem muda o agente, ou o código comum que ele usa (`l2/helpers/defsInput/`), atualiza
este arquivo no mesmo commit.

Desde a d2_393, `helpers/defsInput` lê `l4/<mod>/frontend_web.json` quando o módulo o tem, na entrada do agentDefsL2. O que
este agente usa de lá (`filledBy`) não mudou.

## 1. O que recebe e o que escreve

**Recebe**, por página aceita:
- o contrato `l2/<mod>/web/contracts/<page>.defs.ts` (compromisso: rotas, tipos, regras, acesso; o JSDoc é
  intenção), do agentDefsL2;
- o shared `l2/<mod>/web/shared/<page>.defs.ts` (compromisso: estados, pedidos, parâmetros), do agentDefsL2;
- o page11 `l2/<mod>/web/<desktop|mobile>/page11/<page>.defs.ts` (intenção, organismos, moléculas,
  template), do agentDefsL2;
- o módulo é aceito sem a pasta `l2/<mod>/pipeline/agentDefsL2/` (o agentDefsL2 a apaga quando termina); só um
  `pipeline.json` dele que não esteja `complete` barra a entrada;
- o L4 do módulo como contexto, recortado por página (títulos, textos de regra, passos de jornada, atores);
- menu, papéis e explicação das telas: do `l4/<mod>/frontend_web.json` quando o módulo o tem (ordem de `pages`, `label`,
  `icon`, `actors`, `explain`); sem ele, do `menu.json` do planner, sem explicação de tela. Os sistemas de fora de
  cada tela saem das ações `see` do plano; sem plano, do `pool/l2/web/backend.json`;
- as jornadas com passo `explain` (para a ajuda).

O contrato e o shared podem trazer `// createdAt: <ISO>` depois do cabeçalho. O pedido ao modelo, inclusive o de reparo, manda os dois sem essa linha. O hash da entrada no input20 fica sobre o arquivo como está no disco. Quem gera o def grava `// createdAt:`; a data só muda quando o conteúdo muda, e nada decide por ela.

**Escreve:**

| arquivo | o que é | quem lê depois |
|---|---|---|
| `l2/<mod>/web/shared/<page>.ts` e `<page>Dts.txt` | a classe shared da página (estado, chamadas ao BFF) e a declaração dela | as páginas; o Studio compila |
| `l2/<mod>/web/<device>/page11/<page>.ts` | a tela, por dispositivo (Tailwind, sem `.less`) | o runtime (shell) |
| `l2/<mod>/web/help.json` | o texto de ajuda por página, nas línguas do módulo | finalize70 |
| `l2/<mod>/web/<device>/page11/about.ts` | a página "Sobre", só com `aboutModule` no L4 (finalize70, sem modelo) | o runtime (shell) |
| recibos em `l2/<mod>/pipeline/agentMaterializeL2/` (somem no fim da rodada) | o que cada unidade gerou, achados, custo | este agente |
| `l5/config.json` (só a parte do frontend do módulo) | navegação, entradas, `frontend.pages` (com `help`), línguas | o runtime (shell e servidor) |

**A pasta da rodada** (`l2/<mod>/pipeline/agentMaterializeL2/`) — quem decide é o arquivo do módulo, nunca o recibo.
A pasta é apagada, só a deste agente, **no fim da rodada, completa ou não** (d2_405):
- no finalize70, que roda sempre que o módulo tem página, aceita ou recusada (a unidade que não saiu também encerra a
  cadeia dela);
- no input20, só quando ele falha (módulo sem def de tela, ou um `--page` que não existe).

Pasta presente é rodada que **caiu** (erro de programa ou tarefa interrompida); o pedido seguinte continua pelos
arquivos. Reiniciar o passo que falhou depois do fim não grava nada: ele diz para pedir de novo.

**Faltou algo do que foi pedido: o finalize70 termina `completed`, com pendências.** Conta: página ou variante
recusada na entrada; shared, tela ou variante aceita que não saiu (`l2/helpers/moduleGaps.ts`; cada falta traz o `item`,
`page:<pageId>` ou `page:about`). Página do `frontend_web.json` sem def nenhum está nas faltas do `moduleGaps`, mas **não**
conta aqui: quem a conta é o `agentDefsL2`. Contam também help65; nav67; a página
"Sobre" (`M4_ABOUT_*`). A primeira linha, em até 100 caracteres, diz o que ficou pendente; depois vêm o que saiu, cada
pendência com o motivo e o comando para repetir, sem `--force` (refaz só o que falta). Página recusada na entrada não se
resolve repetindo: o conserto é no def. Com todas recusadas, a tarefa segue sem chamar o modelo para tela e o
finalize70 fecha igual. Com `--page`, `--device` ou `--genome`, o que falta fora do escopo sai numa linha à parte.

**Só o finalize70 tem texto em `result`** (o cartão da tarefa terminada mostra a primeira linha do primeiro resultado):
o mesmo texto do status, com o que só a pasta guardava (avisos do input20, `findings` do shared40, achados do review55).
Os outros passos emitem `result` vazio, que só solta o passo seguinte.

**O log do módulo** (`l4/<mod>/log_l2.json`, l2_d2_410; `helpers/m4Log.ts`). O input20 abre a rodada só com a entrada
aceita e o agentDefsL2 terminado (antes disso o log diria que um agente trabalhando caiu), e tira as linhas do que vai
refazer e as de página que saiu do plano. Com os defs em curso, o finalize70 também não tira nada do menu. Cada falha grava a linha na hora; o finalize70 regrava com a mesma lista do
cartão e fecha. Uma linha por item: `page:<id>` (diz os dois aparelhos, e é regravada inteira, uma de cada vez), `help`,
`navigation` e `page:about`. O `N` do cartão é o das linhas `error` da rodada. Aviso (`warning`, não conta):
`M4_REGISTER_STUDIO_EDITS` (fica enquanto nada da página é escrito de novo) e explicação do L4 sem tela
(`M4_HELP_STEPS_WITHOUT_PAGE`). No `why` só entram códigos. Passo que termina `failed` depois da abertura grava a linha
`module` e fecha a rodada. Queda do programa deixa a rodada em `running`.

**Página com linha `page:` aberta do agentDefsL2** não é pedida ao modelo nem ganha linha nossa: o cartão diz que ela
espera as definições, também quando a tela está no disco (e com `--force`). A página de cadastro, escrita por código, é escrita assim mesmo.

**Menu:** página do módulo registrada no `l5` sem o `.ts` de computador sai do menu, da rota e das entradas, e o ator
ganha outra entrada; só o finalize70 faz isso (nav67 e o agente de línguas compõem no meio do trabalho e não tiram).
Gerada a tela, ela volta como página nova, no fim do menu. Tela refeita na própria rodada não perde o lugar nem o
ajuste feito à mão. Se falta só a de celular, a página fica: o aplicativo abre a de computador.

Sem a pasta, "materializado" é haver `.ts` de tela. Pôr ou tirar uma língua (agente de línguas) recompõe o menu e o
`l5` mesmo assim: o retrato que o input20 faria é montado na hora, sem gravar, e a pasta não fica.

## 2. Conceitos (o que é, o que não é, quem escreve, quem lê)

- **Compromisso × intenção** — contrato e shared são **compromisso**: o código gerado não pode mudar rota,
  tipo nem estado. O JSDoc, as descrições, o page11 e o L4 são **intenção**: guiam o modelo. Uma falta no shared
  é completada no mínimo e vira achado no recibo; nada é calculado no navegador.
- **Recorte do L4** — por página: as regras das rotas, os atores, as jornadas citadas no shared e as entidades
  que a página grava ou mostra. **Não inclui** capacidades nem grants: o materializador não decide acesso.
  Passos `explain` ficam fora (servem só à ajuda). O campo que a pessoa não digita (`filledBy`: `system`, `platform`
  ou `module`) vai com a nota de quem o preenche, para nunca virar campo de formulário.
- **Esvaziar um campo ao alterar** — num comando de alterar, a tela manda `null` só no campo opcional que tinha valor
  e que a pessoa limpou; o que ela não mexeu não vira `null`.
- **Unidade e reaproveitamento** — as unidades são o shared e cada página por dispositivo (e a variante de
  UX, `page21`…). **Quem decide é o arquivo, nunca o recibo.** Não existe o `.ts` (no shared, o `.ts` ou o
  `Dts.txt`): gera. Existe: fica (`reused`), sem modelo, sem compilar e sem conferir, mesmo que alguém o tenha editado.
  - Quem pede trabalho novo é o DefsL2: def que muda apaga o `.ts` correspondente. O recibo é só registro.
  - Arquivo que não compila é apagado, então a próxima execução o gera.
  - Mudança de prompt, template, molécula ou L4 não refaz nada; `--force` apaga os gerados do escopo e refaz.
  - Cada unidade tem até quatro tentativas (a primeira e três reparos).
- **Cor** — só pelos tokens do design system do projeto, e a cor reserva (a que vale se o token faltar) **não supõe
  tema claro nem escuro**: `transparent` no fundo, `currentColor` no texto e na borda. O claro e o escuro moram nos
  tokens; a tela não usa `dark:`, cor fixa nem `.less`. O prompt do pages50 pede, e o gate dele recusa o que fugir
  (`M4_PAGE_TOKEN`, `M4_PAGE_STYLE`).
- **Onboarding** — jornada do L4 reconhecida pelo id **e** pela forma: `aboutModule` só com passos `explain`, ou
  `gettingStarted…` na mesma `entity`, com um ou mais `explain` e, no máximo, um `act` `create` no fim. O planner e o
  DefsL2 a tiram do planejamento e dos defs (`l2/helpers/onboardingJourneys.ts`): não há tela nem rota vinda dela.
  Fora dessa forma, é jornada de negócio.
- **Texto de ajuda (help65)** — cada passo `explain` do L4 é a intenção de uma explicação. O código liga o
  passo a uma página. No onboarding: os de `aboutModule` vão para a entrada `about` do `help.json`; os de
  `gettingStarted…` vão juntos, na ordem, para a primeira destas que o ator vê: a página de `meta.records` da
  entidade; a de uma jornada de negócio que a cria (`act` `create`); a da regra de jornada só de explicação.
  Entre si, as jornadas de onboarding seguem a ordem do `journeys/index.defs.ts`.
  Nas outras jornadas: numa jornada com outros passos, à primeira página da jornada no menu; numa jornada só
  de explicação, à página do mesmo ator que tem mais jornadas sobre a mesma entidade. Sem página:
  `HELP_STEP_NO_PAGE`, sem texto e sem falhar a rodada. Na `userLanguage`, o título e o texto do passo de onboarding
  são o `title` e a `description` do L4, copiados por código; o teto de tamanho não vale para esses passos, nem nas traduções; o modelo só os traduz (pedido
  humano, e o que ele devolver na `userLanguage` é descartado). Com uma língua e só onboarding não há chamada.
  A resposta do modelo é lida por página + `stepId`. Uma chamada do modelo escreve os textos. Não há chamada se os
  dados são os mesmos, ou se só mudaram as línguas e o `help.json` já tem todas; quando há, ela reescreve também a
  língua já aprovada.
  Sem recibo (a pasta foi apagada), o `help.json` é reaproveitado quando cada tela do plano tem nele os mesmos passos,
  nem menos nem mais, em todas as línguas, e, nos passos copiados do L4 (apresentação e explicação de tela), o texto na `userLanguage` é o de hoje. Os passos de
  jornada de negócio não se comparam: mudar no L4 a intenção de um deles não refaz o texto; o remédio é apagar o
  `web/help.json`, como se apaga um `.ts`.
- **Explicação da tela na ajuda** — só com `frontend_web.json`: cada página com `explain` ganha, no começo da lista do
  `help.json`, o passo `page` (título `explain.short`, texto `explain.more`), texto final como o do onboarding:
  copiado por código na língua do módulo; o modelo só traduz.
- **Página "Sobre"** — com `aboutModule` no L4, o finalize70 escreve `about.ts` (desktop e mobile) a partir da
  entrada `about` do `help.json`: o título e, por passo, subtítulo e texto, nas línguas que ela tem completas. Não há
  shared, defs, rota própria nem marcadores `collab_i18n`: o agente de idiomas não a traduz; quando ele muda o
  `help.json`, roda o finalize70, que a refaz. No `l5` ela é o primeiro item do menu e a última de
  `frontend.pages` (`/<módulo>` abre a primeira de `frontend.pages`: o "Sobre" não abre sozinho, o usuário clica
  nele), com o `business.title` de `aboutModule`, `actors: []` (todos veem), sem `help`, sem ser entrada de
  ninguém e marcada `onboarding: "about"` (o planner a ignora). Sem `aboutModule`, o item e a página saem do `l5`. Com `aboutModule` e sem o texto, o que já
  estava fica e o relatório diz `M4_ABOUT_TEXT_MISSING`. Se o módulo já tem uma página `about`, o passo para
  (`M4_ABOUT_PAGE_CONFLICT`), sem sobrescrever. Um `about.ts` que não compila tem a gravação desfeita
  (`M4_ABOUT_COMPILE`), e a execução seguinte tenta de novo; sem `about.ts` de computador no disco, o item e a
  página não vão para o `l5` (o já registrado só sai no fim da rodada).
- **Tradução da navegação (nav67)** — rótulos e títulos nas línguas que faltam; o texto da língua do usuário é
  copiado por código. Sem língua faltando, não chama o modelo.
- **Prova** — compilação no Studio. O agente roda no navegador (o collabmsg simula); CLI node não prova.

## 3. Passos

| passo | o que decide | código ou modelo |
|---|---|---|
| entry10 | lê o pedido (`--page`, `--device`, `--genome`, `--force`, `--review`) e abre o pipeline | código |
| input20 | descobre as páginas, confere os quatro defs de cada uma, recorta o L4, grava `input.json`; se recusa tudo, apaga a pasta e falha | código |
| shared40 | o shared de cada página, e encadeia as páginas dela; o prompt leva o guia de formulário e o template da página | **modelo** por página, com gate e compilação |
| pages50 | a tela desktop e mobile de cada página; no pedido, cada comando de formulário leva os campos do contrato e a frase "Entrada" do comentário da rota (partes de um tipo e valores aceitos) | **modelo** por página e dispositivo, com gate e compilação |
| review55 | (só com `--review`) revisão de cada tela contra o template; só relatório | modelo |
| help65 | o texto de ajuda dos passos `explain` | código liga; **modelo** escreve (uma chamada, um reparo) |
| nav67 | a tradução da navegação | **modelo** só se falta língua |
| tests60 | casos de teste das páginas (no `flow.json` como `planned`: ainda não existe) | — |
| finalize70 | fecha a rodada: registra no `l5/config.json` o que saiu, tira o que ficou sem tela, apaga a pasta e falha dizendo o que faltou | código |

### Tela de cadastro (página com `registers` no `frontend_web.json`)

Sai por código (`helpers/registerPage.ts`, l2_d2_409 s6), a partir dos `registers` do L4 (`registersFromL4`) e do `frontend_web.json`: o shared e
as telas de computador e de celular, sem modelo, sem gate e sem review55; compilação no Studio, recibos, `l5`, ajuda,
menu e línguas como nas outras. Um só trabalhador escreve as duas telas. Falha de compilação fecha a unidade, sem reparo.

- **Escolha:** campo com `values` é escolha, seja qual for o tipo (número vai como número). Valor gravado que saiu da
  lista aparece como veio e volta como veio se a pessoa não mexer.
- **`default: "now"`** (data, ou data e hora): o momento em que o "Incluir" abre; ao corrigir não preenche.
- **Objeto opcional ao incluir:** o que a pessoa não mexeu (igual ao rascunho de abertura) vai `null`, mesmo com data ou
  outro padrão preenchido, e não segura o Salvar.
- **País** (campo que termina em `details.identification.countryCode`; só visto, mostra o nome, sem a lista nem combobox; a preencher): `ml-combobox` com os códigos ISO de
  duas letras, nome pelo `Intl.DisplayNames` na língua da pessoa, em ordem alfabética; grava o código. Os códigos vão no
  arquivo só quando a tela tem o campo; não entram em `values`, contrato nem catálogo.
- **Inativo na organização** (`details.identification.status` em `readOnly`, `organizationStatus` na descrição): não vira
  coluna nem linha; valor diferente de `Active` mostra `inactiveInOrganization` (de `planRegisterTexts`, copiada no
  catálogo) em cima da tabela depois de salvar, e dentro da ficha ao abrir (na linha, em cima da tabela).
- **Salvar ao corrigir:** obrigatório que já veio vazio, ou objeto em que a pessoa não mexeu, não desliga o botão.
- **Objeto vazio no salvar:** ao incluir vai `null` no objeto; ao corrigir nunca: vai `null` em cada chave que a tela
  conhece, também no objeto de dentro, para o servidor manter a chave que o grant esconde; objeto opcional em que a pessoa não mexeu vai como veio; num
  objeto opcional que ela esvaziou e que deixa vazio um obrigatório
  que não é sim ou não, vai `null` em todas as chaves; fora disso, o "não" de um sim ou não vai `false` se o registro
  da lista já tinha valor ali (`corrected`, em
  `helpers/registers/sharedTemplate.ts`).
- **Língua:** se o módulo tem língua além da do L4 (ou a do L4 não tem as frases fixas), há uma chamada por página, que
  traduz o catálogo pronto (até quatro tentativas). Língua posta depois é do agente de línguas.
- **Reaproveitamento:** como em toda página, arquivo no disco está pronto; o materializador não lê hash, data nem
  recibo. No fluxo completo, o agentDefsL2 apaga o shared e as duas telas de toda página com cadastros que o plano manda
  escrever (cadastro, texto ou página que muda vira tarefa `register:` ou `page:`); edição feita no arquivo se perde nesse caso, e a que está no histórico do page11 vira o achado
  `M4_REGISTER_STUDIO_EDITS` (warning). Mudança só no programa ou no design system não refaz: `--force`.
- **Moléculas:** a cópia do projeto vale ("Personalizar"), depois as das dependências e a biblioteca, como nas outras
  telas (`m4MoleculeResolver`).
- Design system sem o token `border-default`: a borda sai na cor do texto a 25% (`border-current/25`), clara ou escura
  conforme o tema; o mesmo vale quando o token não tem valor.
- **Obrigatórios:** o rótulo do campo e o título do grupo levam " *" (na edição em linha, o cabeçalho da coluna). Sim ou
  não fica sem, porque nasce com valor. Data, data e hora e escolha recebem a marca da própria molécula. O catálogo de
  textos não muda.
- **Prova sem modelo** (l2_d2_409 s7, `helpers/registerEndToEnd.test.ts`): do plano até as telas pelos passos dos dois
  agentes. `REGISTER_SCREENS_DIR` grava as telas geradas; `REGISTER_PLAN_DIR` soma as telas de Configurações de um plano
  gravado; `REGISTER_DESIGN_SYSTEM=<designSystem.ts>` dá ao projeto do teste esse design system.
- O menu do plano diz em `meta.records` qual página mantém cada registro; a ajuda de "Primeiros passos" acha a tela por
  ele.

## 4. O que ele não faz, e de quem é

- **Não muda contrato, shared nem page11** (o agentDefsL2). Defeito neles se corrige lá, não na tela.
- **Não muda o L4** (o What) nem o plano de telas (o agentPlannerL2).
- **Não implementa rota nem dado** (o L1).
- **Não decide acesso**: as telas respeitam o que o contrato diz.
- **Não publica**: o `l5/config.json` local é a entrada do publish, que é de outra fila.
