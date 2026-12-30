# agentEffortL2

Numa alteração de módulo, este agente diz que telas alterar, criar e apagar. Não chama modelo. Módulo novo não passa por ele. O cálculo de hoje devolve a lista inteira; a lista certa fica para depois, e o circuito em volta não muda. A análise e os exemplos estão em [`../docs/analiseInicial.md`](../docs/analiseInicial.md) e [`../docs/exemplos.md`](../docs/exemplos.md).

## Por que `change`

Tela que o fecho do plano marca com `create` sai como `create`; a que marca com `remove`, como `remove`. Toda outra tela do plano sai como `change`. `menu` e `register:` só entram quando o fecho os trouxe.

`change` pede a tela de novo. Com `create`, a tela que já tem os defs conta como pronta e não é pedida outra vez. `/force` não olha esta lista.

## O que recebe

`moduleName`, `effort: true` e `candidate`. Outro argumento falha o passo e não grava. A raiz da versão vale só durante o passo e volta ao que era.

Sem arquivo de teste, `all` é `true` e a lista é a inteira. Com ele, `all` é `false` e saem só os itens que ele lista. Item que não está na lista inteira, e que não é `menu` nem `register:` de um cadastro que uma tela do plano mostra, falha o passo. Esses dois, quando o fecho não os trouxe, saem como `change`.

O `why` é o mesmo em todos os itens: cada mudança do `l4diff.json`, `<op> <changeId>`, separadas por `; `.

## O que escreve e quem lê

Só `pool/l2/effortList.json`, na raiz da versão, nunca no módulo. O `agentPlannerL4` cria este agente. Ele passa os itens às tarefas do `tobe_frontend_web.json`, que é o que os defs obedecem, e grava a lista no `changeEffort.json`, que o `/apply` e a tela leem; depois apaga o `effortList.json` e o arquivo de teste. Sem o `tobe_frontend_web.json`, o fecho não traz tarefa (nada a criar nem a apagar), e toda tela do plano entra como `change`. Arquivo que existe e não se lê é erro, com o caminho. No fim do passo, uma linha diz quantas telas alterar, criar e apagar, e se o arquivo de teste foi usado. Falha não grava.

## Estimativa

Tela da LLM é a que não tem `registers` no plano. Cada uma na lista com `create` ou `change` entra por US$ 0,70. O tempo é 13 minutos no total, porque as telas rodam em paralelo. Sem nenhuma tela da LLM, `estimate` não sai.

## Arquivo de teste

Serve para provar o circuito com um recorte. Dois limites: tela nova que ele não listou é criada assim mesmo; tela que saiu e ele não listou fica no disco. `testFile.left` são as tarefas do fecho que o arquivo não listou.
