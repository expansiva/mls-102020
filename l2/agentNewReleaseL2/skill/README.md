# agentNewReleaseL2 — explicação para quem não leu o código

Documentação para pessoas e para agentes de outras filas. **Nenhum código lê esta pasta.** Este agente não
chama modelo. Quem muda o agente atualiza este arquivo no mesmo commit. O detalhe das recusas está no
`../README.md`.

## 1. O que recebe e o que escreve

**Recebe:**
- `l4/<mod>/pool/l4/changeEffort.json`: o esforço de uma mudança do New Release (que páginas criar, mudar ou
  rematerializar, e que defs regerar), só as respostas deste master;
- `l4/<mod>/pool/l2/web/effort.json`: as marcas `toCreate`/`toUpdate` do PlannerL2 (só no caminho de regerar).

**Escreve:**

| arquivo | o que é | quem lê depois |
|---|---|---|
| `l2/<mod>/pipeline/agentNewReleaseL2/snapshot.json` | sha256 dos defs do produto antes de regerar | este agente (a guarda) |
| apaga `.ts` gerados das páginas do esforço (nunca `.defs.ts`) | para o materializador gerar de novo | agentMaterializeL2 |
| passos filhos: `agentDefsL2` e/ou `agentMaterializeL2` | a execução da mudança | os dois agentes |
| linha por página no fechamento | `<page> degrau <n>: <chamadas>, <custo>` | quem acompanha a release |

## 2. Conceitos

- **Esforço de mudança (change effort)** — o que uma versão nova do L4 pede do frontend. **Quem escreve:** o
  New Release (L4) e o PlannerL2. **Não é** o L4: este agente não lê o sentido do negócio, só o plano.
- **Só materializar** — nenhuma página nova, nenhum contrato muda: apaga os `.ts` das páginas e chama o
  materializador. Apagar faz a tela ser gerada do zero; sem apagar, o materializador manteria o arquivo ou o
  repararia a partir do que já existe.
- **Regerar** — página nova, contrato mudando ou defs a regerar: chama o agentDefsL2 do módulo inteiro e
  depois confere.
- **Guarda** — depois do agentDefsL2, compara os defs do produto (`contracts`, `shared`, `page11` dos dois
  dispositivos) com o retrato. Arquivo mudado fora das páginas previstas para tudo, sem materializar. A
  pasta `pipeline/` fica fora da comparação.
- **Degrau** — o tamanho da mudança por página; o degrau 2 apaga só as telas (`page11`), não o shared.

## 3. Passos

| passo | o que decide | código ou modelo |
|---|---|---|
| plano | lê o esforço, escolhe o caminho, recusa o que não é deste passo | código |
| retrato | grava o `snapshot.json` (só no caminho de regerar) | código |
| agentDefsL2 | regera os defs | outro agente (modelo) |
| conferência | a guarda; apaga os `.ts` a refazer | código |
| agentMaterializeL2 | gera as telas | outro agente (modelo) |
| fechamento | uma linha por página e o resultado | código |

Com o materializador `completed`, o fechamento é `done:` seguido do texto do último passo dele, que já traz o que
ficou pendente e as telas recusadas; não há prefixo `refused:`, que o New Release leria como fase que falhou.

## 4. O que ele não faz, e de quem é

- **Não muda o L4 nem decide a mudança** (o New Release do L4, do What).
- **Não planeja telas** (o agentPlannerL2 marca o `effort.json`).
- **Não escreve defs nem telas** (o agentDefsL2 e o agentMaterializeL2).
- **Não apaga `.defs.ts`** e não toca no backend (o L1 tem o seu New Release).
