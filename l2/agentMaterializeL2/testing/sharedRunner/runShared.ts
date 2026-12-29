/// <mls fileReference="_102020_/l2/agentMaterializeL2/testing/sharedRunner/runShared.ts" enhancement="_blank"/>

// Runs one generated shared page against its contract. No model, no agent step.
// node --import tsx --import ./test/register-hooks.mjs <this file> <diskRoot> <module> [page]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import Module from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { installMlsStub } from '../../../../../test/mlsStub.js';
import { commandFindings, methodForRoute, readRoutes, readShared } from './contractShape.js';
import type { DraftPick, MethodInfo, RouteContract, RuleFinding, SharedSurface } from './contractShape.js';
import { installDiskCjs } from './diskCompile.js';
import { installNodeDom, openPage, prepareInstance } from './nodeDom.js';
import type { SharedInstance } from './nodeDom.js';

const PROJECT = '102047';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIVE = path.resolve(HERE, '../../../../../mls-102047');

interface BffCall {
  routine: string;
  params: unknown;
}

interface NavCall {
  href: string;
}

interface ClientError {
  code: string;
  details?: unknown;
}

type Finding = RuleFinding;

interface CommandReport {
  route: string;
  method: string | null;
  outcome: 'executou' | 'nao_executou' | 'nao_medido' | 'sem_metodo';
  findings: Finding[];
  sent: unknown;
  requiredMissing: string[];
  draft?: { picked: DraftPick[] };
  note: string | null;
}

interface NavReport {
  method: string;
  result: 'refused' | 'navigated' | 'empty-id' | 'nao_observada' | 'threw';
  href: string | null;
  detail: string | null;
}

interface PageReport {
  module: string;
  page: string;
  entry: { result: 'entered' | 'refused' | 'threw'; code: string | null };
  commands: CommandReport[];
  navigation: NavReport[];
  counts: { a: number; b: number; c: number; d: number; nav: number };
}

const calls: BffCall[] = [];
const navs: NavCall[] = [];

function installCapture(): void {
  const g = globalThis as typeof globalThis & {
    collabBffTransport?: { execBff: (request: { routine: string; params: unknown }) => Promise<{ ok: boolean; data: unknown; error: null }> };
    __sharedRunnerNav?: NavCall[];
  };
  g.__sharedRunnerNav = navs;
  g.collabBffTransport = {
    async execBff(request) {
      calls.push({ routine: request.routine, params: request.params });
      return { ok: true, data: { id: 'v', items: { items: [], page: 1, pageSize: 20, hasMore: false } }, error: null };
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Explicit refusal on a filled attempt. Other client.* codes stay in the JSON and do not count as (d).
const REFUSAL_CODES = new Set(['client.preconditionMissing', 'client.requiredMissing']);

function readError(value: unknown): ClientError | null {
  if (!isRecord(value) || typeof value.code !== 'string') return null;
  if (!value.code.startsWith('client.')) return null;
  return { code: value.code, details: value.details };
}

function errorsOf(instance: SharedInstance): ClientError[] {
  const found: ClientError[] = [];
  const seen = new Set<string>();
  const target = instance as unknown as Record<string, unknown>;
  let cursor: object | null = instance;
  while (cursor && cursor !== Object.prototype) {
    for (const key of Object.getOwnPropertyNames(cursor)) {
      if (seen.has(key) || !key.endsWith('Error')) continue;
      seen.add(key);
      let value: unknown;
      try {
        value = target[key];
      } catch (error) {
        console.error(`[sharedRunner] error property ${key} is not readable`, error);
        continue;
      }
      const parsed = readError(value);
      if (parsed) found.push(parsed);
    }
    cursor = Object.getPrototypeOf(cursor) as object | null;
  }
  return found;
}

function stateKeys(error: ClientError): string[] {
  if (!isRecord(error.details) || !Array.isArray(error.details.stateKeys)) return [];
  return error.details.stateKeys.filter((key): key is string => typeof key === 'string');
}

function queryKeys(body: string): string[] {
  const keys = new Set<string>();
  const pattern = /[?&]([A-Za-z_][A-Za-z0-9_]*)=/g;
  for (const match of body.matchAll(pattern)) {
    const key = match[1];
    if (key) keys.add(key);
  }
  return [...keys];
}

function hrefOmits(href: string, key: string): boolean {
  const query = href.includes('?') ? href.slice(href.indexOf('?') + 1) : '';
  const value = new URLSearchParams(query).get(key);
  return value === null || value.trim() === '';
}

function clone(value: unknown): unknown {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value)) as unknown;
}

async function loadClass(disk: string, moduleName: string, page: string): Promise<new () => SharedInstance> {
  const file = path.join(disk, 'l2', moduleName, 'web', 'shared', `${page}.ts`);
  const loaded = await import(pathToFileURL(file).href) as Record<string, unknown>;
  const surface = readShared(file);
  const ctor = loaded[surface.className];
  if (typeof ctor !== 'function') throw new Error(`export ${surface.className} missing in ${file}`);
  return ctor as new () => SharedInstance;
}

function fresh(Ctor: new () => SharedInstance): SharedInstance {
  const instance = new Ctor();
  prepareInstance(instance);
  return instance;
}

function fillInstance(instance: SharedInstance, surface: SharedSurface): void {
  const target = instance as SharedInstance & Record<string, unknown>;
  for (const prop of surface.props) {
    if (!prop.deduced) continue;
    target[prop.name] = clone(prop.fill);
  }
}

function picksFor(method: MethodInfo, surface: SharedSurface): DraftPick[] {
  const picked: DraftPick[] = [];
  for (const prop of surface.props) {
    if (!method.bodyText.includes(`this.${prop.name}`)) continue;
    picked.push(...prop.picked);
  }
  return picked;
}

function draftGaps(method: MethodInfo, surface: SharedSurface): string[] {
  const gaps: string[] = [];
  for (const param of method.params) {
    if (!param.optional && !param.deduced) gaps.push(param.name);
  }
  for (const prop of surface.props) {
    const usedByCommand = prop.name.endsWith('Draft') || prop.name.startsWith('selected');
    if (!usedByCommand || prop.gaps.length === 0) continue;
    if (!method.bodyText.includes(`this.${prop.name}`)) continue;
    for (const gap of prop.gaps) gaps.push(gap === '(value)' ? prop.name : `${prop.name}.${gap}`);
  }
  return gaps;
}

async function callMethod(instance: SharedInstance, method: MethodInfo, filled: boolean): Promise<void> {
  const target = instance as SharedInstance & Record<string, unknown>;
  const fn = target[method.name];
  if (typeof fn !== 'function') throw new Error(`method ${method.name} is not callable`);
  const args = method.params.map((param) => filled ? clone(param.fill) : clone(param.empty));
  const result: unknown = (fn as (...all: unknown[]) => unknown).apply(instance, args);
  if (isRecord(result) && typeof result.then === 'function') await result;
}

function stoppedNote(instance: SharedInstance, required: string[]): string {
  const codes = [...new Set(errorsOf(instance).map((error) => error.code))];
  const parts = ['nao_executou'];
  if (required.length > 0) parts.push(`requiredMissing=${required.join(',')}`);
  const guards = codes.filter((code) => code !== 'client.requiredMissing');
  if (guards.length > 0) parts.push(`guard=${guards.join(',')}`);
  return parts.join('; ');
}

export async function runCommand(Ctor: new () => SharedInstance, surface: SharedSurface, route: RouteContract, moduleName: string, page: string): Promise<CommandReport> {
  const method = methodForRoute(route.route, surface.methods);
  if (!method) {
    return { route: route.route, method: null, outcome: 'sem_metodo', findings: [], sent: null, requiredMissing: [], note: 'no method calls this route' };
  }
  const picked = picksFor(method, surface);
  const draft = picked.length > 0 ? { picked } : undefined;
  calls.length = 0;
  const probe = fresh(Ctor);
  try {
    await callMethod(probe, method, false);
  } catch (error) {
    console.error(`[sharedRunner] probe ${route.route} failed`, error);
  }
  const required = [...new Set(errorsOf(probe).filter((error) => error.code === 'client.requiredMissing').flatMap(stateKeys))];
  const gaps = draftGaps(method, surface);
  if (gaps.length > 0) {
    return {
      route: route.route,
      method: method.name,
      outcome: 'nao_medido',
      findings: commandFindings(route, surface, moduleName, page, required, null, false),
      sent: null,
      requiredMissing: required,
      draft,
      note: `rascunho_nao_deduzido: ${gaps.join(', ')}`,
    };
  }
  calls.length = 0;
  const instance = fresh(Ctor);
  fillInstance(instance, surface);
  let thrown: string | null = null;
  try {
    await callMethod(instance, method, true);
  } catch (error) {
    thrown = error instanceof Error ? error.message : String(error);
    console.error(`[sharedRunner] filled ${route.route} failed`, error);
  }
  const sentCall = calls.find((call) => call.routine === route.route) ?? null;
  if (!sentCall) {
    const blocked = errorsOf(instance).filter((error) => error.code === 'client.requiredMissing').flatMap(stateKeys);
    return {
      route: route.route,
      method: method.name,
      outcome: 'nao_executou',
      findings: commandFindings(route, surface, moduleName, page, required, null, false),
      sent: null,
      requiredMissing: required,
      draft,
      note: thrown ? `nao_executou; guard=${thrown}` : stoppedNote(instance, blocked.length > 0 ? blocked : required),
    };
  }
  // (d) only when this filled attempt sent and published client.preconditionMissing or client.requiredMissing.
  // client.unexpected, client.snapshotMissing, a generic throw, or a guard stay in `note` and do not count.
  // No send stays nao_executou above, never (a), (b) or (d).
  const codes = errorsOf(instance).map((error) => error.code);
  const signals = codes.filter((code) => REFUSAL_CODES.has(code));
  const other = codes.filter((code) => !REFUSAL_CODES.has(code));
  const refused = signals.length > 0;
  const note = [
    thrown,
    signals.length > 0 ? `refused=${signals.join(',')}` : null,
    other.length > 0 ? `client=${other.join(',')}` : null,
  ].filter((part) => part !== null).join('; ') || null;
  return {
    route: route.route,
    method: method.name,
    outcome: 'executou',
    findings: commandFindings(route, surface, moduleName, page, required, sentCall.params, refused),
    sent: sentCall.params,
    requiredMissing: required,
    draft,
    note,
  };
}

async function runNavigation(Ctor: new () => SharedInstance, method: MethodInfo): Promise<NavReport> {
  navs.length = 0;
  const instance = fresh(Ctor);
  try {
    await callMethod(instance, method, false);
  } catch (error) {
    console.error(`[sharedRunner] navigation ${method.name} failed`, error);
    return { method: method.name, result: 'threw', href: null, detail: error instanceof Error ? error.message : String(error) };
  }
  const href = navs[0]?.href ?? null;
  if (!href) {
    const refused = errorsOf(instance).some((error) => error.code === 'client.preconditionMissing' || error.code === 'client.requiredMissing');
    if (refused) return { method: method.name, result: 'refused', href: null, detail: null };
    // Silent return: the method names auraNavigate but produced no href and no refusal. Not an empty id.
    return { method: method.name, result: 'nao_observada', href: null, detail: 'no href and no refusal signal' };
  }
  const missing = queryKeys(method.bodyText).filter((key) => hrefOmits(href, key));
  if (missing.length > 0) {
    return { method: method.name, result: 'empty-id', href, detail: `navigated with empty ${missing.join(', ')}` };
  }
  return { method: method.name, result: 'navigated', href, detail: null };
}

async function runEntry(Ctor: new () => SharedInstance, location: ReturnType<typeof installNodeDom>, moduleName: string, page: string): Promise<PageReport['entry']> {
  openPage(location, moduleName, page);
  const instance = fresh(Ctor);
  try {
    instance.connectedCallback();
    await new Promise((resolve) => setTimeout(resolve, 0));
  } catch (error) {
    console.error(`[sharedRunner] entry ${moduleName}/${page} failed`, error);
    return { result: 'threw', code: error instanceof Error ? error.message : String(error) };
  }
  const refused = errorsOf(instance).find((error) => error.code === 'client.preconditionMissing');
  if (refused) return { result: 'refused', code: refused.code };
  // `entered` means this trial saw no refusal. It does not prove the page rendered in a browser.
  return { result: 'entered', code: null };
}

function count(report: PageReport): PageReport['counts'] {
  const counts = { a: 0, b: 0, c: 0, d: 0, nav: 0 };
  for (const command of report.commands) {
    for (const finding of command.findings) {
      if (finding.kind === 'a') counts.a += 1;
      if (finding.kind === 'b') counts.b += 1;
      if (finding.kind === 'c') counts.c += 1;
      if (finding.kind === 'd') counts.d += 1;
    }
  }
  counts.nav = report.navigation.filter((item) => item.result === 'empty-id').length;
  return counts;
}

async function runPage(disk: string, moduleName: string, page: string, location: ReturnType<typeof installNodeDom>): Promise<PageReport> {
  const sharedFile = path.join(disk, 'l2', moduleName, 'web', 'shared', `${page}.ts`);
  const contractFile = path.join(disk, 'l2', moduleName, 'web', 'contracts', `${page}.defs.ts`);
  const surface = readShared(sharedFile);
  const routes = readRoutes(contractFile).filter((route) => route.kind === 'cmd');
  const Ctor = await loadClass(disk, moduleName, page);
  const entry = await runEntry(Ctor, location, moduleName, page);
  const commands: CommandReport[] = [];
  for (const route of routes) commands.push(await runCommand(Ctor, surface, route, moduleName, page));
  const navigation: NavReport[] = [];
  for (const method of surface.methods) {
    if (!method.navigates) continue;
    navigation.push(await runNavigation(Ctor, method));
  }
  const report: PageReport = { module: moduleName, page, entry, commands, navigation, counts: { a: 0, b: 0, c: 0, d: 0, nav: 0 } };
  report.counts = count(report);
  return report;
}

function pagesOf(disk: string, moduleName: string, only: string | undefined): string[] {
  const dir = path.join(disk, 'l2', moduleName, 'web', 'shared');
  const pages = fs.readdirSync(dir)
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.defs.ts') && !name.endsWith('.d.ts'))
    .map((name) => name.slice(0, -3))
    .sort();
  if (!only) return pages;
  if (!pages.includes(only)) throw new Error(`page ${only} not in ${dir}`);
  return [only];
}

function printTable(reports: PageReport[]): void {
  const header = ['page', 'a', 'b', 'c', 'd', 'entry', 'navigation'];
  const rows = reports.map((report) => [
    report.page,
    String(report.counts.a),
    String(report.counts.b),
    String(report.counts.c),
    String(report.counts.d),
    report.entry.result,
    report.navigation.map((item) => `${item.method}=${item.result}`).join(' ') || '-',
  ]);
  const widths = header.map((cell, index) => Math.max(cell.length, ...rows.map((row) => row[index]?.length ?? 0)));
  const line = (cells: string[]) => cells.map((cell, index) => cell.padEnd(widths[index] ?? 0)).join('  ');
  console.log(line(header));
  for (const row of rows) console.log(line(row));
}

function writeReports(moduleName: string, reports: PageReport[]): string {
  const dir = path.join(os.tmpdir(), 'sharedRunner-out', moduleName);
  fs.mkdirSync(dir, { recursive: true });
  for (const report of reports) {
    fs.writeFileSync(path.join(dir, `${report.page}.json`), `${JSON.stringify(report, null, 2)}\n`);
  }
  return dir;
}

function bootWithProjectTsconfig(): void {
  const base = path.resolve(HERE, '../../../../../');
  const tsconfig = path.join(base, 'tsconfig.json');
  if (process.env.TSX_TSCONFIG_PATH === tsconfig) return;
  // tsx reads this at register time. A file outside the repo otherwise compiles decorators wrong.
  const result = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], {
    env: { ...process.env, TSX_TSCONFIG_PATH: tsconfig, NODE_PATH: path.join(base, 'node_modules') },
    stdio: 'inherit',
  });
  process.exit(result.status ?? 1);
}

async function main(): Promise<void> {
  bootWithProjectTsconfig();
  const disk = process.argv[2];
  const moduleName = process.argv[3];
  const only = process.argv[4];
  if (!disk || !moduleName) {
    console.error('usage: runShared.ts <diskRoot> <module> [page]');
    process.exit(1);
  }
  if (moduleName === 'agendaClinica') {
    console.error('agendaClinica is out of this run');
    process.exit(1);
  }
  const root = path.resolve(disk);
  if (root === LIVE) {
    console.error('disk root is the live tree; pass a copy');
    process.exit(1);
  }
  process.env.SHARED_RUNNER_DISK = root;
  process.env.SHARED_RUNNER_PROJECT = PROJECT;
  const base = path.resolve(HERE, '../../../../../');
  process.env.SHARED_RUNNER_BASE = base;
  // The copy lives outside the repo. Bare imports (lit) must resolve from this checkout.
  process.env.NODE_PATH = path.join(base, 'node_modules');
  (Module as unknown as { _initPaths: () => void })._initPaths();
  register(pathToFileURL(path.join(HERE, 'diskHook.mjs')).href, pathToFileURL(path.join(HERE, 'runShared.ts')).href);
  installDiskCjs();
  const location = installNodeDom();
  installMlsStub({ actualProject: Number(PROJECT) });
  installCapture();
  const reports: PageReport[] = [];
  for (const page of pagesOf(root, moduleName, only)) {
    reports.push(await runPage(root, moduleName, page, location));
  }
  printTable(reports);
  console.log(`json: ${writeReports(moduleName, reports)}`);
}

const invokedDirectly = process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main().catch((error: unknown) => {
    console.error('[sharedRunner] failed', error);
    process.exit(1);
  });
}
