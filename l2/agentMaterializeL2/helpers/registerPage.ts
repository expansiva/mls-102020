/// <mls fileReference="_102020_/l2/agentMaterializeL2/helpers/registerPage.ts" enhancement="_blank"/>

// A Settings page with registers, written by code (l2_d2_409 s6): the shared and the screens of the two devices come
// from the L4 registers (`registersFromL4`) and the `frontend_web.json`, with no model. The only call is the translation of the catalogue,
// for a language the module has besides the one of the L4. As any page, a file on disk is done: a whole run of
// agentDefsL2 deletes the `.ts` of every page with registers that the plan has it write (`dropGeneratedTs`).

import { displayPath, type Ns5FileInfo } from '/_102035_/l2/solution/fs.js';
import { sha256Text, stableJson } from '/_102020_/l2/agentMaterializeL2/helpers/hash.js';
import { blockHasUntranslatedMarker, navAddLanguageSystemPrompt, readPageMessageConsts } from '/_102020_/l2/agentMaterializeL2/helpers/addLanguageBlock.js';
import { m4LocaleConst, m4LocaleKey } from '/_102020_/l2/agentMaterializeL2/helpers/locale.js';
import { readM4Plan } from '/_102020_/l2/agentMaterializeL2/helpers/planMenu.js';
import { parseL2Page11, type L2Page11Device } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import type { M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { m4DefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import {
  M4_SHARED_VERSION, deleteGeneratedFile, sharedDeclarationInfo, sharedReceiptInfo, sharedSourceInfo, storedHash, studioSharedPort, undoGeneratedWrite,
  type M4Finding, type M4SharedPort, type M4SharedReceipt,
} from '/_102020_/l2/agentMaterializeL2/steps/shared40/run.js';
import {
  M4_PAGE_VERSION, designTokenNames, m4MoleculeResolver, m4ProjectDependencies, pageReceiptInfo, pageSourceInfo, productLocales, studioPagePort, type M4PagePort, type M4PageReceipt,
} from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import { readRegisterPage, type RegisterDescription } from '/_102020_/l2/helpers/registers/describe.js';
import { listed, registersFromL4, type RegistersFromL4Input } from '/_102020_/l2/helpers/registers/fromL4.js';
import { parseL4Literal } from '/_102020_/l2/agentMaterializeL2/helpers/l4/context.js';
import { registerSharedSource } from '/_102020_/l2/helpers/registers/sharedSource.js';
import { registerPageCatalogue, registerPageSource } from '/_102020_/l2/helpers/registers/pageSource.js';
import { registerTextsLanguage } from '/_102020_/l2/helpers/registers/texts.js';

const DEVICES: readonly L2Page11Device[] = ['desktop', 'mobile'];

export interface M4Register {
  pageId: string;
  title: string;
  registers: RegisterDescription[];
  /** The hash of what the files are written from, kept in the receipts. */
  stamp: string;
}

/** The register page of the plan, or null: every other page keeps the model. */
export async function readM4Register(identity: M4RunIdentity, pageId: string, port: Pick<M4PagePort, 'exists' | 'read' | 'readJson'> = studioPagePort): Promise<M4Register | null> {
  const plan = await readM4Plan(identity, port);
  if (!plan?.pages.find(page => page.pageId === pageId)?.registers?.length) return null;
  const readDef = <T>(folder: string, shortName: string) => readL4Def<T>(identity, folder, shortName, port);
  const access = await readDef<RegistersFromL4Input['access']>(identity.module, 'access');
  const journeyIndex = await readDef<RegistersFromL4Input['journeyIndex']>(`${identity.module}/journeys`, 'index');
  const ontologyIndex = await readDef<RegistersFromL4Input['ontologyIndex']>(`${identity.module}/ontology`, 'index');
  const journeys: Record<string, NonNullable<RegistersFromL4Input['journeys'][string]>> = {};
  for (const id of listed(journeyIndex, 'journeys', 'journeyId', `l4/${identity.module}/journeys/index.defs.ts`)) {
    journeys[id] = await readDef<NonNullable<RegistersFromL4Input['journeys'][string]>>(`${identity.module}/journeys`, id);
  }
  const entities: Record<string, NonNullable<RegistersFromL4Input['entities'][string]>> = {};
  for (const id of listed(ontologyIndex, 'entities', 'entityId', `l4/${identity.module}/ontology/index.defs.ts`)) {
    entities[id] = await readDef<NonNullable<RegistersFromL4Input['entities'][string]>>(`${identity.module}/ontology`, id);
  }
  const planned = registersFromL4({
    moduleName: identity.module,
    frontend: plan,
    access,
    journeyIndex,
    journeys,
    ontologyIndex,
    entities,
  });
  const { registers, label } = readRegisterPage(planned, plan, pageId);
  const title = label ?? '';
  return { pageId, title, registers, stamp: await sha256Text(stableJson({ title, registers })) };
}

/** One L4 defs file through the port. Missing or unreadable: an error that names the path. */
async function readL4Def<T>(
  identity: M4RunIdentity,
  folder: string,
  shortName: string,
  port: Pick<M4PagePort, 'exists' | 'read'>,
): Promise<T> {
  const info: Ns5FileInfo = { project: identity.project, level: 4, folder, shortName, extension: '.defs.ts' };
  const path = displayPath(info);
  let text = '';
  try {
    if (!port.exists(info)) {
      throw new Error(`L4_REGISTER_UNREADABLE: ${path}`);
    }
    text = await port.read(info);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.startsWith('L4_REGISTER_UNREADABLE:')) throw error;
    throw new Error(`L4_REGISTER_UNREADABLE: ${path}: ${message}`);
  }
  const parsed = parseL4Literal(text);
  if (!parsed) throw new Error(`L4_REGISTER_UNREADABLE: ${path}`);
  return parsed as unknown as T;
}

function fits(register: M4Register): void {
  if (!register.registers.length) throw new Error(`M4_REGISTER_EMPTY: no register of ${register.pageId} fits the screen.`);
}

/** Edits made in the Studio are not applied again by code: said as a finding of the run. */
async function studioEdits(identity: M4RunIdentity, pageId: string, port: Pick<M4PagePort, 'exists' | 'read'>): Promise<M4Finding[]> {
  for (const device of DEVICES) {
    const info = m4DefsInfo(identity, device, pageId);
    if (port.exists(info) && parseL2Page11(await port.read(info)).history.length) {
      return [{ code: 'M4_REGISTER_STUDIO_EDITS', message: `warning: ${pageId} is written by code, and the edits made in the Studio were not applied again.` }];
    }
  }
  return [];
}

export async function writeM4RegisterShared(identity: M4RunIdentity, register: M4Register, port: M4SharedPort = studioSharedPort): Promise<void> {
  fits(register);
  const { pageId } = register;
  const info = sharedSourceInfo(identity, pageId);
  const previous = port.exists(info) ? await port.read(info) : null;
  const text = registerSharedSource({ projectId: identity.project, moduleName: identity.module, pageId, registers: register.registers });
  await port.writeText(info, text);
  const declarationInfo = sharedDeclarationInfo(identity, pageId);
  try {
    const compiled = await port.compile(info, text);
    if (compiled.errors.length || !compiled.declaration) {
      throw new Error(`M4_REGISTER_SHARED_COMPILE:\n${(compiled.errors.length ? compiled.errors : ['no declaration emitted']).join('\n')}`);
    }
    await port.writeText(declarationInfo, compiled.declaration);
  } catch (error) {
    return undoGeneratedWrite(port, info, previous, error);
  }
  const receipt: M4SharedReceipt = {
    schemaVersion: M4_SHARED_VERSION, ...identity, pageId, unitInputHash: register.stamp, promptHash: '', rulesHash: '',
    sourcePath: displayPath(info), sourceHash: await storedHash(await port.read(info)),
    declarationPath: displayPath(declarationInfo), declarationHash: await storedHash(await port.read(declarationInfo)),
    attempt: 1, findings: await studioEdits(identity, pageId, port),
  };
  await port.writeJson(sharedReceiptInfo(identity, pageId), receipt);
}

export interface M4RegisterLanguages {
  /** Catalogue keys, default first. */
  locales: string[];
  userLanguage: string;
  /** The ones whose catalogue only a translation gives. */
  translate: string[];
}

export async function m4RegisterLanguages(identity: M4RunIdentity, port: Pick<M4PagePort, 'exists' | 'read'>): Promise<M4RegisterLanguages> {
  const info: Ns5FileInfo = { project: identity.project, level: 4, folder: identity.module, shortName: 'module', extension: '.defs.ts' };
  const source = port.exists(info) ? await port.read(info) : '';
  const locales = source ? productLocales(source) : ['en'];
  const userLanguage = /"userLanguage"\s*:\s*"([^"]+)"/u.exec(source)?.[1] ?? locales[0]!;
  // the titles of the L4 are in the user language; its fixed sentences exist only for some languages
  const written = registerTextsLanguage(userLanguage) ? m4LocaleKey(userLanguage) : '';
  return { locales, userLanguage, translate: locales.filter(locale => locale !== written) };
}

/** The one call of a register page: the system and human messages that add `translate` to the catalogue. */
export function m4RegisterTranslationPrompt(identity: M4RunIdentity, register: M4Register, languages: M4RegisterLanguages, diagnostic = ''): { systemPrompt: string; humanPrompt: string } {
  const key = registerTextsLanguage(languages.userLanguage) ? m4LocaleKey(languages.userLanguage) : 'en';
  const name = `pageMessage_${m4LocaleConst(key)}`;
  const catalogue = registerPageCatalogue(register.registers, languages.userLanguage, register.title);
  const humanPrompt = [
    `Add languages: ${languages.translate.join(', ')}`,
    '',
    `##File Reference: _${identity.project}_/l2/${identity.module}/web/shared/${register.pageId}.ts`,
    '',
    '## Actual i18n:',
    '```typescript',
    '/// **collab_i18n_start**',
    `const ${name} = ${JSON.stringify(catalogue, null, 2)};`,
    `type PageMessageType = typeof ${name};`,
    `const pageMessages: Record<string, PageMessageType> = { '${key}': ${name} };`,
    '/// **collab_i18n_end**',
    '```',
    '',
    ...(diagnostic ? ['# Gate', diagnostic, ''] : []),
  ].join('\n');
  return { systemPrompt: navAddLanguageSystemPrompt(), humanPrompt };
}

/** The catalogues of the answer; every key, with its `{…}` places, in every language asked. */
export function m4RegisterTranslation(payload: unknown, register: M4Register, languages: M4RegisterLanguages): Record<string, Record<string, string>> {
  const root = (payload ?? {}) as { type?: unknown; result?: { i18n?: unknown } };
  const block = root.type === 'flexible' && typeof root.result?.i18n === 'string' ? root.result.i18n : '';
  if (!block) throw new Error('M4_REGISTER_BLOCK: the answer has no i18n block.');
  if (blockHasUntranslatedMarker(block)) throw new Error('M4_REGISTER_UNTRANSLATED: the answer still carries collab_untranslated.');
  const found = new Map(readPageMessageConsts(block).map(row => [row.suffix, row.values]));
  const source = registerPageCatalogue(register.registers, languages.userLanguage, register.title);
  const places = (text: string) => (text.match(/\{\w+\}/gu) ?? []).sort().join();
  const errors: string[] = [];
  const out: Record<string, Record<string, string>> = {};
  for (const locale of languages.translate) {
    const values = found.get(m4LocaleConst(locale)) ?? {};
    // the fixed sentences this code already has in the language stay as written
    const known = registerTextsLanguage(locale);
    out[locale] = {};
    for (const [key, text] of Object.entries(source)) {
      const value = values[key]?.trim();
      if (!value && text) errors.push(`${locale}: ${key} is missing`);
      else if (places(value ?? '') !== places(text)) errors.push(`${locale}: ${key} lost a {…} place`);
      else if (!known || key === 'pageTitle' || key.includes('.')) out[locale][key] = value ?? '';
    }
  }
  if (errors.length) throw new Error(`M4_REGISTER_TRANSLATION: ${errors.slice(0, 20).join('; ')}`);
  return out;
}

/** Writes the screens of `devices` that are not on disk, from one description and one set of catalogues. */
export async function writeM4RegisterPages(
  identity: M4RunIdentity, register: M4Register, devices: readonly L2Page11Device[],
  catalogues: Record<string, Record<string, string>> = {}, port: M4PagePort = studioPagePort,
): Promise<string[]> {
  fits(register);
  const { pageId } = register;
  const { locales, userLanguage } = await m4RegisterLanguages(identity, port);
  const designSystem: Ns5FileInfo = { project: identity.project, level: 2, folder: '', shortName: 'designSystem', extension: '.ts' };
  const tokens = port.exists(designSystem) ? designTokenNames(await port.read(designSystem)) : [];
  // the project's own copy of a molecule first, as in every other screen
  const moleculeProject = m4MoleculeResolver(identity.project, m4ProjectDependencies(identity.project), port);
  const written: string[] = [];
  for (const device of devices) {
    const info = pageSourceInfo(identity, pageId, device);
    if (port.exists(info)) continue;
    const text = registerPageSource({
      projectId: identity.project, moduleName: identity.module, pageId, device, registers: register.registers,
      userLanguage, locales, catalogues, title: register.title, tokens, moleculeProject,
    });
    await port.writeText(info, text);
    try {
      const compiled = await port.compile(info, text);
      if (compiled.errors.length) throw new Error(`M4_REGISTER_PAGE_COMPILE:\n${compiled.errors.join('\n')}`);
    } catch (error) {
      await undoGeneratedWrite(port, info, null, error);
    }
    const receipt: M4PageReceipt = {
      schemaVersion: M4_PAGE_VERSION, ...identity, pageId, device, contextHash: register.stamp,
      sourcePath: displayPath(info), sourceHash: await storedHash(await port.read(info)), attempt: 1, design: null, advisories: [],
    };
    await port.writeJson(pageReceiptInfo(identity, pageId, device), receipt);
    written.push(displayPath(info));
  }
  return written;
}
