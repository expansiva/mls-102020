/// <mls fileReference="_102020_/l2/helpers/moduleGaps.ts" enhancement="_blank"/>

// What the screens of a module still lack, read from the mls.stor index: no run folder and no write. The only contents
// read are the plan (`frontend_web.json`, and `tobe_frontend_web.json` for the pages leaving) and, only when an "About" page is
// not there, the `aboutModule` journey. It is in l2/helpers because callers
// outside the materializer use it (skills/agentCodeIsPrivate.md): it imports helpers only, never an agent.

import { extractExportedObject } from '/_102020_/l2/helpers/assistantCatalog/asSource.js';
import { onboardingKind } from '/_102020_/l2/helpers/onboardingJourneys.js';
import { FRONTEND_PLAN_FILE, FRONTEND_PLAN_SCHEMA_VERSION, planPageItem, TOBE_FRONTEND_PLAN_FILE, TOBE_PLAN_SCHEMA_VERSION, type FrontendPlanFile, type PlanTobeFile } from '/_102035_/l2/solution/plan/types.js';

/** One thing the module still lacks. `item` is the log's: the files of a page have the same one. */
export interface ModuleGap { item: string; name: string; path: string; reason: string }

const NOT_GENERATED = 'not generated';
const NO_DEF = 'no def';

/** The pages of discoverM4Pages (input20): an id with any of these four defs. */
const PAGE_DEF_FOLDERS: readonly string[] = ['web/contracts', 'web/shared', 'web/desktop/page11', 'web/mobile/page11'];
const ABOUT_PAGE_ID = 'about';
/** `web/<device>/page12…page99`: the UX variants of a page. */
const VARIANT_FOLDER = /^web\/(desktop|mobile)\/(page(?:1[2-9]|[2-9]\d))$/u;
const DEVICES = ['desktop', 'mobile'] as const;

async function textOf(file: mls.stor.IFileInfo): Promise<unknown> {
  let content: unknown;
  try { content = (await file.getValueInfo?.())?.content; } catch { /* the stored content below */ }
  return typeof content === 'string' ? content : file.getContent();
}

/** The onboarding "About" journey, which is what finalize70 writes about.ts for. A business journey with that id is not. */
async function isAboutJourney(file: mls.stor.IFileInfo): Promise<boolean> {
  const content = await textOf(file);
  return typeof content === 'string' && onboardingKind(extractExportedObject(content)) === 'about';
}

/** A plan file that is there and cannot be read is an error that names it, never "nothing is missing". */
async function readPlanFile<T>(file: mls.stor.IFileInfo, path: string, version: string, list: keyof T): Promise<T> {
  let plan: Record<string, unknown> | null;
  try { plan = JSON.parse(String(await textOf(file))); } catch (error) {
    throw new Error(`MODULE_GAPS_PLAN_UNREADABLE: ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (plan?.schemaVersion !== version || !Array.isArray(plan[list as string])) {
    throw new Error(`MODULE_GAPS_PLAN_UNREADABLE: ${path} is not a ${version} with '${String(list)}'.`);
  }
  return plan as T;
}

/** The pages of the plan of the module, without the ones a pending task removes. No `frontend_web.json`: none. */
async function planPageIds(index: ReadonlyMap<string, mls.stor.IFileInfo>, module: string): Promise<string[]> {
  const path = `l4/${module}/${FRONTEND_PLAN_FILE}.json`;
  const file = index.get(path);
  if (!file) return [];
  const plan = await readPlanFile<FrontendPlanFile>(file, path, FRONTEND_PLAN_SCHEMA_VERSION, 'pages');
  const tobePath = `l4/${module}/${TOBE_FRONTEND_PLAN_FILE}.json`;
  const tobe = index.get(tobePath);
  const tasks = tobe ? (await readPlanFile<PlanTobeFile>(tobe, tobePath, TOBE_PLAN_SCHEMA_VERSION, 'tasks')).tasks : [];
  const removed = new Set(tasks.filter(task => task.do === 'remove').map(task => task.item));
  return plan.pages.map(page => page.pageId).filter(pageId => !removed.has(planPageItem(pageId)));
}

/** null: the module has no defs of this layer, nothing to judge. Empty list: there are defs and nothing is missing. */
export async function moduleGaps(identity: { project: number; module: string }): Promise<ModuleGap[] | null> {
  const index = new Map<string, mls.stor.IFileInfo>();
  for (const file of Object.values(mls.stor.files)) {
    if (file.project === identity.project && file.status !== 'deleted') index.set(`l${file.level}/${file.folder}/${file.shortName}${file.extension}`, file);
  }

  const root = `l2/${identity.module}/`;
  const ids = new Set<string>();
  const variants: Array<{ id: string; device: string; genome: string; base: string }> = [];
  for (const path of [...index.keys()].sort()) {
    if (!path.startsWith(root) || !path.endsWith('.defs.ts')) continue;
    const base = path.slice(0, -'.defs.ts'.length);
    const folder = base.slice(root.length, base.lastIndexOf('/'));
    const id = base.slice(base.lastIndexOf('/') + 1);
    if (PAGE_DEF_FOLDERS.includes(folder)) ids.add(id);
    const variant = VARIANT_FOLDER.exec(folder);
    if (variant) variants.push({ id, device: variant[1], genome: variant[2], base });
  }
  if (!ids.size) return null;
  for (const pageId of await planPageIds(index, identity.module)) ids.add(pageId);

  const gaps: ModuleGap[] = [];
  /** One entry per name: without its def, or else with one of its files missing (the first one is the path). */
  const judge = (pageId: string, part: string, base: string, outputs: readonly string[] = ['.ts']) => {
    const item = planPageItem(pageId);
    const name = `${pageId} ${part}`;
    const absent = outputs.map(end => `${base}${end}`).find(path => !index.has(path));
    if (!index.has(`${base}.defs.ts`)) gaps.push({ item, name, path: absent ?? `${base}${outputs[0]}`, reason: NO_DEF });
    else if (absent) gaps.push({ item, name, path: absent, reason: NOT_GENERATED });
  };
  for (const id of [...ids].sort()) {
    judge(id, 'shared', `${root}web/shared/${id}`, ['.ts', 'Dts.txt']);
    for (const device of DEVICES) judge(id, device, `${root}web/${device}/page11/${id}`);
    for (const variant of variants.filter(item => item.id === id)) judge(id, `${variant.device} ${variant.genome}`, variant.base);
  }

  // The "About" page has no defs: it is owed when the L4 has the onboarding journey `aboutModule`.
  const journey = index.get(`l4/${identity.module}/journeys/aboutModule.defs.ts`);
  const abouts = DEVICES.map(device => ({ device, path: `${root}web/${device}/page11/${ABOUT_PAGE_ID}.ts` })).filter(about => !index.has(about.path));
  if (journey && !ids.has(ABOUT_PAGE_ID) && abouts.length && await isAboutJourney(journey)) {
    for (const { device, path } of abouts) gaps.push({ item: planPageItem(ABOUT_PAGE_ID), name: `${ABOUT_PAGE_ID} ${device}`, path, reason: NOT_GENERATED });
  }
  return gaps;
}
