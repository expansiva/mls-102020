# agentEffortL2: análise inicial (30/12/2026)

Leia isto antes de mexer no cálculo. O uso do agente está em `../skill/README.md`; os exemplos, em `exemplos.md`.

## Retomar por aqui
- **O que o agente responde:** numa alteração do módulo, que telas alterar, criar e apagar, e por qual mudança. Só roda na alteração; módulo novo não passa por ele.
- **Hoje ele responde "tudo".** Todas as telas saem como `change`. O circuito em volta (plano, lista, tarefas, defs, código) é definitivo.
- **O que falta:** a lista certa. Muda só a função que monta a lista, dentro deste agente. Nem a forma da resposta nem o circuito mudam.
- **O que "tudo" custa:** perto de US$ 0,70 por tela feita pela LLM (0,43 de defs e 0,28 de código; medido na criação de quatro módulos, de 24 a 29/12), e o que estava certo é escrito de novo. Só os defs de uma alteração, medidos uma vez: US$ 0,27 por tela.
- **Primeiro passo de quem retomar:** a bancada dos 16 casos (abaixo), com a lista esperada escrita antes. Sem ela não se sabe se o cálculo melhorou.

## Como saber o que mudou
O L4 novo é comparado com o de antes por código, e o resultado é o `l4diff.json` da versão: uma linha por item, com o texto antigo e o novo.

| Campo | O que é |
|---|---|
| `changeId` | `rule:<id>`, `field:<Entidade>.<campo>`, `entity:<Entidade>`, `journey:<id>`, `step:<jornada>/<passo>`, `grant:<id>`… |
| `kind` | 14 tipos: `entity`, `field`, `transition`, `rule`, `grant`, `process`, `task`, `inbound`, `outbound`, `connection`, `plugin`, `externalSystem`, `journey`, `step`. E `artifact`, para arquivo sem leitura própria |
| `op` | `added`, `changed`, `removed` |
| `before`, `after` | o item inteiro, antes e agora |

As partes do L4 que uma alteração muda são seis: `ontology`, `rules`, `journeys`, `access`, `workflows` e `integration`. `frontend_web.json` e `backend.json` são resultado do plano, e não entrada da pessoa.

**A outra entrada é o plano das telas,** `frontend_web.json`, já revisado para a versão. Tela que entrou ou saiu do plano já vem marcada no `tobe_frontend_web.json`.

## Da mudança à tela: o que o código acha sozinho
| Parte que mudou | Onde olhar | Medido |
|---|---|---|
| tabela e campo | no plano: `shows` (tabela e campos), `from`, `informs.field`, `order`, `registers` | 14 de 14 tabelas de quatro módulos chegam às telas |
| regra | no contrato e na parte comum da tela, que citam o id da regra (os dois desenhos repetem o texto, mas não o id); regra de cadastro, pela tabela dona | locação: 18 de 20 pelos defs; as outras 2, pela tabela |
| jornada e passo | no plano: `steps` de cada ação | locação: 8 de 11 jornadas. As outras 3: duas de Configurações, que se acham por `registers`, e a do Sobre, que não tem tela |
| acesso | `actors` da tela, com as tabelas da permissão | |
| processo e integração | `from` da ação; evento publicado é só do servidor | |

## Onde o código não basta
1. **Campo calculado a partir de outra tabela.** Na locação, a situação do equipamento ("locado") sai do contrato. Mudou a tabela de contrato: pelo plano, vão só as duas telas que a mostram, e o painel de equipamentos, que mostra a situação, fica de fora. O L4 diz essa dependência só em texto.
2. **O que é novo.** Regra, campo ou jornada nova ainda não aparece em tela nenhuma. Medido na locação: tabela nova não muda o pedido de tela nenhuma, só o do plano. Já o passo novo numa jornada que existe marca a tela dela.
3. **Tela marcada que não precisa mudar.** Pela tabela, a regra "equipamento locado" leva a 4 telas; só 2 a citam.
4. **Texto que repete uma regra sem citá-la.** A descrição do módulo, no L4, ficou velha numa alteração real, e nada avisou. A ajuda escrita pela LLM tem o mesmo risco: o materializador só confere se os passos são os mesmos, e não o texto (lido no código).
5. **Tela que aponta para uma que saiu.** Hoje os defs a refazem sozinhos (`helpers/defsInput/gate.ts`). No cálculo certo, ela entra na lista.

## São três perguntas, e não uma
1. **Esta tela precisa mudar?** Sim ou não, por artefato. Testada com o Sonnet, uma mudança por vez, e acertou tudo.
2. **O que é novo entra em que tela, ou pede uma tela?** Escolha entre as telas de hoje, "tela nova" e "nenhuma". Não testada.
3. **O que saiu leva junto o quê?** Boa parte é código.

## Com que modelo perguntar
- **`decision`:** escolhe uma opção e não escreve; não inventa, mas pode escolher errado. Na escolha de componentes, teve 7 faltas contra 0,7 do modelo de texto, e 26 sobras contra 8,7, a um sexto do preço. Aceita até 300 perguntas por pedido, com 2 a 20 opções. **Por dentro ele divide em grupos de 10 perguntas e repete o texto inteiro em cada grupo.**
- **Uma chamada por tela, em paralelo,** com todas as mudanças juntas. Nunca uma chamada por mudança. As telas são independentes, e assim o texto de cada uma vai uma vez só.
- **Na dúvida, "sim".** Um "não" errado deixa a tela velha, sem aviso. Um "sim" a mais custa dinheiro e risco: **hoje a tela marcada é refeita inteira** (US$ 0,27 a 0,43 só de defs), e pode mudar o que ninguém pediu. Se a LLM passar a responder só o que muda, cai para perto de US$ 0,07 por pedido, e são dois ou três pedidos por tela.
- **A `confidence` do `decision` não é a probabilidade da opção escolhida.** Para um corte de "na dúvida", usar `probabilities`, quando vier.
- **O código filtra antes:** tela que não usa nada do que mudou nem gera pergunta.
- **Teste com o Sonnet no papel do `decision`** (`claude-sonnet-5-6`, uma chamada com todos os artefatos): regra que mudou, 7 de 7; campo novo, 3 de 3; regra que sai, 4 de 4; a mesma regra com 20 artefatos, 20 de 20; com 40 artefatos de 10 telas, 40 de 40. Três vezes cada. **Uma mudança por caso; o `decision` mesmo não foi testado.**

## O que já se tentou, e por que saiu
- **Listas de alcance escritas à mão** ("mudou regra, marca quem cita; título não marca; permissão marca o ator"). Medido em quatro módulos, mudando um texto por vez: 520 de 1.202 não marcavam nada, nem tela nem servidor, e 160 deles estavam copiados em arquivo gerado (alguns podem coincidir por acaso). Cada esquecimento virava mais uma exceção.
- **Só entidades e regras do pedido da tela:** deixa de fora 543 de 2.248 ligações, quase todas de jornada e de permissão.
- **No git, para reaproveitar.** O código saiu, e se lê assim, no repositório de cada linha:

| Repositório | O que fazia | Como ler |
|---|---|---|
| `mls-102020` | que regras o contrato de cada tela cita | `git show 1b49905b:l2/helpers/contractRules.ts` |
| `mls-102020` | a LLM diz em que ações uma regra nova vale (`newRules`) | `git show d73ac0fd` |
| `mls-102035` | da mudança do L4 às telas, ações e tabelas que ela alcança: `planPageCites` diz o que a tela cita, e `planTouchedBy`, que mudanças a tocam | `git show fd0c977b^:l2/solution/plan/touched.ts` |
| `mls-102035` | quem chamava isso para cada tela (`reachedItems`) | `git show 44173883^:l2/agentPlannerL4/steps/l4files/finish.ts` |
| `mls-102035` | compara dois planos item a item, telas e servidor (`markFrontend`, `markBackend`) | `git show fd30fecb^:l2/solution/plan/marks.ts` |

  O `touched.ts` é a lista à mão da primeira linha desta seção: serve de ponto de partida, com os furos medidos ali.

## O caminho que parece melhor
1. **Código:** montar o pedido de cada tela com o L4 de antes e com o de agora, e comparar. Igual, fora da lista. Sai do pedido, só para comparar: o menu das outras telas, os catálogos do gerador e o pedido original. Entra o obrigatório de um grupo de campos, que não vai no pedido e muda o contrato (11 casos). Uma mudança marca em média 33% das telas; 13 mudanças juntas, na locação, marcam a soma das 13 uma a uma, e aí entram as 3 telas da LLM.
2. **Pergunta 1,** só às telas que sobraram.
3. **Pergunta 2,** para cada item `added` que nenhuma tela usa.
4. **Código:** o que saiu, e quem apontava para lá.
5. **A lista do que muda aqui vai ao `agentEffortL1`:** contrato que muda precisa chegar ao servidor. A ação que muda já se sabe aqui; a forma da rota só nasce depois, no `agentDefsL2`.

Refazer a tela sem estragar o resto é outro problema, do `agentDefsL2`. Num ensaio de 9 envios, a LLM respondeu só os trechos a trocar, e nada mudou a mais. Errou uma vez o lugar de um campo novo; com o caminho do campo na resposta, o código acerta o nome.

## A bancada: 16 casos
Cada caso tem o módulo, a mudança no L4 e a lista esperada, escrita antes. Muda-se o L4, e não o `l4diff.json`: a comparação sai sozinha, e a LLM lê o L4 inteiro. Compara-se `item` e `do`, nunca o texto.

| # | Mudança | O que testa | Esperado |
|---|---|---|---|
| 1 | texto de regra | quem repete a regra | alterar (testado) |
| 2 | regra que sai | idem | alterar (testado) |
| 3 | campo novo | quem pede e quem mostra | alterar (testado só com "sim") |
| 4 | título de campo ou de valor de lista | a tela mostra o nome | alterar |
| 5 | campo que sai | todas que mostram, pedem ou ordenam | alterar |
| 6 | opcional que vira obrigatório; tipo; valor novo na lista | contrato e formulário | alterar |
| 7 | regra nova | nenhuma tela a cita | alterar |
| 8 | base de um campo calculado, noutra tabela | o furo 1 | alterar |
| 9 | ator perde ou ganha uma ação | acesso | alterar ou apagar |
| 10 | passo novo numa jornada | ação nova em tela de hoje | alterar |
| 11 | jornada nova | tela nova | criar |
| 12 | jornada que sai | a tela, e os links para ela | apagar e alterar |
| 13 | tabela nova | cadastro em Configurações, ou nada | criar ou nada |
| 14 | tabela que sai | quem a usa | alterar e apagar |
| 15 | evento publicado, texto interno | não toca tela | nada |
| 16 | 10 regras, 1 tabela e 2 jornadas juntas | tudo ao mesmo tempo | mistura |

Além das telas, entram na conta o menu, a ajuda, o Sobre e as Configurações, que são feitas por código.

## Decisões que valem
- **Um módulo pode vir a ter mais de um frontend** (o web de hoje e um nativo, por exemplo), cada um com as suas telas, o seu planejador e o seu esforço. Este agente responde só pelo frontend web. Não prenda a lista à ideia de um frontend só.
- O que refazer no frontend se decide deste lado; no backend, no `agentEffortL1`. Um não importa do outro.
- Os agentes de defs só obedecem a lista.
- O pedido e a conversa entre os dois lados continuam pelo `pool/`.
- Fácil de testar: a lista é uma função, entram os textos e sai a lista. Roda em node ou shell, sem Studio e sem gravar no módulo.
