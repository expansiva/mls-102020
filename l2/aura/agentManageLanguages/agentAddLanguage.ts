/// <mls fileReference="_102020_/l2/aura/agentManageLanguages/agentAddLanguage.ts" enhancement="_102027_/l2/enhancementAgent.ts"/>

import { IAgentAsync, IAgentMeta } from '/_102027_/l2/aiAgentBase.js';
import { skill as skilli18n } from '/_102020_/l2/skills/aura/language.js';
import { waitModelIdle } from '/_102027_/l2/libModel.js';
import {
    applyTranslatedI18nBlock, collectPending, extractI18nBlock, stepFileReference,
} from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageCore.js';
import {
    applyHelpAnswer, applyMenuAnswer, helpHumanPrompt, helpQueueItem, helpRepairPrompt, isMenuHelpRepair,
    menuHumanPrompt, menuQueueItem, menuRepairPrompt, type HelpQueueItem, type MenuHelpRepair, type MenuQueueItem,
} from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageMenuHelp.js';
import { readCurrentSource, readModulePageSources } from '/_102020_/l2/aura/agentManageLanguages/helpers/moduleLanguageScan.js';
import { addLanguageSystemPrompt } from '/_102020_/l2/agentMaterializeL2/helpers/addLanguageBlock.js';
import { helpTranslateSteps } from '/_102020_/l2/agentMaterializeL2/helpers/helpTranslate.js';
import { m4OwnedFile, type M4RunIdentity } from '/_102020_/l2/agentMaterializeL2/helpers/core.js';
import { help65FactsInput } from '/_102020_/l2/agentMaterializeL2/steps/help65/input.js';
import { help65ReceiptDecision } from '/_102020_/l2/aura/agentManageLanguages/helpers/stampHelp65Receipt.js';
import { studioInputPort } from '/_102020_/l2/agentMaterializeL2/steps/input20/io.js';
import { identityFromPageReference, recomposeAfterAddLanguage } from '/_102020_/l2/aura/agentManageLanguages/helpers/addLanguageFinalize.js';
import { addAgentStep } from '/_102020_/l2/agentMaterializeL2/helpers/intents.js';
import type { HelpFile } from '/_102020_/l2/agentMaterializeL2/steps/help65/text.js';
import { helpInfo, loadM4Finalize, m4Materialized, m4ModuleLanguages, moduleDefsInfo } from '/_102020_/l2/agentMaterializeL2/steps/finalize70/run.js';
import { navigationInfo, nav67ListFromEntry } from '/_102020_/l2/agentMaterializeL2/steps/nav67/list.js';
import type { NavFile } from '/_102020_/l2/agentMaterializeL2/steps/nav67/text.js';
import { studioPagePort } from '/_102020_/l2/agentMaterializeL2/steps/pages50/run.js';
import type { Ns5FileInfo } from '/_102035_/l2/solution/fs.js';

export function createAgent(): IAgentAsync {
    return {
        agentName: "agentAddLanguage",
        agentProject: 102020,
        agentFolder: "aura/agentManageLanguages",
        agentDescription: "New i18n language",
        visibility: "private",
        beforePromptImplicit,
        beforePromptStep,
        afterPromptStep,
    };
}

async function beforePromptImplicit(
    agent: IAgentMeta,
    context: mls.msg.ExecutionContext,
    userPrompt: string,
): Promise<mls.msg.AgentIntent[]> {

    const [dataUser] = JSON.parse(userPrompt) as { languages: { code: string, name: string }[], projectId: number, moduleName: string, force?: boolean }[];
    const identity = { project: dataUser.projectId, module: dataUser.moduleName };
    const notice = await stampHelp65Receipt(identity, dataUser.languages.map(lang => lang.code));
    const paths = await getPaths(dataUser.languages, dataUser.projectId, dataUser.moduleName, dataUser.force === true);
    if (paths.length === 0) throw new Error('No find files to add language');

    const inputs: mls.msg.IAMessageInputType[] = [{ type: "system", content: addLanguageSystemPrompt(skilli18n) }];

    const addMessageAI: mls.msg.AgentIntentAddMessageAI = {
        type: "add-message-ai",
        request: {
            action: 'addMessageAI',
            agentName: agent.agentName,
            inputAI: inputs,
            taskTitle: notice ?? `Add language`,
            threadId: context.message.threadId,
            userMessage: context.message.content,
            longTermMemory: {},
        },
        executionMode: {
            type: 'parallel',
            args: paths.map((item) => JSON.stringify(item))
        }
    };
    return [addMessageAI];

}

async function beforePromptStep(
    agent: IAgentMeta,
    context: mls.msg.ExecutionContext,
    parentStep: mls.msg.AIAgentStep,
    step: mls.msg.AIAgentStep,
    hookSequential: number,
    args?: string
): Promise<mls.msg.AgentIntent[]> {

    const raw = args || step.prompt;
    if (!raw) throw new Error(`[beforePromptStep] args invalid`)
    const data = JSON.parse(raw);
    console.info(`===process with args: ${raw}`)
    if (isMenuHelpRepair(data) || data.kind === 'menu' || data.kind === 'help') return menuHelpPrompt(context, parentStep, step, hookSequential, raw, data);
    const actuali18n = await getPagei18nBlock(data.fileReference);

    const continueParallel: mls.msg.AgentIntentPromptReady = {
        type: "prompt_ready",
        args: raw,
        messageId: context.message.orderAt,
        threadId: context.message.threadId,
        taskId: context.task?.PK || '',
        hookSequential,
        parentStepId: parentStep.stepId,
        humanPrompt: `

        Add languages: ${data.languages}

        ##File Reference: ${data.fileReference}

        ## Actual i18n:
        \`\`\`typescript 
        ${actuali18n}
        \`\`\`
        
        `
    }
    return [continueParallel];

}

async function afterPromptStep(
    agent: IAgentMeta,
    context: mls.msg.ExecutionContext,
    parentStep: mls.msg.AIAgentStep,
    step: mls.msg.AIAgentStep,
    hookSequential: number,
): Promise<mls.msg.AgentIntent[]> {


    if (!agent || !context || !step) throw new Error(`[afterPromptStep] invalid params, agent:${!!agent}, context:${!!context}, step:${!!step}`);

    const payload = (step.interaction?.payload?.[0]);
    if (payload?.type !== 'flexible' || !payload.result) throw new Error(`[afterPromptStep] invalid payload: ${payload}`)
    let status: mls.msg.AIStepStatus = 'completed';
    let intents: mls.msg.AgentIntent[] = [];

    const output: Output = payload;
    const queued = parseQueued(step.prompt);
    if (queued && (isMenuHelpRepair(queued) || queued.kind === 'menu' || queued.kind === 'help')) {
        return menuHelpAfter(context, parentStep, step, hookSequential, queued, payload);
    }
    // The file comes from the step's own args; the model's echo is only a fallback.
    const fileReference = stepFileReference(step.prompt, payload);
    intents = await processOutput(context, output.result.i18n, fileReference);
    const report = await joinAfterPage(context, step.prompt, fileReference);

    const updateStatus: mls.msg.AgentIntentUpdateStatus = {
        type: 'update-status',
        hookSequential,
        messageId: context.message.orderAt,
        threadId: context.message.threadId,
        taskId: context.task?.PK || '',
        parentStepId: parentStep.stepId,
        stepId: step.stepId,
        status,
        ...(report ? { traceMsg: report } : {}),
    };

    return [...intents, updateStatus];

}

/** Old help65 receipts have no `dataHashWithoutLanguages`. Fill it when today's facts still match the receipt, with the new language taken out of the list. */
async function stampHelp65Receipt(identity: M4RunIdentity, requested: readonly string[]): Promise<string | undefined> {
    if (!identity.project || !identity.module) return undefined;
    if (!studioPagePort.exists(helpInfo(identity))) return undefined;
    const info = m4OwnedFile(identity, 'help65');
    if (!studioPagePort.exists(info)) return undefined;
    const text = await studioPagePort.read(info);
    const moduleSource = studioInputPort.exists(moduleDefsInfo(identity)) ? await studioInputPort.read(moduleDefsInfo(identity)) : '';
    const drop = new Set(requested);
    const prior = m4ModuleLanguages(moduleSource).productLanguages.filter(code => !drop.has(code));
    const decision = await help65ReceiptDecision(text, await help65FactsInput(identity, prior));
    if (decision.kind === 'write') {
        await studioPagePort.writeJson(info, decision.value);
        return undefined;
    }
    if (decision.kind === 'notice') return decision.notice;
    return undefined;
}

type PageQueueItem = { languages: string[]; fileReference: string };
type QueueItem = PageQueueItem | MenuQueueItem | HelpQueueItem;

async function getPaths(
    languages: { code: string, name: string }[],
    project: number,
    moduleName: string,
    force = false,
): Promise<QueueItem[]> {
    if (!project) throw new Error(`[getPaths] invalid project`);
    // Languages are per module — never translate the whole project by accident.
    if (!moduleName) throw new Error(`[getPaths] moduleName is required`);

    // The catalogue lives in the PAGES now (and in the organisms of a split page, which share the page
    // folders). The shared no longer emits one, so scanning it would queue nothing at all.
    const pages = await readModulePageSources(project, moduleName);
    const requested = languages.map(lang => lang.code);
    const scan = collectPending(pages, requested, force);
    const facts = await menuHelpFacts({ project, module: moduleName });
    const menu = menuQueueItem({
        project, module: moduleName, requested, materialized: facts.materialized,
        list: facts.list, navigation: facts.navigation,
    });
    const help = helpQueueItem({ project, module: moduleName, requested, help: facts.help });
    const extras = [menu, help].filter((item): item is MenuQueueItem | HelpQueueItem => item !== null);

    console.info(`[agentAddLanguage] ${moduleName}: scanned ${scan.pages + scan.noCatalogue}, queued ${scan.pending.length} page(s) + ${extras.length} menu/help, already translated ${scan.complete}, without catalogue ${scan.noCatalogue}${force ? ' (force)' : ''}`);
    return [...scan.pending, ...extras];
}

interface MenuHelpFacts {
    materialized: boolean;
    list: ReturnType<typeof nav67ListFromEntry> | null;
    navigation: NavFile | null;
    help: HelpFile | null;
    userLanguage: string;
    productLanguages: string[];
}

async function readJsonStrict<T>(info: Ns5FileInfo, label: string): Promise<T | null> {
    if (!studioPagePort.exists(info)) return null;
    const text = await studioPagePort.read(info);
    if (!text.trim()) throw new Error(`[agentAddLanguage] ${label} is empty`);
    try {
        return JSON.parse(text) as T;
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`[agentAddLanguage] ${label} is not valid JSON: ${message}`);
    }
}

async function menuHelpFacts(identity: M4RunIdentity): Promise<MenuHelpFacts> {
    const materialized = m4Materialized(identity, studioPagePort);
    const help = await readJsonStrict<HelpFile>(helpInfo(identity), 'help.json');
    if (!materialized) {
        // help.json can outlive the screens (a def that changed removes the `.ts`): its item still needs the language.
        const defs = moduleDefsInfo(identity);
        const { userLanguage } = m4ModuleLanguages(studioPagePort.exists(defs) ? await studioPagePort.read(defs) : '');
        return { materialized, list: null, navigation: null, help, userLanguage, productLanguages: [] };
    }
    const loaded = await loadM4Finalize(identity, studioPagePort);
    const navigation = await readJsonStrict<NavFile>(navigationInfo(identity), 'navigation.json');
    return {
        materialized,
        list: nav67ListFromEntry(loaded.entry),
        navigation,
        help,
        userLanguage: loaded.languages.userLanguage,
        productLanguages: loaded.languages.productLanguages,
    };
}

function parseQueued(raw: string | undefined): (MenuQueueItem | HelpQueueItem | MenuHelpRepair) | null {
    if (!raw) return null;
    try {
        const data = JSON.parse(raw) as { kind?: unknown };
        if (data.kind === 'menu' || data.kind === 'help') return data as MenuQueueItem | HelpQueueItem | MenuHelpRepair;
        return null;
    } catch {
        return null;
    }
}

function promptReady(context: mls.msg.ExecutionContext, parentStep: mls.msg.AIAgentStep, step: mls.msg.AIAgentStep, hookSequential: number, args: string, humanPrompt: string): mls.msg.AgentIntent {
    return {
        type: 'prompt_ready',
        args,
        messageId: context.message.orderAt,
        threadId: context.message.threadId,
        taskId: context.task?.PK || '',
        hookSequential,
        parentStepId: parentStep.stepId,
        humanPrompt,
    };
}

async function menuHelpPrompt(
    context: mls.msg.ExecutionContext,
    parentStep: mls.msg.AIAgentStep,
    step: mls.msg.AIAgentStep,
    hookSequential: number,
    args: string,
    data: MenuQueueItem | HelpQueueItem | MenuHelpRepair,
): Promise<mls.msg.AgentIntent[]> {
    const facts = await menuHelpFacts({ project: data.project, module: data.module });
    if (!facts.userLanguage) throw new Error(`[agentAddLanguage] ${data.module} has no userLanguage in module.defs`);
    const repair = isMenuHelpRepair(data) ? data : null;
    if (data.kind === 'menu') {
        if (!facts.list) throw new Error(`[agentAddLanguage] ${data.module} has no menu list`);
        const human = repair
            ? menuRepairPrompt(facts.userLanguage, facts.list, data.languages, repair.diagnostic, repair.refused)
            : menuHumanPrompt(facts.userLanguage, facts.list, data.languages);
        return [promptReady(context, parentStep, step, hookSequential, args, human)];
    }
    if (!facts.help) throw new Error(`[agentAddLanguage] ${data.module} has no help.json`);
    const steps = helpTranslateSteps(facts.help, facts.userLanguage);
    const human = repair
        ? helpRepairPrompt(facts.userLanguage, steps, data.languages, repair.diagnostic, repair.refused)
        : helpHumanPrompt(facts.userLanguage, steps, data.languages);
    return [promptReady(context, parentStep, step, hookSequential, args, human)];
}

function repairStep(call: MenuHelpRepair): mls.msg.AIAgentStep {
    return {
        type: 'agent',
        stepId: 0,
        interaction: null,
        stepTitle: call.kind === 'menu' ? 'Menu repair' : 'Help repair',
        status: 'waiting_human_input',
        nextSteps: [],
        agentName: 'agentAddLanguage',
        prompt: JSON.stringify(call),
        rags: [],
        planning: { planId: `${call.kind}-repair`, dependsOn: [], executionMode: 'sequential', executionHost: 'client' },
    } as mls.msg.AIAgentStep;
}

function statusIntent(
    context: mls.msg.ExecutionContext,
    parentStep: mls.msg.AIAgentStep,
    step: mls.msg.AIAgentStep,
    hookSequential: number,
    status: mls.msg.AIStepStatus,
    traceMsg?: string,
): mls.msg.AgentIntentUpdateStatus {
    return {
        type: 'update-status',
        hookSequential,
        messageId: context.message.orderAt,
        threadId: context.message.threadId,
        taskId: context.task?.PK || '',
        parentStepId: parentStep.stepId,
        stepId: step.stepId,
        status,
        ...(traceMsg ? { traceMsg } : {}),
    };
}

async function menuHelpAfter(
    context: mls.msg.ExecutionContext,
    parentStep: mls.msg.AIAgentStep,
    step: mls.msg.AIAgentStep,
    hookSequential: number,
    data: MenuQueueItem | HelpQueueItem | MenuHelpRepair,
    payload: unknown,
): Promise<mls.msg.AgentIntent[]> {
    const identity = { project: data.project, module: data.module };
    const facts = await menuHelpFacts(identity);
    if (!facts.userLanguage) throw new Error(`[agentAddLanguage] ${data.module} has no userLanguage in module.defs`);
    if (data.kind === 'menu' && !facts.list) throw new Error(`[agentAddLanguage] ${data.module} has no menu list`);
    if (data.kind === 'help' && !facts.help) throw new Error(`[agentAddLanguage] ${data.module} has no help.json`);
    const attempt = isMenuHelpRepair(data) ? 2 : 1;
    const decision = data.kind === 'menu'
        ? applyMenuAnswer({
            attempt, payload, ...identity, list: facts.list!, missing: data.languages,
            existing: facts.navigation, productLanguages: facts.productLanguages, userLanguage: facts.userLanguage,
        })
        : applyHelpAnswer({
            attempt, payload, ...identity,
            steps: helpTranslateSteps(facts.help!, facts.userLanguage),
            missing: data.languages, existing: facts.help!, userLanguage: facts.userLanguage,
        });
    if (decision.action === 'repair') {
        return [
            addAgentStep(context, parentStep.stepId, repairStep(decision.call)),
            statusIntent(context, parentStep, step, hookSequential, 'completed', `Repair scheduled: ${decision.call.diagnostic}`),
        ];
    }
    if (decision.action === 'fail') {
        await joinFinalize(context, identity, data.languages, true);
        return [statusIntent(context, parentStep, step, hookSequential, 'failed', decision.diagnostic)];
    }
    if (!context.isTest) {
        const info = data.kind === 'menu' ? navigationInfo(identity) : helpInfo(identity);
        await studioPagePort.writeJson(info, decision.file);
    }
    const report = await joinFinalize(context, identity, data.languages, false);
    return [statusIntent(context, parentStep, step, hookSequential, 'completed', report)];
}

async function joinAfterPage(context: mls.msg.ExecutionContext, raw: string | undefined, fileReference: string): Promise<string | undefined> {
    let requested: string[] = [];
    try {
        const data = JSON.parse(raw ?? '') as { languages?: unknown };
        if (Array.isArray(data.languages)) requested = data.languages.filter((item): item is string => typeof item === 'string');
    } catch {
        throw new Error(`[agentAddLanguage] page args are not valid JSON`);
    }
    const identity = identityFromPageReference(fileReference);
    if (!identity) throw new Error(`[agentAddLanguage] cannot read project and module from ${fileReference}`);
    return joinFinalize(context, identity, requested, false);
}

async function joinFinalize(
    context: mls.msg.ExecutionContext,
    identity: M4RunIdentity,
    requested: readonly string[],
    stepFailed: boolean,
): Promise<string | undefined> {
    if (context.isTest) return undefined;
    const pages = await readModulePageSources(identity.project, identity.module);
    const facts = await menuHelpFacts(identity);
    const result = await recomposeAfterAddLanguage({
        identity, requested, pages, stepFailed,
        materialized: facts.materialized,
        list: facts.list, navigation: facts.navigation, help: facts.help,
        port: studioPagePort,
    });
    return result.report;
}


async function getPagei18nBlock(fileReference: string) {

    const path = mls.stor.getPathToFile(fileReference);
    const files = await mls.stor.getFiles({ ...path, loadContent: false });
    if (!files.ts) throw new Error(`[getPagei18nBlock] invalid file: ${fileReference}`);
    const i18nBlock = await geti18nByFile(files.ts);
    return i18nBlock;
}

async function geti18nByFile(stor: mls.stor.IFileInfo) {
    // The current text (open model first), the same that processOutput applies the translation to.
    const source = await readCurrentSource(stor);
    return extractI18nBlock(source) || '';
}

async function processOutput(context: mls.msg.ExecutionContext, newi18n: string, fileReference: string) {

    if (context.isTest) return [];
    if (!fileReference) throw new Error('[processOutput] Invalid fileReference')
    let fileInfo = mls.stor.convertFileReferenceToFile(fileReference);
    if (!fileReference || fileInfo.project < 1) throw new Error(`[processOutput] Invalid step in create file, incorrect meta fileRecerence: ${fileReference}`);
    const path = mls.stor.getPathToFile(fileReference);
    const files = await mls.stor.getFiles({ ...path, loadContent: false });
    if (!files.ts) throw new Error(`[processOutput] invalid file: ${fileReference}`);
    const modelTS = await files.ts.getOrCreateModel();
    if (!modelTS) throw new Error(`[processOutput] invalid models`);
    const source = modelTS.model.getValue();
    // Guarded: a block that lost a locale const or its parity annotation is rejected instead of written
    // over a good file, and the untranslated markers are consumed here — the translation is what clears
    // them, so this file stops being queued on the next run.
    const newValue = applyTranslatedI18nBlock(source, newi18n);
    const paramsTs = { ...fileInfo, content: newValue, versionRef: new Date().toISOString(), extension: ".ts" };
    await updateStorFile(paramsTs);
    return [];

}

async function updateStorFile(params: { project: number, shortName: string, level: number, folder: string, content: string, extension: string, versionRef: string }): Promise<mls.editor.IModelBase> {

    const file = await mls.stor.addOrUpdateFile(params);
    if (!file) throw new Error('[agentNewMolecule] Invalid storFile');
    const models = await file.getOrCreateModel();
    models.model.pushEditOperations(
        [],
        [{
            range: models.model.getFullModelRange(),
            text: params.content,
        }],
        () => null,
    );

    mls.editor.forceModelUpdate(models.model);
    await waitModelIdle(models);
    return models;

}

//#region OutputSection
export type Output =
    {
        type: "flexible";
        result: Result;
    }

export type Result = {
    i18n: string,
    fileReference: string // same prompt
}
//#endregion 

