# CHANGELOG — c1-bootstrap

## 2026-12-02 — renomear direto

O Studio ("Personalizar → só nesta página") pede a cópia de UMA molécula com nome novo, pela forma
objeto `{ page, rename }` (spec.md "Renomear direto"). O c1 grava o nome no item (`rename`, o mesmo
campo que o checkpoint de colisão grava), deriva dele os 4 caminhos de destino e mede a colisão
**com o nome novo**. Os passos c3–c5 já sabiam escrever a identidade renomeada.

O gate ganhou quatro recusas, todas antes de qualquer escrita:
- `rename_mode`: mais de uma molécula;
- `rename_format`: fora de `ml-` + kebab-case;
- `rename_same`: igual à origem, que é a cópia sem `rename`;
- `rename_collision`: o nome já existe no grupo do destino.

A colisão falha aqui em vez de abrir o checkpoint, porque quem escolheu o nome foi quem chamou, e é
quem chamou que pede outro. Sem colisão, o c2 conclui sozinho e o renomear direto não tem parada humana.

## 2026-08-19 — nasce (Fase 3 do controle)

Escrito depois do `flow.json` (spec-first). Decisões que já nasceram aqui, todas do controle:

- **admissão da lista inteira** com todos os erros de uma vez (decisão 2, fail-fast) — o gate
  recebe uma sonda por item e devolve o conjunto;
- **colisão não é falha**: é registrada por item, com o `copiedFrom` da cópia existente quando
  legível, para o c2 poder dizer *quando* a cópia foi feita;
- **critério de colisão** = qualquer um dos 4 arquivos do destino existir (critério do
  `v1-bootstrap` do Variant), e não só o `.ts`;
- **nada é escrito em `l2`** aqui — se o bootstrap escrevesse, "cancelar" no c2 seria mentira;
- **trace também no caminho de falha**: é o registro de por que nada foi copiado;
- `.less` ausente na origem entra como erro nomeado (a cópia sairia sem aparência) em vez de
  ser descoberto no preview.

## 2026-08-20 — `origin_less_missing` deixa de bloquear

Uma molécula sem `.less` legível não pode abortar a admissão de um lote de 12: molécula sem aparência
própria é estado legítimo na base (o `ml-data-table` prova o caso vizinho, com folha só de header). O
código continua sendo emitido — vai para o `warnings` do trace — mas entrou em
`C_BOOTSTRAP_NON_BLOCKING` e o step filtra antes de decidir falhar.
