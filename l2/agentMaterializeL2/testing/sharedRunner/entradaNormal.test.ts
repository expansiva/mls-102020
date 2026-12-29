/// <mls fileReference="_102020_/l2/agentMaterializeL2/testing/sharedRunner/entradaNormal.test.ts" enhancement="_blank"/>

// Proves the normal CLI entry. The shareds below are synthetic and live only on a temp disk.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const BASE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../');
const RUNNER = path.join(BASE, 'mls-102020/l2/agentMaterializeL2/testing/sharedRunner/runShared.ts');
const MODULE = 'd346EntradaNormal';

function write(root: string, rel: string, text: string): void {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function fixture(root: string): void {
  const shared = `l2/${MODULE}/web/shared`;
  const contracts = `l2/${MODULE}/web/contracts`;
  write(root, `${shared}/comandos.ts`, `
import { execBff } from '/_102029_/l2/bffClient.js';

export class ComandosShared {
  draft: { contacts: string } | null = null;
  contatoError: { code: string; details?: unknown } | null = null;
  recusaError: { code: string; details?: unknown } | null = null;
  inesperadoError: { code: string; details?: unknown } | null = null;
  snapshotError: { code: string; details?: unknown } | null = null;
  connectedCallback(): void {}
  async omite(): Promise<void> {
    await execBff('d346EntradaNormal.comandos.omite', { id: 'v' });
  }
  async extra(): Promise<void> {
    await execBff('d346EntradaNormal.comandos.extra', { id: 'v', note: 'v', rogue: 'v' });
  }
  async contato(): Promise<void> {
    const contacts = this.draft?.contacts ?? '';
    if (contacts.trim() === '') {
      this.contatoError = { code: 'client.requiredMissing', message: '', details: { stateKeys: ['ui.d346EntradaNormal.comandos.draft.contacts'] } };
      return;
    }
    await execBff('d346EntradaNormal.comandos.contato', { id: 'v' });
  }
  async recusa(): Promise<void> {
    await execBff('d346EntradaNormal.comandos.recusa', { id: 'v', note: 'v' });
    this.recusaError = { code: 'client.preconditionMissing', message: '', details: { params: ['id'] } };
  }
  async aceita(): Promise<void> {
    await execBff('d346EntradaNormal.comandos.aceita', { id: 'v' });
  }
  async lanca(): Promise<void> {
    await execBff('d346EntradaNormal.comandos.lanca', { id: 'v' });
    throw new Error('generic failure');
  }
  async guarda(): Promise<void> {
    const ready = true;
    if (!ready) return;
    await execBff('d346EntradaNormal.comandos.guarda', { id: 'v' });
  }
  async inesperado(): Promise<void> {
    await execBff('d346EntradaNormal.comandos.inesperado', { id: 'v' });
    this.inesperadoError = { code: 'client.unexpected', message: '' };
  }
  async snapshot(): Promise<void> {
    await execBff('d346EntradaNormal.comandos.snapshot', { id: 'v' });
    this.snapshotError = { code: 'client.snapshotMissing', message: '' };
  }
  parar(): void {}
}
`);
  write(root, `${contracts}/comandos.defs.ts`, `
export interface D346ComandosContracts {
  'd346EntradaNormal.comandos.omite': { kind: 'cmd'; input: { id: string; note: string } };
  'd346EntradaNormal.comandos.extra': { kind: 'cmd'; input: { id: string; note: string } };
  'd346EntradaNormal.comandos.contato': { kind: 'cmd'; input: { id: string } };
  'd346EntradaNormal.comandos.recusa': { kind: 'cmd'; input: { id: string; note: string } };
  'd346EntradaNormal.comandos.aceita': { kind: 'cmd'; input: { id: string } };
  'd346EntradaNormal.comandos.lanca': { kind: 'cmd'; input: { id: string } };
  'd346EntradaNormal.comandos.guarda': { kind: 'cmd'; input: { id: string } };
  'd346EntradaNormal.comandos.inesperado': { kind: 'cmd'; input: { id: string } };
  'd346EntradaNormal.comandos.snapshot': { kind: 'cmd'; input: { id: string } };
  'd346EntradaNormal.comandos.parar': { kind: 'cmd'; input: { id: string } };
}
`);
  write(root, `${shared}/entra.ts`, `
export class EntraShared {
  connectedCallback(): void {}
}
`);
  write(root, `${contracts}/entra.defs.ts`, `
export interface D346EntraContracts {}
`);
  write(root, `${shared}/recusa.ts`, `
import { auraNavigate } from '/_102033_/l2/shared/layout/auraNavigate.js';

export class RecusaShared {
  entradaError: { code: string; details?: unknown } | null = null;
  connectedCallback(): void {
    const params = new URLSearchParams(globalThis.location.search);
    if (!params.get('id')) {
      this.entradaError = { code: 'client.preconditionMissing', message: '', details: { params: ['id'] } };
    }
  }
  abrirComVazio(): void {
    auraNavigate('/d346EntradaNormal/destino?id=', { basePath: '/d346EntradaNormal' });
  }
  impedir(): void {
    const id = '';
    if (id === '') {
      this.entradaError = { code: 'client.preconditionMissing', message: '', details: { params: ['id'] } };
      return;
    }
    auraNavigate(\`/d346EntradaNormal/destino?id=\${id}\`, { basePath: '/d346EntradaNormal' });
  }
  silencio(): void {
    const id = '';
    if (id === '') return;
    auraNavigate(\`/d346EntradaNormal/destino?id=\${id}\`, { basePath: '/d346EntradaNormal' });
  }
}
`);
  write(root, `${contracts}/recusa.defs.ts`, `
export interface D346RecusaContracts {}
`);
  write(root, `${shared}/opaco.ts`, `
import { execBff } from '/_102029_/l2/bffClient.js';

export class OpacoShared {
  selectedItem: OpaqueThing | null = null;
  connectedCallback(): void {}
  salvar(): void {
    if (this.selectedItem == null) return;
    void execBff('d346EntradaNormal.opaco.salvar', { id: 'v' });
  }
}
type OpaqueThing = UniqueWidget;
`);
  write(root, `${contracts}/opaco.defs.ts`, `
export interface D346OpacoContracts {
  'd346EntradaNormal.opaco.salvar': { kind: 'cmd'; input: { id: string } };
}
`);
}

function kinds(report: { commands: { method: string | null; findings: { kind: string }[] }[] }, method: string): string[] {
  const command = report.commands.find((item) => item.method === method);
  assert.ok(command, method);
  return command.findings.map((finding) => finding.kind);
}

test('the normal runner entry reaches every command, entry and navigation result', { timeout: 180000 }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'd346-entrada-'));
  const out = path.join(os.tmpdir(), 'sharedRunner-out', MODULE);
  try {
  fixture(root);
  fs.rmSync(out, { recursive: true, force: true });
  const result = spawnSync(process.execPath, [
    '--import', 'tsx',
    '--import', './test/register-hooks.mjs',
    RUNNER,
    root,
    MODULE,
  ], { cwd: BASE, encoding: 'utf8', timeout: 170000 });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  const read = (page: string) => JSON.parse(fs.readFileSync(path.join(out, `${page}.json`), 'utf8')) as {
    entry: { result: string; code: string | null };
    commands: { method: string | null; outcome: string; findings: { kind: string; field: string }[]; sent: unknown; note: string | null }[];
    navigation: { method: string; result: string }[];
    counts: { a: number; b: number; c: number; d: number; nav: number };
  };
  const comandos = read('comandos');
  assert.equal(comandos.entry.result, 'entered');
  assert.deepEqual(kinds(comandos, 'omite'), ['a']);
  assert.deepEqual(kinds(comandos, 'extra'), ['b']);
  assert.deepEqual(kinds(comandos, 'contato'), ['c']);
  assert.equal(comandos.commands.find((item) => item.method === 'contato')?.findings[0]?.field, 'contacts');
  assert.deepEqual(kinds(comandos, 'recusa'), ['d']);
  assert.equal(comandos.commands.find((item) => item.method === 'recusa')?.outcome, 'executou');
  assert.match(comandos.commands.find((item) => item.method === 'recusa')?.note ?? '', /client\.preconditionMissing/);
  assert.deepEqual(kinds(comandos, 'aceita'), []);
  assert.equal(comandos.commands.find((item) => item.method === 'aceita')?.outcome, 'executou');
  const lanca = comandos.commands.find((item) => item.method === 'lanca');
  assert.equal(lanca?.outcome, 'executou');
  assert.equal(lanca?.sent && typeof lanca.sent === 'object' ? (lanca.sent as { id?: string }).id : null, 'v');
  assert.match(lanca?.note ?? '', /generic failure/);
  assert.deepEqual(lanca?.findings ?? [], []);
  const guarda = comandos.commands.find((item) => item.method === 'guarda');
  assert.equal(guarda?.outcome, 'executou');
  assert.equal(guarda?.note, null);
  assert.deepEqual(guarda?.findings ?? [], []);
  const inesperado = comandos.commands.find((item) => item.method === 'inesperado');
  assert.equal(inesperado?.outcome, 'executou');
  assert.match(inesperado?.note ?? '', /client\.unexpected/);
  assert.equal((inesperado?.note ?? '').includes('refused='), false);
  assert.deepEqual(inesperado?.findings ?? [], []);
  const snapshot = comandos.commands.find((item) => item.method === 'snapshot');
  assert.equal(snapshot?.outcome, 'executou');
  assert.match(snapshot?.note ?? '', /client\.snapshotMissing/);
  assert.equal((snapshot?.note ?? '').includes('refused='), false);
  assert.deepEqual(snapshot?.findings ?? [], []);
  const parar = comandos.commands.find((item) => item.method === 'parar');
  assert.equal(parar?.outcome, 'nao_executou');
  assert.equal(parar?.sent, null);
  assert.deepEqual(parar?.findings ?? [], []);
  assert.deepEqual(comandos.counts, { a: 1, b: 1, c: 1, d: 1, nav: 0 });

  const entra = read('entra');
  assert.equal(entra.entry.result, 'entered');
  assert.deepEqual(entra.commands, []);
  assert.deepEqual(entra.navigation, []);

  const recusa = read('recusa');
  assert.equal(recusa.entry.result, 'refused');
  assert.equal(recusa.entry.code, 'client.preconditionMissing');
  assert.deepEqual(recusa.navigation.map((item) => [item.method, item.result]), [
    ['abrirComVazio', 'empty-id'],
    ['impedir', 'refused'],
    ['silencio', 'nao_observada'],
  ]);
  assert.equal(recusa.counts.nav, 1);

  const opaco = read('opaco');
  const salvar = opaco.commands.find((item) => item.method === 'salvar');
  assert.equal(salvar?.outcome, 'nao_medido');
  assert.equal(salvar?.sent, null);
  assert.match(salvar?.note ?? '', /rascunho_nao_deduzido: selectedItem/);
  assert.deepEqual(salvar?.findings ?? [], []);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
    const sharedOut = path.dirname(out);
    if (fs.existsSync(sharedOut) && fs.readdirSync(sharedOut).length === 0) fs.rmdirSync(sharedOut);
    fs.rmSync(root, { recursive: true, force: true });
  }
});
