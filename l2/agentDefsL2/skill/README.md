# agentDefsL2 — explicação para quem não leu o código

Documentação para pessoas e para agentes de outras filas. **Nenhum código lê esta pasta**, e ela não entra em
prompt nem em chave de cache. O que o modelo lê fica em `../skills/` e nos `prompt.md` dos passos: não
confundir. Quem muda o agente atualiza este arquivo no mesmo commit.

## 1. O que recebe e o que escreve

**Recebe** (de `l4/<mod>/` e do pool do planner, no projeto do módulo):
- o L4 do módulo: `module`, `access` (atores e grants), `ontology/*` (entidades, campos, relações,
  transições, capacidades), `journeys/*`, `rules`, `workflows`, `integration`;
- o plano do PlannerL2: `l4/<mod>/pool/l2/web/menu.json` (páginas, árvore do menu, `meta.journeys`,
  `meta.records`, `meta.processes`);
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

O contrato é o ponto de troca com o L1: muda só com decisão do Wagner.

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
- **Jornada e passo** — o que um ator faz, em ordem. `act` com `effect` (create, update, transition,
  delete) vira gravação; `locate`/`inspect` viram leitura; `decide` vira transição; `explain` é só
  intenção para o texto de ajuda e não vira gravação nem leitura.
  - **Quem escreve:** o NS5 ou o New Release. **Quem lê:** código (necessidades) e o modelo do bff55 (ligação
    de cada passo a organismo e endpoint; `continuesIn` quando o passo continua noutra página).
- **Necessidade (need)** — o que cada página lê e grava, com a origem (`journey:<id>/<passo>`,
  `organism:form`, `process:<id>`) e os atores.
  - **Quem escreve:** código, no input20, recalculado a cada rodada a partir do L4 e do menu.
  - **Não é** desenho: o modelo não acrescenta nem tira necessidade. Toda gravação da necessidade tem de virar
    comando, e nenhum comando pode ficar fora dela (gates do page11 e do bff55).
  - Uma página **com jornada** grava pelo que a jornada diz. Uma página **só de cadastro** (`meta.records`,
    sem jornada) grava pelo formulário, conforme as capacidades.
- **page11** — o rascunho da página por dispositivo: intenção, seções, organismos e moléculas. **Não** traz
  campo, rota nem regra; isso fica no page11Needs (interno) e no BFF.
- **Desenho do BFF** — por página: endpoints `cmd` (com `writes: "Entidade.operação"`) e `qry`, e as
  ligações (o que alimenta cada organismo, o que um comando recarrega, como uma seleção se resolve, que
  organismo e endpoint servem cada passo de jornada), com a **origem** de cada campo.
  - **Quem escreve:** o modelo, no bff55. **Quem confere:** código (só fatos: cobertura, entrada de cada
    gravação, origem visível aos atores, nada fora do plano).
- **Shared e contrato** — derivados **por código** do desenho aprovado (shared60, contracts70). O contrato diz
  o que a página precisa, **não de onde vem**: origem e meta não chegam a ele; de onde vem é do L1.
- **Âncora `approved`** — o desenho anterior aprovado vai junto ao modelo quando a página reabre. Ele
  mantém nomes e forma; sem a âncora o contrato inteiro mudaria e o L1 teria de mudar.
- **Recibo e reaproveitamento** — cada unidade guarda o hash da entrada (`unitInputHash`), do prompt
  (`promptHash`) e, no pages50, da skill (`skillHash`). Mesma entrada: sem chamada de modelo e sem
  escrita. Arquivo alterado fora do recibo (`sourceHash` diferente) bloqueia o finalize80.

## 3. Passos

| passo | o que decide | código ou modelo |
|---|---|---|
| entry10 | lê o pedido (`all`, `/pages`, `/rederive`) | código |
| input20 | monta o retrato da entrada e recalcula as necessidades; problemas vão ao `inputReport.json` | código |
| pages50 | o page11 de cada página (desktop e mobile) e os rascunhos de necessidades por organismo | **modelo**, com gate e um reparo |
| bff55 | o desenho do BFF de cada página | **modelo**, com gate e um reparo |
| shared60 | o shared de cada página, transcrito do desenho | código |
| contracts70 | o contrato de cada página, com JSDoc e sem meta | código |
| finalize80 | compila no Studio (page11 nos dois dispositivos, shared e contrato) e registra a posse dos arquivos | código |

`/pages` para no page11 (`entry10 → input20 → pages50 → finalize80`). `/rederive` refaz só os contratos a
partir do BFF aprovado, sem modelo. `contracts30` e `finalize60` estão congelados para testes antigos e não
rodam.

## 4. O que ele não faz, e de quem é

- **Não muda o L4** (o What, pelo NS5 e pelo New Release). L4 que não permite implementar é pedido ao dono.
- **Não planeja páginas nem menu** (o agentPlannerL2).
- **Não escreve o código das telas** (o agentMaterializeL2, a partir do page11, do shared e do contrato).
- **Não decide de onde vem o dado** nem implementa rota (o L1, a partir do contrato).
- **Não escolhe ator nem permissão**: vêm do `access` do L4.
- **Não gera texto de ajuda** (o help65, no agentMaterializeL2).
