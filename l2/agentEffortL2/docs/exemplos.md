# agentEffortL2: exemplos de entrada e saída

O 1 é de uma alteração real; o 2 e o 3, de ensaios; o 4 é uma leitura, ainda não ensaiada. "Certo" é o que o cálculo tem de responder um dia; "hoje" é o que o agente responde.

## 1. Uma regra muda de texto (controle de estoque)
**Pedido da pessoa:** o aviso de estoque baixo passa a valer também com saldo igual ao mínimo.

**Entrada, o que mudou** (`l4diff.json`, duas das 10 linhas, com `before` e `after` encurtados):
```json
{ "changeId": "rule:lowStockBelowMinimum", "kind": "rule", "op": "changed", "source": "rules.defs.ts",
  "before": { "description": "O produto tem aviso de estoque baixo … enquanto o saldo atual for estritamente menor que o saldo mínimo …" },
  "after":  { "description": "O produto tem aviso de estoque baixo … enquanto o saldo atual for menor ou igual ao saldo mínimo …" } }
{ "changeId": "step:followLowStockAlerts/locateLowStock", "kind": "step", "op": "changed", "entity": "Product",
  "before": { "description": "O estoquista vê os produtos cujo saldo atual está estritamente abaixo do mínimo." },
  "after":  { "description": "O estoquista vê os produtos cujo saldo atual é menor ou igual ao saldo mínimo." } }
```
**Entrada, o plano** (`frontend_web.json`, o que liga a tela à mudança):
```json
{ "pageId": "lowStockAlerts",
  "shows": [{ "entity": "Product", "fields": ["…", "Product.details.controleEstoque.currentBalance", "Product.details.controleEstoque.minimumBalance"] }],
  "does": [{ "actionId": "seeLowStock", "kind": "see", "from": ["Product.controleEstoque.listLowStock"],
             "steps": ["followLowStockAlerts.locateLowStock", "followLowStockAlerts.inspectLowStockProduct"] }] }
```
**Saída, hoje:**
```json
{ "side": "l2", "all": true, "items": [
  { "item": "page:productStock",   "do": "change", "why": "changed entity:Product; changed field:Product.details.controleEstoque.lowStock; …; changed step:followLowStockAlerts/locateLowStock" },
  { "item": "page:lowStockAlerts", "do": "change", "why": "…" },
  { "item": "page:settings",       "do": "change", "why": "…" },
  { "item": "menu",                "do": "change", "why": "…" },
  { "item": "register:Product",    "do": "change", "why": "…" } ],
  "estimate": { "usd": 1.40, "minutes": 13 } }
```
O `why` é o mesmo em todos os itens: as 10 mudanças, na ordem do `l4diff.json`. `menu` e `register:` só vêm quando o fecho do plano os marcou.

**Saída, certo:** `page:lowStockAlerts` e `page:productStock` com `change`, e `settings` fora: o cadastro mostra o saldo mínimo, mas não diz a regra. `menu` entra, porque a explicação de `lowStockAlerts` mudou no plano. A ajuda e o Sobre também repetem a regra.

**Armadilha:** no plano, só `lowStockAlerts` mudou. O de `productStock` saiu igual, mas os defs dela repetem a regra: mudam o desenho do desktop, o contrato e a parte comum. O desenho do celular não diz o limite e fica como está.

## 2. Um campo novo (locação de equipamentos)
**Entrada:**
```json
{ "changeId": "field:RentalContract.details.notes", "kind": "field", "op": "added", "entity": "RentalContract",
  "after": { "type": "text", "title": "Observação", "description": "Observação livre do atendente sobre o contrato." } }
```
**Saída, certo:** `page:rentalContracts` com `change`, nos dois desenhos e no contrato (a parte comum acompanha, por código): o campo entra no formulário, na abertura do contrato e na rota de criar.

**Armadilha:** nenhuma tela cita o campo ainda. `contractOverview` também mostra contratos; se ela deve mostrar a observação é decisão do plano, e não do cálculo.

## 3. Uma regra que sai (locação de equipamentos)
**Entrada:**
```json
{ "changeId": "rule:returnDateCorrectionBeforeClosing", "kind": "rule", "op": "removed",
  "before": { "description": "A data real de devolução só pode ser corrigida enquanto o contrato não estiver encerrado …" } }
```
**Saída, certo:** só `page:rentalContracts`. Os quatro defs dela (contrato, parte comum, desktop e celular) dizem "enquanto o contrato não estiver encerrado". `contractOverview`, `equipmentPanel` e as Configurações ficam de fora.

**Armadilha:** o `l4diff.json` desse caso traz mais duas linhas, `changed entity:RentalContract` e `changed entity:RentalContractItem`, só porque a regra saiu da lista de regras das duas tabelas. Quem marcar pela tabela leva `contractOverview` sem precisar.

## 4. O furo do campo calculado (locação de equipamentos)
**Entrada:** uma mudança em `RentalContract` que altera quando o contrato está em andamento.
**Pelo plano:** `rentalContracts` e `contractOverview`.
**Certo:** mais `equipmentPanel`, porque `Equipment.details.situation` ("locado") se calcula a partir do contrato.

## A pergunta, no formato do `decision`
Uma chamada por tela; `changes` leva todas as mudanças. No envio, `state` vai como texto JSON; aqui está aberto para se ler.
```json
{ "state": { "changes": [{ "change": "rule:lowStockBelowMinimum", "before": {}, "after": {} }],
             "artifacts": { "productStock_desktop": "…texto do def…", "productStock_mobile": "…" } },
  "questions": [{ "id": "productStock_desktop",
    "instructions": "`changes` says what the specification of the module said before and what it says now. The artifact `productStock_desktop` in `artifacts` was written from the specification of before. Does any part of it have to change, because it repeats what was said before, or because it must now obey, show, ask for or stop doing something?",
    "options": ["no", "yes"] }] }
```
Resposta, com um número inventado: `{ "answers": [{ "id": "productStock_desktop", "index": 1, "confidence": 0.98 }] }`. `index` é a posição da opção; `confidence` não é a probabilidade dela.

## O arquivo de teste
`l4/<módulo>/tobe/effortTest.json` faz o agente responder só o que ele lista. Serve para provar o circuito, e não o cálculo; apaga-se depois de usado.
```json
{ "l2": ["page:lowStockAlerts"], "l1": ["page:lowStockAlerts"] }
```
```json
{ "side": "l2", "all": false, "items": [{ "item": "page:lowStockAlerts", "do": "change", "why": "…" }],
  "estimate": { "usd": 0.70, "minutes": 13 },
  "testFile": { "path": "l4/<módulo>/tobe/effortTest.json", "left": ["menu", "register:Product"] } }
```
`left` são as tarefas do fecho do plano que o arquivo não listou.
