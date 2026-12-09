/// <mls fileReference="_102020_/l2/agentDefsL2/helpers/d2_335_opens.test.ts" enhancement="_blank"/>

/**
 * recordOpens keeps the query criterion (required + url), so the 20 lists measured in d2_335 s0
 * still open the same record pages. Entering a page is a separate predicate.
 */

import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { opensRecordPagesFor } from '/_102020_/l2/agentDefsL2/helpers/recordOpens.js';
import { entryParamNeedsValueToEnter, entryParamRequiresValue } from '/_102020_/l2/agentMaterializeL2/helpers/entryParamRequiresValue.js';
import { readD2InputBundle } from '/_102020_/l2/helpers/defsInput/io.js';
import { parseD2SharedV2 } from '/_102020_/l2/helpers/sharedV2/format.js';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../mls-102047');

/** The 20 lists whose "abre" s0 recorded. page(entity), sorted as recordOpens returns them. */
const LISTS: Array<[module: string, page: string, opens: string]> = [
  ['agents', 'agents', 'agent_activity(Agent), agent_behavior(Agent), agent_configuration(Agent), agent_overview(Agent), agent_simulation(Agent), agent_tools(Agent), my_conduct(Agent)'],
  ['agents', 'person_restrictions', 'agent_activity(Agent), agent_behavior(Agent), agent_configuration(Agent), agent_overview(Agent), agent_simulation(Agent), agent_tools(Agent), my_conduct(Agent)'],
  ['comandaRestaurante', 'comandas_selecao', 'fechar_comanda(Tab)'],
  ['comandaRestaurante', 'inicio_caixa', 'fechar_comanda(Tab)'],
  ['comandaRestaurante', 'inicio_garcom', 'comanda(Table)'],
  ['comandaRestaurante', 'mesas_selecao', 'comanda(Table)'],
  ['compras', 'fornecedores', 'produtos_precos_fornecedor(Fornecedor)'],
  ['compras', 'pedidos_compra', 'produtos_precos_fornecedor(Fornecedor)'],
  ['compras', 'solicitacoes_comprador', 'produtos_precos_fornecedor(Fornecedor)'],
  ['controleEstoque', 'produtos_lista', 'produto_estoque(Product)'],
  ['financeiro', 'extrato_pagador_selecao', 'extrato(Pagador)'],
  ['financeiro', 'titulos_vencidos', 'extrato(Pagador)'],
  ['inscricaoEvento', 'eventos_organizador', 'evento_detalhe_organizador(Event)'],
  ['mensalidadesAcademia', 'inicio_recepcao', 'aluno_detalhe(Student), mensalidade_detalhe(MonthlyFee)'],
  ['mensalidadesAcademia', 'painel_recebimento', 'aluno_detalhe(Student)'],
  ['ordenServicio', 'inicio_recepcionista', 'orden(OrdenServicio)'],
  ['ordenServicio', 'inicio_tecnico', 'orden(OrdenServicio)'],
  ['ordenServicio', 'mis_ordenes', 'orden(OrdenServicio), ordenes_del_cliente(Cliente)'],
  ['repoHost', 'configuracao_repositorio', 'conteudo_repositorio(Repository)'],
  ['repoHost', 'mudancas_repositorio', 'conteudo_repositorio(Repository)'],
];

test('entryParamNeedsValueToEnter is the query rule minus a page that chooses the record', () => {
  const requiredUrl = { required: true, sources: ['url'] };
  assert.equal(entryParamRequiresValue(requiredUrl), true);
  assert.equal(entryParamNeedsValueToEnter(requiredUrl, false), true);
  assert.equal(entryParamNeedsValueToEnter(requiredUrl, true), false);
  assert.equal(entryParamNeedsValueToEnter({ required: false, sources: ['url'] }, false), false);
  assert.equal(entryParamNeedsValueToEnter({ required: true, sources: ['localStorage'] }, false), false);
});

/** Read-only disk files, the same shape s0 used. Nothing is written. */
function readDisk(): void {
  const files = new Proxy({} as Record<string, unknown>, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      const [project, level, ...rest] = prop.split(':');
      const full = path.join(path.dirname(APP), `mls-${project}`, `l${level}`, rest.join(':'));
      if (!project || !level || !existsSync(full)) return undefined;
      const text = readFileSync(full, 'utf8');
      return { status: 'active', getContent: async () => text };
    },
  });
  const mls = globalThis as { mls?: { stor?: unknown } };
  mls.mls = {
    ...(mls.mls ?? {}),
    stor: {
      files,
      getKeyToFile: (info: { project: number; level: number; folder: string; shortName: string; extension: string }) =>
        `${info.project}:${info.level}:${info.folder}/${info.shortName}${info.extension}`,
    },
  };
}

test('recordOpens still opens the same 20 lists measured on disk', async () => {
  readDisk();
  assert.equal(LISTS.length, 20);
  const byModule = new Map<string, Array<(typeof LISTS)[number]>>();
  for (const row of LISTS) {
    const list = byModule.get(row[0]) ?? [];
    list.push(row);
    byModule.set(row[0], list);
  }
  for (const [module, rows] of byModule) {
    const bundle = await readD2InputBundle({ project: 102047, module });
    const dir = path.join(APP, 'l2', module, 'web/shared');
    const paramsByPage: Record<string, Record<string, { required?: boolean; sources?: string[] }>> = {};
    for (const file of readdirSync(dir).filter(name => name.endsWith('.defs.ts'))) {
      const id = file.replace(/\.defs\.ts$/, '');
      paramsByPage[id] = parseD2SharedV2(readFileSync(path.join(dir, file), 'utf8')).definition.entry.params;
    }
    for (const [, page, expected] of rows) {
      const opens = opensRecordPagesFor(page, bundle.artifacts.menu, bundle.artifacts.needs, bundle.artifacts.access, { paramsByPage });
      assert.equal(opens.map(item => `${item.page}(${item.entity})`).join(', '), expected, `${module}/${page}`);
    }
  }
});
