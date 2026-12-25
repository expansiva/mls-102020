# finalize70 — CHANGELOG

- 2026-10-16: criado (TASK-102020-materialize-l2-finalize70).
  - `compose.ts` puro; `run.ts` com o port do Studio; `agentM4Finalize.ts` emite `finalize70-done`; o pipeline fica `complete` nele.
  - Página inicial: a primeira da lista do papel no `menu.json` (`authorities`), não a primeira do menu. Pela ordem do menu, o gestor do
    `tarefas` cairia em `meus_avisos`, que fica no hub do membro antes do "Painel da equipe".
  - Testes: o `reembolsoDespesas` real compõe a entrada feita à mão (só mudam a ordem, que passa a ser a do menu, e as descrições); o
    `tarefas` achata o hub `minha_area` e dá `meus_avisos` aos dois papéis; o run grava uma vez, mantém o CRLF e não toca em outro módulo.
  - `nodejsSaveConfigJson.ts`: pula o módulo cujos page11 estão no formato novo (objeto), para não desfazer o registro na publicação.
- 2026-12-25 (d2_405): **o fim da rodada.** O passo apaga a pasta com a rodada completa ou não, e termina `failed` quando falta algo do que
  foi pedido (tela recusada na entrada, shared, tela ou variante que não saiu, help65, nav67, "Sobre"); a primeira linha diz o quê em até 100
  caracteres, e vêm o que saiu, os motivos e o comando para repetir sem `--force`. `moduleIsWhole` saiu; o que falta nas telas vem de
  `l2/helpers/moduleGaps.ts`.
  - `run.ts`: com `dropMissing` (só este passo passa), a página registrada sem o `.ts` de computador sai do menu, da rota e das entradas
    (`dropPageIds` no `compose.ts`). `keepPageIds` e o `kept` do recibo saíram: não tinham leitor. `m4RunCommand` monta o comando.
  - Reiniciar o passo depois do fim não grava nada e diz para pedir de novo.
  - "Sobre" sem `about.ts` de computador no disco (não compilou na primeira vez): o item e a página não vão para o `l5`; o já registrado só sai no fim da rodada, como uma tela.
  - A unidade que desiste (shared, tela, ajuda, navegação) sai com `cleaner: 'input'`: a última resposta recusada fica no passo da tarefa.
- 2026-12-25 (d2_405 s5, Wagner: seguir sem parar): com falta, o passo termina `completed`, "Completed with N pending: …"; vale sobre o
  `failed` acima. Os outros passos emitem `result` vazio, para o texto deste ser o que o cartão mostra. O input20 com todas as telas
  recusadas termina aprovado e o fim é o mesmo. O fechamento do New Release diz `done` e repete este texto; `refusedPages` saiu.
- 2026-12-25 (d2_410 s3a): o `moduleGaps` passou a dar o `item` de cada falta e a contar a página do `frontend.json` sem def nenhum
  (fora a que o `tobe_frontend.json` manda remover). O fim da rodada não conta essa página: ela é do `agentDefsL2`.
