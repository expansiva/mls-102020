/// <mls fileReference="_102020_/l2/aura/plugins/selectDesignSystem.ts" enhancement="_102027_/l2/enhancementLit.ts"/>

import { html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { StateLitElement } from '/_102029_/l2/stateLitElement.js';
import { getConfigProject, updateConfigProject } from '/_102027_/l2/libProjectConfig.js';
import { IDesignSystemTokens, DsFont, DsFontFace, isMandatoryToken, defaultTokensTemplate, tokensCssFromTheme } from '/_102029_/l2/designSystemBase.js';
import { readThemes, writeTheme, themeDsIndex, isDsWriteRefused } from '/_102020_/l2/aura/helpers/dsMatch/buildDesignSystemTs.js';
import { expandRoleStates, normalizeHex } from '/_102020_/l2/aura/helpers/dsMatch/generateDsCore.js';
import { executeBeforePromptStream, loadAgent } from '/_102027_/l2/aiAgentOrchestration.js';
import { createThread, getUserId } from '/_102025_/l2/collabMessagesHelper.js';
import { getThreadByName } from '/_102025_/l2/collabMessagesIndexedDB.js';
import { getTemporaryContext } from '/_102027_/l2/aiAgentHelper.js';
import { openElementInServiceDetails } from '/_102027_/l2/libCommom.js';
import { ITask, setTask, getTask, getTasksByScope, hasRunning, clearScope, subscribeTaskManager } from '/_102020_/l2/aura/helpers/taskManager.js';
import { canPaintStudioDs, canPreview, createLivePreview } from '/_102020_/l2/aura/plugins/helpers/dsLivePreview.js';
import { holdAppDesignSystem } from '/_102033_/l2/cbe/studioDesignSystem.js';
import { collectUsedTokens, pageRegion } from '/_102020_/l2/aura/plugins/helpers/dsUsedTokens.js';
import { NAV3_TAB_CHANGE_EVENT } from '/_102033_/l2/shared/nav3ActiveTab.js';
import { siteProjectFromBoot } from '/_102033_/l2/shared/siteProject.js';
import { assetUrl, categoryOf, isProjectMediaFile } from '/_102020_/l2/aura/plugins/helpers/assetsMediaCore.js';
import { fontFromFileName, roleFromFamily } from '/_102020_/l2/aura/plugins/helpers/fontFileName.js';
import { readConfig, writeConfig } from '/_102020_/l2/aura/plugins/helpers/configIo.js';
import { designSystemNames, withModuleDesignSystems } from '/_102020_/l2/aura/plugins/helpers/dsConfigList.js';
import { groupColorRows, splitState, type ColorGroup } from '/_102020_/l2/aura/plugins/helpers/dsColorGroups.js';
import {
    AA, AAA, SURFACES, SURFACE_TEXTS, adjustForContrast, belowAA, contrastLevel, contrastRatio, findColorPairs, formatRatio, modeValue,
    type ColorPair, type ContrastLevel, type ContrastMode,
} from '/_102020_/l2/aura/plugins/helpers/dsContrast.js';
import {
    UNIT_MAX_PX, UNIT_MIN_PX, UNIT_PRESETS, UNIT_STEP_PX, clampUnitPx, lengthPx, lineHeightCss, lineHeightMultiple, lineHeightValue,
    loadedWeights, nameMismatch, sizeMultiple, sizePx, sizeValue, stepLineHeight, stepMultiple, trimNumber, unitValue, weightNumber,
    familyCss, firstFamily, fontFallback, pickerPreviewUrl, weightsToLoad,
} from '/_102020_/l2/aura/plugins/helpers/dsTypeScale.js';
import {
    BREAKPOINT_RULER_PX, RADIUS_INTENSITY_MAX, RADIUS_INTENSITY_STEP, RADIUS_KEYS, RADIUS_PRESETS, SHADOW_KEYS, SHADOW_PRESETS,
    SPACE_PRESETS, SPACE_UNIT_MAX_PX, SPACE_UNIT_MIN_PX, SPACE_UNIT_STEP_PX, breakpointPercent, clampSpaceUnitPx, isBreakpointToken,
    isSpaceToken, isTransitionToken, radiusAtIntensity, radiusIntensity, radiusPresetOf, radiusValue, shadowCss, shadowPresetOf,
    spaceMultiple, spaceNameMismatch, spacePx, spaceValue, stepSpace, stepTransition, transitionSeconds, transitionValue,
} from '/_102020_/l2/aura/plugins/helpers/dsGlobalPresets.js';
import { isNameTaken, nextCopyName } from '/_102020_/l2/aura/plugins/helpers/dsDuplicate.js';
import { createHighlighter, elementsUsingTokens, isMoleculeTag, moleculeHost, moleculeTokenUses, tokensForElement } from '/_102020_/l2/aura/plugins/helpers/dsTokenInspect.js';
import {
    BORDER_STYLES, ML_GROUP_ORDER, classifyMlToken, colorMapToRows, isComponentToken, literalFallback, loadMoleculeTokenCatalog, mlTokenGroup,
    parseDurationMs, parseLength, partitionMlRows, ratioMax, removeMlToken, roleOf, suggestRoles, upsertMlToken, valueMapToRows,
    isLengthValue, type MlTokenGroup, type MlTokenType, type MlUse,
    baseMoleculeTag, componentKey, componentMapToRows, componentRowsToMap, flattenComponents, removeComponentToken, upsertComponentToken,
    withSuffixedTags, type ComponentRow, type MoleculeCatalog,
} from '/_102020_/l2/aura/plugins/helpers/dsMoleculeTokens.js';
import { baseName, colorRowsToMap, countByKind, diffTokens, tokenStatus, valueRowsToMap, type ChangeKind, type KeyChange, type TokenMaps, type TokenSection } from '/_102020_/l2/aura/plugins/helpers/dsDiff.js';
import { parseTokenQuery, rowMatchesQuery, type SearchableRow } from '/_102020_/l2/aura/plugins/helpers/dsTokenSearch.js';
import '/_102020_/l2/aura/plugins/navHeader.js';
import type { INavOption } from '/_102020_/l2/aura/plugins/helpers/navHeaderList.js';
import { offerTour } from '/_102027_/l2/tour/tour.js';
import '/_102027_/l2/tour/tourHelp.js';
import { DESIGN_SYSTEM_TOUR } from '/_102020_/l2/aura/tour/tours.js';

// DESIGN SYSTEM = the entries of `_<project>_/l2/designSystem.ts` — the SINGLE home of
// identity + styling tokens. This plugin edits those entries DIRECTLY (token names are
// free-form; a `_dark-<token>` key is the dark value of `<token>`; `fonts` declares font
// loading). l5/project.json only keeps a per-DS bucket (generation config, if any),
// correlated by `dsIndex`. The DS knob mirrors the layout knob: 0 = All, dsIndex… = edit,
// last slot = Add.

// ─── i18n ─────────────────────────────────────────────────────────────
/// **collab_i18n_start**
const message_en = {
    title: 'UI · User Interface',
    desc: 'The design systems of this project — tokens live in designSystem.ts.',
    needsProject: 'Select a project first to see its design systems.',
    allTitle: 'All Design Systems',
    allDesc: 'Design systems found in this project\'s designSystem.ts.',
    addTitle: 'New Design System',
    addDesc: 'Create a design system: name it and edit its tokens.',
    noDs: 'No design systems yet — designSystem.ts has no entries.',
    loading: 'Loading design systems…',
    nameLabel: 'Name',
    namePlaceholder: 'e.g. sunset',
    nameRequired: 'Give the design system a name.',
    descLabel: 'Description',
    descPlaceholder: 'What this design system is for (optional)',
    colorsTitle: 'Colors',
    colorsTag: 'light / dark',
    tokenCol: 'Token',
    valueCol: 'Value',
    light: 'Light',
    dark: 'Dark',
    darkHint: 'empty = no dark value (light is used in both modes)',
    addToken: '+ Add token',
    typographyTitle: 'Typography',
    typographyTag: 'tokens',
    fontsTitle: 'Font loading',
    fontsTag: '@import / @font-face',
    fontsHint: 'Families that must be LOADED (google/custom). The family value itself is a normal typography token.',
    addFont: '+ Add font',
    fontRolePlaceholder: 'role (e.g. display)',
    fontSource: 'Source',
    fontFamily: 'Family',
    fontFamilyPlaceholder: 'Type any Google font…',
    fontFallback: 'Fallback',
    fontWeights: 'Weights',
    fontUrl: 'Font URL',
    fontUrlPlaceholder: 'https://…/font.css',
    fontUrlHint: 'Stylesheet URL (@import). For a font file of the project, use Files below.',
    fontFiles: 'Files',
    fontFilesHint: 'Font files of the project (Assets → Media). One per weight / style.',
    fontFilesEmpty: 'No font in Assets → Media yet: upload a .woff2, .woff, .ttf or .otf there.',
    fontFileAdd: '+ Add file',
    fontFileWeight: 'Weight',
    fontFileStyle: 'Style',
    fontIncomplete: 'Fill in the role and the family — without them this font is not saved.',
    fontFillFromFile: 'Fill from the file',
    globalTitle: 'Global',
    globalTag: 'spacing · misc',
    save: 'Save design system',
    create: 'Create design system',
    saving: 'Saving…',
    saveError: 'Could not save the design system.',
    saveRefused: 'Not saved, so the other design systems are not lost: the project file is in a format that cannot be read safely. Open it in the code editor or ask for help.',
    dsListError: 'Design system saved, but the list of design systems in l5/config.json was not updated — it will be on the next save.',
    tokensSuffix: 'tokens',
    paletteTitle: 'Palette',
    paletteTag: 'brand',
    paletteHint: 'Brand colors. Click a swatch to edit, + to add, hover to remove. Used by "Generate with AI".',
    aiTitle: 'Generate with AI',
    aiTag: 'palette → tokens',
    aiHint: 'The AI maps the palette (and optional brief) to the mandatory tokens and fills this form as a draft — review and save.',
    aiBriefPlaceholder: 'optional: sophisticated law firm, dark tones, serif display…',
    aiUsePalette: 'Use the palette above as brand colors',
    aiGenerate: 'Generate',
    aiGenerating: 'Generating…',
    aiError: 'Could not generate the design system. Try again.',
    mandatoryHint: 'Mandatory token — value editable, cannot be removed.',
    aiDraftReady: 'Draft generated — review the tokens below and save.',
    followTask: 'Follow task',
    unsavedChanges: 'Unsaved changes',
    saveNow: 'Save now',
    savedOk: 'Design system saved.',
    discardDraft: 'Discard draft',
    undoChanges: 'Undo changes',
    scopeNote: 'Tokens are shared: a change here applies to every module and page of this project that uses this design system.',
    livePreviewOn: 'Live preview on — the app already shows your edits; save to keep them.',
    livePreviewOff: 'This is not the design system active in the app — edits show only after saving and activating it.',
    usedOnPage: 'Used on the current page',
    onlyUsed: 'Only tokens used on this page',
    useFont: 'Use font',
    useFontIn: 'Apply to',
    fontInUse: 'In use',
    statesLabel: 'states',
    recalcStates: 'Recalculate states',
    recalcAll: 'Recalculate all states',
    recalcNeedsHex: 'Needs a hex base color (#rrggbb) — states are derived from it.',
    recalcHint: 'Rewrites hover/focus/disabled (light and dark) from the base color.',
    searchPlaceholder: 'Search token…  (=value)',
    searchHint: 'Name substring. Start with = to search values (e.g. =#1273d4). Esc clears, Ctrl+F focuses.',
    searchOf: 'of',
    noMatch: 'No tokens match',
    viewGrouped: 'Grouped',
    viewVisual: 'Visual',
    tabComponents: 'Components',
    tabUnsaved: 'Unsaved changes in this tab',
    tabHits: '{n} result(s) in this tab',
    scopeShortOn: 'Live preview · tokens shared by the whole project',
    scopeShortOff: 'Not active in the app · tokens shared by the whole project',
    duplicate: 'Duplicate',
    duplicateHint: 'Create a new design system starting from a copy of this one',
    copyOf: 'Copy of {n}: everything is already filled in. Change what you want and create it.',
    startFromScratch: 'Start from scratch',
    dupReplaceDraft: 'There is an unsaved draft in "New Design System" ({d}). Duplicating {n} replaces it.',
    dupReplace: 'Replace',
    dupCancel: 'Cancel',
    nameTaken: 'A design system with this name already exists.',
    untitledDraft: 'untitled',
    globalViewHint: 'Visual: spacing, radius, shadow, transition and breakpoints with a preview. List: every token as name and value.',
    globalSpace: 'Spacing',
    globalSpaceHint: 'Changes every spacing together. 1 unit = {px}px.',
    globalSpaceOwn: 'space-base-unit has its own value ({v}): edit it in the List.',
    spacePreset_compact: 'Compact',
    spacePreset_comfortable: 'Comfortable',
    spacePreset_airy: 'Airy',
    globalRadius: 'Radius',
    radiusIntensity: 'Intensity',
    radiusHint: 'Scales small, medium and large keeping their proportion. radius-pill stays fixed.',
    radiusPreset_square: 'Square',
    radiusPreset_soft: 'Soft',
    radiusPreset_rounded: 'Rounded',
    radiusPreset_round: 'Very round',
    radiusFixed: 'fixed',
    globalShadow: 'Shadow',
    shadowPreset_flat: 'Flat',
    shadowPreset_subtle: 'Subtle',
    shadowPreset_strong: 'Strong',
    shadowLight: 'light',
    shadowDark: 'dark',
    globalTransition: 'Transition',
    transitionPlay: 'Play at this speed',
    globalBreakpoints: 'Breakpoints',
    globalBreakpointsHint: 'Screen width where the layout changes.',
    typoViewHint: 'Visual: each token with a sample at its real size. List: every token as name and value.',
    typoFamily: 'Family',
    typoGeneral: 'General size',
    typoGeneralHint: 'Changes every size together. 1 unit = {px}px.',
    typoGeneralOwn: 'font-base-unit has its own value ({v}): edit it in the List.',
    typoPreset_compact: 'Compact',
    typoPreset_default: 'Default',
    typoPreset_roomy: 'Roomy',
    typoSizes: 'Sizes',
    typoSizesHint: 'Above 40px the sample is cut; the px beside it is the real value.',
    typoNameMismatch: '≠ name',
    typoNameMismatchHint: 'The real size does not match the number in the token name.',
    typoOwn: 'own',
    typoOwnHint: 'Own value ({v}): edit it in the List.',
    typoLineHeight: 'Line height',
    typoWeight: 'Weight',
    typoNotLoaded: 'not loaded',
    typoNotLoadedHint: 'The font card does not load this weight; the browser fakes it (blurry, or the same as the nearest one).',
    typoOthers: '{n} other token(s): see the List.',
    typoSample: 'Order approved',
    typoParagraph: 'Your order was approved and is already being picked in the warehouse.',
    typoFamilySample: 'Orders this week: 1,284 items',
    fontPickSearch: 'Search a font…',
    fontPickLoaded: 'Loaded in the DS',
    fontPickGoogle: 'Google Fonts',
    fontPickSystem: 'System',
    fontPickOther: 'Use "{f}" from Google Fonts',
    fontPickLoadedBadge: 'loaded',
    fontPickHint: 'Click to change the font',
    fontPickDone: '{f} loaded from Google (weights {w}) and applied to {t}.',
    viewFlat: 'List',
    viewContrast: 'Contrast',
    contrastNoPairs: 'This design system has no -bg/-text pair to measure.',
    viewHint: 'Grouped: one row per role, states inside. List: every token on its own row. Contrast: only the -bg/-text pairs, measured.',
    inspect: 'Inspect',
    inspectHint: 'Click an element of the page to see the tokens it reads. Esc exits.',
    inspectPick: 'Click an element of the page…',
    inspectOwn: 'Own',
    inspectInherited: 'Inherited',
    inspectNone: 'No design-system token on this element.',
    hoverHint: 'Hover a token to outline where the page uses it.',
    identityTitle: 'Identification',
    filterTitle: 'Filter tokens',
    inspectTitle: 'Inspect page',
    changedN: 'changed',
    addedN: 'new',
    removedN: 'removed',
    revertRow: 'Back to the saved value',
    removedTitle: 'Removed',
    restore: 'Restore',
    newBadge: 'new',
    diffHint: 'Show what changed',
    mlComponent: 'component',
    mlComponentHint: 'Tokens this component uses. A token applies to ALL components that read it — the number says how many.',
    mlNoTokens: 'This component reads no component token.',
    mlDefault: 'default',
    mlDefaultHint: 'The component\'s own default (the fallback in its CSS)',
    mlInDs: 'in DS',
    mlInDsHint: 'Value set in the design system',
    mlAdd: '+ DS',
    mlEditBtn: 'edit',
    mlReaders: 'components that read this token',
    mlReadersPage: 'components on this page that read this token (molecule catalog unavailable)',
    mlGoesTo: 'Goes to the theme',
    mlChangesN: 'Changes {n} components of this project.',
    mlChangesAll: 'Applies to every component that reads it.',
    mlAddToDs: 'Add to design system',
    mlCancel: 'Cancel',
    mlClose: 'Close',
    mlRemove: 'Remove — the components go back to their default',
    mlRoleLabel: 'A design-system role (switches by itself in dark mode):',
    mlRoleMore: 'more…',
    mlFixedLabel: 'or a fixed color, as in the theme Colors — light and dark:',
    mlDarkEmpty: 'Empty dark = the light value is used.',
    mlDsMeasure: 'or a design-system measure',
    mlRole: 'role',
    mlElementSummary: 'clicked element: {label} — own and inherited tokens',
    mlSectionTitle: 'Component tokens',
    mlSectionTag: 'molecules',
    mlSectionTheme: 'Theme {name} · colors have light and dark',
    mlSectionEmpty: 'This theme gives no value to component tokens yet.',
    mlSectionAddHint: 'To add a token, inspect a component on the page.',
    contrastFailN: '{n} pair(s) below AA (light + dark)',
    contrastAllOk: 'All pairs pass AA in both modes',
    contrastAll: 'All',
    contrastOnlyFail: 'Only below AA',
    contrastNoFail: 'No pair below AA.',
    contrastHint: 'WCAG 2.x contrast of the pair: AAA ≥ 7 · AA ≥ 4.5 · AA large ≥ 3 (large or bold text only).',
    contrastUnmeasured: 'Not measured: only hex colors (#rrggbb) are measured.',
    contrastLevel_aaa: 'AAA',
    contrastLevel_aa: 'AA',
    contrastLevel_large: 'AA large',
    contrastLevel_fail: 'fail',
    contrastFix: 'Adjust',
    contrastFixTitle: 'Suggested adjustment — hue kept, only the lightness moves:',
    contrastFixText: 'change the text',
    contrastFixBg: 'the background',
    contrastFixAAA: 'aim for AAA',
    contrastApply: 'Apply',
    contrastCancel: 'Cancel',
    contrastBefore: 'Before',
    contrastAfter: 'After',
    contrastFixStates: 'Applying recalculates the -hover/-focus/-disabled states of the changed color.',
    contrastNothingToFix: 'Nothing to adjust: the pair already reaches the target.',
    contrastOver: 'Over {bg}',
    contrastSampleHint: 'The square shows the text over its pair background; the ring is the contrast level.',
    contrastSurfaceTitle: 'Text on surfaces',
    contrastSurfaceHint: 'Top: light · bottom: dark. text-muted is secondary text — AA large is acceptable there.',
    mlGroup_colors: 'Colors',
    mlGroup_border: 'Border & shape',
    mlGroup_focus: 'Focus & state',
    mlGroup_typography: 'Typography',
    mlGroup_motion: 'Motion',
    mlGroup_other: 'Other',
    mlScopeAll: 'All components ({n})',
    mlScopeAllNoCount: 'All components',
    mlScopeOne: 'Only {tag}',
    mlInComponent: 'in this component',
    mlInComponentHint: 'Value only for this component',
    mlHidesAll: 'hides the value for all ({v})',
    mlOnlyFor: 'only for',
    mlOnPage: '{n} on this page',
    mlInsideToo: 'Also applies to components inside it.',
    mlAllValue: 'In the DS for all:',
    mlAllValueKeeps: '— still applies to the others.',
    mlAddToComponent: 'Add to this component',
    mlRemoveOne: 'Remove — this component goes back to the value for all, or to its default',
    mlForAll: 'For all',
    mlForOne: 'Only for one component',
    mlNotInCatalog: 'not in the molecule catalog',
};
type MessageType = typeof message_en;
const messages: Record<string, MessageType> = {
    en: message_en,
    pt: {
        title: 'UI · User Interface',
        desc: 'Os design systems deste projeto — os tokens moram no designSystem.ts.',
        needsProject: 'Selecione um projeto primeiro para ver os design systems.',
        allTitle: 'Todos os Design Systems',
        allDesc: 'Design systems encontrados no designSystem.ts do projeto.',
        addTitle: 'Novo Design System',
        addDesc: 'Crie um design system: dê um nome e edite os tokens.',
        noDs: 'Nenhum design system ainda — o designSystem.ts não tem entradas.',
        loading: 'Carregando design systems…',
        nameLabel: 'Nome',
        namePlaceholder: 'ex.: sunset',
        nameRequired: 'Dê um nome ao design system.',
        descLabel: 'Descrição',
        descPlaceholder: 'Para que serve este design system (opcional)',
        colorsTitle: 'Cores',
        colorsTag: 'light / dark',
        tokenCol: 'Token',
        valueCol: 'Valor',
        light: 'Light',
        dark: 'Dark',
        darkHint: 'vazio = sem valor dark (o light vale nos dois modos)',
        addToken: '+ Adicionar token',
        typographyTitle: 'Tipografia',
        typographyTag: 'tokens',
        fontsTitle: 'Carregamento de fontes',
        fontsTag: '@import / @font-face',
        fontsHint: 'Famílias que precisam ser CARREGADAS (google/custom). O valor da família é um token normal de tipografia.',
        addFont: '+ Adicionar fonte',
        fontRolePlaceholder: 'papel (ex.: display)',
        fontSource: 'Origem',
        fontFamily: 'Família',
        fontFamilyPlaceholder: 'Digite qualquer fonte do Google…',
        fontFallback: 'Fallback',
        fontWeights: 'Pesos',
        fontUrl: 'URL da fonte',
        fontUrlPlaceholder: 'https://…/font.css',
        fontUrlHint: 'URL de stylesheet (@import). Para um arquivo de fonte do projeto, use Arquivos abaixo.',
        fontFiles: 'Arquivos',
        fontFilesHint: 'Arquivos de fonte do projeto (Assets → Mídia). Um por peso / estilo.',
        fontFilesEmpty: 'Nenhuma fonte em Assets → Mídia ainda: envie um .woff2, .woff, .ttf ou .otf lá.',
        fontFileAdd: '+ Adicionar arquivo',
        fontFileWeight: 'Peso',
        fontFileStyle: 'Estilo',
        fontIncomplete: 'Preencha o papel e a família — sem eles esta fonte não é salva.',
        fontFillFromFile: 'Preencher pelo arquivo',
        globalTitle: 'Global',
        globalTag: 'espaçamento · outros',
        save: 'Salvar design system',
        create: 'Criar design system',
        saving: 'Salvando…',
        saveError: 'Não foi possível salvar o design system.',
        saveRefused: 'Não salvei para não perder os outros design systems: o arquivo do projeto está num formato que não consigo ler com segurança. Abra-o no editor de código ou peça ajuda.',
        dsListError: 'Design system salvo, mas a lista de design systems do l5/config.json não foi atualizada — será no próximo salvar.',
        tokensSuffix: 'tokens',
        paletteTitle: 'Paleta',
        paletteTag: 'marca',
        paletteHint: 'Cores da marca. Clique num quadro para editar, + adiciona, passe o mouse para remover. Usada pelo "Gerar com IA".',
        aiTitle: 'Gerar com IA',
        aiTag: 'paleta → tokens',
        aiHint: 'A IA mapeia a paleta (e um brief opcional) para os tokens obrigatórios e preenche este formulário como rascunho — revise e salve.',
        aiBriefPlaceholder: 'opcional: escritório de advocacia sofisticado, tons escuros, display serifada…',
        aiUsePalette: 'Usar a paleta acima como cores da marca',
        aiGenerate: 'Gerar',
        aiGenerating: 'Gerando…',
        aiError: 'Não foi possível gerar o design system. Tente novamente.',
        mandatoryHint: 'Token obrigatório — valor editável, não pode ser removido.',
        aiDraftReady: 'Rascunho gerado — revise os tokens abaixo e salve.',
        followTask: 'Acompanhar task',
        unsavedChanges: 'Alterações não salvas',
        saveNow: 'Salvar agora',
        savedOk: 'Design system salvo.',
        discardDraft: 'Descartar rascunho',
        undoChanges: 'Desfazer alterações',
        scopeNote: 'Os tokens são compartilhados: alterar aqui vale para todos os módulos e páginas deste projeto que usam este design system.',
        livePreviewOn: 'Prévia ao vivo ligada — o app já mostra as alterações; salve para mantê-las.',
        livePreviewOff: 'Este não é o design system ativo no app — as alterações só aparecem depois de salvar e ativá-lo.',
        usedOnPage: 'Usado na página atual',
        onlyUsed: 'Só os usados nesta página',
        useFont: 'Usar fonte',
        useFontIn: 'Aplicar em',
        fontInUse: 'Em uso',
        statesLabel: 'estados',
        recalcStates: 'Recalcular estados',
        recalcAll: 'Recalcular todos os estados',
        recalcNeedsHex: 'Precisa de uma cor base em hex (#rrggbb) — os estados são derivados dela.',
        recalcHint: 'Reescreve hover/focus/disabled (light e dark) a partir da cor base.',
        searchPlaceholder: 'Buscar token…  (=valor)',
        searchHint: 'Parte do nome. Comece com = para buscar pelo valor (ex.: =#1273d4). Esc limpa, Ctrl+F foca.',
        searchOf: 'de',
        noMatch: 'Nenhum token encontrado',
        viewGrouped: 'Agrupado',
        viewVisual: 'Visual',
        tabComponents: 'Componentes',
        tabUnsaved: 'Alterações não salvas nesta aba',
        tabHits: '{n} resultado(s) nesta aba',
        scopeShortOn: 'Prévia ao vivo · tokens compartilhados por todo o projeto',
        scopeShortOff: 'Não está ativo no app · tokens compartilhados por todo o projeto',
        duplicate: 'Duplicar',
        duplicateHint: 'Criar um design system novo a partir de uma cópia deste',
        copyOf: 'Cópia de {n}: tudo já está preenchido. Mude o que quiser e crie.',
        startFromScratch: 'Começar do zero',
        dupReplaceDraft: 'Há um rascunho não salvo em "Novo Design System" ({d}). Duplicar {n} substitui esse rascunho.',
        dupReplace: 'Substituir',
        dupCancel: 'Cancelar',
        nameTaken: 'Já existe um design system com esse nome.',
        untitledDraft: 'sem nome',
        globalViewHint: 'Visual: espaçamento, raio, sombra, transição e breakpoints com prévia. Lista: cada token como nome e valor.',
        globalSpace: 'Espaçamento',
        globalSpaceHint: 'Muda todos os espaços juntos. 1 unidade = {px}px.',
        globalSpaceOwn: 'space-base-unit tem um valor próprio ({v}): edite na Lista.',
        spacePreset_compact: 'Compacto',
        spacePreset_comfortable: 'Confortável',
        spacePreset_airy: 'Arejado',
        globalRadius: 'Raio',
        radiusIntensity: 'Intensidade',
        radiusHint: 'Multiplica small, medium e large mantendo a proporção. radius-pill fica fixo.',
        radiusPreset_square: 'Reto',
        radiusPreset_soft: 'Suave',
        radiusPreset_rounded: 'Arredondado',
        radiusPreset_round: 'Bem redondo',
        radiusFixed: 'fixo',
        globalShadow: 'Sombra',
        shadowPreset_flat: 'Plano',
        shadowPreset_subtle: 'Sutil',
        shadowPreset_strong: 'Marcado',
        shadowLight: 'claro',
        shadowDark: 'escuro',
        globalTransition: 'Transição',
        transitionPlay: 'Tocar nesta velocidade',
        globalBreakpoints: 'Breakpoints',
        globalBreakpointsHint: 'Largura da tela em que o layout muda.',
        typoViewHint: 'Visual: cada token com uma amostra no tamanho real. Lista: cada token como nome e valor.',
        typoFamily: 'Família',
        typoGeneral: 'Tamanho geral',
        typoGeneralHint: 'Muda todos os tamanhos juntos. 1 unidade = {px}px.',
        typoGeneralOwn: 'font-base-unit tem valor próprio ({v}): edite na Lista.',
        typoPreset_compact: 'Compacto',
        typoPreset_default: 'Padrão',
        typoPreset_roomy: 'Amplo',
        typoSizes: 'Tamanhos',
        typoSizesHint: 'Acima de 40px a amostra é cortada; o px ao lado é o valor real.',
        typoNameMismatch: '≠ nome',
        typoNameMismatchHint: 'O tamanho real não bate com o número no nome do token.',
        typoOwn: 'próprio',
        typoOwnHint: 'Valor próprio ({v}): edite na Lista.',
        typoLineHeight: 'Altura de linha',
        typoWeight: 'Peso',
        typoNotLoaded: 'não carregado',
        typoNotLoadedHint: 'O card da fonte não carrega esse peso; o navegador simula (fica borrado ou igual ao vizinho).',
        typoOthers: '{n} outro(s) token(s): veja na Lista.',
        typoSample: 'Pedido aprovado',
        typoParagraph: 'Seu pedido foi aprovado e já está em separação no estoque.',
        typoFamilySample: 'Pedidos da semana: 1.284 itens',
        fontPickSearch: 'Buscar fonte…',
        fontPickLoaded: 'Já carregadas no DS',
        fontPickGoogle: 'Google Fonts',
        fontPickSystem: 'Do sistema',
        fontPickOther: 'Usar "{f}" do Google Fonts',
        fontPickLoadedBadge: 'carregada',
        fontPickHint: 'Clique para trocar a fonte',
        fontPickDone: '{f} carregada do Google (pesos {w}) e aplicada em {t}.',
        viewFlat: 'Lista',
        viewContrast: 'Contraste',
        contrastNoPairs: 'Este design system não tem par -bg/-text para medir.',
        viewHint: 'Agrupado: uma linha por papel, estados dentro. Lista: cada token na sua linha. Contraste: só os pares -bg/-text, medidos.',
        inspect: 'Inspecionar',
        inspectHint: 'Clique num elemento da página para ver os tokens que ele usa. Esc sai.',
        inspectPick: 'Clique num elemento da página…',
        inspectOwn: 'Próprios',
        inspectInherited: 'Herdados',
        inspectNone: 'Nenhum token do design system neste elemento.',
        hoverHint: 'Passe o mouse num token para contornar onde a página o usa.',
        identityTitle: 'Identificação',
        filterTitle: 'Filtrar tokens',
        inspectTitle: 'Inspecionar página',
        changedN: 'alterados',
        addedN: 'novos',
        removedN: 'removidos',
        revertRow: 'Voltar ao valor salvo',
        removedTitle: 'Removidos',
        restore: 'Restaurar',
        newBadge: 'novo',
        diffHint: 'Ver o que mudou',
        mlComponent: 'componente',
        mlComponentHint: 'Tokens que este componente usa. Um token vale para TODOS os componentes que o leem — o número ao lado diz quantos.',
        mlNoTokens: 'Este componente não lê nenhum token de componente.',
        mlDefault: 'padrão',
        mlDefaultHint: 'O padrão do próprio componente (o fallback no CSS dele)',
        mlInDs: 'no DS',
        mlInDsHint: 'Valor definido no design system',
        mlAdd: '+ DS',
        mlEditBtn: 'editar',
        mlReaders: 'componentes que leem este token',
        mlReadersPage: 'componentes desta página que leem este token (catálogo de moléculas indisponível)',
        mlGoesTo: 'Vai para o tema',
        mlChangesN: 'Muda {n} componentes deste projeto.',
        mlChangesAll: 'Vale para todos os componentes que o leem.',
        mlAddToDs: 'Adicionar ao design system',
        mlCancel: 'Cancelar',
        mlClose: 'Fechar',
        mlRemove: 'Remover — os componentes voltam ao padrão deles',
        mlRoleLabel: 'Um papel do design system (troca sozinho no modo escuro):',
        mlRoleMore: 'mais…',
        mlFixedLabel: 'ou uma cor fixa, como nas Cores do tema — claro e escuro:',
        mlDarkEmpty: 'Escuro vazio = usa o claro.',
        mlDsMeasure: 'ou uma medida do design system',
        mlRole: 'papel',
        mlElementSummary: 'elemento clicado: {label} — tokens próprios e herdados',
        mlSectionTitle: 'Tokens de componentes',
        mlSectionTag: 'moléculas',
        mlSectionTheme: 'Tema {name} · as cores têm claro e escuro',
        mlSectionEmpty: 'Este tema ainda não dá valor a nenhum token de componente.',
        mlSectionAddHint: 'Para adicionar um token, inspecione um componente na página.',
        contrastFailN: '{n} par(es) abaixo de AA (claro + escuro)',
        contrastAllOk: 'Todos os pares passam em AA nos dois modos',
        contrastAll: 'Todos',
        contrastOnlyFail: 'Só abaixo de AA',
        contrastNoFail: 'Nenhum par abaixo de AA.',
        contrastHint: 'Contraste WCAG 2.x do par: AAA ≥ 7 · AA ≥ 4,5 · AA grande ≥ 3 (só texto grande ou negrito).',
        contrastUnmeasured: 'Não medido: só cores hex (#rrggbb) são medidas.',
        contrastLevel_aaa: 'AAA',
        contrastLevel_aa: 'AA',
        contrastLevel_large: 'AA grande',
        contrastLevel_fail: 'falha',
        contrastFix: 'Ajustar',
        contrastFixTitle: 'Ajuste sugerido — o matiz fica, só a luminosidade muda:',
        contrastFixText: 'mexer no texto',
        contrastFixBg: 'no fundo',
        contrastFixAAA: 'mirar AAA',
        contrastApply: 'Aplicar',
        contrastCancel: 'Cancelar',
        contrastBefore: 'Antes',
        contrastAfter: 'Depois',
        contrastFixStates: 'Ao aplicar, os estados -hover/-focus/-disabled da cor alterada são recalculados.',
        contrastNothingToFix: 'Nada a ajustar: o par já atinge o alvo.',
        contrastOver: 'Sobre {bg}',
        contrastSampleHint: 'O quadrado mostra o texto sobre o fundo do par; o anel é o nível de contraste.',
        contrastSurfaceTitle: 'Texto sobre superfícies',
        contrastSurfaceHint: 'Em cima: claro · embaixo: escuro. text-muted é texto secundário — AA grande é aceitável nele.',
        mlGroup_colors: 'Cores',
        mlGroup_border: 'Borda e forma',
        mlGroup_focus: 'Foco e estado',
        mlGroup_typography: 'Tipografia',
        mlGroup_motion: 'Movimento',
        mlGroup_other: 'Outros',
        mlScopeAll: 'Todos os componentes ({n})',
        mlScopeAllNoCount: 'Todos os componentes',
        mlScopeOne: 'Só {tag}',
        mlInComponent: 'neste componente',
        mlInComponentHint: 'Valor só deste componente',
        mlHidesAll: 'esconde o valor para todos ({v})',
        mlOnlyFor: 'só para',
        mlOnPage: '{n} na página',
        mlInsideToo: 'Vale também para componentes dentro dele.',
        mlAllValue: 'No DS para todos:',
        mlAllValueKeeps: '— continua valendo para os outros.',
        mlAddToComponent: 'Adicionar a este componente',
        mlRemoveOne: 'Remover — este componente volta ao valor para todos, ou ao padrão dele',
        mlForAll: 'Para todos',
        mlForOne: 'Só para um componente',
        mlNotInCatalog: 'não está no catálogo de moléculas',
    },
    es: {
        title: 'UI · User Interface',
        desc: 'Los design systems de este proyecto — los tokens viven en designSystem.ts.',
        needsProject: 'Seleccione un proyecto primero para ver sus design systems.',
        allTitle: 'Todos los Design Systems',
        allDesc: 'Design systems encontrados en el designSystem.ts del proyecto.',
        addTitle: 'Nuevo Design System',
        addDesc: 'Cree un design system: póngale nombre y edite sus tokens.',
        noDs: 'Aún no hay design systems — designSystem.ts no tiene entradas.',
        loading: 'Cargando design systems…',
        nameLabel: 'Nombre',
        namePlaceholder: 'ej.: sunset',
        nameRequired: 'Dale un nombre al design system.',
        descLabel: 'Descripción',
        descPlaceholder: 'Para qué sirve este design system (opcional)',
        colorsTitle: 'Colores',
        colorsTag: 'light / dark',
        tokenCol: 'Token',
        valueCol: 'Valor',
        light: 'Light',
        dark: 'Dark',
        darkHint: 'vacío = sin valor dark (light vale en ambos modos)',
        addToken: '+ Agregar token',
        typographyTitle: 'Tipografía',
        typographyTag: 'tokens',
        fontsTitle: 'Carga de fuentes',
        fontsTag: '@import / @font-face',
        fontsHint: 'Familias que deben CARGARSE (google/custom). El valor de la familia es un token normal de tipografía.',
        addFont: '+ Agregar fuente',
        fontRolePlaceholder: 'rol (ej.: display)',
        fontSource: 'Origen',
        fontFamily: 'Familia',
        fontFamilyPlaceholder: 'Escribe cualquier fuente de Google…',
        fontFallback: 'Fallback',
        fontWeights: 'Pesos',
        fontUrl: 'URL de la fuente',
        fontUrlPlaceholder: 'https://…/font.css',
        fontUrlHint: 'URL de stylesheet (@import). Para un archivo de fuente del proyecto, use Archivos abajo.',
        fontFiles: 'Archivos',
        fontFilesHint: 'Archivos de fuente del proyecto (Assets → Medios). Uno por peso / estilo.',
        fontFilesEmpty: 'Todavía no hay fuentes en Assets → Medios: suba un .woff2, .woff, .ttf u .otf allí.',
        fontFileAdd: '+ Agregar archivo',
        fontFileWeight: 'Peso',
        fontFileStyle: 'Estilo',
        fontIncomplete: 'Complete el papel y la familia — sin ellos esta fuente no se guarda.',
        fontFillFromFile: 'Completar desde el archivo',
        globalTitle: 'Global',
        globalTag: 'espaciado · otros',
        save: 'Guardar design system',
        create: 'Crear design system',
        saving: 'Guardando…',
        saveError: 'No se pudo guardar el design system.',
        saveRefused: 'No se guardó para no perder los otros design systems: el archivo del proyecto está en un formato que no se puede leer con seguridad. Ábrelo en el editor de código o pide ayuda.',
        dsListError: 'Design system guardado, pero la lista de design systems del l5/config.json no se actualizó — se hará en el próximo guardado.',
        tokensSuffix: 'tokens',
        paletteTitle: 'Paleta',
        paletteTag: 'marca',
        paletteHint: 'Colores de marca. Clic en un cuadro para editar, + agrega, pasa el mouse para quitar. Usada por "Generar con IA".',
        aiTitle: 'Generar con IA',
        aiTag: 'paleta → tokens',
        aiHint: 'La IA mapea la paleta (y un brief opcional) a los tokens obligatorios y llena este formulario como borrador — revisa y guarda.',
        aiBriefPlaceholder: 'opcional: bufete de abogados sofisticado, tonos oscuros, display con serifa…',
        aiUsePalette: 'Usar la paleta de arriba como colores de marca',
        aiGenerate: 'Generar',
        aiGenerating: 'Generando…',
        aiError: 'No se pudo generar el design system. Inténtalo de nuevo.',
        mandatoryHint: 'Token obligatorio — valor editable, no se puede eliminar.',
        aiDraftReady: 'Borrador generado — revise los tokens abajo y guarde.',
        followTask: 'Seguir tarea',
        unsavedChanges: 'Cambios no guardados',
        saveNow: 'Guardar ahora',
        savedOk: 'Design system guardado.',
        discardDraft: 'Descartar borrador',
        undoChanges: 'Deshacer cambios',
        scopeNote: 'Los tokens son compartidos: un cambio aquí vale para todos los módulos y páginas de este proyecto que usan este design system.',
        livePreviewOn: 'Vista previa en vivo activa — la app ya muestra los cambios; guarde para mantenerlos.',
        livePreviewOff: 'Este no es el design system activo en la app — los cambios solo aparecen después de guardarlo y activarlo.',
        usedOnPage: 'Usado en la página actual',
        onlyUsed: 'Solo los usados en esta página',
        useFont: 'Usar fuente',
        useFontIn: 'Aplicar en',
        fontInUse: 'En uso',
        statesLabel: 'estados',
        recalcStates: 'Recalcular estados',
        recalcAll: 'Recalcular todos los estados',
        recalcNeedsHex: 'Necesita un color base en hex (#rrggbb) — los estados se derivan de él.',
        recalcHint: 'Reescribe hover/focus/disabled (light y dark) a partir del color base.',
        searchPlaceholder: 'Buscar token…  (=valor)',
        searchHint: 'Parte del nombre. Empiece con = para buscar por valor (ej.: =#1273d4). Esc limpia, Ctrl+F enfoca.',
        searchOf: 'de',
        noMatch: 'Ningún token encontrado',
        viewGrouped: 'Agrupado',
        viewVisual: 'Visual',
        tabComponents: 'Componentes',
        tabUnsaved: 'Cambios sin guardar en esta pestaña',
        tabHits: '{n} resultado(s) en esta pestaña',
        scopeShortOn: 'Vista previa en vivo · tokens compartidos por todo el proyecto',
        scopeShortOff: 'No está activo en la app · tokens compartidos por todo el proyecto',
        duplicate: 'Duplicar',
        duplicateHint: 'Crear un design system nuevo a partir de una copia de este',
        copyOf: 'Copia de {n}: todo ya está completo. Cambie lo que quiera y créelo.',
        startFromScratch: 'Empezar de cero',
        dupReplaceDraft: 'Hay un borrador sin guardar en "Nuevo Design System" ({d}). Duplicar {n} lo reemplaza.',
        dupReplace: 'Reemplazar',
        dupCancel: 'Cancelar',
        nameTaken: 'Ya existe un design system con ese nombre.',
        untitledDraft: 'sin nombre',
        globalViewHint: 'Visual: espaciado, radio, sombra, transición y breakpoints con vista previa. Lista: cada token como nombre y valor.',
        globalSpace: 'Espaciado',
        globalSpaceHint: 'Cambia todos los espacios juntos. 1 unidad = {px}px.',
        globalSpaceOwn: 'space-base-unit tiene un valor propio ({v}): edítelo en la Lista.',
        spacePreset_compact: 'Compacto',
        spacePreset_comfortable: 'Cómodo',
        spacePreset_airy: 'Aireado',
        globalRadius: 'Radio',
        radiusIntensity: 'Intensidad',
        radiusHint: 'Multiplica small, medium y large manteniendo la proporción. radius-pill queda fijo.',
        radiusPreset_square: 'Recto',
        radiusPreset_soft: 'Suave',
        radiusPreset_rounded: 'Redondeado',
        radiusPreset_round: 'Muy redondo',
        radiusFixed: 'fijo',
        globalShadow: 'Sombra',
        shadowPreset_flat: 'Plano',
        shadowPreset_subtle: 'Sutil',
        shadowPreset_strong: 'Marcado',
        shadowLight: 'claro',
        shadowDark: 'oscuro',
        globalTransition: 'Transición',
        transitionPlay: 'Reproducir a esta velocidad',
        globalBreakpoints: 'Breakpoints',
        globalBreakpointsHint: 'Ancho de pantalla en el que cambia el layout.',
        typoViewHint: 'Visual: cada token con una muestra en su tamaño real. Lista: cada token como nombre y valor.',
        typoFamily: 'Familia',
        typoGeneral: 'Tamaño general',
        typoGeneralHint: 'Cambia todos los tamaños juntos. 1 unidad = {px}px.',
        typoGeneralOwn: 'font-base-unit tiene un valor propio ({v}): edítelo en la Lista.',
        typoPreset_compact: 'Compacto',
        typoPreset_default: 'Estándar',
        typoPreset_roomy: 'Amplio',
        typoSizes: 'Tamaños',
        typoSizesHint: 'Por encima de 40px la muestra se corta; el px al lado es el valor real.',
        typoNameMismatch: '≠ nombre',
        typoNameMismatchHint: 'El tamaño real no coincide con el número en el nombre del token.',
        typoOwn: 'propio',
        typoOwnHint: 'Valor propio ({v}): edítelo en la Lista.',
        typoLineHeight: 'Altura de línea',
        typoWeight: 'Peso',
        typoNotLoaded: 'no cargado',
        typoNotLoadedHint: 'La tarjeta de la fuente no carga este peso; el navegador lo simula (borroso o igual al más cercano).',
        typoOthers: '{n} token(s) más: vea la Lista.',
        typoSample: 'Pedido aprobado',
        typoParagraph: 'Su pedido fue aprobado y ya se está preparando en el almacén.',
        typoFamilySample: 'Pedidos de la semana: 1.284 artículos',
        fontPickSearch: 'Buscar fuente…',
        fontPickLoaded: 'Ya cargadas en el DS',
        fontPickGoogle: 'Google Fonts',
        fontPickSystem: 'Del sistema',
        fontPickOther: 'Usar "{f}" de Google Fonts',
        fontPickLoadedBadge: 'cargada',
        fontPickHint: 'Haga clic para cambiar la fuente',
        fontPickDone: '{f} cargada de Google (pesos {w}) y aplicada en {t}.',
        viewFlat: 'Lista',
        viewContrast: 'Contraste',
        contrastNoPairs: 'Este design system no tiene un par -bg/-text para medir.',
        viewHint: 'Agrupado: una fila por rol, estados dentro. Lista: cada token en su fila. Contraste: solo los pares -bg/-text, medidos.',
        inspect: 'Inspeccionar',
        inspectHint: 'Haga clic en un elemento de la página para ver los tokens que usa. Esc sale.',
        inspectPick: 'Haga clic en un elemento de la página…',
        inspectOwn: 'Propios',
        inspectInherited: 'Heredados',
        inspectNone: 'Ningún token del design system en este elemento.',
        hoverHint: 'Pase el mouse sobre un token para resaltar dónde lo usa la página.',
        identityTitle: 'Identificación',
        filterTitle: 'Filtrar tokens',
        inspectTitle: 'Inspeccionar página',
        changedN: 'cambiados',
        addedN: 'nuevos',
        removedN: 'eliminados',
        revertRow: 'Volver al valor guardado',
        removedTitle: 'Eliminados',
        restore: 'Restaurar',
        newBadge: 'nuevo',
        diffHint: 'Ver qué cambió',
        mlComponent: 'componente',
        mlComponentHint: 'Tokens que usa este componente. Un token vale para TODOS los componentes que lo leen — el número indica cuántos.',
        mlNoTokens: 'Este componente no lee ningún token de componente.',
        mlDefault: 'predeterminado',
        mlDefaultHint: 'El valor predeterminado del propio componente (el fallback en su CSS)',
        mlInDs: 'en el DS',
        mlInDsHint: 'Valor definido en el design system',
        mlAdd: '+ DS',
        mlEditBtn: 'editar',
        mlReaders: 'componentes que leen este token',
        mlReadersPage: 'componentes de esta página que leen este token (catálogo de moléculas no disponible)',
        mlGoesTo: 'Va al tema',
        mlChangesN: 'Cambia {n} componentes de este proyecto.',
        mlChangesAll: 'Vale para todos los componentes que lo leen.',
        mlAddToDs: 'Agregar al design system',
        mlCancel: 'Cancelar',
        mlClose: 'Cerrar',
        mlRemove: 'Quitar — los componentes vuelven a su valor predeterminado',
        mlRoleLabel: 'Un rol del design system (cambia solo en modo oscuro):',
        mlRoleMore: 'más…',
        mlFixedLabel: 'o un color fijo, como en los Colores del tema — claro y oscuro:',
        mlDarkEmpty: 'Oscuro vacío = se usa el claro.',
        mlDsMeasure: 'o una medida del design system',
        mlRole: 'rol',
        mlElementSummary: 'elemento clicado: {label} — tokens propios y heredados',
        mlSectionTitle: 'Tokens de componentes',
        mlSectionTag: 'moléculas',
        mlSectionTheme: 'Tema {name} · los colores tienen claro y oscuro',
        mlSectionEmpty: 'Este tema aún no da valor a ningún token de componente.',
        mlSectionAddHint: 'Para agregar un token, inspeccione un componente en la página.',
        contrastFailN: '{n} par(es) por debajo de AA (claro + oscuro)',
        contrastAllOk: 'Todos los pares pasan AA en los dos modos',
        contrastAll: 'Todos',
        contrastOnlyFail: 'Solo por debajo de AA',
        contrastNoFail: 'Ningún par por debajo de AA.',
        contrastHint: 'Contraste WCAG 2.x del par: AAA ≥ 7 · AA ≥ 4,5 · AA grande ≥ 3 (solo texto grande o negrita).',
        contrastUnmeasured: 'No medido: solo se miden colores hex (#rrggbb).',
        contrastLevel_aaa: 'AAA',
        contrastLevel_aa: 'AA',
        contrastLevel_large: 'AA grande',
        contrastLevel_fail: 'falla',
        contrastFix: 'Ajustar',
        contrastFixTitle: 'Ajuste sugerido — el matiz se mantiene, solo cambia la luminosidad:',
        contrastFixText: 'cambiar el texto',
        contrastFixBg: 'el fondo',
        contrastFixAAA: 'apuntar a AAA',
        contrastApply: 'Aplicar',
        contrastCancel: 'Cancelar',
        contrastBefore: 'Antes',
        contrastAfter: 'Después',
        contrastFixStates: 'Al aplicar, se recalculan los estados -hover/-focus/-disabled del color cambiado.',
        contrastNothingToFix: 'Nada que ajustar: el par ya alcanza el objetivo.',
        contrastOver: 'Sobre {bg}',
        contrastSampleHint: 'El cuadrado muestra el texto sobre el fondo del par; el anillo es el nivel de contraste.',
        contrastSurfaceTitle: 'Texto sobre superficies',
        contrastSurfaceHint: 'Arriba: claro · abajo: oscuro. text-muted es texto secundario — AA grande es aceptable ahí.',
        mlGroup_colors: 'Colores',
        mlGroup_border: 'Borde y forma',
        mlGroup_focus: 'Foco y estado',
        mlGroup_typography: 'Tipografía',
        mlGroup_motion: 'Movimiento',
        mlGroup_other: 'Otros',
        mlScopeAll: 'Todos los componentes ({n})',
        mlScopeAllNoCount: 'Todos los componentes',
        mlScopeOne: 'Solo {tag}',
        mlInComponent: 'en este componente',
        mlInComponentHint: 'Valor solo de este componente',
        mlHidesAll: 'oculta el valor para todos ({v})',
        mlOnlyFor: 'solo para',
        mlOnPage: '{n} en esta página',
        mlInsideToo: 'Vale también para los componentes dentro de él.',
        mlAllValue: 'En el DS para todos:',
        mlAllValueKeeps: '— sigue valiendo para los demás.',
        mlAddToComponent: 'Agregar a este componente',
        mlRemoveOne: 'Quitar — este componente vuelve al valor para todos, o a su predeterminado',
        mlForAll: 'Para todos',
        mlForOne: 'Solo para un componente',
        mlNotInCatalog: 'no está en el catálogo de moléculas',
    },
};
/// **collab_i18n_end**

// ─── Types ────────────────────────────────────────────────────────────

interface IDsEntry { key: number; dsIndex: string; name: string; description: string; theme: IDesignSystemTokens; }
interface IColorRow { name: string; light: string; dark: string; }   // dark '' = no dark value
interface IValueRow { name: string; value: string; }


const FONT_SOURCES = ['system', 'google', 'custom'];
const GOOGLE_FONTS = [
    'Inter', 'Roboto', 'DM Sans', 'Manrope', 'Work Sans', 'Plus Jakarta Sans', 'Source Sans 3',
    'Space Grotesk', 'Bricolage Grotesque', 'Fraunces', 'Playfair Display', 'Lora', 'Merriweather',
    'JetBrains Mono', 'IBM Plex Mono',
];
const SYSTEM_FONTS = ['system-ui', 'Georgia', 'Times New Roman', 'Arial', 'Helvetica', 'Verdana', 'Courier New'];
const FALLBACKS = ['sans-serif', 'serif', 'monospace'];

// Suggested brand palette to seed the Add view (fully editable; the AI maps it to the tokens).
const STARTER_PALETTE = ['#3B82F6', '#1E293B', '#F8FAFC', '#E2E8F0', '#22C55E'];

// ─── Draft cache (module level, survives DOM re-creation) ─────────────
// An AI-generated draft is NOT persisted until [save]. Leaving the panel (following the task,
// switching knobs) destroys this element, so the draft is kept here and restored on re-entry —
// losing an LLM generation to a navigation is worse than a stale draft the user can discard.
interface IDsDraftCache {
    projectId: number;
    stamp: number;      // bumped on every write — lets a fresh instance spot a draft it has not applied
    name: string; desc: string;
    colors: IColorRow[]; typo: IValueRow[]; global: IValueRow[]; fonts: DsFont[];
    mlColors: IColorRow[]; mlValues: IValueRow[]; components: ComponentRow[];
    palette: string[]; brief: string;
    copyOf?: string;    // the DS this draft was duplicated from (the banner of "New")
}

/** The molecule token whose editor is open: from the inspected component or from the form section. */
interface IMlEditor {
    name: string;
    type: MlTokenType;
    fallback: string;
    from: 'inspect' | 'section';
    // 'all' = color/global (every molecule that reads it); 'component' = theme `components[tag]` only.
    scope: 'all' | 'component';
    tag: string | null;   // base tag of the molecule the editor belongs to (null = opened for the value for all)
    light: string; dark: string; value: string;   // the values on screen (a draft until added, when not in the DS yet)
}
const COLOR_VIEW_KEY = 'aura-ds-editor-color-view';

type ColorView = 'grouped' | 'flat' | 'contrast';

function readColorView(): ColorView {
    try {
        const v = localStorage.getItem(COLOR_VIEW_KEY);
        return v === 'flat' || v === 'contrast' ? v : 'grouped';
    } catch { return 'grouped'; }
}

function writeColorView(view: ColorView): void {
    try { localStorage.setItem(COLOR_VIEW_KEY, view); } catch { /* storage blocked — the choice lasts this session only */ }
}

const EDITOR_TAB_KEY = 'aura-ds-editor-tab';

type EditorTab = 'colors' | 'typography' | 'global' | 'components';
const EDITOR_TABS: readonly EditorTab[] = ['colors', 'typography', 'global', 'components'];

function readEditorTab(): EditorTab {
    try {
        const v = localStorage.getItem(EDITOR_TAB_KEY) as EditorTab | null;
        return v && EDITOR_TABS.includes(v) ? v : 'colors';
    } catch { return 'colors'; }
}

function writeEditorTab(tab: EditorTab): void {
    try { localStorage.setItem(EDITOR_TAB_KEY, tab); } catch { /* storage blocked — the choice lasts this session only */ }
}

const TYPO_VIEW_KEY = 'aura-ds-editor-typo-view';

type TypoView = 'visual' | 'list';

function readTypoView(): TypoView {
    try { return localStorage.getItem(TYPO_VIEW_KEY) === 'list' ? 'list' : 'visual'; } catch { return 'visual'; }
}

function writeTypoView(view: TypoView): void {
    try { localStorage.setItem(TYPO_VIEW_KEY, view); } catch { /* storage blocked — the choice lasts this session only */ }
}

const GLOBAL_VIEW_KEY = 'aura-ds-editor-global-view';

function readGlobalView(): TypoView {
    try { return localStorage.getItem(GLOBAL_VIEW_KEY) === 'list' ? 'list' : 'visual'; } catch { return 'visual'; }
}

function writeGlobalView(view: TypoView): void {
    try { localStorage.setItem(GLOBAL_VIEW_KEY, view); } catch { /* storage blocked — the choice lasts this session only */ }
}

let _draftCache: IDsDraftCache | null = null;
let _draftStamp = 0;

// ─── Component ───────────────────────────────────────────────────────

@customElement('aura--plugins--select-design-system-102020')
export class PluginSelectDesignSystem extends StateLitElement {

    @property({ attribute: false }) projectId: number | null = null;
    @property({ attribute: false }) value: number | null = 0;

    @state() private _entries: IDsEntry[] = [];
    @state() private _loading = false;

    // ── working model (edit + add share it) — mirrors ONE theme entry ──
    @state() private _name = '';
    @state() private _desc = '';
    @state() private _colors: IColorRow[] = [];
    @state() private _typo: IValueRow[] = [];
    @state() private _global: IValueRow[] = [];
    @state() private _fonts: DsFont[] = [];
    // Molecule tokens (`ml-*`): they live in `color` / `global` of the theme like any token, but the
    // form shows them apart — out of the Colors and Global rows, into "Component tokens".
    @state() private _mlColors: IColorRow[] = [];
    @state() private _mlValues: IValueRow[] = [];
    // Values for ONE kind of molecule (theme `components`), keyed by base tag.
    @state() private _components: ComponentRow[] = [];

    @state() private _editingKey: number | null = null;   // which DS the form is synced to
    @state() private _nameError = false;
    // The name is in use by another design system (shown with _nameError).
    @state() private _nameTaken = false;
    // "New" holds a copy of this design system (from Duplicate) — kept in the draft cache with the rest.
    @state() private _copyOf: string | null = null;
    // Duplicate asked while an unsaved draft sits in "New": the entry waiting for the user's answer.
    @state() private _dupConfirm: IDsEntry | null = null;
    @state() private _saving = false;
    @state() private _saveError = '';
    // Nothing here is persisted until [save] — track it so the sticky bar can SAY so (the save
    // button used to sit at the very bottom of a long form and was easy to miss).
    @state() private _dirty = false;
    @state() private _saved = false;
    // Which DS the confirmation belongs to: saving a NEW DS re-syncs the form to the fresh entry
    // (value changes → _loadFromEntry), and the confirmation must survive that round trip.
    private _savedKey: number | null = null;

    // ── AI generation (Add view): palette → agentGenerateDs → draft loaded into this form ──
    @state() private _palette: string[] = [];
    @state() private _aiBrief = '';
    @state() private _aiUsePalette = true;
    @state() private _generating = false;
    @state() private _genError = '';
    private _threadCache = new Map<string, Promise<any>>();
    private _unsubTasks: (() => void) | undefined;
    private _appliedStamp = 0;   // last draft stamp this instance has in the form

    // ── live preview: edits of the app's ACTIVE DS repaint the app before [save] ──
    private _live = createLivePreview(document);
    private _liveTimer: ReturnType<typeof setTimeout> | undefined;

    // ── tokens the page on screen reads (CSSOM scan of the app's content region) ──
    @state() private _used: Set<string> = new Set();
    @state() private _onlyUsed = false;
    // Color roles expanded to show their -hover/-focus/-disabled rows (UI only, keyed by base name).
    @state() private _openGroups: Set<string> = new Set();
    // Colors view: one row per role (states inside) or the flat list of every token. Per-viewer preference.
    @state() private _colorView: ColorView = readColorView();
    @state() private _typoView: TypoView = readTypoView();
    @state() private _globalView: TypoView = readGlobalView();
    // The editor's tabs: the one picked (remembered) and the query the pick was made under — a search only jumps to the
    // first tab with results while the user has not picked a tab for that same query.
    @state() private _editorTab: EditorTab = readEditorTab();
    private _tabPickedForQuery: string | null = null;
    // The font picker of the visual view: the family token it is open on, the search, the last "loaded" note.
    @state() private _fontPickToken: string | null = null;
    @state() private _fontPickQuery = '';
    @state() private _fontPickNote = '';
    // Contrast of the -bg/-text pairs: only the failing ones, and the "Adjust" box open on one role.
    @state() private _contrastOnlyFail = false;
    @state() private _contrastFixRole: string | null = null;
    @state() private _contrastFixMove: 'text' | 'bg' = 'text';
    @state() private _contrastFixAAA = false;
    // -text rows (base and hover/focus states) that show the pair sample in their cells; set by the grouped render.
    private _samples = new Map<string, { pair: ColorPair; bg: string; base: boolean }>();
    // Token ↔ page element: hover a row to outline its elements; inspect mode picks an element.
    private _hl = createHighlighter(document);
    @state() private _inspecting = false;
    @state() private _inspected: { label: string; own: string[]; inherited: string[] } | null = null;
    private _inspectedEl: Element | null = null;
    // The molecule holding the inspected element, and every `--ml-*` it reads.
    @state() private _molecule: { tag: string; base: string; uses: MlUse[] } | null = null;
    @state() private _mlEditor: IMlEditor | null = null;
    // How many molecules read each token: the stor catalog (once per session), else the page on screen.
    @state() private _mlCatalog: MoleculeCatalog | null = null;
    private _mlCatalogAsked = false;
    // What changed since the DS was loaded/saved: the form as loaded is the baseline (null in Add — all new).
    private _baseline: { colors: IColorRow[]; typo: IValueRow[]; global: IValueRow[]; mlColors: IColorRow[]; mlValues: IValueRow[]; components: ComponentRow[]; maps: TokenMaps; name: string; desc: string; fonts: string } | null = null;
    private _formVersion = 0;
    private _diffMemo: { version: number; changes: KeyChange[]; status: Record<TokenSection, Map<string, ChangeKind>>; counts: Record<ChangeKind, number> } | null = null;
    @state() private _showDiff = false;
    // Token search (name; `=` prefix = value). Combines (AND) with "only used on this page".
    @state() private _query = '';
    private _usedObserver: MutationObserver | undefined;
    private _usedTimer: ReturnType<typeof setTimeout> | undefined;

    connectedCallback() {
        super.connectedCallback();
        // The sticky save bar needs a block-level host: the custom element is unknown to the
        // browser (light DOM render root), so it would default to `display:inline`.
        this.style.display = 'block';
        this._unsubTasks = subscribeTaskManager(() => { this._adoptDraft(); this.requestUpdate(); });
        if (this.projectId) this._load(this.projectId);
        this._startUsedScan();
        this.addEventListener('keydown', this._onEditorKeydown);
        window.addEventListener(NAV3_TAB_CHANGE_EVENT, this._onTabChange);
    }

    /**
     * Another nav3 tab on screen is another page: the scan, the highlight and the inspection all belong to the page
     * they were made on. Only local state changes here — nothing is written to the Aura state.
     */
    private _onTabChange = () => {
        this._stopInspect();
        this._hl.clear();
        this._stopUsedScan();
        this._startUsedScan();
    };

    /** Ctrl/Cmd+F while focus is INSIDE the editor jumps to the token search (the browser's find elsewhere). */
    private _onEditorKeydown = (e: KeyboardEvent) => {
        if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'f') return;
        const input = this.querySelector<HTMLInputElement>('[data-ds-search]');
        if (!input) return;
        e.preventDefault();
        input.focus();
        input.select();
    };

    disconnectedCallback() {
        super.disconnectedCallback();
        this._unsubTasks?.();
        this._revertLivePreview();
        this._stopUsedScan();
        this.removeEventListener('keydown', this._onEditorKeydown);
        window.removeEventListener(NAV3_TAB_CHANGE_EVENT, this._onTabChange);
        this._stopInspect();
        this._hl.destroy();
    }

    // ── token ↔ element ────────────────────────────────────────────────
    private get _tokensCss(): string { return document.getElementById('ds-tokens')?.textContent ?? ''; }

    /** Outline the page elements that read these tokens (a row hover). Inspect mode owns the overlay. */
    private _hoverTokens(names: string[]): void {
        if (this._inspecting) return;
        const region = pageRegion(document);
        const wanted = names.map(n => n.trim()).filter(Boolean);
        if (!region || !wanted.length) return;
        try {
            this._hl.show(elementsUsingTokens(region, document, wanted, this._tokensCss), 'hover');
        } catch (err) {
            console.debug('[selectDesignSystem] token highlight skipped', err);
        }
    }

    private _unhoverTokens(): void {
        if (this._inspecting) return;
        this._hl.clear();
    }

    private _toggleInspect(): void {
        if (this._inspecting) this._stopInspect();
        else this._startInspect();
    }

    // Window + capture: runs BEFORE the studio editor's own capture listeners on the page host, so while
    // inspecting a click picks an element here instead of selecting it there.
    private _startInspect(): void {
        if (this._inspecting || !pageRegion(document)) return;
        this._inspecting = true;
        this._hl.clear();
        for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click'] as const) window.addEventListener(type, this._onInspectPointer, true);
        window.addEventListener('mousemove', this._onInspectMove, true);
        window.addEventListener('keydown', this._onInspectKey, true);
    }

    private _stopInspect(): void {
        if (!this._inspecting) return;
        this._inspecting = false;
        for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click'] as const) window.removeEventListener(type, this._onInspectPointer, true);
        window.removeEventListener('mousemove', this._onInspectMove, true);
        window.removeEventListener('keydown', this._onInspectKey, true);
        this._inspectedEl = null;
        this._inspected = null;
        this._molecule = null;
        if (this._mlEditor?.from === 'inspect') this._mlEditor = null;
        this._hl.clear();
    }

    /** The page element under an event, or null when the event is outside the page (the studio, this panel). */
    private _pageTarget(e: Event): Element | null {
        const region = pageRegion(document);
        const t = e.target;
        return region && t instanceof Element && region.contains(t) ? t : null;
    }

    /**
     * Inspect mode belongs to this panel on screen. Switching the Studio level (L5 → L3) only hides the panel — it is
     * not disconnected — and the window listeners kept taking every click of the page from the L3 editor. Hidden
     * means done: the mode stops and the event goes on untouched.
     */
    private _inspectStillMine(): boolean {
        if (this.isConnected && this.getClientRects().length > 0) return true;
        this._stopInspect();
        return false;
    }

    private _onInspectPointer = (e: Event) => {
        if (!this._inspectStillMine()) return;
        const el = this._pageTarget(e);
        if (!el) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.type === 'click') this._inspectElement(el);
    };

    private _onInspectMove = (e: MouseEvent) => {
        if (!this._inspectStillMine()) return;
        const el = this._pageTarget(e);
        if (el) this._hl.show([el], el === this._inspectedEl ? 'pick' : 'hover');
        else if (this._inspectedEl?.isConnected) this._hl.show([this._inspectedEl], 'pick');
        else this._hl.clear();
    };

    private _onInspectKey = (e: KeyboardEvent) => {
        if (!this._inspectStillMine()) return;
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this._stopInspect();
    };

    private _inspectElement(el: Element): void {
        const region = pageRegion(document);
        if (!region) return;
        // Only tokens of THIS design system — Tailwind internals (--tw-*) and app vars are noise here.
        const dsNames = new Set(this._allRows.map(r => r.name.trim()).filter(Boolean));
        try {
            const { own, inherited } = tokensForElement(el, region, document, this._tokensCss);
            const cls = (el.getAttribute('class') ?? '').trim().split(/\s+/).filter(Boolean)[0];
            const label = `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${cls ? `.${cls.length > 28 ? cls.slice(0, 27) + '…' : cls}` : ''}>`;
            this._inspectedEl = el;
            this._inspected = { label, own: own.filter(n => dsNames.has(n)), inherited: inherited.filter(n => dsNames.has(n)) };
            // Inside a molecule, the panel climbs to it: every `--ml-*` it reads, not only the clicked part's.
            const mol = moleculeHost(el, region);
            const tag = mol?.tagName.toLowerCase();
            if (tag !== this._molecule?.tag && this._mlEditor?.from === 'inspect') this._mlEditor = null;
            this._molecule = mol && tag ? { tag, base: baseMoleculeTag(tag), uses: moleculeTokenUses(mol, document) } : null;
            if (mol) {
                this._ensureMlCatalog();
                if (!this._mlCatalog) this._pageMlCounts = this._countPageMolecules(region);
            }
            this._hl.show([el], 'pick');
        } catch (err) {
            console.debug('[selectDesignSystem] inspect skipped', err);
        }
    }

    /** Bring a token row into view: lift the filters hiding it, open its group/section, focus it. */
    /** The tab a row lives in. */
    private _tabOf(row: SearchableRow): EditorTab {
        if ((this._colors as SearchableRow[]).includes(row)) return 'colors';
        if ((this._typo as SearchableRow[]).includes(row)) return 'typography';
        if ((this._global as SearchableRow[]).includes(row)) return 'global';
        return 'components';
    }

    private async _revealToken(name: string): Promise<void> {
        const row = this._allRows.find(r => r.name.trim() === name);
        if (!row) return;
        if (!this._rowVisible(row)) { this._query = ''; this._onlyUsed = false; }
        const tab = this._tabOf(row);
        if (tab !== this._shownTab()) this._pickTab(tab);
        // The Contrast view lists pairs only: a token outside them shows in the grouped view (not remembered).
        if (tab === 'colors' && this._colorView === 'contrast' && !this._samples.has(name)
            && !this._colorPairs().some(p => p.bg === name || p.text === name)) this._colorView = 'grouped';
        const split = splitState(name);
        if (split && this._colorView !== 'flat' && this._colors.some(r => r.name.trim() === split.base)) {
            this._openGroups = new Set([...this._openGroups, split.base]);
        }
        await this.updateComplete;
        const input = this.querySelector<HTMLInputElement>(`[data-ds-token="${CSS.escape(name)}"]`);
        if (!input) return;
        const details = input.closest('details');
        if (details && !details.open) details.open = true;
        input.scrollIntoView({ block: 'center', behavior: 'smooth' });
        input.focus({ preventScroll: true });
        input.animate([{ boxShadow: '0 0 0 3px rgba(236,72,153,.75)' }, { boxShadow: '0 0 0 0 rgba(236,72,153,0)' }], { duration: 1400 });
    }

    // ── molecule tokens (`ml-*`) ───────────────────────────────────────
    private _pageMlCounts: Map<string, number> | null = null;

    /** The molecule catalog of the stor, asked once (the helper caches it for the session). */
    private _ensureMlCatalog(): void {
        if (this._mlCatalog || this._mlCatalogAsked) return;
        this._mlCatalogAsked = true;
        loadMoleculeTokenCatalog()
            .then(cat => { if (cat.tags.size) this._mlCatalog = cat; else this._mlCatalogAsked = false; })
            .catch(err => { this._mlCatalogAsked = false; console.debug('[selectDesignSystem] molecule catalog skipped', err); });
    }

    /** Without the catalog: one molecule of each kind on the page, and the tokens each reads. */
    private _countPageMolecules(region: Element): Map<string, number> {
        const firstOfTag = new Map<string, Element>();
        for (const el of Array.from(region.querySelectorAll('*'))) {
            const tag = el.tagName.toLowerCase();
            if (!firstOfTag.has(tag) && isMoleculeTag(tag)) firstOfTag.set(tag, el);
        }
        const counts = new Map<string, number>();
        for (const el of firstOfTag.values()) for (const u of moleculeTokenUses(el, document)) counts.set(u.name, (counts.get(u.name) ?? 0) + 1);
        return counts;
    }

    /** How many components read a token, and whether that is the catalog or only the page. */
    private _mlCount(name: string): { n: number; page: boolean } | null {
        const info = this._mlCatalog?.tokens.get(name);
        if (info) return { n: info.count, page: false };
        const n = this._pageMlCounts?.get(name);
        return n ? { n, page: true } : null;
    }

    private _mlRow(name: string): { kind: 'color'; row: IColorRow } | { kind: 'value'; row: IValueRow } | null {
        const key = name.trim();
        const color = this._mlColors.find(r => r.name.trim() === key);
        if (color) return { kind: 'color', row: color };
        const value = this._mlValues.find(r => r.name.trim() === key);
        return value ? { kind: 'value', row: value } : null;
    }

    /** This molecule's own value of a token (theme `components`). */
    private _componentRow(tag: string | null | undefined, name: string): ComponentRow | null {
        if (!tag) return null;
        const base = baseMoleculeTag(tag);
        return this._components.find(r => r.tag === base && r.name === name.trim()) ?? null;
    }

    /** Molecule tags on the page (each once), suffixed ones included. */
    private _pageMoleculeTags(): string[] {
        const region = pageRegion(document);
        if (!region) return [];
        const tags = new Set<string>();
        for (const el of Array.from(region.querySelectorAll('*'))) {
            const tag = el.tagName.toLowerCase();
            if (isMoleculeTag(tag)) tags.add(tag);
        }
        return [...tags];
    }

    /** How many instances of a molecule (base tag, any suffix) the page has. */
    private _pageInstances(base: string): number {
        const region = pageRegion(document);
        if (!region) return 0;
        let n = 0;
        for (const tag of this._pageMoleculeTags()) if (baseMoleculeTag(tag) === base) n += region.querySelectorAll(tag).length;
        return n;
    }

    /** The editor a token gets. A token already in the theme keeps the map it lives in. */
    private _mlTypeOf(name: string, fallback: string): MlTokenType {
        const found = this._mlRow(name);
        if (found?.kind === 'color') return 'color';
        const type = classifyMlToken(name, found ? (found.row.value || fallback) : fallback);
        return found && type === 'color' ? 'text' : type;
    }

    /**
     * Open the editor of a token. `tag` = the molecule it was opened from (the inspected one, or a row of
     * "Only for one component"); `scope` defaults to where the value already is — this molecule's own value
     * first, then the value for all.
     */
    private _openMlEditor(name: string, fallback: string, from: IMlEditor['from'], tag: string | null = null, scope?: IMlEditor['scope']): void {
        const fb = fallback || this._mlCatalog?.tokens.get(name)?.fallback || '';
        const base = tag ? baseMoleculeTag(tag) : null;
        const own = this._componentRow(base, name);
        const sc: IMlEditor['scope'] = scope ?? (own ? 'component' : 'all');
        const found = this._mlRow(name);
        const lit = literalFallback(fb);
        const type = this._mlTypeOf(name, fb);
        // A new value starts from what this molecule shows now: its own value, the value for all, its default.
        const allLight = found?.kind === 'color' ? found.row.light : (roleOf(fb) ? fb : lit);
        const allValue = found?.kind === 'value' ? found.row.value : lit;
        const ed: IMlEditor = sc === 'component' && base
            ? { name, fallback: fb, from, scope: sc, tag: base, type,
                light: own ? own.value : allLight, dark: own ? own.dark : (found?.kind === 'color' ? found.row.dark : ''),
                value: own ? own.value : allValue }
            : { name, fallback: fb, from, scope: 'all', tag: base, type,
                light: allLight, dark: found?.kind === 'color' ? found.row.dark : '', value: allValue };
        this._mlEditor = ed;
    }

    /** The value the editor writes is already in the theme (in its scope). */
    private _mlEditorInDs(ed: IMlEditor): boolean {
        return ed.scope === 'component' ? !!this._componentRow(ed.tag, ed.name) : !!this._mlRow(ed.name);
    }

    /** An edit in the open editor: a draft until added; live (form + preview) once the value is in the DS. */
    private _mlChange(patch: Partial<Pick<IMlEditor, 'light' | 'dark' | 'value'>>): void {
        const ed = this._mlEditor;
        if (!ed) return;
        this._mlEditor = { ...ed, ...patch };
        if (this._mlEditorInDs(ed)) this._commitMl(this._mlEditor);
    }

    /**
     * Write the editor's value. For all: a color into `color` (+ `_dark-` when filled), anything else into
     * `global`. Only this component: `components[tag]`, the dark value only for colors.
     */
    private _commitMl(ed: IMlEditor): void {
        const isColor = ed.type === 'color';
        const value = (isColor ? ed.light : ed.value).trim();
        if (!value) return;   // an empty value is not a value
        if (ed.scope === 'component' && ed.tag) {
            this._components = upsertComponentToken(this._components, ed.tag, ed.name, { value, dark: isColor ? ed.dark.trim() : '' });
        } else {
            const rows = upsertMlToken({ colors: this._mlColors, values: this._mlValues }, ed.name, isColor ? { light: value, dark: ed.dark.trim() } : { value });
            this._mlColors = rows.colors;
            this._mlValues = rows.values;
        }
        this._touch();
    }

    /** ✕ of the value for all: the key (and its `_dark-` pair) leaves the theme — back to each molecule's default. */
    private _removeMl(name: string): void {
        const rows = removeMlToken({ colors: this._mlColors, values: this._mlValues }, name);
        this._mlColors = rows.colors;
        this._mlValues = rows.values;
        this._afterMlRemove(name, 'all');
        this._touch();
    }

    /** ✕ of one molecule's value: that molecule goes back to the value for all, or to its default. */
    private _removeComponentMl(tag: string, name: string): void {
        this._components = removeComponentToken(this._components, tag, name);
        this._afterMlRemove(name, 'component', baseMoleculeTag(tag));
        this._touch();
    }

    private _afterMlRemove(name: string, scope: IMlEditor['scope'], tag: string | null = null): void {
        const ed = this._mlEditor;
        if (!ed || ed.name !== name || ed.scope !== scope || (scope === 'component' && ed.tag !== tag)) return;
        if (ed.from === 'section') this._mlEditor = null;
        else this._openMlEditor(name, ed.fallback, 'inspect', ed.tag, ed.scope);
    }

    /** Switch the open editor between "all components" and "only this one", starting from the value on screen. */
    private _setMlScope(scope: IMlEditor['scope']): void {
        const ed = this._mlEditor;
        if (!ed || ed.scope === scope || !ed.tag) return;
        const inTarget = scope === 'component' ? !!this._componentRow(ed.tag, ed.name) : !!this._mlRow(ed.name);
        if (inTarget) this._openMlEditor(ed.name, ed.fallback, ed.from, ed.tag, scope);
        else this._mlEditor = { ...ed, scope };   // keep the draft on screen; it goes where the user adds it
    }

    /** After a revert/restore, the open editor shows the row as it is now. */
    private _syncMlEditor(): void {
        const ed = this._mlEditor;
        if (!ed) return;
        if (this._mlEditorInDs(ed) || ed.from === 'inspect') this._openMlEditor(ed.name, ed.fallback, ed.from, ed.tag, ed.scope);
        else this._mlEditor = null;
    }

    // ── used-on-page scan ──────────────────────────────────────────────
    /** Scan now and again whenever the page region changes (navigation, re-render, class swaps). */
    private _startUsedScan(): void {
        const region = pageRegion(document);
        // Studio without the app, or a tab with nothing in it: nothing to mark, and no stale marks either.
        if (!region) { this._used = new Set(); return; }
        this._usedObserver = new MutationObserver(() => this._scheduleUsedScan());
        this._usedObserver.observe(region, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
        this._scheduleUsedScan();
    }

    private _stopUsedScan(): void {
        this._usedObserver?.disconnect();
        this._usedObserver = undefined;
        clearTimeout(this._usedTimer);
    }

    private _scheduleUsedScan(): void {
        clearTimeout(this._usedTimer);
        this._usedTimer = setTimeout(() => this._scanUsed(), 500);
    }

    private _scanUsed(): void {
        const region = pageRegion(document);
        if (!region) { this._used = new Set(); return; }
        try {
            const tokensCss = document.getElementById('ds-tokens')?.textContent ?? '';
            const used = collectUsedTokens(region, document, tokensCss);
            // Re-render only when the set really changed — the observer fires on every page repaint.
            if (used.size !== this._used.size || [...used].some(n => !this._used.has(n))) this._used = used;
        } catch (err) {
            console.debug('[selectDesignSystem] used-token scan skipped', err);
        }
    }

    private _isUsed(name: string): boolean { return this._used.has(name.trim()); }

    /** Any row filter on (search or "only used") — sections/groups open themselves to show the hits. */
    private get _filtering(): boolean { return this._onlyUsed || parseTokenQuery(this._query) !== null; }

    /** One rule for every section: "only used" AND the search. */
    private _rowVisible(row: SearchableRow): boolean {
        if (this._onlyUsed && !this._isUsed(row.name)) return false;
        return rowMatchesQuery(row, parseTokenQuery(this._query));
    }

    private _countVisible(rows: SearchableRow[]): number {
        let n = 0;
        for (const r of rows) if (this._rowVisible(r)) n++;
        return n;
    }

    /** Form rows (all sections) the page reads — drives the filter label and its visibility. */
    private get _usedRowCount(): number {
        let n = 0;
        for (const r of this._allRows) if (this._isUsed(r.name)) n++;
        return n;
    }

    /** Every token row of the form, the molecule ones included. */
    private get _allRows(): SearchableRow[] {
        return [
            ...this._colors, ...this._typo, ...this._global, ...this._mlColors, ...this._mlValues,
            ...this._components.map(r => ({ name: componentKey(r.tag, r.name), value: r.value, dark: r.dark })),
        ];
    }

    // ── what changed (diff vs the loaded/saved form) ──────────────────
    // The molecule rows are part of `color` / `global`, exactly as they are written.
    private _currentMaps(): TokenMaps {
        return {
            color: colorRowsToMap([...this._colors, ...this._mlColors]),
            typography: valueRowsToMap(this._typo),
            global: valueRowsToMap([...this._global, ...this._mlValues]),
            components: flattenComponents(componentRowsToMap(this._components)),
        };
    }

    private _snapshotBaseline(): void {
        this._baseline = {
            colors: this._colors.map(r => ({ ...r })),
            typo: this._typo.map(r => ({ ...r })),
            global: this._global.map(r => ({ ...r })),
            mlColors: this._mlColors.map(r => ({ ...r })),
            mlValues: this._mlValues.map(r => ({ ...r })),
            components: this._components.map(r => ({ ...r })),
            maps: this._currentMaps(),
            name: this._name.trim(),
            desc: this._desc.trim(),
            fonts: JSON.stringify(this._fonts),
        };
        this._formVersion++;
    }

    /** Memoized by form version — 352 keys are not diffed on every render. */
    private get _diff() {
        if (!this._baseline) return null;
        if (this._diffMemo?.version !== this._formVersion) {
            const changes = diffTokens(this._baseline.maps, this._currentMaps());
            const status = tokenStatus(this._baseline.maps, changes);
            this._diffMemo = { version: this._formVersion, changes, status, counts: countByKind(status) };
        }
        return this._diffMemo;
    }

    /** Status of the token(s) a row stands for: `added` for a new row, `changed` if any of `names` differs. */
    private _rowKind(section: TokenSection, name: string, names?: string[]): ChangeKind | undefined {
        const status = this._diff?.status[section];
        if (!status) return undefined;
        const own = status.get(name.trim());
        if (own === 'added') return 'added';
        return own ?? ((names ?? []).some(n => status.has(n.trim())) ? 'changed' : undefined);
    }

    // A section's rows; `ml` = its molecule tokens (kept apart on screen, written into the same map).
    private _rowsOf(section: TokenSection, ml = false): (IColorRow | IValueRow)[] {
        if (ml) return section === 'color' ? this._mlColors : section === 'global' ? this._mlValues : [];
        return section === 'color' ? this._colors : section === 'typography' ? this._typo : this._global;
    }

    private _savedRowsOf(section: TokenSection, ml: boolean): (IColorRow | IValueRow)[] {
        const base = this._baseline;
        if (!base) return [];
        if (ml) return section === 'color' ? base.mlColors : section === 'global' ? base.mlValues : [];
        return section === 'color' ? base.colors : section === 'typography' ? base.typo : base.global;
    }

    /** Put these tokens back as saved: values restored, a NEW row removed. */
    private _revertTokens(section: TokenSection, names: string[]): void {
        if (!this._baseline) return;
        if (section === 'components') return this._revertComponents(names);
        for (const ml of [false, true]) {
            const wanted = new Set(names.map(n => n.trim()).filter(n => isComponentToken(n) === ml));
            if (!wanted.size) continue;
            const savedRows = this._savedRowsOf(section, ml);
            const kept = this._rowsOf(section, ml).filter(row => {
                const n = row.name.trim();
                if (!wanted.has(n)) return true;
                const saved = savedRows.find(r => r.name.trim() === n);
                if (!saved) return false;                     // added since load → reverting removes it
                Object.assign(row, saved);
                return true;
            });
            this._setRows(section, kept, ml);
        }
        this._syncMlEditor();
        this._touch();
        this._settleDirty();
    }

    /** Bring a removed token back, at (about) its saved position. */
    private _restoreRemoved(section: TokenSection, name: string): void {
        if (!this._baseline) return;
        if (section === 'components') return this._revertComponents([name]);
        const ml = isComponentToken(name);
        const savedRows = this._savedRowsOf(section, ml);
        const at = savedRows.findIndex(r => r.name.trim() === name);
        if (at < 0) return;
        const rows = [...this._rowsOf(section, ml)];
        rows.splice(Math.min(at, rows.length), 0, { ...savedRows[at] });
        this._setRows(section, rows, ml);
        this._syncMlEditor();
        this._touch();
        this._settleDirty();
    }

    /** Per-molecule values back as saved (`<tag>/<token>` keys): restored, re-added, or dropped if new. */
    private _revertComponents(keys: string[]): void {
        const saved = this._baseline?.components ?? [];
        let rows = [...this._components];
        for (const key of keys) {
            const at = key.lastIndexOf('/');
            const tag = key.slice(0, at);
            const name = key.slice(at + 1);
            const was = saved.find(r => r.tag === tag && r.name === name);
            rows = was ? upsertComponentToken(rows, tag, name, { value: was.value, dark: was.dark }) : removeComponentToken(rows, tag, name);
        }
        this._components = rows;
        this._syncMlEditor();
        this._touch();
        this._settleDirty();
    }

    private _setRows(section: TokenSection, rows: (IColorRow | IValueRow)[], ml = false): void {
        if (ml) {
            if (section === 'color') this._mlColors = rows as IColorRow[];
            else if (section === 'global') this._mlValues = rows as IValueRow[];
            return;
        }
        if (section === 'color') this._colors = rows as IColorRow[];
        else if (section === 'typography') this._typo = rows as IValueRow[];
        else this._global = rows as IValueRow[];
    }

    /** Everything back to the saved values by hand → not dirty any more. */
    private _settleDirty(): void {
        const base = this._baseline;
        const d = this._diff;
        if (!base || !d || d.changes.length) return;
        if (this._name.trim() !== base.name || this._desc.trim() !== base.desc || JSON.stringify(this._fonts) !== base.fonts) return;
        this._dirty = false;
        this._showDiff = false;
    }

    /** "Removed (N)" chips at the end of a section, each one restorable. `ml`: only the molecule tokens of these sections. */
    private _renderRemoved(section: TokenSection | TokenSection[], ml = false) {
        const removed: [TokenSection, string][] = [];
        for (const s of Array.isArray(section) ? section : [section]) {
            const status = this._diff?.status[s];
            if (status) for (const [n, k] of status) if (k === 'removed' && isComponentToken(n) === ml) removed.push([s, n]);
        }
        if (!removed.length) return nothing;
        return html`
            <div class="flex flex-wrap items-center gap-1 text-[11px]">
                <span class="font-semibold text-red-500 dark:text-red-400">${this.msg.removedTitle} (${removed.length}):</span>
                ${removed.map(([s, n]) => html`
                    <button class="flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 line-through hover:no-underline hover:border-red-400 cursor-pointer"
                        title=${this.msg.restore} @click=${() => this._restoreRemoved(s, n)}>${n} <span class="no-underline">↺</span></button>`)}
            </div>
        `;
    }

    /** Left bar + "↺" / "new" for a row whose token differs from the saved one. */
    private _changeMark(section: TokenSection, name: string, names?: string[]) {
        const kind = this._rowKind(section, name, names);
        if (kind === 'added') return html`<span class="shrink-0 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">${this.msg.newBadge}</span>`;
        if (kind !== 'changed') return nothing;
        return html`
            <button class="shrink-0 w-4 text-[12px] leading-none text-amber-600 dark:text-amber-400 hover:text-amber-700 cursor-pointer"
                title=${this.msg.revertRow} @click=${() => this._revertTokens(section, names ?? [name])}>↺</button>`;
    }

    private _changeBar(section: TokenSection, name: string, names?: string[]): string {
        const kind = this._rowKind(section, name, names);
        return kind === 'added' ? 'border-emerald-500' : kind === 'changed' ? 'border-amber-400' : 'border-transparent';
    }

    /** Throw the unsaved edits away: the form goes back to the saved entry, the app to its tokens. */
    private _undoChanges(): void {
        const entry = this._selectedEntry;
        if (!entry) return;
        this._revertLivePreview();
        this._loadFromEntry(entry);
        this.requestUpdate();
    }

    /**
     * Any edit to the working model — flips the "unsaved" indicator on the sticky save bar.
     * `slow`: free-typed font fields — every preview of a half-typed Google family is a font request.
     */
    private _touch(slow = false): void {
        this._formVersion++;
        this._dirty = true;
        this._saved = false;
        this._savedKey = null;
        // Keep the cached AI draft in sync with the user's review edits.
        if (this._isAdd && _draftCache) this._cacheDraft();
        this._scheduleLivePreview(slow ? 600 : 150);
    }

    // ── live preview ───────────────────────────────────────────────────
    private _scheduleLivePreview(delay: number): void {
        clearTimeout(this._liveTimer);
        this._liveTimer = setTimeout(() => this._applyLivePreview(), delay);
    }

    /** Repaint the app with the form's tokens — the app's active DS of this project, or the "+" draft. */
    private _applyLivePreview(): void {
        if (this._isAdd) { this._applyDraftPreview(); return; }
        const entry = this._selectedEntry;
        if (!entry || this._editingKey !== entry.key) return;
        if (!canPreview({ editorProjectId: this.projectId, bootProjectId: siteProjectFromBoot(window.collabBoot), entryName: entry.name, doc: document })) return;
        try {
            const theme = this._buildTheme(entry.dsIndex, this._name.trim() || entry.name, this._desc.trim());
            // The Studio may have redefined a molecule under a suffixed tag (`…-field-2`): the preview repeats
            // its per-molecule values for those tags. Only on screen — never in what is saved.
            if (theme.components) theme.components = withSuffixedTags(theme.components, this._pageMoleculeTags());
            this._live.apply(tokensCssFromTheme(theme));
        } catch (err) {
            // A half-typed value must never break the form — the last good CSS stays on screen.
            console.debug('[selectDesignSystem] live preview skipped', err);
        }
    }

    /**
     * "+" (a DS not saved yet): the page shows the draft — studio only, and only on the app of this
     * project. The app's DS is held aside first, so leaving the studio never leaves the draft on it;
     * leaving "+" without saving puts back the DS that was on screen (`_revertLivePreview`).
     */
    private _applyDraftPreview(): void {
        const mode = (mls.sites as { getMode?: () => string } | undefined)?.getMode?.();
        if (!canPaintStudioDs({ editorProjectId: this.projectId, appProjectId: siteProjectFromBoot(window.collabBoot), mode })) return;
        try {
            const theme = this._buildTheme(String(this._customKey), this._name.trim() || this.msg.addTitle, this._desc.trim());
            if (theme.components) theme.components = withSuffixedTags(theme.components, this._pageMoleculeTags());
            const css = tokensCssFromTheme(theme);
            if (!holdAppDesignSystem()) return;
            this._live.apply(css);
        } catch (err) {
            console.debug('[selectDesignSystem] draft preview skipped', err);
        }
    }

    /** The edit ended unsaved — put the app's tokens back. */
    private _revertLivePreview(): void {
        clearTimeout(this._liveTimer);
        this._liveTimer = undefined;
        this._live.restore();
    }

    /** A generation that finished in a previous (destroyed) instance still lands on the cache. */
    private _adoptDraft(): void {
        if (!this._isAdd || !_draftCache || _draftCache.projectId !== this.projectId) return;
        if (_draftCache.stamp === this._appliedStamp) return;
        this._restoreDraft(_draftCache);
    }

    private _cacheDraft(): void {
        if (!this.projectId) return;
        _draftCache = {
            projectId: this.projectId,
            stamp: ++_draftStamp,
            name: this._name, desc: this._desc,
            colors: this._colors.map(r => ({ ...r })),
            typo: this._typo.map(r => ({ ...r })),
            global: this._global.map(r => ({ ...r })),
            fonts: this._fonts.map(f => ({ ...f, weights: f.weights ? [...f.weights] : undefined, faces: f.faces?.map(face => ({ ...face })) })),
            mlColors: this._mlColors.map(r => ({ ...r })),
            mlValues: this._mlValues.map(r => ({ ...r })),
            components: this._components.map(r => ({ ...r })),
            palette: [...this._palette], brief: this._aiBrief,
            copyOf: this._copyOf ?? undefined,
        };
        this._appliedStamp = _draftCache.stamp;
    }

    private _restoreDraft(cache: IDsDraftCache): void {
        this._name = cache.name; this._desc = cache.desc;
        this._colors = cache.colors.map(r => ({ ...r }));
        this._typo = cache.typo.map(r => ({ ...r }));
        this._global = cache.global.map(r => ({ ...r }));
        this._fonts = cache.fonts.map(f => ({ ...f, weights: f.weights ? [...f.weights] : undefined, faces: f.faces?.map(face => ({ ...face })) }));
        this._mlColors = (cache.mlColors ?? []).map(r => ({ ...r }));
        this._mlValues = (cache.mlValues ?? []).map(r => ({ ...r }));
        this._components = (cache.components ?? []).map(r => ({ ...r }));
        this._mlEditor = null;
        this._palette = [...cache.palette]; this._aiBrief = cache.brief;
        this._copyOf = cache.copyOf ?? null;
        this._dirty = true; this._saved = false;
        this._appliedStamp = cache.stamp;
        this._scheduleLivePreview(150);
    }

    /** Throw the cached draft away and go back to the canonical starter template. */
    private _discardDraft(): void {
        this._revertLivePreview();
        _draftCache = null;
        this._loadStarter();
        this.requestUpdate();
    }

    willUpdate(changed: Map<string, unknown>) {
        // Leaving the DS being edited (knob, project) without saving drops its live preview.
        if (changed.has('projectId') || changed.has('value')) this._revertLivePreview();
        if (changed.has('projectId')) {
            this._entries = [];
            this._editingKey = null;
            if (this.projectId) this._load(this.projectId);
        }
        if (changed.has('value')) this._editingKey = null; // re-sync the form to the new target
        this._syncForm();
    }

    // ── knob math (0=All, dsIndex…=DS, customKey=Add) ─────────────────
    private get _lastKey(): number { return this._entries.length ? this._entries[this._entries.length - 1].key : 0; }
    private get _customKey(): number { return this._lastKey + 1; }
    private get _maxValue(): number { return this._customKey; }
    private get _isAll(): boolean { return (this.value ?? 0) === 0; }
    private get _isAdd(): boolean { return this.value === this._customKey; }
    private get _selectedEntry(): IDsEntry | null {
        if (this.value === null || this.value <= 0) return null;
        return this._entries.find(e => e.key === this.value) ?? null;
    }

    private get msg(): MessageType { return messages[this.getMessageKey(messages)]; }

    // ── loading (designSystem.ts = identity + tokens) ──
    private async _load(projectId: number): Promise<void> {
        this._loading = true;
        this.requestUpdate();
        try {
            const themes = await readThemes(projectId);
            this._entries = themes
                .map((theme, i) => {
                    const dsIndex = themeDsIndex(theme, i);
                    return {
                        key: Number(dsIndex),
                        dsIndex,
                        name: theme.themeName,
                        description: theme.description ?? '',
                        theme,
                    };
                })
                .sort((a, b) => a.key - b.key);
        } catch {
            this._entries = [];
        }
        this._loading = false;
        this.requestUpdate();
    }

    // ── form sync ──────────────────────────────────────────────────────
    private _syncForm(): void {
        if (!this.projectId || this._loading) return;
        if (this._isAdd) {
            if (this._editingKey !== this._customKey) { this._loadStarter(); this._editingKey = this._customKey; }
        } else if (this.value !== null && this.value > 0) {
            const entry = this._selectedEntry;
            if (entry && this._editingKey !== entry.key) { this._loadFromEntry(entry); this._editingKey = entry.key; }
        }
    }

    private _loadStarter(): void {
        this._name = '';
        this._desc = '';
        // A new DS starts from the canonical mandatory template (all tokens present, editable).
        const template = defaultTokensTemplate();
        this._setColorAndGlobalRows(template.color, template.global);
        this._components = [];
        this._typo = this._valueRowsFrom(template.typography);
        this._fonts = [];
        this._copyOf = null;
        this._palette = [...STARTER_PALETTE];
        this._aiBrief = ''; this._genError = ''; this._generating = false;
        this._nameError = false; this._nameTaken = false; this._saveError = ''; this._saving = false;
        this._dirty = false; this._saved = false; this._savedKey = null;
        this._baseline = null; this._formVersion++;
        // An unsaved AI draft for this project wins over the blank template.
        if (_draftCache && _draftCache.projectId === this.projectId) this._restoreDraft(_draftCache);
    }

    private _loadFromEntry(entry: IDsEntry): void {
        const t = entry.theme;
        this._name = entry.name;
        this._desc = entry.description;
        // Seed the mandatory template UNDER the entry's own values: mandatory tokens are always
        // present to edit (heals the legacy default DS, which was persisted with empty tokens),
        // while the entry's real values — and any custom tokens — win. No-op for DSes that
        // already carry the full template.
        const template = defaultTokensTemplate();
        this._setColorAndGlobalRows({ ...template.color, ...(t.color ?? {}) }, { ...template.global, ...(t.global ?? {}) });
        this._components = componentMapToRows(t.components);
        this._typo = this._valueRowsFrom({ ...template.typography, ...(t.typography ?? {}) });
        this._fonts = (t.fonts ?? []).map(f => ({ ...f, weights: f.weights ? [...f.weights] : undefined, faces: f.faces?.map(face => ({ ...face })) }));
        if (this._mlValues.length || this._mlColors.length || this._components.length) this._ensureMlCatalog();
        this._palette = [];
        this._aiBrief = ''; this._genError = ''; this._generating = false;
        this._nameError = false; this._nameTaken = false; this._saveError = ''; this._saving = false;
        this._dirty = false; this._saved = this._savedKey === entry.key;
        this._snapshotBaseline();
    }

    /** Load an AI-generated draft's tokens into the form (name/desc kept if the user typed them). */
    private _loadDraftTokens(tokens: { color?: Record<string, string>; typography?: Record<string, string>; global?: Record<string, string> }, name: string, desc: string): void {
        this._setColorAndGlobalRows(tokens.color ?? {}, tokens.global ?? {});
        this._typo = this._valueRowsFrom(tokens.typography ?? {});
        if (name) this._name = name;
        if (desc) this._desc = desc;
        this._copyOf = null;
        this._touch();     // the draft is NOT persisted — the save bar must say so
        this._cacheDraft(); // …and it must survive leaving the panel
    }

    /**
     * `color` / `global` maps → rows. The molecule keys (`ml-*`) leave the Colors and Global rows for
     * "Component tokens" — on screen only: `_buildTheme` writes them back into the same maps.
     */
    private _setColorAndGlobalRows(color: Record<string, string>, global: Record<string, string>): void {
        const c = partitionMlRows(colorMapToRows(color));
        const g = partitionMlRows(valueMapToRows(global));
        this._colors = c.base;
        this._mlColors = c.ml;
        this._global = g.base;
        this._mlValues = g.ml;
        this._mlEditor = null;
    }

    private _valueRowsFrom(map: Record<string, string>): IValueRow[] {
        return valueMapToRows(map);
    }

    createRenderRoot() { return this; }

    render() {
        if (!this.projectId) return this._renderNeedsProject();
        if (this._loading) return this._renderLoading();
        if (this._isAll) return this._renderAll();
        if (this._isAdd) return this._renderAdd();
        return this._renderEdit();
    }

    // ── scenario: ALL ───────────────────────────────────────────────────
    private _renderAll() {
        return html`
            <div class="flex flex-col gap-3">
                ${this._navHeader(this.msg.allTitle, this.msg.allDesc, 0)}
                ${this._dupConfirm ? this._renderDupConfirm(this._dupConfirm) : nothing}
                ${this._entries.length === 0
                    ? html`<span class="text-sm text-gray-400 dark:text-gray-600 italic">${this.msg.noDs}</span>`
                    : html`<div class="grid grid-cols-2 gap-2" data-tour="ds-list">${this._entries.map(e => this._renderDsCard(e))}</div>`}
                ${this._renderAddCard()}
            </div>
        `;
    }

    private _renderDsCard(entry: IDsEntry) {
        const t = entry.theme;
        const lightColors = Object.entries(t.color ?? {}).filter(([k]) => !k.startsWith('_dark-')).map(([, v]) => v).slice(0, 6);
        const tokenCount = Object.keys(t.color ?? {}).filter(k => !k.startsWith('_dark-')).length
            + Object.keys(t.typography ?? {}).length + Object.keys(t.global ?? {}).length;
        return html`
            <div class="group rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-indigo-400 dark:hover:border-indigo-500 p-3 flex flex-col gap-2 cursor-pointer transition-colors"
                @click=${() => this._dispatchSelect(entry.key)}>
                <div class="flex items-center gap-1.5 min-w-0">
                    <span class="text-xs font-semibold text-gray-700 dark:text-gray-200 truncate">${entry.name}</span>
                    <span class="ml-auto shrink-0 text-[9px] font-mono px-1 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500">ds ${entry.dsIndex}</span>
                </div>
                ${entry.description
                    ? html`<span class="text-[10px] text-gray-400 dark:text-gray-500 leading-snug line-clamp-2">${entry.description}</span>`
                    : nothing}
                <div class="flex h-6 rounded-md overflow-hidden border border-black/5">
                    ${lightColors.length
                        ? lightColors.map(c => html`<span class="flex-1" style="background:${c}"></span>`)
                        : html`<span class="flex-1 bg-gray-100 dark:bg-gray-800"></span>`}
                </div>
                <div class="flex gap-2 flex-wrap items-center text-[10px] text-gray-400 dark:text-gray-500">
                    <span>${tokenCount} ${this.msg.tokensSuffix}</span>
                    ${t.fonts?.length ? html`<span>${t.fonts.length} fonts</span>` : nothing}
                    <button data-ds-duplicate=${entry.dsIndex} title=${this.msg.duplicateHint}
                        class="ml-auto flex items-center gap-0.5 font-semibold px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:text-indigo-500 hover:border-indigo-400 transition-colors cursor-pointer"
                        @click=${(e: Event) => { e.stopPropagation(); this._duplicate(entry); }}>⧉ ${this.msg.duplicate}</button>
                </div>
            </div>
        `;
    }

    /** An unsaved draft in "New" would be replaced by the copy: ask first. */
    private _renderDupConfirm(entry: IDsEntry) {
        const draft = _draftCache?.name.trim() || this.msg.untitledDraft;
        return html`
            <div class="flex flex-col gap-2 rounded-md border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/15 px-2.5 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                <span>${this.msg.dupReplaceDraft.replace('{d}', draft).replace('{n}', entry.name)}</span>
                <div class="flex gap-1.5">
                    <button class="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-600 text-white cursor-pointer"
                        @click=${() => { this._dupConfirm = null; this._startCopy(entry); }}>${this.msg.dupReplace}</button>
                    <button class="text-[11px] font-semibold px-2.5 py-1 rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 cursor-pointer"
                        @click=${() => { this._dupConfirm = null; }}>${this.msg.dupCancel}</button>
                </div>
            </div>`;
    }

    /** Duplicate: "New" opens holding a copy of the entry; nothing is written until "Create". */
    private _duplicate(entry: IDsEntry): void {
        if (_draftCache && _draftCache.projectId === this.projectId) { this._dupConfirm = entry; return; }
        this._startCopy(entry);
    }

    /**
     * The copy goes through the draft of "New" (the one the AI fills): the form loads the entry as the editor
     * does, takes a free name, and is cached; selecting "+" restores it. The save path is the one of "New".
     */
    private _startCopy(entry: IDsEntry): void {
        this._revertLivePreview();
        this._loadFromEntry(entry);
        this._name = nextCopyName(entry.name, this._entries.map(e => e.name));
        this._desc = entry.description;
        this._palette = [];
        this._aiBrief = '';
        this._copyOf = entry.name;
        this._cacheDraft();
        // "+" reloads from the cache even when it was the form on screen before.
        this._editingKey = null;
        this._dispatchSelect(this._customKey);
    }

    private _renderAddCard() {
        return html`
            <div data-tour="ds-add" class="rounded-xl border border-dashed border-gray-300 dark:border-gray-700 hover:border-indigo-400 dark:hover:border-indigo-500 p-3 flex flex-col items-center justify-center gap-1 cursor-pointer text-gray-400 dark:text-gray-500 hover:text-indigo-500 transition-colors min-h-23"
                @click=${() => this._dispatchSelect(this._customKey)}>
                <span class="text-2xl leading-none">+</span>
                <span class="text-xs font-semibold">${this.msg.addTitle}</span>
            </div>
        `;
    }

    // ── scenario: EDIT / ADD ────────────────────────────────────────────
    private _renderEdit() {
        const entry = this._selectedEntry;
        if (!entry) return nothing;
        return html`
            <div class="flex flex-col gap-3">
                ${this._navHeader(entry.name, this.msg.desc, this.value ?? 0)}
                ${this._renderStatusBar()}
                ${this._renderScopeNote(entry)}
                ${this._renderIdentityPanel()}
                ${this._renderFilterBar()}
                ${this._renderInspectPanel()}
                ${this._renderEditor()}
                ${this._renderSave(this.msg.save)}
            </div>
        `;
    }

    private _renderAdd() {
        return html`
            <div class="flex flex-col gap-3">
                ${this._navHeader(this.msg.addTitle, this.msg.addDesc, this._customKey)}
                ${this._copyOf ? html`
                <div data-ds-copy-of class="flex items-start gap-2 rounded-md border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-900/20 px-2.5 py-1.5 text-[11px] text-indigo-700 dark:text-indigo-200">
                    <span class="min-w-0">⧉ ${this.msg.copyOf.replace('{n}', this._copyOf)}</span>
                    <button class="ml-auto shrink-0 text-[11px] font-semibold text-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 cursor-pointer whitespace-nowrap"
                        @click=${() => this._discardDraft()}>${this.msg.startFromScratch}</button>
                </div>` : nothing}
                ${this._renderStatusBar()}
                ${this._renderIdentityPanel()}
                ${this._renderPaletteSection()}
                ${this._renderAiSection()}
                ${this._renderFilterBar()}
                ${this._renderInspectPanel()}
                ${this._renderEditor()}
                ${this._renderSave(this.msg.create)}
            </div>
        `;
    }

    // ── palette + AI generation (Add view) ──────────────────────────────
    private _renderPaletteSection() {
        return this._section(this.msg.paletteTitle, this.msg.paletteTag, true, html`
            <p class="text-[11px] text-gray-400 dark:text-gray-500">${this.msg.paletteHint}</p>
            <div class="flex flex-wrap gap-2 items-center">
                ${this._palette.map((hex, i) => this._renderSwatch(hex, i))}
                <button class="w-11 h-11 rounded-lg border border-dashed border-gray-300 dark:border-gray-700 text-gray-400 hover:text-indigo-500 hover:border-indigo-400 text-xl cursor-pointer"
                    @click=${() => { this._palette = [...this._palette, '#888888']; }}>+</button>
            </div>
        `, null, 'ds-palette');
    }

    private _renderSwatch(hex: string, i: number) {
        return html`
            <label class="relative w-11 h-11 rounded-lg border border-black/10 overflow-hidden cursor-pointer group" style="background:${hex}">
                <input type="color" class="absolute inset-0 opacity-0 cursor-pointer" .value=${hex}
                    @input=${(e: Event) => { const v = (e.target as HTMLInputElement).value.toUpperCase(); this._palette = this._palette.map((c, j) => j === i ? v : c); }} />
                <span class="absolute inset-x-0 bottom-0 text-[7px] text-center bg-black/40 text-white font-mono">${hex}</span>
                <button class="absolute top-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-black/50 text-white text-[10px] leading-none hidden group-hover:grid place-items-center cursor-pointer"
                    @click=${(e: Event) => { e.preventDefault(); this._palette = this._palette.filter((_, j) => j !== i); }}>×</button>
            </label>
        `;
    }

    private _renderAiSection() {
        const busy = this._generating || hasRunning('ds:generate');
        const canGenerate = !busy && (this._aiUsePalette ? this._palette.length > 0 : this._aiBrief.trim().length > 0);
        return this._section(this.msg.aiTitle, this.msg.aiTag, true, html`
            <p class="text-[11px] text-gray-400 dark:text-gray-500">${this.msg.aiHint}</p>
            <textarea rows="2"
                class="w-full text-[11px]! px-2.5 py-1.5 rounded-md resize-y border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                placeholder=${this.msg.aiBriefPlaceholder} .value=${this._aiBrief}
                ?disabled=${busy}
                @input=${(e: Event) => { this._aiBrief = (e.target as HTMLTextAreaElement).value; }}></textarea>
            <label class="flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" class="accent-indigo-500" .checked=${this._aiUsePalette}
                    ?disabled=${busy}
                    @change=${(e: Event) => { this._aiUsePalette = (e.target as HTMLInputElement).checked; }} />
                <span class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">${this.msg.aiUsePalette}</span>
                <span class="flex h-3.5 w-12 rounded overflow-hidden border border-black/10 ${this._aiUsePalette ? '' : 'opacity-40'}">
                    ${this._palette.slice(0, 6).map(c => html`<span class="flex-1" style="background:${c}"></span>`)}
                </span>
            </label>
            ${this._genError ? html`<div class="rounded-md border border-red-200 dark:border-red-800/40 bg-red-50 dark:bg-red-900/10 px-2.5 py-1.5"><span class="text-[11px] text-red-600 dark:text-red-400">${this._genError}</span></div>` : nothing}
            <button class="self-start flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-md bg-indigo-500 dark:bg-indigo-600 text-white hover:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                ?disabled=${!canGenerate} @click=${() => this._onGenerate()}>
                ${busy ? this._renderSpinner('border-white') : nothing}
                ${busy ? this.msg.aiGenerating : this.msg.aiGenerate}</button>
            ${this._renderGenTasks()}
        `, null, 'ds-ai');
    }

    /** Generation feedback: running / done / error per task, each with "follow task". */
    private _renderGenTasks() {
        const tasks = getTasksByScope('ds:generate');
        if (tasks.size === 0) return nothing;
        return html`
            <div class="flex flex-col gap-1">
                ${[...tasks.values()].map(task => html`
                    <div class="flex items-center gap-2 px-2.5 py-1.5 rounded-md
                        ${task.status === 'running' ? 'bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-200 dark:border-indigo-700'
                        : task.status === 'done'    ? 'bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-700'
                        :                             'bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-700'}
                    ">
                        ${task.status === 'running' ? this._renderSpinner() : nothing}
                        ${task.status === 'done' ? html`<span class="text-xs text-emerald-500 dark:text-emerald-400">✓</span>` : nothing}
                        ${task.status === 'error' ? html`<span class="text-xs text-red-500 dark:text-red-400">✕</span>` : nothing}
                        <span class="text-[11px] leading-snug
                            ${task.status === 'running' ? 'text-indigo-600 dark:text-indigo-400'
                            : task.status === 'done'    ? 'text-emerald-600 dark:text-emerald-400'
                            :                             'text-red-600 dark:text-red-400'}
                        ">${task.status === 'running' ? this.msg.aiGenerating
                            : task.status === 'done'   ? this.msg.aiDraftReady
                            :                            (task.message || this.msg.aiError)}</span>
                        ${task.taskData ? html`
                            <button class="ml-auto shrink-0 text-[11px] text-indigo-500 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                                @click=${() => this._openTaskInfo(task)}>${this.msg.followTask}</button>` : nothing}
                    </div>
                `)}
            </div>
        `;
    }

    /** Open the agent's task in the details pane — the draft survives via the module-level cache. */
    private async _openTaskInfo(task: ITask): Promise<void> {
        if (!task.taskData) return;
        await import('/_102025_/l2/collabMessagesTaskInfo.js');
        const el = document.createElement('collab-messages-task-info-102025');
        el.setAttribute('messageId', task.messageId ?? '');
        if (task.taskData.PK) el.setAttribute('taskId', task.taskData.PK);
        (el as any)['task'] = task.taskData;
        (el as any)['message'] = task.taskMessage;
        openElementInServiceDetails(el);
    }

    private _renderSpinner(color: string = 'border-indigo-500 dark:border-indigo-400') {
        return html`<div class="w-3 h-3 border-2 ${color} border-t-transparent rounded-full animate-spin shrink-0"></div>`;
    }

    private async _onGenerate(): Promise<void> {
        if (!this.projectId || this._generating || hasRunning('ds:generate')) return;
        const brief = this._aiBrief.trim();
        const palette = this._aiUsePalette ? this._palette.filter(c => /^#[0-9a-fA-F]{6}$/.test(c)) : [];
        if (!brief && palette.length === 0) return;

        // One-shot correlation id: the agent echoes it on config.dsDraft — a missing/mismatched
        // id after the task means the generation failed (or an older draft is lying around).
        const requestId = `dsgen-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
        const prompt = JSON.stringify({
            projectId: this.projectId,
            brief: brief || undefined,
            palette: palette.length ? palette : undefined,
            nameHint: this._name.trim() || undefined,
            language: this.getMessageKey(messages),
            requestId,
        });

        // Task card (running → done/error) so the end of the generation is VISIBLE, and the
        // agent's task can be followed in the details pane while it runs.
        const taskKey = `ds:generate:${requestId}`;
        clearScope('ds:generate');
        setTask(taskKey, { status: 'running', startedAt: Date.now() });

        this._generating = true;
        this._genError = '';
        try {
            await this._executeAgent('agentGenerateDs', prompt, data => {
                // Park the task on the store (not on `this`) so "follow task" keeps working
                // after the panel is re-created.
                setTask(taskKey, {
                    ...getTask(taskKey)!,
                    taskId: data.taskId, taskData: data.task,
                    taskMessage: data.message, messageId: data.message?.createAt,
                });
            });
            const config: any = await getConfigProject(this.projectId);
            const draft = config?.dsDraft;
            if (!draft || draft.requestId !== requestId || !draft.tokens) throw new Error('generation produced no draft');
            this._loadDraftTokens(draft.tokens, this._name.trim() || draft.name || '', this._desc.trim() || draft.description || '');
            delete config.dsDraft; // consume the one-shot draft
            await updateConfigProject(this.projectId, config);
            setTask(taskKey, { ...getTask(taskKey)!, status: 'done' });
        } catch (err: any) {
            console.error('[selectDesignSystem] generate failed', err);
            this._genError = this.msg.aiError;
            setTask(taskKey, { ...getTask(taskKey)!, status: 'error', message: err?.message });
        }
        this._generating = false;
    }

    private async _executeAgent(
        agentName: string,
        prompt: string,
        onTaskCreated?: (data: { taskId: string; task?: mls.msg.TaskData; message?: mls.msg.Message }) => void,
    ): Promise<void> {
        const fullName = '_102020_/l2/serviceExploreProjects';
        let threadPromise = this._threadCache.get(fullName);
        if (!threadPromise) {
            threadPromise = (async () => {
                let thread = await getThreadByName(fullName);
                if (!thread) thread = await createThread(fullName, [], 'company');
                return thread;
            })();
            this._threadCache.set(fullName, threadPromise);
        }
        const thread = await threadPromise;
        const userId = getUserId();
        const threadId = thread?.threadId;
        if (!userId || !threadId) throw new Error('no user/thread for agent execution');

        const moduleAgent = await loadAgent(agentName);
        if (!moduleAgent) throw new Error('Invalid agent');
        const context = getTemporaryContext(threadId, userId, prompt);
        for await (const event of executeBeforePromptStream(moduleAgent, context)) {
            // consume the whole lifecycle (LLM + afterPromptStep) — result lands on config.dsDraft
            if (event.type === 'task-created') onTaskCreated?.({ taskId: event.taskId, task: event.task, message: event.message });
        }
    }

    // ── the editor (colors + typography/fonts + global) ────────────────
    private _renderEditor() {
        const tab = this._shownTab();
        const body = tab === 'colors' ? this._renderColorsSection()
            : tab === 'typography' ? this._renderTypographySection()
            : tab === 'global' ? this._renderGlobalSection()
            : this._renderMlSection();
        return html`
            <datalist id="ds-google-fonts">${GOOGLE_FONTS.map(f => html`<option value=${f}></option>`)}</datalist>
            <div class="flex flex-col gap-2.5">
                ${this._renderEditorTabs(tab)}
                ${body}
            </div>
            ${this._renderEditorFooter()}`;
    }

    /** Rows each tab searches: the same rows its section counts. */
    private _tabHits(tab: EditorTab): number {
        if (tab === 'colors') return this._countVisible(this._colors);
        if (tab === 'typography') return this._countVisible(this._typo);
        if (tab === 'global') return this._countVisible(this._global);
        const comp = this._components.map(r => ({ name: componentKey(r.tag, r.name), value: r.value, dark: r.dark }));
        return this._countVisible([...this._mlColors, ...this._mlValues]) + this._countVisible(comp);
    }

    /** Whether a tab holds an unsaved change: the diff's keys, molecule tokens (`color`/`global` maps) counted in Components. */
    private _tabDirty(tab: EditorTab): boolean {
        const changes = this._diff?.changes;
        if (!changes?.length) return false;
        const ml = new Set([...this._mlColors, ...this._mlValues].map(r => r.name.trim()));
        return changes.some(c => {
            const isMl = (c.section === 'color' || c.section === 'global') && ml.has(baseName(c.key));
            if (tab === 'components') return c.section === 'components' || isMl;
            if (isMl) return false;
            return tab === 'colors' ? c.section === 'color' : tab === 'typography' ? c.section === 'typography' : c.section === 'global';
        });
    }

    /**
     * The tab on screen: the picked one; while searching, the first tab with results when the picked one has none — unless
     * the user picked a tab for this very query.
     */
    private _shownTab(): EditorTab {
        const picked = this._editorTab;
        if (!this._filtering || this._tabPickedForQuery === this._query || this._tabHits(picked)) return picked;
        return EDITOR_TABS.find(t => this._tabHits(t)) ?? picked;
    }

    private _pickTab(tab: EditorTab): void {
        this._editorTab = tab;
        writeEditorTab(tab);
        this._tabPickedForQuery = this._filtering ? this._query : null;
    }

    private _renderEditorTabs(shown: EditorTab) {
        const label: Record<EditorTab, string> = {
            colors: this.msg.colorsTitle, typography: this.msg.typographyTitle, global: this.msg.globalTitle, components: this.msg.tabComponents,
        };
        const tag: Record<EditorTab, string> = {
            colors: this.msg.colorsTag, typography: this.msg.typographyTag, global: this.msg.globalTag, components: this.msg.mlSectionTitle,
        };
        return html`
            <div class="flex border-b border-gray-200 dark:border-gray-800" role="tablist">
                ${EDITOR_TABS.map(t => {
                    const on = t === shown;
                    const hits = this._filtering ? this._tabHits(t) : null;
                    const dirty = this._tabDirty(t);
                    return html`
                    <button role="tab" aria-selected=${on ? 'true' : 'false'} data-tour=${`ds-${t}`} data-ds-tab=${t}
                        class="relative flex-1 min-w-0 flex items-center justify-center gap-1 px-1 py-2 -mb-px text-[11.5px] font-semibold border-b-2 cursor-pointer transition-colors ${on
                            ? 'border-indigo-500 text-gray-800 dark:text-gray-100'
                            : 'border-transparent text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'}"
                        title=${[tag[t], hits !== null ? this.msg.tabHits.replace('{n}', String(hits)) : '', dirty ? this.msg.tabUnsaved : ''].filter(Boolean).join(' · ')}
                        @click=${() => this._pickTab(t)}>
                        <span class="truncate">${label[t]}</span>
                        ${hits !== null ? html`<span class="shrink-0 text-[9px] font-bold rounded px-1 ${hits
                            ? 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300' : 'bg-gray-100 dark:bg-gray-800 text-gray-400'}">${hits}</span>` : nothing}
                        ${dirty ? html`<span class="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-amber-400"></span>` : nothing}
                    </button>`;
                })}
            </div>`;
    }

    private _renderEditorFooter() {
        return html`
            ${this._saveError ? this._renderSaveError() : nothing}
        `;
    }

    private _renderSaveError() {
        return html`<div class="rounded-md border border-red-200 dark:border-red-800/40 bg-red-50 dark:bg-red-900/10 px-2.5 py-1.5"><span class="text-[11px] text-red-600 dark:text-red-400">${this._saveError}</span></div>`;
    }

    /** A tab's content: the section without its collapsible header (the tab shows the title, the count and the tag). */
    private _tabBody(body: unknown) {
        return html`<div class="flex flex-col gap-3">${body}</div>`;
    }

    /** `hits` (filtering only): the section opens itself when it has matches and shows how many. */
    private _section(title: string, tag: string | null, open: boolean, body: unknown, hits: number | null = null, tour: string | null = null) {
        const filtering = hits !== null && this._filtering;
        return html`
            <details data-tour=${tour ?? nothing} class="group rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 overflow-hidden" ?open=${filtering ? hits! > 0 : open}>
                <summary class="list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none px-3 py-2.5 flex items-center gap-2">
                    <span class="text-sm font-semibold text-gray-700 dark:text-gray-200">${title}</span>
                    ${filtering ? html`<span class="text-[10px] font-semibold rounded px-1.5 py-0.5 ${hits ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30' : 'text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800'}">${hits}</span>` : nothing}
                    ${tag ? html`<span class="text-[10px] font-semibold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800 rounded px-1.5 py-0.5">${tag}</span>` : nothing}
                    <svg class="ml-auto w-3.5 h-3.5 text-gray-400 transition-transform group-open:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                </summary>
                <div class="px-3 pb-3 pt-2 flex flex-col gap-3 border-t border-gray-100 dark:border-gray-800/70">${body}</div>
            </details>
        `;
    }

    // colors: token | light | dark (dark may be empty = no _dark- pair)
    private _renderColorsSection() {
        const hits = this._countVisible(this._colors);
        const grouped = this._colorView === 'grouped';
        // Contrast is a view of its own: Grouped and List stay exactly as they were, with plain swatches.
        const contrast = this._colorView === 'contrast';
        if (!contrast) this._samples = new Map();
        const viewLabel = { grouped: this.msg.viewGrouped, flat: this.msg.viewFlat, contrast: this.msg.viewContrast };
        return this._tabBody(html`
            <div class="self-start flex rounded-md border border-gray-200 dark:border-gray-700 overflow-hidden text-[11px] font-semibold" title=${this.msg.viewHint}>
                ${(['grouped', 'flat', 'contrast'] as const).map(v => html`
                    <button class="px-2.5 py-1 cursor-pointer transition-colors ${this._colorView === v
                        ? 'bg-indigo-500 dark:bg-indigo-600 text-white'
                        : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 hover:text-indigo-500'}"
                        @click=${() => { this._colorView = v; writeColorView(v); }}>${viewLabel[v]}</button>`)}
            </div>
            ${this._renderContrastSummary(contrast)}
            <div class="grid grid-cols-[minmax(0,1fr)_24px_24px_18px] gap-1.5 items-center text-[9px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500 border-l-2 border-transparent pl-1">
                <span>${this.msg.tokenCol}</span><span>${this.msg.light}</span><span>${this.msg.dark}</span><span></span>
            </div>
            <div class="flex flex-col gap-1.5">
                ${contrast
                    ? this._renderContrastColors()
                    : grouped
                    ? groupColorRows(this._colors).map(g => this._renderColorGroup(g))
                    : this._colors.map((r, i) => this._rowVisible(r) ? this._renderColorRow(r, i) : nothing)}
                ${this._filtering && !hits ? this._renderNoMatch() : nothing}
            </div>
            ${this._renderRemoved('color')}
            <span class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.darkHint}</span>
            ${contrast ? this._renderSurfaceMatrix() : nothing}
            <div class="flex items-center gap-2 flex-wrap">
                <button class="text-xs font-semibold px-3 py-1.5 rounded-md border border-dashed border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors cursor-pointer"
                    @click=${() => { this._colors = [...this._colors, { name: '', light: '#888888', dark: '' }]; this._touch(); }}>${this.msg.addToken}</button>
                <button class="text-xs font-semibold px-3 py-1.5 rounded-md border border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors cursor-pointer"
                    title=${this.msg.recalcHint} @click=${() => this._recalcAllStates()}>↻ ${this.msg.recalcAll}</button>
            </div>
        `);
    }

    private _renderNoMatch() {
        return html`<span class="text-[11px] text-gray-400 dark:text-gray-500 italic px-0.5">${this.msg.noMatch}</span>`;
    }

    // ── contrast of the -bg/-text pairs (WCAG 2.x) ─────────────────────
    private _colorRow(name: string): IColorRow | undefined {
        return this._colors.find(r => r.name.trim() === name);
    }

    /** The pair's ratio in one mode; null when a value is not a hex the editor can measure. */
    private _pairRatio(pair: ColorPair, mode: ContrastMode): number | null {
        const bg = this._colorRow(pair.bg);
        const text = this._colorRow(pair.text);
        if (!bg || !text) return null;
        return contrastRatio(modeValue(bg, mode), modeValue(text, mode));
    }

    /** The modes in which the pair is below AA (only measured ones). */
    private _pairFailingModes(pair: ColorPair): ContrastMode[] {
        return (['light', 'dark'] as const).filter(mode => {
            const r = this._pairRatio(pair, mode);
            return r !== null && belowAA(contrastLevel(r));
        });
    }

    private _colorPairs(): ColorPair[] {
        return findColorPairs(this._colors.map(r => r.name));
    }

    private _levelClass(level: ContrastLevel | null): string {
        if (level === 'aaa' || level === 'aa') return 'text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/60';
        if (level === 'large') return 'text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700/60';
        if (level === 'fail') return 'text-red-700 dark:text-red-300 border-red-300 dark:border-red-700/60';
        return 'text-gray-400 dark:text-gray-500 border-gray-200 dark:border-gray-700';
    }

    /** One badge: a sample "Aa" painted with the pair, the ratio and the level. `compact`: the level only. */
    private _contrastBadge(bg: string, text: string, label: string, compact = false) {
        const r = contrastRatio(bg, text);
        if (r === null) return html`<span class="inline-flex items-center gap-1 text-[10px] rounded-full border px-1.5 py-px ${this._levelClass(null)}" title=${this.msg.contrastUnmeasured}>— ${label}</span>`;
        const level = contrastLevel(r);
        const name = this.msg[`contrastLevel_${level}` as keyof MessageType];
        return html`
            <span class="inline-flex items-center gap-1 text-[10px] whitespace-nowrap rounded-full border pl-0.5 pr-1.5 py-px ${this._levelClass(level)}"
                title=${`${label}: ${r.toFixed(2)}:1 — ${this.msg.contrastHint}`}>
                <span class="inline-flex items-center justify-center w-[18px] h-[15px] rounded-full text-[9px] font-bold" style="background:${bg};color:${text}">Aa</span>
                ${compact ? name : html`${formatRatio(r)} · ${name} <span class="text-gray-400 dark:text-gray-500">${label}</span>`}
            </span>`;
    }

    /** What "Adjust" would write, per mode below the target: the moving color before and after. */
    private _contrastFixPlan(pair: ColorPair): { mode: ContrastMode; before: { bg: string; text: string }; bg: string; text: string; from: string; to: string }[] {
        const bgRow = this._colorRow(pair.bg);
        const textRow = this._colorRow(pair.text);
        if (!bgRow || !textRow) return [];
        const target = this._contrastFixAAA ? AAA : AA;
        const moveText = this._contrastFixMove === 'text';
        return (['light', 'dark'] as const).flatMap(mode => {
            const bg = modeValue(bgRow, mode);
            const text = modeValue(textRow, mode);
            const r = contrastRatio(bg, text);
            if (r === null || r >= target) return [];
            const from = moveText ? text : bg;
            const to = adjustForContrast(from, moveText ? bg : text, target);
            if (!to) return [];
            return [{ mode, before: { bg, text }, bg: moveText ? bg : to, text: moveText ? to : text, from, to }];
        });
    }

    private _renderContrastFix(pair: ColorPair) {
        const plan = this._contrastFixPlan(pair);
        const radio = (value: 'text' | 'bg', label: string) => html`
            <label class="inline-flex items-center gap-1 cursor-pointer">
                <input type="radio" name=${`ds-fix-${pair.role}`} .checked=${this._contrastFixMove === value} @change=${() => { this._contrastFixMove = value; }}> ${label}
            </label>`;
        return html`
            <div class="mx-0.5 rounded-md border border-dashed border-amber-400 dark:border-amber-600 px-2 py-1.5 flex flex-col gap-1.5 text-[11px] text-gray-600 dark:text-gray-300">
                <span>${this.msg.contrastFixTitle}</span>
                ${plan.length ? plan.map(p => html`
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-[10px] text-gray-400 dark:text-gray-500 w-9">${p.mode === 'light' ? this.msg.light : this.msg.dark}</span>
                        <span class="rounded px-1.5 py-0.5 font-semibold" style="background:${p.before.bg};color:${p.before.text}">${this.msg.contrastBefore} ${formatRatio(contrastRatio(p.before.bg, p.before.text)!)}</span>
                        →
                        <span class="rounded px-1.5 py-0.5 font-semibold" style="background:${p.bg};color:${p.text}">${this.msg.contrastAfter} ${formatRatio(contrastRatio(p.bg, p.text)!)}</span>
                        <code class="text-[10px] font-mono">${p.from} → ${p.to}</code>
                    </div>`) : html`<span class="text-gray-400 dark:text-gray-500">${this.msg.contrastNothingToFix}</span>`}
                <div class="flex items-center gap-2.5 flex-wrap">
                    ${radio('text', this.msg.contrastFixText)}
                    ${radio('bg', this.msg.contrastFixBg)}
                    <label class="inline-flex items-center gap-1 cursor-pointer">
                        <input type="checkbox" .checked=${this._contrastFixAAA} @change=${(e: Event) => { this._contrastFixAAA = (e.target as HTMLInputElement).checked; }}> ${this.msg.contrastFixAAA}
                    </label>
                </div>
                <div class="flex items-center gap-1.5">
                    <button class="text-[11px] font-semibold px-2 py-1 rounded-md bg-indigo-500 dark:bg-indigo-600 text-white hover:bg-indigo-600 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        ?disabled=${!plan.length} @click=${() => this._applyContrastFix(pair)}>${this.msg.contrastApply}</button>
                    <button class="text-[11px] font-semibold px-2 py-1 rounded-md border border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-500 cursor-pointer"
                        @click=${() => { this._contrastFixRole = null; }}>${this.msg.contrastCancel}</button>
                </div>
                <span class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.contrastFixStates}</span>
            </div>`;
    }

    /**
     * Writes the adjusted color in every mode below the target, then rederives that color's states (as
     * "Recalculate states" does). An empty dark value paints with the light one: changing only the light value
     * would silently change the dark too, so the dark value is pinned to what it showed before.
     */
    private _applyContrastFix(pair: ColorPair): void {
        const plan = this._contrastFixPlan(pair);
        const name = this._contrastFixMove === 'text' ? pair.text : pair.bg;
        const row = this._colorRow(name);
        if (!plan.length || !row) return;
        const fixesLight = plan.some(p => p.mode === 'light');
        const fixesDark = plan.some(p => p.mode === 'dark');
        if (fixesLight && !fixesDark && !row.dark.trim()) row.dark = row.light;
        for (const p of plan) {
            if (p.mode === 'light') row.light = p.to;
            else row.dark = p.to;
        }
        const group = groupColorRows(this._colors).find(g => g.base.row.name.trim() === name);
        if (group?.states.length) this._recalcStates(group);
        this._contrastFixRole = null;
        this._touch();
        this.requestUpdate();
    }

    /** Pairs below AA, counted per mode (light + dark). */
    private _contrastFailures(): number {
        return this._colorPairs().reduce((n, pair) => n + this._pairFailingModes(pair).length, 0);
    }

    /** Contrast lives in its own view: Grouped and List show plain colors. */
    private _renderContrastSummary(contrast: boolean) {
        if (!contrast) return nothing;
        if (!this._colorPairs().length) return html`<span class="text-[11px] text-gray-400 dark:text-gray-500 italic px-0.5">${this.msg.contrastNoPairs}</span>`;
        const bad = this._contrastFailures();
        const filterButtons = bad || this._contrastOnlyFail ? html`
            <div class="ml-auto flex rounded-md border border-gray-200 dark:border-gray-700 overflow-hidden text-[10px] font-semibold">
                ${([false, true] as const).map(only => html`
                    <button class="px-1.5 py-0.5 cursor-pointer ${this._contrastOnlyFail === only
                        ? 'bg-indigo-500 dark:bg-indigo-600 text-white'
                        : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 hover:text-indigo-500'}"
                        @click=${() => { this._contrastOnlyFail = only; }}>${only ? this.msg.contrastOnlyFail : this.msg.contrastAll}</button>`)}
            </div>` : nothing;
        return html`
            <div class="flex items-center gap-2 flex-wrap rounded-md px-2 py-1.5 text-[11px] border ${bad
                ? 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-300'
                : 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300'}"
                title=${this.msg.contrastHint}>
                <span>${bad ? `⚠ ${this.msg.contrastFailN.replace('{n}', String(bad))}` : `✓ ${this.msg.contrastAllOk}`}</span>
                ${filterButtons}
            </div>`;
    }

    /**
     * Contrast view: only the -bg/-text pairs, each pair's two groups in one block. A -text listed BEFORE its -bg still
     * joins the block (consumed up front). "Only below AA" keeps the failing blocks only.
     */
    private _renderContrastColors() {
        const groups = groupColorRows(this._colors);
        const byName = new Map(groups.map(g => [g.base.row.name.trim(), g] as const));
        const pairs = this._colorPairs().filter(p => byName.has(p.bg) && byName.has(p.text));
        this._samples = new Map();
        for (const pair of pairs) {
            this._samples.set(pair.text, { pair, bg: pair.bg, base: true });
            // Hover and focus too, when both sides have the state; disabled is exempt from contrast rules.
            for (const state of ['hover', 'focus'] as const) {
                const bg = `${pair.bg}-${state}`;
                const text = `${pair.text}-${state}`;
                if (this._colorRow(bg) && this._colorRow(text)) this._samples.set(text, { pair, bg, base: false });
            }
        }
        const pairByBg = new Map(pairs.map(p => [p.bg, p] as const));
        const texts = new Set(pairs.map(p => p.text));
        const out: unknown[] = [];
        for (const g of groups) {
            const name = g.base.row.name.trim();
            if (texts.has(name)) continue;
            const pair = pairByBg.get(name);
            if (pair) out.push(this._renderPairBlock(pair, g, byName.get(pair.text)!));
        }
        if (this._contrastOnlyFail && !pairs.some(p => this._pairFailingModes(p).length)) {
            out.push(html`<span class="text-[11px] text-gray-400 dark:text-gray-500 italic px-0.5">${this.msg.contrastNoFail}</span>`);
        }
        return out;
    }

    private _renderPairBlock(pair: ColorPair, bg: ColorGroup<IColorRow>, text: ColorGroup<IColorRow>) {
        const failing = this._pairFailingModes(pair);
        if (this._contrastOnlyFail && !failing.length && this._contrastFixRole !== pair.role) return nothing;
        const bgHtml = this._renderColorGroup(bg);
        const textHtml = this._renderColorGroup(text);
        if (bgHtml === nothing && textHtml === nothing) return nothing;
        const levels = (['light', 'dark'] as const).map(m => this._pairRatio(pair, m)).filter((r): r is number => r !== null).map(contrastLevel);
        const line = levels.includes('fail') ? 'bg-red-400 dark:bg-red-500'
            : levels.includes('large') ? 'bg-amber-400 dark:bg-amber-500' : 'bg-gray-200 dark:bg-gray-700';
        return html`
            <div class="relative flex flex-col gap-1.5 pl-2" data-ds-pair=${pair.role}>
                <span class="absolute left-0.5 top-2 bottom-2 w-0.5 rounded-full ${line}" aria-hidden="true"></span>
                ${bgHtml}
                ${textHtml}
                ${this._contrastFixRole === pair.role ? this._renderContrastFix(pair) : nothing}
            </div>`;
    }

    /** text-strong/default/muted over page/surface/surface-alt, light over dark in each cell. Informational. */
    private _renderSurfaceMatrix() {
        const texts = SURFACE_TEXTS.filter(n => this._colorRow(n));
        const surfaces = SURFACES.filter(n => this._colorRow(n));
        if (!texts.length || !surfaces.length) return nothing;
        return html`
            <details class="group/mtx flex flex-col gap-1">
                <summary class="list-none [&::-webkit-details-marker]:hidden cursor-pointer select-none flex items-center gap-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                    <svg class="w-3 h-3 transition-transform group-open/mtx:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                    ${this.msg.contrastSurfaceTitle}
                </summary>
                <div class="grid gap-1 items-center text-[10px]" style="grid-template-columns: minmax(0,1fr) repeat(${surfaces.length}, auto)">
                    <span></span>
                    ${surfaces.map(s => html`<span class="font-mono text-gray-400 dark:text-gray-500">${s.replace(/-bg$/u, '')}</span>`)}
                    ${texts.map(t => html`
                        <span class="font-mono text-gray-600 dark:text-gray-300 truncate">${t}</span>
                        ${surfaces.map(s => {
                            const tr = this._colorRow(t)!;
                            const sr = this._colorRow(s)!;
                            return html`<span class="flex flex-col gap-0.5">
                                ${this._contrastBadge(modeValue(sr, 'light'), modeValue(tr, 'light'), this.msg.light, true)}
                                ${this._contrastBadge(modeValue(sr, 'dark'), modeValue(tr, 'dark'), this.msg.dark, true)}
                            </span>`;
                        })}`)}
                </div>
                <span class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.contrastSurfaceHint}</span>
            </details>`;
    }

    // ── color roles: base + -hover/-focus/-disabled ───────────────────
    private _renderColorGroup(g: ColorGroup<IColorRow>) {
        const members = [g.base, ...g.states];
        if (!members.some(m => this._rowVisible(m.row))) return nothing;
        if (!g.states.length) return this._renderColorRow(g.base.row, g.base.index, html`<span class="w-5 shrink-0"></span>`);

        const key = g.base.row.name.trim();
        // Filtering: a role whose hit is a STATE opens by itself, showing only the matching states.
        const filtering = this._filtering;
        const shownStates = filtering ? g.states.filter(s => this._rowVisible(s.row)) : g.states;
        const open = this._openGroups.has(key) || (filtering && shownStates.length > 0);
        const canRecalc = !!(normalizeHex(g.base.row.light) || normalizeHex(g.base.row.dark));
        const toggle = html`
            <button class="shrink-0 w-5 h-6 flex items-center gap-0.5 text-gray-400 hover:text-indigo-500 cursor-pointer"
                title=${`${g.states.map(s => s.state).join(' / ')} — ${g.states.length} ${this.msg.statesLabel}`}
                @click=${() => this._toggleGroup(key)}>
                <svg class="w-3 h-3 shrink-0 transition-transform ${open ? 'rotate-90' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                <span class="flex flex-col gap-px">
                    ${g.states.map(s => html`<span class="block w-1.5 h-1.5 rounded-[1px] border border-black/10" style="background:${s.row.light}"></span>`)}
                </span>
            </button>`;
        return html`
            <div class="flex flex-col gap-1.5">
                ${this._renderColorRow(g.base.row, g.base.index, toggle, members.some(m => this._isUsed(m.row.name)), open ? undefined : members.map(m => m.row.name))}
                ${open ? html`
                    <div class="flex flex-col gap-1.5 ml-2.5 pl-2 border-l-2 border-gray-200 dark:border-gray-700">
                        ${(this._openGroups.has(key) ? g.states : shownStates).map(st => this._renderColorRow(st.row, st.index))}
                        <button class="self-start text-[11px] font-semibold px-2 py-1 rounded-md border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-gray-200 disabled:hover:text-gray-500"
                            ?disabled=${!canRecalc} title=${canRecalc ? this.msg.recalcHint : this.msg.recalcNeedsHex}
                            @click=${() => { if (this._recalcStates(g)) this._touch(); this.requestUpdate(); }}>↻ ${this.msg.recalcStates}</button>
                    </div>` : nothing}
            </div>
        `;
    }

    private _toggleGroup(key: string): void {
        const next = new Set(this._openGroups);
        if (next.has(key)) next.delete(key); else next.add(key);
        this._openGroups = next;
    }

    /**
     * Rewrite a role's states from its base — the generator's math (expandRoleStates), per mode.
     * Overwrites hand-edited states on purpose: the button is explicit, undo covers regret.
     */
    private _recalcStates(g: ColorGroup<IColorRow>): boolean {
        const derived = expandRoleStates({ light: g.base.row.light, dark: g.base.row.dark });
        if (!derived.light && !derived.dark) return false;
        for (const st of g.states) {
            if (derived.light) st.row.light = derived.light[st.state];
            if (derived.dark) st.row.dark = derived.dark[st.state];
        }
        return true;
    }

    private _recalcAllStates(): void {
        let changed = false;
        for (const g of groupColorRows(this._colors)) if (g.states.length && this._recalcStates(g)) changed = true;
        if (changed) this._touch();
        this.requestUpdate();
    }

    private _renderColorRow(row: IColorRow, i: number, lead: unknown = nothing, used?: boolean, hoverNames?: string[]) {
        const locked = isMandatoryToken('color', row.name);
        return html`
            <div class="grid grid-cols-[minmax(0,1fr)_24px_24px_18px] gap-1.5 items-center border-l-2 pl-1 ${this._changeBar('color', row.name, hoverNames)}"
                @mouseenter=${() => this._hoverTokens(hoverNames ?? [row.name])} @mouseleave=${() => this._unhoverTokens()}>
                ${this._usedMark(row.name, html`<input data-ds-token=${row.name.trim()} class="w-full min-w-0 text-[11px]! font-mono text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded-md px-1.5 py-1.5 border border-transparent focus:border-indigo-400 focus:bg-white dark:focus:bg-gray-900 outline-none read-only:cursor-default read-only:focus:border-transparent"
                    .value=${row.name} placeholder="token" ?readonly=${locked} title=${locked ? `${row.name} — ${this.msg.mandatoryHint}` : row.name}
                    @input=${(e: Event) => { row.name = (e.target as HTMLInputElement).value.trim(); this._touch(); }} />`, lead, used, this._changeMark('color', row.name, hoverNames))}
                ${this._colorCell(row, 'light')}
                ${this._colorCell(row, 'dark')}
                ${locked ? this._lockCell() : html`
                    <button class="text-gray-400 hover:text-red-500 text-base cursor-pointer rounded h-6 leading-none"
                        @click=${() => { this._colors = this._colors.filter((_, j) => j !== i); this._touch(); }}>×</button>`}
            </div>
        `;
    }

    /** Token-name cell with the "used on the current page" dot. */
    private _usedMark(name: string, input: unknown, lead: unknown = nothing, used = this._isUsed(name), after: unknown = nothing) {
        return html`
            <div class="flex items-center gap-1 min-w-0">
                ${lead}
                <span class="w-1.5 h-1.5 rounded-full shrink-0 ${used ? 'bg-indigo-500 dark:bg-indigo-400' : 'bg-transparent'}"
                    title=${used ? this.msg.usedOnPage : ''}></span>
                <div class="flex-1 min-w-0">${input}</div>
                ${after}
            </div>
        `;
    }

    /** What a token edit reaches (every module on this DS) and whether the app previews it live. */
    private _renderScopeNote(entry: IDsEntry) {
        const live = canPreview({ editorProjectId: this.projectId, bootProjectId: siteProjectFromBoot(window.collabBoot), entryName: entry.name, doc: document });
        return html`
            <div data-tour="ds-scope" title=${`${this.msg.scopeNote}\n${live ? this.msg.livePreviewOn : this.msg.livePreviewOff}`} class="flex items-center gap-1.5 text-[11px] leading-snug px-0.5 cursor-help ${live ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-400 dark:text-gray-500'}">
                <span class="w-1.5 h-1.5 rounded-full shrink-0 ${live ? 'bg-indigo-500' : 'bg-gray-300 dark:bg-gray-600'}"></span>
                <span class="min-w-0 truncate">${live ? this.msg.scopeShortOn : this.msg.scopeShortOff}</span>
            </div>
        `;
    }

    /**
     * Sticky filter bar: token search + "only tokens used on this page" (shown only when the page
     * reads at least one). Both combine; the counter is rows shown / all rows.
     */
    private _renderFilterBar() {
        const usedCount = this._usedRowCount;
        const all = this._allRows;
        return html`
            <div data-tour="ds-filter" class="sticky top-0 z-10 flex flex-col gap-2 rounded-lg border border-gray-200 dark:border-gray-800 p-2 bg-white/95 dark:bg-gray-950/95 backdrop-blur-sm">
                <div class="flex items-center gap-1.5">
                <div class="relative flex-1 min-w-0 flex items-center">
                    <svg class="absolute left-2 w-3.5 h-3.5 text-gray-400 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <input data-ds-search type="search" class="w-full min-w-0 text-[11px]! pl-7 pr-16 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 focus:outline-none focus:border-indigo-400"
                        .value=${this._query} placeholder=${this.msg.searchPlaceholder} title=${this.msg.searchHint}
                        @input=${(e: Event) => { this._query = (e.target as HTMLInputElement).value; }}
                        @keydown=${(e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); this._query = ''; } }} />
                    ${this._filtering ? html`
                        <span class="absolute right-2 text-[10px] font-semibold text-gray-400 dark:text-gray-500 pointer-events-none">${this._countVisible(all)} ${this.msg.searchOf} ${all.length}</span>` : nothing}
                </div>
                ${this._renderInspectButton()}
                </div>
                ${usedCount ? html`
                    <label class="self-start flex items-center gap-1.5 text-[11px] font-semibold text-gray-500 dark:text-gray-400 cursor-pointer select-none">
                        <input type="checkbox" class="accent-indigo-500 cursor-pointer" .checked=${this._onlyUsed}
                            @change=${(e: Event) => { this._onlyUsed = (e.target as HTMLInputElement).checked; }} />
                        <span class="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400"></span>
                        ${this.msg.onlyUsed} (${usedCount})
                    </label>` : nothing}
            </div>
        `;
    }

    // ── panels ─────────────────────────────────────────────────────────
    private _panelTitle(title: string) {
        return html`<span class="text-[10px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">${title}</span>`;
    }

    private _panel(title: string, body: unknown) {
        return html`
            <div class="flex flex-col gap-2.5 rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900/40 p-3">
                ${this._panelTitle(title)}
                ${body}
            </div>
        `;
    }

    /**
     * Name + description, collapsed by default (rarely edited). Opens by itself where it matters: a
     * new DS (the name starts empty and is required) and a save refused for lack of a name.
     */
    private _renderIdentityPanel() {
        // Same collapsible section as Colors/Typography/Global; the chip shows the current name.
        return this._section(this.msg.identityTitle, this._name.trim() || null, this._isAdd || this._nameError, html`
            ${this._renderNameField()}
            ${this._renderDescField()}
        `);
    }

    /** Token ↔ page: the inspect switch, its hint and what the picked element reads. Only with the app on screen. */
    private _renderInspectPanel() {
        if (!pageRegion(document) || !this._inspecting) return nothing;
        return this._panel(this.msg.inspectTitle, html`
            <span class="text-[10px] text-gray-400 dark:text-gray-500 leading-snug">${this.msg.inspectHint}</span>
            ${this._renderInspected()}`);
    }

    /** The Inspect switch, beside the search: hover a token to outline it on the page, click the page to read an element. */
    private _renderInspectButton() {
        if (!pageRegion(document)) return nothing;
        return html`
                        <button data-tour="ds-inspect" class="shrink-0 flex items-center gap-1 text-[11px] font-semibold px-2 py-1.5 rounded-md border transition-colors cursor-pointer ${this._inspecting
                            ? 'border-pink-400 bg-pink-50 dark:bg-pink-900/20 text-pink-600 dark:text-pink-400'
                            : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-500'}"
                            title=${this._inspecting ? this.msg.inspectHint : `${this.msg.inspectHint}\n${this.msg.hoverHint}`} @click=${() => this._toggleInspect()}>
                            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><line x1="12" y1="1" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="23"/><line x1="1" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="23" y2="12"/></svg>
                            ${this.msg.inspect}</button>`;
    }

    private _renderInspected() {
        const info = this._inspected;
        if (!info) return html`<span class="text-[11px] text-pink-600 dark:text-pink-400 italic">${this.msg.inspectPick}</span>`;
        const chips = (names: string[]) => names.map(n => html`
            <button class="flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 hover:border-pink-400 hover:text-pink-600 cursor-pointer"
                @click=${() => this._revealToken(n)}>
                <span class="w-2.5 h-2.5 rounded-sm border border-black/10" style="background:var(--${n})"></span>${n}</button>`);
        const tokens = html`
            ${!info.own.length && !info.inherited.length ? html`<span class="text-[11px] text-gray-500 dark:text-gray-400">${this.msg.inspectNone}</span>` : nothing}
            ${info.own.length ? html`
                <span class="text-[9px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">${this.msg.inspectOwn}</span>
                <div class="flex flex-wrap gap-1">${chips(info.own)}</div>` : nothing}
            ${info.inherited.length ? html`
                <span class="text-[9px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">${this.msg.inspectInherited}</span>
                <div class="flex flex-wrap gap-1">${chips(info.inherited)}</div>` : nothing}`;
        // Inside a molecule: the molecule's tokens first; the clicked element's list stays below, collapsed.
        if (this._molecule) {
            return html`
                ${this._renderMoleculeBlock(this._molecule)}
                <details class="rounded-md border border-pink-200 dark:border-pink-800/40 bg-pink-50/60 dark:bg-pink-900/10 px-2 py-1.5">
                    <summary class="text-[10px] text-pink-700 dark:text-pink-300 cursor-pointer truncate">${this.msg.mlElementSummary.replace('{label}', info.label)}</summary>
                    <div class="flex flex-col gap-1.5 mt-1.5">${tokens}</div>
                </details>
            `;
        }
        return html`
            <div class="flex flex-col gap-1.5 rounded-md border border-pink-200 dark:border-pink-800/40 bg-pink-50/60 dark:bg-pink-900/10 px-2 py-1.5">
                <span class="text-[11px] font-mono font-semibold text-pink-700 dark:text-pink-300 truncate">${info.label}</span>
                ${tokens}
            </div>
        `;
    }

    // ── molecule tokens: the inspected component, the editor, the form section ──

    /** The molecule of the inspected element and every `--ml-*` it reads, grouped by subject. */
    private _renderMoleculeBlock(mol: { tag: string; base: string; uses: MlUse[] }) {
        const groups = new Map<MlTokenGroup, { use: MlUse; type: MlTokenType }[]>();
        for (const use of mol.uses) {
            const type = this._mlTypeOf(use.name, use.fallback);
            const g = mlTokenGroup(use.name, type);
            groups.set(g, [...(groups.get(g) ?? []), { use, type }]);
        }
        return html`
            <div class="rounded-md border border-indigo-200 dark:border-indigo-800/50 bg-indigo-50/50 dark:bg-indigo-900/10 px-2.5 py-2 flex flex-col gap-2">
                <div class="flex items-center gap-1.5 min-w-0">
                    <span class="shrink-0 text-[9px] font-semibold uppercase tracking-wide text-indigo-500 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-900/40 rounded px-1">${this.msg.mlComponent}</span>
                    <span class="text-[11px] font-mono font-semibold text-indigo-800 dark:text-indigo-300 truncate" title=${mol.tag}>${mol.base}</span>
                </div>
                <p class="text-[10px] text-gray-500 dark:text-gray-400 leading-snug">${this.msg.mlComponentHint}</p>
                ${!mol.uses.length ? html`<span class="text-[11px] text-gray-500 dark:text-gray-400 italic">${this.msg.mlNoTokens}</span>` : nothing}
                ${ML_GROUP_ORDER.map(g => {
                    const items = groups.get(g);
                    if (!items?.length) return nothing;
                    return html`
                        <div class="text-[9px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500 mt-1">${this.msg[`mlGroup_${g}` as keyof MessageType]}</div>
                        <div class="flex flex-col gap-1">${items.map(i => this._renderMlInspectRow(mol, i.use, i.type))}</div>`;
                })}
            </div>
        `;
    }

    private _mlSwatch(background: string, size = 'w-3.5 h-3.5', dashed = false) {
        return html`<span class="${size} shrink-0 rounded-[3px] border ${dashed ? 'border-dashed border-gray-300 dark:border-gray-600' : 'border-black/15 dark:border-white/15'}" style="background:${background}"></span>`;
    }

    /** The molecule part after `--`: `ml-address-field`. */
    private _shortTag(tag: string): string {
        return tag.slice(tag.indexOf('--') + 2) || tag;
    }

    /** One token of the inspected molecule: the value that applies to IT — its own, the one for all, or its default. */
    private _renderMlInspectRow(mol: { tag: string; base: string }, use: MlUse, type: MlTokenType) {
        const ed = this._mlEditor;
        if (ed && ed.from === 'inspect' && ed.name === use.name) return this._renderMlEditor(ed);
        const own = this._componentRow(mol.base, use.name);
        const found = this._mlRow(use.name);
        const allValue = found ? (found.kind === 'color' ? found.row.light : found.row.value) : '';
        const value = own ? own.value : allValue || use.fallback || '—';
        const lit = literalFallback(use.fallback);
        const badge = own
            ? html`<span class="shrink-0 text-[9px] text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/40 rounded px-1"
                title=${allValue ? `${this.msg.mlInComponentHint} — ${this.msg.mlHidesAll.replace('{v}', allValue)}` : this.msg.mlInComponentHint}>${this.msg.mlInComponent}</span>`
            : found
                ? html`<span class="shrink-0 text-[9px] text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-900/40 rounded px-1" title=${this.msg.mlInDsHint}>${this.msg.mlInDs}</span>`
                : html`<span class="shrink-0 text-[9px] text-gray-400 bg-gray-100 dark:bg-gray-800 rounded px-1" title=${this.msg.mlDefaultHint}>${this.msg.mlDefault}</span>`;
        const border = own ? 'border-emerald-300 dark:border-emerald-700' : found ? 'border-indigo-300 dark:border-indigo-700' : 'border-gray-200 dark:border-gray-700';
        return html`
            <div class="flex items-center gap-2 min-w-0 bg-white dark:bg-gray-900 rounded border ${border} px-2 py-1">
                ${type === 'color' ? this._mlSwatch(lit ? `var(--${use.name}, ${lit})` : `var(--${use.name})`) : nothing}
                <span class="min-w-0 flex-1 text-[11px] font-mono text-gray-700 dark:text-gray-200 truncate" title=${use.name}>${use.name}</span>
                <span class="shrink min-w-0 max-w-[80px] text-[11px] font-mono text-gray-600 dark:text-gray-400 truncate" title=${value}>${value}</span>
                ${badge}
                ${this._renderMlCount(use.name)}
                <button class="shrink-0 text-[11px] font-semibold ${own || found ? 'text-gray-500 dark:text-gray-400' : 'text-indigo-600 dark:text-indigo-400'} hover:underline cursor-pointer"
                    @click=${() => this._openMlEditor(use.name, use.fallback, 'inspect', mol.tag)}>${own || found ? this.msg.mlEditBtn : this.msg.mlAdd}</button>
            </div>
        `;
    }

    private _renderMlCount(name: string) {
        const c = this._mlCount(name);
        if (!c) return html`<span class="shrink-0 w-8"></span>`;
        return html`<span class="shrink-0 w-8 text-right text-[10px] text-gray-400 dark:text-gray-500" title=${c.page ? this.msg.mlReadersPage : this.msg.mlReaders}>${c.n} ▣</span>`;
    }

    /** "All components (68) | Only ml-address-field" — only where the editor knows its molecule. */
    private _renderMlScope(ed: IMlEditor) {
        if (!ed.tag || ed.from !== 'inspect') return nothing;
        const c = this._mlCount(ed.name);
        const all = c ? this.msg.mlScopeAll.replace('{n}', String(c.n)) : this.msg.mlScopeAllNoCount;
        const one = this.msg.mlScopeOne.replace('{tag}', this._shortTag(ed.tag));
        const btn = (scope: IMlEditor['scope'], label: string) => html`
            <button class="flex-1 min-w-0 truncate px-2 py-1 cursor-pointer ${ed.scope === scope
                ? 'bg-indigo-500 dark:bg-indigo-600 text-white'
                : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 hover:text-indigo-500'}"
                title=${scope === 'component' ? ed.tag ?? '' : label} @click=${() => this._setMlScope(scope)}>${label}</button>`;
        return html`
            <div class="flex rounded-md border border-gray-200 dark:border-gray-700 overflow-hidden text-[10px] font-semibold">
                ${btn('all', all)}${btn('component', one)}
            </div>`;
    }

    /** What the editor's value changes, said before it is written. */
    private _renderMlReach(ed: IMlEditor) {
        const theme = this._name.trim() || this._selectedEntry?.name || '';
        if (ed.scope === 'component' && ed.tag) {
            const found = this._mlRow(ed.name);
            const allValue = found ? (found.kind === 'color' ? found.row.light : found.row.value) : '';
            const n = this._pageInstances(ed.tag);
            return html`
                ${allValue ? html`<p class="text-[10px] text-gray-500 dark:text-gray-400">${this.msg.mlAllValue} <span class="font-mono">${allValue}</span> ${this.msg.mlAllValueKeeps}</p>` : nothing}
                <p class="text-[10px] text-indigo-600 dark:text-indigo-400 leading-snug">
                    ${this.msg.mlGoesTo} <b>${theme}</b>, ${this.msg.mlOnlyFor} <b class="break-all">${ed.tag}</b>${n ? ` (${this.msg.mlOnPage.replace('{n}', String(n))})` : ''}. ${this.msg.mlInsideToo}</p>`;
        }
        const c = this._mlCount(ed.name);
        return html`
            <p class="text-[10px] text-indigo-600 dark:text-indigo-400 leading-snug">
                ${this.msg.mlGoesTo} <b>${theme}</b>. ${c ? this.msg.mlChangesN.replace('{n}', String(c.n)) : this.msg.mlChangesAll}</p>`;
    }

    /** The open editor: the scope, the input for the token's type, what it changes, add/cancel or close/remove. */
    private _renderMlEditor(ed: IMlEditor) {
        const inDs = this._mlEditorInDs(ed);
        const lit = literalFallback(ed.fallback);
        const one = ed.scope === 'component' && !!ed.tag;
        return html`
            <div class="bg-white dark:bg-gray-900 rounded border-2 ${one ? 'border-emerald-400 dark:border-emerald-500' : 'border-indigo-400 dark:border-indigo-500'} px-2 py-2 flex flex-col gap-2">
                <div class="flex items-center gap-2 min-w-0">
                    ${ed.type === 'color' ? this._mlSwatch(lit ? `var(--${ed.name}, ${lit})` : `var(--${ed.name})`) : nothing}
                    <div class="flex-1 min-w-0">
                        <div class="text-[11px] font-mono font-semibold text-gray-700 dark:text-gray-200 truncate" title=${ed.name}>${ed.name}</div>
                        ${ed.fallback ? html`<div class="text-[10px] text-gray-400 dark:text-gray-500 truncate" title=${ed.fallback}>${this.msg.mlDefault} ${ed.fallback}</div>` : nothing}
                    </div>
                    ${this._renderMlCount(ed.name)}
                </div>
                ${this._renderMlScope(ed)}
                ${this._renderMlInput(ed)}
                ${this._renderMlReach(ed)}
                <div class="flex items-center gap-2">
                    ${inDs ? html`
                        <button class="text-[11px] px-2 py-1 rounded border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:border-indigo-400 cursor-pointer"
                            @click=${() => { this._mlEditor = null; }}>${this.msg.mlClose}</button>
                        <button class="ml-auto text-xs text-gray-400 hover:text-red-500 cursor-pointer" title=${one ? this.msg.mlRemoveOne : this.msg.mlRemove}
                            @click=${() => one ? this._removeComponentMl(ed.tag!, ed.name) : this._removeMl(ed.name)}>✕</button>` : html`
                        <button class="text-[11px] font-semibold px-2 py-1 rounded ${one ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-indigo-500 dark:bg-indigo-600 hover:bg-indigo-600 dark:hover:bg-indigo-500'} text-white cursor-pointer"
                            @click=${() => { if (this._mlEditor) this._commitMl(this._mlEditor); }}>${one ? this.msg.mlAddToComponent : this.msg.mlAddToDs}</button>
                        <button class="text-[11px] px-2 py-1 rounded border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:border-indigo-400 cursor-pointer"
                            @click=${() => { this._mlEditor = null; }}>${this.msg.mlCancel}</button>`}
                </div>
            </div>
        `;
    }

    private _mlInputClass = 'text-[11px]! font-mono px-1.5 py-1 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 focus:outline-none focus:border-indigo-400';

    private _renderMlInput(ed: IMlEditor) {
        const val = (e: Event) => (e.target as HTMLInputElement | HTMLSelectElement).value;
        switch (ed.type) {
            case 'color': return this._renderMlColorInput(ed);
            case 'length': {
                const parsed = parseLength(ed.value);
                const role = roleOf(ed.value);
                const unit = parsed?.unit ?? 'px';
                const measures = this._global.filter(r => r.name.trim() && isLengthValue(r.value)).map(r => r.name.trim());
                return html`
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <input type="number" step="any" class="w-16 ${this._mlInputClass}" .value=${parsed?.amount ?? ''}
                            @change=${(e: Event) => { const a = val(e).trim(); if (a) this._mlChange({ value: `${a}${unit}` }); }} />
                        <select class=${this._mlInputClass} @change=${(e: Event) => this._mlChange({ value: `${parsed?.amount ?? '0'}${val(e)}` })}>
                            ${['px', 'rem', 'em', '%'].map(u => html`<option value=${u} ?selected=${u === unit}>${u}</option>`)}
                        </select>
                        ${measures.length ? html`
                            <span class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.mlDsMeasure}</span>
                            <select class="min-w-0 max-w-[130px] ${this._mlInputClass}" @change=${(e: Event) => { const v = val(e); if (v) this._mlChange({ value: `var(--${v})` }); }}>
                                <option value="">—</option>
                                ${measures.map(m => html`<option value=${m} ?selected=${m === role}>${m}</option>`)}
                            </select>` : nothing}
                    </div>`;
            }
            case 'ratio': {
                const current = ed.value || literalFallback(ed.fallback) || '1';
                return html`
                    <div class="flex items-center gap-2">
                        <input type="range" min="0" max=${ratioMax(ed.name)} step="0.05" class="flex-1 accent-indigo-500" .value=${current}
                            @input=${(e: Event) => this._mlChange({ value: val(e) })} />
                        <span class="w-10 text-right text-[11px] font-mono text-gray-600 dark:text-gray-300">${current}</span>
                    </div>`;
            }
            case 'borderStyle':
                return html`
                    <div class="flex gap-1">
                        ${BORDER_STYLES.map(s => html`
                            <button class="text-[10px] px-2 py-0.5 rounded cursor-pointer ${ed.value.trim() === s
                                ? 'border-2 border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300'
                                : 'border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-indigo-400'}"
                                @click=${() => this._mlChange({ value: s })}>${s}</button>`)}
                    </div>`;
            case 'duration': {
                const ms = parseDurationMs(ed.value);
                return html`
                    <div class="flex items-center gap-1.5">
                        <input type="number" min="0" step="50" class="w-20 ${this._mlInputClass}" .value=${ms === null ? '' : String(ms)}
                            @change=${(e: Event) => { const v = val(e).trim(); if (v) this._mlChange({ value: `${Math.max(0, Math.round(Number(v)))}ms` }); }} />
                        <span class="text-[10px] text-gray-400">ms</span>
                    </div>`;
            }
            default:
                return html`
                    <input class="w-full min-w-0 ${this._mlInputClass}" .value=${ed.value} placeholder=${literalFallback(ed.fallback)}
                        @input=${(e: Event) => this._mlChange({ value: val(e) })} />`;
        }
    }

    /** A DS role (`var(--role)`, switches by itself in dark) or a fixed color with light and dark cells. */
    private _renderMlColorInput(ed: IMlEditor) {
        const roles = groupColorRows(this._colors).map(g => g.base.row.name.trim()).filter(Boolean);
        const current = roleOf(ed.light);
        const suggested = suggestRoles(ed.name, roles);
        if (current && !suggested.includes(current)) suggested.unshift(current);
        const field = (variant: 'light' | 'dark') => {
            const v = variant === 'light' ? (current ? '' : ed.light) : ed.dark;
            const isHex = /^#[0-9a-fA-F]{6}$/.test(v);
            return html`
                <label class="flex items-center gap-1 text-[10px] text-gray-500 dark:text-gray-400">
                    <span class="relative w-[18px] h-[18px] shrink-0 rounded-[3px] overflow-hidden border ${v ? 'border-black/15 dark:border-white/15' : 'border-dashed border-gray-300 dark:border-gray-600'}" style=${v ? `background:${v}` : ''}>
                        <input type="color" class="absolute inset-0 opacity-0 cursor-pointer" .value=${isHex ? v : '#888888'}
                            @input=${(e: Event) => this._mlChange({ [variant]: (e.target as HTMLInputElement).value.toUpperCase() })} />
                    </span>
                    ${variant === 'light' ? this.msg.light : this.msg.dark}
                    <input class="w-[76px] ${this._mlInputClass}" .value=${v} placeholder=${variant === 'dark' ? '—' : ''}
                        @input=${(e: Event) => this._mlChange({ [variant]: (e.target as HTMLInputElement).value.trim() })} />
                </label>`;
        };
        return html`
            <div class="text-[10px] text-gray-500 dark:text-gray-400">${this.msg.mlRoleLabel}</div>
            <div class="flex flex-wrap items-center gap-1">
                ${suggested.map(r => html`
                    <button class="flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded cursor-pointer ${r === current
                        ? 'border-2 border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30'
                        : 'border border-gray-200 dark:border-gray-700 hover:border-indigo-400'} text-gray-700 dark:text-gray-300"
                        @click=${() => this._mlChange({ light: `var(--${r})`, dark: '' })}>${this._mlSwatch(`var(--${r})`, 'w-2.5 h-2.5')}${r}</button>`)}
                <select class="min-w-0 max-w-[140px] text-[10px]! px-1 py-0.5 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-indigo-600 dark:text-indigo-400 focus:outline-none"
                    @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value; if (v) this._mlChange({ light: `var(--${v})`, dark: '' }); }}>
                    <option value="">${this.msg.mlRoleMore}</option>
                    ${roles.map(r => html`<option value=${r} ?selected=${r === current}>${r}</option>`)}
                </select>
            </div>
            <div class="text-[10px] text-gray-500 dark:text-gray-400">${this.msg.mlFixedLabel}</div>
            <div class="flex items-center gap-3 flex-wrap">${field('light')}${field('dark')}</div>
            <p class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.mlDarkEmpty}</p>
        `;
    }

    /**
     * "Component tokens": the `ml-*` keys the theme already has — the values for all, then the values
     * for one kind of molecule, by tag. No "+": a token comes in by inspecting.
     */
    private _renderMlSection() {
        const rows: ({ kind: 'color'; row: IColorRow } | { kind: 'value'; row: IValueRow })[] = [
            ...this._mlColors.map(row => ({ kind: 'color' as const, row })),
            ...this._mlValues.map(row => ({ kind: 'value' as const, row })),
        ];
        const byTag = new Map<string, ComponentRow[]>();
        for (const r of this._components) byTag.set(r.tag, [...(byTag.get(r.tag) ?? []), r]);
        const all = [...this._mlColors, ...this._mlValues];
        const compSearch = this._components.map(r => ({ name: componentKey(r.tag, r.name), value: r.value, dark: r.dark }));
        const hits = this._countVisible(all) + this._countVisible(compSearch);
        const total = rows.length + this._components.length;
        const theme = this._name.trim() || this._selectedEntry?.name || '';
        const heading = (text: string) => html`<div class="text-[9px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500 mt-1">${text}</div>`;
        return this._tabBody(html`
            <p class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.mlSectionTheme.replace('{name}', theme)}</p>
            ${!total ? html`<span class="text-[11px] text-gray-400 dark:text-gray-500 italic">${this.msg.mlSectionEmpty}</span>` : nothing}
            ${rows.length && byTag.size ? heading(this.msg.mlForAll) : nothing}
            <div class="flex flex-col gap-1.5">
                ${rows.map(x => this._rowVisible(x.row) ? this._renderMlSectionRow(x) : nothing)}
            </div>
            ${this._renderRemoved(['color', 'global'], true)}
            ${byTag.size ? html`
                ${heading(this.msg.mlForOne)}
                ${[...byTag].map(([tag, list]) => this._renderComponentGroup(tag, list))}` : nothing}
            ${this._renderRemoved('components')}
            ${this._filtering && total && !hits ? this._renderNoMatch() : nothing}
            <p class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.mlSectionAddHint}</p>
        `);
    }

    /** One molecule's own values (theme `components[tag]`). */
    private _renderComponentGroup(tag: string, list: ComponentRow[]) {
        const visible = list.filter(r => this._rowVisible({ name: componentKey(r.tag, r.name), value: r.value, dark: r.dark }));
        if (!visible.length) return nothing;
        const missing = !!this._mlCatalog && !this._mlCatalog.tags.has(tag);
        return html`
            <div class="rounded border ${missing ? 'border-amber-200 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-900/10' : 'border-emerald-200 dark:border-emerald-800/50 bg-emerald-50/40 dark:bg-emerald-900/10'} px-2 py-1.5 flex flex-col gap-1">
                <span class="text-[10px] font-mono font-semibold ${missing ? 'text-amber-800 dark:text-amber-300' : 'text-emerald-800 dark:text-emerald-300'} truncate" title=${tag}>
                    ${tag}${missing ? html`<span class="font-sans font-normal"> · ${this.msg.mlNotInCatalog}</span>` : nothing}</span>
                ${visible.map(r => this._renderComponentRow(r))}
            </div>
        `;
    }

    private _renderComponentRow(r: ComponentRow) {
        const key = componentKey(r.tag, r.name);
        const ed = this._mlEditor;
        const fallback = this._mlCatalog?.tokens.get(r.name)?.fallback ?? '';
        const open = () => this._openMlEditor(r.name, fallback, 'section', r.tag, 'component');
        const found = this._mlRow(r.name);
        const allValue = found ? (found.kind === 'color' ? found.row.light : found.row.value) : '';
        const back = allValue || fallback;
        const isColor = found?.kind === 'color' || classifyMlToken(r.name, r.value || fallback) === 'color';
        const role = roleOf(r.value);
        const value = isColor && !role
            ? html`<span class="flex items-center gap-1" title=${`${this.msg.light}: ${r.value || '—'} · ${this.msg.dark}: ${r.dark || '—'}`}>
                ${this._mlSwatch(r.value || 'transparent', 'w-[18px] h-[18px]', !r.value)}${this._mlSwatch(r.dark || r.value || 'transparent', 'w-[18px] h-[18px]', !r.dark)}</span>`
            : html`<span class="min-w-0 max-w-[110px] text-[11px] font-mono text-gray-600 dark:text-gray-300 truncate" title=${r.value}>${role ?? r.value}</span>`;
        return html`
            <div class="border-l-2 pl-1 ${this._changeBar('components', key)}"
                @mouseenter=${() => this._hoverTokens([r.name])} @mouseleave=${() => this._unhoverTokens()}>
                ${ed && ed.from === 'section' && ed.scope === 'component' && ed.tag === r.tag && ed.name === r.name ? this._renderMlEditor(ed) : html`
                <div class="flex items-center gap-2 min-w-0 bg-white dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-700 px-2 py-1">
                    <button data-ds-token=${key} class="flex-1 min-w-0 text-left text-[11px] font-mono text-gray-700 dark:text-gray-200 truncate hover:text-indigo-500 cursor-pointer"
                        title=${r.name} @click=${open}>${r.name}</button>
                    ${this._changeMark('components', key)}
                    ${value}
                    <button class="shrink-0 text-[11px] text-gray-500 dark:text-gray-400 hover:underline cursor-pointer" @click=${open}>${this.msg.mlEditBtn}</button>
                    <button class="shrink-0 text-xs text-gray-400 hover:text-red-500 cursor-pointer" title=${back ? `${this.msg.mlRemoveOne} (${back})` : this.msg.mlRemoveOne}
                        @click=${() => this._removeComponentMl(r.tag, r.name)}>✕</button>
                </div>`}
            </div>
        `;
    }

    private _renderMlSectionRow(x: { kind: 'color'; row: IColorRow } | { kind: 'value'; row: IValueRow }) {
        const name = x.row.name.trim();
        const section: TokenSection = x.kind === 'color' ? 'color' : 'global';
        const ed = this._mlEditor;
        const fallback = this._mlCatalog?.tokens.get(name)?.fallback ?? '';
        const open = () => this._openMlEditor(name, fallback, 'section');
        let value: unknown;
        if (x.kind === 'color') {
            const role = roleOf(x.row.light);
            value = role
                ? html`<span class="flex items-center gap-1 min-w-0 max-w-[120px] text-[10px] font-mono text-gray-600 dark:text-gray-300 truncate" title=${role}>${this._mlSwatch(`var(--${role})`)}${role}</span>
                       <span class="shrink-0 text-[9px] text-gray-400 bg-gray-100 dark:bg-gray-800 rounded px-1">${this.msg.mlRole}</span>`
                : html`<span class="flex items-center gap-1" title=${`${this.msg.light}: ${x.row.light} · ${this.msg.dark}: ${x.row.dark || '—'}`}>
                        ${this._mlSwatch(x.row.light, 'w-[18px] h-[18px]')}${this._mlSwatch(x.row.dark || x.row.light, 'w-[18px] h-[18px]', !x.row.dark)}</span>`;
        } else {
            value = html`<span class="min-w-0 max-w-[110px] text-[11px] font-mono text-gray-600 dark:text-gray-300 truncate" title=${x.row.value}>${x.row.value}</span>`;
        }
        return html`
            <div class="border-l-2 pl-1 ${this._changeBar(section, name)}"
                @mouseenter=${() => this._hoverTokens([name])} @mouseleave=${() => this._unhoverTokens()}>
                ${ed && ed.from === 'section' && ed.scope === 'all' && ed.name === name ? this._renderMlEditor(ed) : html`
                <div class="flex items-center gap-2 min-w-0 bg-white dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-700 px-2 py-1.5">
                    <button data-ds-token=${name} class="flex-1 min-w-0 text-left text-[11px] font-mono text-gray-700 dark:text-gray-200 truncate hover:text-indigo-500 cursor-pointer"
                        title=${name} @click=${open}>${name}</button>
                    ${this._changeMark(section, name)}
                    ${value}
                    ${this._renderMlCount(name)}
                    <button class="shrink-0 text-[11px] text-gray-500 dark:text-gray-400 hover:underline cursor-pointer" @click=${open}>${this.msg.mlEditBtn}</button>
                    <button class="shrink-0 text-xs text-gray-400 hover:text-red-500 cursor-pointer" title=${fallback ? `${this.msg.mlRemove} (${fallback})` : this.msg.mlRemove}
                        @click=${() => this._removeMl(name)}>✕</button>
                </div>`}
            </div>
        `;
    }

    /** Lock glyph shown instead of a remove button for mandatory (non-deletable) tokens. */
    private _lockCell() {
        return html`
            <span class="grid place-items-center h-6 text-gray-300 dark:text-gray-600" title=${this.msg.mandatoryHint}>
                <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </span>
        `;
    }

    // A color cell accepts ANY css value; the picker is a convenience that syncs on valid hex.
    // Compact for the narrow panel: just the swatch; the value field pops over to its LEFT on hover
    // or focus (Tab / touch reach it too) without moving the layout.
    /** The pair sample of a -text cell: its background, the painted text, the ratio and the level (null: not measured). */
    private _cellSample(row: IColorRow, variant: 'light' | 'dark') {
        const sample = this._samples.get(row.name.trim());
        const bgRow = sample ? this._colorRow(sample.bg) : undefined;
        if (!sample || !bgRow) return null;
        const bg = modeValue(bgRow, variant);
        const text = modeValue(row, variant);
        const ratio = contrastRatio(bg, text);
        return { ...sample, bgValue: bg, text, ratio, level: ratio === null ? null : contrastLevel(ratio) };
    }

    private _ringClass(level: ContrastLevel | null): string {
        if (level === 'aaa' || level === 'aa') return 'ring-2 ring-emerald-500/80';
        if (level === 'large') return 'ring-2 ring-amber-400';
        if (level === 'fail') return 'ring-2 ring-red-500';
        return '';
    }

    private _colorCell(row: IColorRow, variant: 'light' | 'dark') {
        const value = row[variant];
        const isHex = /^#[0-9a-fA-F]{6}$/.test(value);
        const empty = !value.trim();
        const sample = this._cellSample(row, variant);
        const modeLabel = variant === 'light' ? this.msg.light : this.msg.dark;
        const levelName = sample?.level ? this.msg[`contrastLevel_${sample.level}` as keyof MessageType] : '';
        const sampleTitle = sample
            ? `${modeLabel}: ${value || '—'} · ${this.msg.contrastOver.replace('{bg}', sample.bgValue)} · ${sample.ratio === null ? this.msg.contrastUnmeasured : `${formatRatio(sample.ratio)} ${levelName}`}`
            : '';
        const canFix = !!sample?.base && !!sample.level && belowAA(sample.level);
        return html`
            <div class="relative flex items-center justify-center h-7 group/cell">
                <label class="relative w-5 h-5 rounded overflow-hidden cursor-pointer shrink-0 border flex items-center justify-center text-[9px] font-bold leading-none ${empty ? 'border-dashed border-gray-300 dark:border-gray-600' : 'border-black/15 dark:border-white/15'} ${sample ? this._ringClass(sample.level) : ''}"
                    style=${sample ? `background:${sample.bgValue};color:${sample.text}` : empty ? '' : `background:${value}`}
                    title=${sample ? sampleTitle : empty ? `${variant}: —` : `${variant}: ${value}`}>
                    ${sample ? 'Aa' : nothing}
                    <input type="color" class="absolute inset-0 opacity-0 cursor-pointer" .value=${isHex ? value : '#888888'}
                        @input=${(e: Event) => { row[variant] = (e.target as HTMLInputElement).value.toUpperCase(); this._touch(); this.requestUpdate(); }} />
                </label>
                <div class="absolute right-full top-1/2 -translate-y-1/2 pr-1 z-20 opacity-0 pointer-events-none transition-opacity
                        group-hover/cell:opacity-100 group-hover/cell:pointer-events-auto group-focus-within/cell:opacity-100 group-focus-within/cell:pointer-events-auto">
                    <input class="w-[92px] text-[10px]! font-mono text-gray-700 dark:text-gray-300 rounded-md px-1.5 py-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 shadow-md outline-none focus:border-indigo-400"
                        .value=${value} placeholder=${variant === 'dark' ? '—' : ''}
                        @input=${(e: Event) => { row[variant] = (e.target as HTMLInputElement).value.trim(); this._touch(); this.requestUpdate(); }} />
                    ${sample ? html`
                        <div class="mt-1 flex items-center gap-1 rounded-md px-1.5 py-1 border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 shadow-md whitespace-nowrap text-[10px] ${this._levelClass(sample.level)}"
                            title=${this.msg.contrastSampleHint}>
                            ${sample.ratio === null ? '—' : `${formatRatio(sample.ratio)} · ${levelName}`}
                            ${canFix ? html`<button class="ml-1 font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                                @click=${() => { this._contrastFixRole = sample.pair.role; }}>${this.msg.contrastFix}</button>` : nothing}
                        </div>` : nothing}
                </div>
            </div>
        `;
    }

    // typography: value rows + the font-loading cards
    // ── typography, visual view: samples at the real size, the general size and steps ──────────
    private _typoRow(name: string): IValueRow | undefined {
        return this._typo.find(r => r.name.trim() === name);
    }

    private _setTypo(row: IValueRow, value: string): void {
        row.value = value;
        this._touch();
        this.requestUpdate();
    }

    /** px per unit of `font-base-unit`; null when it holds a value the editor cannot read. */
    private _unitPx(): number | null {
        const row = this._typoRow('font-base-unit');
        return row ? lengthPx(row.value) : null;
    }

    /** The CSS family of the samples: the primary family, unless it is a Less expression the browser cannot read. */
    private _sampleFamily(): string {
        const v = this._typoRow('font-family-primary')?.value.trim() ?? '';
        return v && !v.includes('@') ? v : '';
    }

    private _typoLabel(text: string) {
        return html`<span class="text-[10px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">${text}</span>`;
    }

    private _typoName(row: IValueRow, prefix: string, extra: unknown = nothing) {
        const name = row.name.trim();
        return html`
            <span class="min-w-0 flex flex-col leading-tight" title=${`${name}: ${row.value}`}>
                <span class="text-[11px] font-mono text-gray-600 dark:text-gray-300 truncate">${name.replace(prefix, '')}</span>
                ${extra}
            </span>`;
    }

    private _typoStepper(label: string, onStep: (d: 1 | -1) => void) {
        const btn = (d: 1 | -1) => html`
            <button class="w-5 h-full text-gray-400 hover:text-indigo-500 cursor-pointer" @click=${() => onStep(d)}>${d > 0 ? '+' : '−'}</button>`;
        return html`
            <span class="flex items-center h-6 rounded-md border border-gray-200 dark:border-gray-700 overflow-hidden">
                ${btn(-1)}<span class="flex-1 text-center text-[10px] font-mono text-gray-600 dark:text-gray-300 whitespace-nowrap">${label}</span>${btn(1)}
            </span>`;
    }

    private _typoOwn(value: string) {
        return html`<span class="text-center text-[10px] font-mono text-amber-600 dark:text-amber-400 border border-dashed border-amber-400 dark:border-amber-600 rounded-md py-0.5 cursor-help"
            title=${this.msg.typoOwnHint.replace('{v}', value)}>${this.msg.typoOwn}</span>`;
    }

    private _typoGrid(row: IValueRow, cells: unknown) {
        const name = row.name.trim();
        return html`
            <div class="grid grid-cols-[88px_minmax(0,1fr)_64px] gap-1.5 items-center border-l-2 pl-1 py-0.5 ${this._changeBar('typography', name)}"
                @mouseenter=${() => this._hoverTokens([name])} @mouseleave=${() => this._unhoverTokens()}>${cells}</div>`;
    }

    private _toggleFontPick(token: string): void {
        this._fontPickToken = this._fontPickToken === token ? null : token;
        this._fontPickQuery = '';
        this._fontPickNote = '';
        if (this._fontPickToken) this._loadPickerPreview();
    }

    /** Draws the curated names in their own families inside the list (only those glyphs; once per window). */
    private _loadPickerPreview(): void {
        const id = 'aura-ds-font-picker-preview';
        if (document.getElementById(id)) return;
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = pickerPreviewUrl(GOOGLE_FONTS);
        document.head.appendChild(link);
    }

    /** The weights the weight tokens ask for. */
    private _tokenWeights(): number[] {
        return this._typo.filter(r => r.name.trim().startsWith('font-weight-'))
            .map(r => weightNumber(r.value)).filter((w): w is number => w !== null);
    }

    /** Families the DS already loads (Google or custom cards with a family). */
    private _loadedFamilies(): DsFont[] {
        return this._fonts.filter(f => f.family.trim() && f.source && f.source !== 'system');
    }

    /**
     * Applies a font to a family token. A Google font the DS does not load yet gets its card, asking only for the
     * weights the weight tokens use inside the range Google serves. The card that loaded the token's previous family is
     * reused when no other family token reads it, so switching fonts does not pile up unused downloads.
     */
    private _pickFont(token: string, family: string, kind: 'loaded' | 'google' | 'system'): void {
        const row = this._typoRow(token);
        if (!row) return;
        const name = family.trim();
        if (!name) return;
        const sameFamily = (f: DsFont) => f.family.trim().toLowerCase() === name.toLowerCase();
        let note = '';
        if (kind === 'loaded') {
            const card = this._fonts.find(sameFamily);
            row.value = card ? this._fontFamilyValue(card) : familyCss(name);
        } else if (kind === 'system') {
            row.value = familyCss(name);
        } else {
            const weights = weightsToLoad(name, this._tokenWeights());
            const previous = firstFamily(row.value).toLowerCase();
            const othersRead = (fam: string) => this._typo.some(r => r !== row && r.name.trim().startsWith('font-family')
                && firstFamily(r.value).toLowerCase() === fam);
            const existing = this._fonts.find(sameFamily);
            const reusable = this._fonts.find(f => f.source === 'google' && f.family.trim().toLowerCase() === previous && !othersRead(previous));
            if (existing) {
                existing.weights = [...new Set([...(existing.weights ?? []), ...weights])].sort((a, b) => a - b);
            } else if (reusable) {
                reusable.family = name;
                reusable.weights = weights;
                reusable.fallback = fontFallback(name);
            } else {
                const role = token.replace(/^font-family-?/u, '') || 'primary';
                this._fonts = [...this._fonts, { name: role, source: 'google', family: name, weights, fallback: fontFallback(name) }];
            }
            row.value = familyCss(name);
            if (!existing) note = this.msg.fontPickDone.replace('{f}', name).replace('{w}', weights.join(', ')).replace('{t}', token);
        }
        this._fontPickToken = null;
        this._fontPickQuery = '';
        this._fontPickNote = note;
        this._touch();
        this.requestUpdate();
    }

    private _renderFontPicker(row: IValueRow) {
        const token = row.name.trim();
        const current = firstFamily(row.value).toLowerCase();
        const q = this._fontPickQuery.trim().toLowerCase();
        const match = (f: string) => !q || f.toLowerCase().includes(q);
        const loaded = this._loadedFamilies().filter(f => match(f.family));
        const loadedNames = new Set(this._loadedFamilies().map(f => f.family.trim().toLowerCase()));
        const google = GOOGLE_FONTS.filter(f => match(f) && !loadedNames.has(f.toLowerCase()));
        const system = SYSTEM_FONTS.filter(match);
        const typed = this._fontPickQuery.trim();
        const offerTyped = typed && ![...GOOGLE_FONTS, ...SYSTEM_FONTS, ...loadedNames].some(f => f.toLowerCase() === typed.toLowerCase());
        const group = (label: string) => html`<span class="px-1.5 pt-1.5 text-[9px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">${label}</span>`;
        const item = (family: string, kind: 'loaded' | 'google' | 'system', badge = false) => html`
            <button class="flex items-center gap-2 px-1.5 py-1 rounded text-left cursor-pointer ${family.toLowerCase() === current
                ? 'bg-indigo-50 dark:bg-indigo-900/30' : 'hover:bg-gray-100 dark:hover:bg-gray-800'}"
                @click=${(e: Event) => { e.stopPropagation(); this._pickFont(token, family, kind); }}>
                <span class="flex-1 min-w-0 truncate text-[14px] text-gray-800 dark:text-gray-100" style=${`font-family:${familyCss(family)}`}>${family}</span>
                ${badge ? html`<span class="text-[9px] text-emerald-600 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 rounded px-1">${this.msg.fontPickLoadedBadge}</span>` : nothing}
                <span class="text-[9px] text-gray-400 dark:text-gray-500">${fontFallback(family)}</span>
            </button>`;
        return html`
            <div class="flex flex-col gap-0.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-md p-1.5 max-h-72 overflow-auto"
                @keydown=${(e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); this._fontPickToken = null; } }}>
                <input class="text-[11px]! rounded-md px-2 py-1 border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-200 outline-none focus:border-indigo-400"
                    placeholder=${this.msg.fontPickSearch} .value=${this._fontPickQuery}
                    @input=${(e: Event) => { this._fontPickQuery = (e.target as HTMLInputElement).value; }}
                    @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter' && offerTyped) this._pickFont(token, typed, 'google'); }} />
                ${loaded.length ? html`${group(this.msg.fontPickLoaded)}${loaded.map(f => item(f.family.trim(), 'loaded', true))}` : nothing}
                ${google.length || offerTyped ? group(this.msg.fontPickGoogle) : nothing}
                ${google.map(f => item(f, 'google'))}
                ${offerTyped ? html`
                    <button class="px-1.5 py-1 rounded text-left text-[12px] text-indigo-600 dark:text-indigo-300 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                        @click=${(e: Event) => { e.stopPropagation(); this._pickFont(token, typed, 'google'); }}>+ ${this.msg.fontPickOther.replace('{f}', typed)}</button>` : nothing}
                ${system.length ? html`${group(this.msg.fontPickSystem)}${system.map(f => item(f, 'system'))}` : nothing}
            </div>`;
    }

    private _renderTypoVisual() {
        const family = this._sampleFamily();
        const unit = this._unitPx();
        const unitRow = this._typoRow('font-base-unit');
        const rows = this._typo.filter(r => r.name.trim());
        const families = rows.filter(r => r.name.trim().startsWith('font-family'));
        const sizes = rows.filter(r => r.name.trim().startsWith('font-size-'));
        const lineBase = this._typoRow('line-height-base-unit');
        const lineBaseValue = lineBase ? lineHeightCss(lineBase.value, 1) : 1;
        const lines = rows.filter(r => r.name.trim().startsWith('line-height-') && r !== lineBase);
        const weights = rows.filter(r => r.name.trim().startsWith('font-weight-'));
        const shown = new Set<IValueRow>([...families, ...sizes, ...lines, ...weights, ...(unitRow ? [unitRow] : []), ...(lineBase ? [lineBase] : [])]);
        const others = rows.filter(r => !shown.has(r)).length;
        const loaded = loadedWeights(this._typoRow('font-family-primary')?.value ?? '', this._fonts);
        const sampleStyle = (extra: string) => `${family ? `font-family:${family};` : ''}${extra}`;

        return html`
            ${families.length ? html`
            <div class="flex flex-col gap-1">
                ${this._typoLabel(this.msg.typoFamily)}
                ${families.map(r => {
                    const name = r.name.trim();
                    const open = this._fontPickToken === name;
                    return html`
                    <div class="grid grid-cols-[88px_minmax(0,1fr)_14px] gap-1.5 items-center border-l-2 pl-1 py-1 rounded-md cursor-pointer border ${open
                        ? 'border-indigo-400' : 'border-gray-200 dark:border-gray-800 hover:border-indigo-300 dark:hover:border-indigo-700'} ${this._changeBar('typography', name)}"
                        title=${this.msg.fontPickHint} data-ds-font-pick=${name}
                        @click=${() => this._toggleFontPick(name)}
                        @mouseenter=${() => this._hoverTokens([name])} @mouseleave=${() => this._unhoverTokens()}>
                        ${this._typoName(r, 'font-family-', html`<span class="text-[10px] text-gray-400 dark:text-gray-500 truncate">${firstFamily(r.value)}</span>`)}
                        <span class="text-[15px] text-gray-800 dark:text-gray-100 truncate"
                            style=${r.value.includes('@') ? '' : `font-family:${r.value}`}>${this.msg.typoFamilySample}</span>
                        <span class="text-[10px] text-gray-400">${open ? '▴' : '▾'}</span>
                    </div>
                    ${open ? this._renderFontPicker(r) : nothing}`;
                })}
                ${this._fontPickNote ? html`<span class="text-[10px] rounded-md px-2 py-1 bg-emerald-50 dark:bg-emerald-900/15 text-emerald-700 dark:text-emerald-300">✓ ${this._fontPickNote}</span>` : nothing}
            </div>` : nothing}

            ${unitRow ? html`
            <div class="flex flex-col gap-1">
                ${this._typoLabel(this.msg.typoGeneral)}
                ${unit === null
                    ? html`<span class="text-[10px] text-amber-600 dark:text-amber-400">${this.msg.typoGeneralOwn.replace('{v}', unitRow.value)}</span>`
                    : html`
                <div class="flex flex-col gap-1.5 rounded-md border border-gray-200 dark:border-gray-800 px-2 py-1.5 border-l-2 ${this._changeBar('typography', 'font-base-unit')}">
                    <div class="flex items-center gap-2">
                        <input type="range" class="flex-1 accent-indigo-500 cursor-pointer" min=${UNIT_MIN_PX} max=${UNIT_MAX_PX} step=${UNIT_STEP_PX}
                            .value=${String(clampUnitPx(unit))}
                            @input=${(e: Event) => this._setTypo(unitRow, unitValue(clampUnitPx(Number((e.target as HTMLInputElement).value))))} />
                        <span class="text-[10px] font-mono text-indigo-600 dark:text-indigo-300 whitespace-nowrap">${trimNumber(unit)}px · ${unitRow.value}</span>
                    </div>
                    <div class="flex items-center gap-1">
                        ${UNIT_PRESETS.map(p => html`
                            <button class="text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${Math.abs(unit - p.px) < 0.01
                                ? 'border-indigo-400 text-indigo-600 dark:text-indigo-300'
                                : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:text-indigo-500'}"
                                @click=${() => this._setTypo(unitRow, unitValue(p.px))}>${this.msg[`typoPreset_${p.key}` as keyof MessageType]}</button>`)}
                    </div>
                    <span class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.typoGeneralHint.replace('{px}', trimNumber(unit))}</span>
                </div>`}
            </div>` : nothing}

            ${sizes.length ? html`
            <div class="flex flex-col gap-0.5">
                ${this._typoLabel(this.msg.typoSizes)}
                ${sizes.map(r => {
                    const n = sizeMultiple(r.value);
                    const px = sizePx(r.value, unit);
                    const off = nameMismatch(r.name, px);
                    return this._typoGrid(r, html`
                        ${this._typoName(r, 'font-', html`
                            <span class="text-[10px] font-mono ${off ? 'text-amber-600 dark:text-amber-400' : 'text-gray-400 dark:text-gray-500'}"
                                title=${off ? this.msg.typoNameMismatchHint : ''}>${px === null ? '—' : `${trimNumber(px)}px`}${off ? ` ${this.msg.typoNameMismatch}` : ''}</span>`)}
                        <span class="text-gray-800 dark:text-gray-100 whitespace-nowrap overflow-hidden text-ellipsis leading-tight"
                            style=${sampleStyle(`font-size:${Math.min(px ?? 14, 40)}px`)}>Aa ${this.msg.typoSample}</span>
                        ${n === null ? this._typoOwn(r.value) : this._typoStepper(`× ${trimNumber(n)}`, d => this._setTypo(r, sizeValue(stepMultiple(n, d))))}
                    `);
                })}
                <span class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.typoSizesHint}</span>
            </div>` : nothing}

            ${lines.length ? html`
            <div class="flex flex-col gap-1">
                ${this._typoLabel(this.msg.typoLineHeight)}
                ${lines.map(r => {
                    const x = lineHeightMultiple(r.value);
                    const css = lineHeightCss(r.value, lineBaseValue);
                    return this._typoGrid(r, html`
                        ${this._typoName(r, 'line-height-')}
                        <span class="text-[11px] text-gray-700 dark:text-gray-200 bg-gray-50 dark:bg-gray-800/60 rounded px-1.5 py-0.5"
                            style=${sampleStyle(css === null ? '' : `line-height:${css}`)}>${this.msg.typoParagraph}</span>
                        ${x === null ? this._typoOwn(r.value) : this._typoStepper(trimNumber(x), d => this._setTypo(r, lineHeightValue(stepLineHeight(x, d))))}
                    `);
                })}
            </div>` : nothing}

            ${weights.length ? html`
            <div class="flex flex-col gap-0.5">
                ${this._typoLabel(this.msg.typoWeight)}
                ${weights.map(r => {
                    const w = weightNumber(r.value);
                    const missing = w !== null && loaded !== null && !loaded.includes(w);
                    return this._typoGrid(r, html`
                        ${this._typoName(r, 'font-weight-', missing ? html`
                            <span class="text-[9px] text-amber-600 dark:text-amber-400" title=${this.msg.typoNotLoadedHint}>${this.msg.typoNotLoaded}</span>` : nothing)}
                        <span class="text-[15px] text-gray-800 dark:text-gray-100 truncate" style=${sampleStyle(w === null ? '' : `font-weight:${w}`)}>Aa ${this.msg.typoSample}</span>
                        <input class="min-w-0 text-[11px]! font-mono text-center text-gray-600 dark:text-gray-300 rounded-md px-1 py-1 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:border-indigo-400"
                            .value=${r.value} @input=${(e: Event) => this._setTypo(r, (e.target as HTMLInputElement).value.trim())} />
                    `);
                })}
            </div>` : nothing}

            ${others ? html`<span class="text-[10px] text-gray-400 dark:text-gray-500 italic">${this.msg.typoOthers.replace('{n}', String(others))}</span>` : nothing}
        `;
    }

    private _renderTypographySection() {
        const hits = this._countVisible(this._typo);
        // A search filters rows: the List view shows the matches, so the visual view steps aside while filtering.
        const visual = this._typoView === 'visual' && !this._filtering;
        return this._tabBody(html`
            ${this._filtering ? nothing : this._viewToggle(this._typoView, this.msg.typoViewHint, v => { this._typoView = v; writeTypoView(v); })}
            ${visual ? this._renderTypoVisual() : this._renderValueRows(this._typo, 'typography', rows => { this._typo = rows; })}
            ${this._filtering ? nothing : html`
            <div class="border-t border-gray-100 dark:border-gray-800/70 pt-3 flex flex-col gap-2">
                <div class="flex items-center gap-2">
                    <span class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">${this.msg.fontsTitle}</span>
                    <span class="text-[10px] font-semibold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-gray-800 rounded px-1.5 py-0.5">${this.msg.fontsTag}</span>
                </div>
                <p class="text-[10px] text-gray-400 dark:text-gray-500 leading-snug">${this.msg.fontsHint}</p>
                <div class="flex flex-col gap-2">
                    ${this._fonts.map((f, i) => this._renderFontCard(f, i))}
                </div>
                <button class="self-start text-xs font-semibold px-3 py-1.5 rounded-md border border-dashed border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors cursor-pointer"
                    @click=${() => { this._fonts = [...this._fonts, { name: '', source: 'google', family: '', weights: [400], fallback: 'sans-serif' }]; this._touch(); }}>${this.msg.addFont}</button>
            </div>`}
        `);
    }

    // global: plain token | value rows, or the visual view (spacing, radius, shadow, transition, breakpoints)
    private _renderGlobalSection() {
        const hits = this._countVisible(this._global);
        // A search filters rows: the List view shows the matches, so the visual view steps aside while filtering.
        const visual = this._globalView === 'visual' && !this._filtering;
        return this._tabBody(html`
            ${this._filtering ? nothing : this._viewToggle(this._globalView, this.msg.globalViewHint, v => { this._globalView = v; writeGlobalView(v); })}
            ${visual ? this._renderGlobalVisual() : this._renderValueRows(this._global, 'global', rows => { this._global = rows; })}
            ${this._filtering && !hits ? this._renderNoMatch() : nothing}`);
    }

    private _viewToggle(view: TypoView, hint: string, pick: (v: TypoView) => void) {
        return html`
            <div class="self-start flex rounded-md border border-gray-200 dark:border-gray-700 overflow-hidden text-[11px] font-semibold" title=${hint}>
                ${(['visual', 'list'] as const).map(v => html`
                    <button class="px-2.5 py-1 cursor-pointer transition-colors ${view === v
                        ? 'bg-indigo-500 dark:bg-indigo-600 text-white'
                        : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 hover:text-indigo-500'}"
                        @click=${() => pick(v)}>${v === 'visual' ? this.msg.viewVisual : this.msg.viewFlat}</button>`)}
            </div>`;
    }

    // ── global, visual view ─────────────────────────────────────────────
    private _globalRow(name: string): IValueRow | undefined {
        return this._global.find(r => r.name.trim() === name);
    }

    private _setGlobal(row: IValueRow, value: string): void {
        row.value = value;
        this._touch();
        this.requestUpdate();
    }

    /** Writes several Global tokens at once (a preset); missing tokens are skipped. */
    private _setGlobals(values: Record<string, string>): void {
        let any = false;
        for (const [name, value] of Object.entries(values)) {
            const row = this._globalRow(name);
            if (row && row.value !== value) { row.value = value; any = true; }
        }
        if (!any) return;
        this._touch();
        this.requestUpdate();
    }

    private _globalGrid(row: IValueRow, cells: unknown, cols = 'grid-cols-[88px_minmax(0,1fr)_64px]') {
        const name = row.name.trim();
        return html`
            <div class="grid ${cols} gap-1.5 items-center border-l-2 pl-1 py-0.5 ${this._changeBar('global', name)}"
                @mouseenter=${() => this._hoverTokens([name])} @mouseleave=${() => this._unhoverTokens()}>${cells}</div>`;
    }

    private _presetButtons(items: readonly { key: string }[], active: string | null, label: (key: string) => string, apply: (key: string) => void) {
        return html`
            <div class="flex flex-wrap items-center gap-1">
                ${items.map(p => html`
                    <button class="text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${active === p.key
                        ? 'border-indigo-400 text-indigo-600 dark:text-indigo-300'
                        : 'border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:text-indigo-500'}"
                        @click=${() => apply(p.key)}>${label(p.key)}</button>`)}
            </div>`;
    }

    private _globalInput(row: IValueRow) {
        return html`
            <input class="min-w-0 w-full text-[11px]! font-mono text-gray-600 dark:text-gray-300 rounded-md px-1.5 py-1 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:border-indigo-400"
                .value=${row.value} @change=${(e: Event) => this._setGlobal(row, (e.target as HTMLInputElement).value.trim())} />`;
    }

    /** A color of the DS the preview can paint in a mode; the fallback when it is a Less reference or missing. */
    private _paintColor(name: string, mode: ContrastMode, fallback: string): string {
        const row = this._colorRow(name);
        const v = row ? modeValue(row, mode).trim() : '';
        return /^(#|rgb|hsl)/iu.test(v) ? v : fallback;
    }

    private _playTransition(e: Event, seconds: number): void {
        const dot = (e.currentTarget as HTMLElement).closest('[data-ds-transition]')?.querySelector<HTMLElement>('[data-ds-transition-dot]');
        if (!dot) return;
        dot.style.transition = 'none';
        dot.style.left = '0';
        void dot.offsetWidth;
        dot.style.transition = `left ${seconds}s ease`;
        dot.style.left = 'calc(100% - 12px)';
    }

    private _renderGlobalVisual() {
        const rows = this._global.filter(r => r.name.trim());
        const unitRow = this._globalRow('space-base-unit');
        const unit = unitRow ? lengthPx(unitRow.value) : null;
        const spaces = rows.filter(r => isSpaceToken(r.name));
        const radii = RADIUS_KEYS.map(k => this._globalRow(k)).filter((r): r is IValueRow => !!r);
        const pill = this._globalRow('radius-pill');
        const shadows = SHADOW_KEYS.map(k => this._globalRow(k)).filter((r): r is IValueRow => !!r);
        const transitions = rows.filter(r => isTransitionToken(r.name));
        const breakpoints = rows.filter(r => isBreakpointToken(r.name));
        const shown = new Set<IValueRow>([...spaces, ...radii, ...shadows, ...transitions, ...breakpoints,
            ...(unitRow ? [unitRow] : []), ...(pill ? [pill] : [])]);
        const others = rows.filter(r => !shown.has(r)).length;
        const valuesOf = (list: IValueRow[]) => Object.fromEntries(list.map(r => [r.name.trim(), r.value]));
        const intensity = radiusIntensity(this._globalRow('radius-medium')?.value ?? '');

        return html`
            ${unitRow || spaces.length ? html`
            <div class="flex flex-col gap-1">
                ${this._typoLabel(this.msg.globalSpace)}
                ${unitRow ? (unit === null
                    ? html`<span class="text-[10px] text-amber-600 dark:text-amber-400">${this.msg.globalSpaceOwn.replace('{v}', unitRow.value)}</span>`
                    : html`
                <div class="flex flex-col gap-1.5 rounded-md border border-gray-200 dark:border-gray-800 px-2 py-1.5 border-l-2 ${this._changeBar('global', 'space-base-unit')}">
                    <div class="flex items-center gap-2">
                        <input type="range" class="flex-1 accent-indigo-500 cursor-pointer" min=${SPACE_UNIT_MIN_PX} max=${SPACE_UNIT_MAX_PX} step=${SPACE_UNIT_STEP_PX}
                            .value=${String(clampSpaceUnitPx(unit))}
                            @input=${(e: Event) => this._setGlobal(unitRow, unitValue(clampSpaceUnitPx(Number((e.target as HTMLInputElement).value))))} />
                        <span class="text-[10px] font-mono text-indigo-600 dark:text-indigo-300 whitespace-nowrap">${trimNumber(unit)}px · ${unitRow.value}</span>
                    </div>
                    ${this._presetButtons(SPACE_PRESETS, SPACE_PRESETS.find(p => Math.abs(unit - p.px) < 0.01)?.key ?? null,
                        k => this.msg[`spacePreset_${k}` as keyof MessageType] as string,
                        k => this._setGlobal(unitRow, unitValue(SPACE_PRESETS.find(p => p.key === k)!.px)))}
                    <span class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.globalSpaceHint.replace('{px}', trimNumber(unit))}</span>
                </div>`) : nothing}
                ${spaces.map(r => {
                    const n = spaceMultiple(r.value);
                    const px = spacePx(r.value, unit);
                    const off = spaceNameMismatch(r.name, px);
                    return this._globalGrid(r, html`
                        ${this._typoName(r, '', html`
                            <span class="text-[10px] font-mono ${off ? 'text-amber-600 dark:text-amber-400' : 'text-gray-400 dark:text-gray-500'}"
                                title=${off ? this.msg.typoNameMismatchHint : ''}>${px === null ? '—' : `${trimNumber(px)}px`}${off ? ` ${this.msg.typoNameMismatch}` : ''}</span>`)}
                        <span class="h-2.5 rounded-sm bg-indigo-400/70 dark:bg-indigo-500/60" style=${`width:${Math.min(px ?? 0, 160)}px;max-width:100%`}></span>
                        ${n === null ? this._typoOwn(r.value) : this._typoStepper(`× ${trimNumber(n)}`, d => this._setGlobal(r, spaceValue(stepSpace(n, d))))}
                    `);
                })}
            </div>` : nothing}

            ${radii.length ? html`
            <div class="flex flex-col gap-1">
                ${this._typoLabel(this.msg.globalRadius)}
                <div class="flex flex-col gap-1.5 rounded-md border border-gray-200 dark:border-gray-800 px-2 py-1.5">
                    ${this._presetButtons(RADIUS_PRESETS, radiusPresetOf(valuesOf(radii)),
                        k => this.msg[`radiusPreset_${k}` as keyof MessageType] as string,
                        k => this._setGlobals(Object.fromEntries(Object.entries(RADIUS_PRESETS.find(p => p.key === k)!.px).map(([n, px]) => [n, radiusValue(px)]))))}
                    ${intensity === null ? nothing : html`
                    <div class="flex items-center gap-2">
                        <span class="text-[10px] text-gray-400 dark:text-gray-500 w-16 shrink-0">${this.msg.radiusIntensity}</span>
                        <input type="range" class="flex-1 accent-indigo-500 cursor-pointer" min="0" max=${RADIUS_INTENSITY_MAX} step=${RADIUS_INTENSITY_STEP}
                            .value=${String(intensity)}
                            @input=${(e: Event) => this._setGlobals(radiusAtIntensity(Number((e.target as HTMLInputElement).value)))} />
                        <span class="text-[10px] font-mono text-indigo-600 dark:text-indigo-300 whitespace-nowrap">${trimNumber(intensity)}×</span>
                    </div>`}
                    <span class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.radiusHint}</span>
                </div>
                ${radii.map(r => {
                    const px = lengthPx(r.value);
                    return this._globalGrid(r, html`
                        ${this._typoName(r, '', html`<span class="text-[10px] font-mono text-gray-400 dark:text-gray-500">${r.value}</span>`)}
                        <span class="w-12 h-6 border-2 border-indigo-400 bg-indigo-100/60 dark:bg-indigo-900/40" style=${`border-radius:${shadowCss(r.value)}`}></span>
                        ${px === null ? this._typoOwn(r.value) : this._typoStepper(trimNumber(px), d => this._setGlobal(r, radiusValue(px + d)))}
                    `);
                })}
                ${pill ? this._globalGrid(pill, html`
                    ${this._typoName(pill, '', html`<span class="text-[10px] font-mono text-gray-400 dark:text-gray-500">${pill.value}</span>`)}
                    <span class="w-12 h-6 border-2 border-indigo-400 bg-indigo-100/60 dark:bg-indigo-900/40" style=${`border-radius:${shadowCss(pill.value)}`}></span>
                    <span class="text-center text-[10px] text-gray-400 dark:text-gray-500">${this.msg.radiusFixed}</span>
                `) : nothing}
            </div>` : nothing}

            ${shadows.length ? html`
            <div class="flex flex-col gap-1">
                ${this._typoLabel(this.msg.globalShadow)}
                <div class="rounded-md border border-gray-200 dark:border-gray-800 px-2 py-1.5">
                    ${this._presetButtons(SHADOW_PRESETS, shadowPresetOf(valuesOf(shadows)),
                        k => this.msg[`shadowPreset_${k}` as keyof MessageType] as string,
                        k => this._setGlobals({ ...SHADOW_PRESETS.find(p => p.key === k)!.value }))}
                </div>
                <div class="grid grid-cols-2 gap-2">
                    ${(['light', 'dark'] as const).map(mode => {
                        const page = this._paintColor('page-bg', mode, mode === 'light' ? '#eef1f5' : '#0b1120');
                        const surface = this._paintColor('surface-bg', mode, mode === 'light' ? '#ffffff' : '#111827');
                        const text = this._paintColor('text-default', mode, mode === 'light' ? '#0f172a' : '#f8fafc');
                        return html`
                        <div class="rounded-md p-2.5 flex flex-col gap-2" style=${`background:${page}`}>
                            <span class="text-[9px]" style=${`color:${text};opacity:.6`}>${mode === 'light' ? this.msg.shadowLight : this.msg.shadowDark}</span>
                            ${shadows.map(r => html`
                                <span class="rounded-md px-2 py-1.5 text-[10px] font-mono"
                                    style=${`background:${surface};color:${text};box-shadow:${shadowCss(r.value)}`}>${r.name.trim().replace('shadow-', '')}</span>`)}
                        </div>`;
                    })}
                </div>
                ${shadows.map(r => this._globalGrid(r, html`
                    ${this._typoName(r, '')}
                    ${this._globalInput(r)}`, 'grid-cols-[88px_minmax(0,1fr)]'))}
            </div>` : nothing}

            ${transitions.length ? html`
            <div class="flex flex-col gap-1">
                ${this._typoLabel(this.msg.globalTransition)}
                ${transitions.map(r => {
                    const sec = transitionSeconds(r.value);
                    return html`<div data-ds-transition>${this._globalGrid(r, html`
                        ${this._typoName(r, 'transition-', html`<span class="text-[10px] font-mono text-gray-400 dark:text-gray-500">${r.value}</span>`)}
                        <span class="flex items-center gap-1.5">
                            <button class="shrink-0 text-[10px] w-5 h-5 rounded border border-gray-200 dark:border-gray-700 text-gray-500 hover:text-indigo-500 cursor-pointer"
                                title=${this.msg.transitionPlay} ?disabled=${sec === null} @click=${(e: Event) => sec !== null && this._playTransition(e, sec)}>▶</button>
                            <span class="relative flex-1 h-3 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                                <i data-ds-transition-dot class="absolute top-0 bottom-0 w-3 rounded-full bg-indigo-400" style="left:0"></i>
                            </span>
                        </span>
                        ${sec === null ? this._typoOwn(r.value) : this._typoStepper(`${trimNumber(sec)}s`, d => this._setGlobal(r, transitionValue(stepTransition(sec, d))))}
                    `)}</div>`;
                })}
            </div>` : nothing}

            ${breakpoints.length ? html`
            <div class="flex flex-col gap-1">
                ${this._typoLabel(this.msg.globalBreakpoints)}
                <div class="relative h-8 rounded-md bg-gray-100 dark:bg-gray-800/60" title=${`0 – ${BREAKPOINT_RULER_PX}px`}>
                    ${breakpoints.map(r => {
                        const at = breakpointPercent(r.value);
                        return at === null ? nothing : html`
                        <i class="absolute top-0 bottom-3 border-l-2 border-indigo-400" style=${`left:${at}%`}></i>
                        <b class="absolute bottom-0 -translate-x-1/2 text-[9px] font-mono font-normal text-gray-500 dark:text-gray-400" style=${`left:${at}%`}>${lengthPx(r.value)}</b>`;
                    })}
                </div>
                ${breakpoints.map(r => this._globalGrid(r, html`
                    ${this._typoName(r, 'breakpoint-')}
                    ${this._globalInput(r)}`, 'grid-cols-[88px_minmax(0,1fr)]'))}
                <span class="text-[10px] text-gray-400 dark:text-gray-500">${this.msg.globalBreakpointsHint}</span>
            </div>` : nothing}

            ${others ? html`<span class="text-[10px] text-gray-400 dark:text-gray-500 italic">${this.msg.typoOthers.replace('{n}', String(others))}</span>` : nothing}
        `;
    }

    private _renderValueRows(rows: IValueRow[], section: 'typography' | 'global', commit: (rows: IValueRow[]) => void) {
        return html`
            <div class="grid grid-cols-[1fr_1fr_18px] gap-1.5 items-center text-[9px] font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500 border-l-2 border-transparent pl-1">
                <span>${this.msg.tokenCol}</span><span>${this.msg.valueCol}</span><span></span>
            </div>
            <div class="flex flex-col gap-1.5">
                ${rows.map((r, i) => {
                    if (!this._rowVisible(r)) return nothing;
                    const locked = isMandatoryToken(section, r.name);
                    return html`
                    <div class="grid grid-cols-[1fr_1fr_18px] gap-1.5 items-center border-l-2 pl-1 ${this._changeBar(section, r.name)}"
                        @mouseenter=${() => this._hoverTokens([r.name])} @mouseleave=${() => this._unhoverTokens()}>
                        ${this._usedMark(r.name, html`<input data-ds-token=${r.name.trim()} class="w-full min-w-0 text-[11px]! font-mono text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded-md px-1.5 py-1.5 border border-transparent focus:border-indigo-400 focus:bg-white dark:focus:bg-gray-900 outline-none read-only:cursor-default read-only:focus:border-transparent"
                            .value=${r.name} placeholder="token" ?readonly=${locked} title=${locked ? `${r.name} — ${this.msg.mandatoryHint}` : r.name}
                            @input=${(e: Event) => { r.name = (e.target as HTMLInputElement).value.trim(); this._touch(); }} />`, nothing, this._isUsed(r.name), this._changeMark(section, r.name))}
                        <input class="min-w-0 text-[11px]! font-mono text-gray-600 dark:text-gray-400 rounded-md px-1.5 py-1.5 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:border-indigo-400"
                            .value=${r.value} placeholder="value"
                            @input=${(e: Event) => { r.value = (e.target as HTMLInputElement).value; this._touch(); }} />
                        ${locked ? this._lockCell() : html`
                            <button class="text-gray-400 hover:text-red-500 text-base cursor-pointer rounded h-6 leading-none"
                                @click=${() => { commit(rows.filter((_, j) => j !== i)); this._touch(); }}>×</button>`}
                    </div>
                `;})}
            </div>
            ${this._renderRemoved(section)}
            <button class="self-start text-xs font-semibold px-3 py-1.5 rounded-md border border-dashed border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors cursor-pointer"
                @click=${() => { commit([...rows, { name: '', value: '' }]); this._touch(); }}>${this.msg.addToken}</button>
        `;
    }

    private _renderFontCard(font: DsFont, i: number) {
        const source = font.source ?? 'system';
        return html`
            <div class="rounded-lg border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-2.5 flex flex-col gap-2">
                <div class="flex items-center gap-2">
                    <input class="min-w-0 flex-1 text-[11px]! font-semibold text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-800 rounded px-2 py-1 border border-transparent focus:border-indigo-400 outline-none"
                        .value=${font.name} placeholder=${this.msg.fontRolePlaceholder}
                        @input=${(e: Event) => { font.name = (e.target as HTMLInputElement).value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'); this._touch(); }} />
                    <button class="text-gray-400 hover:text-red-500 text-base leading-none cursor-pointer"
                        @click=${() => { this._fonts = this._fonts.filter((_, j) => j !== i); this._touch(); }}>×</button>
                </div>
                ${!font.name.trim() || !font.family.trim() ? this._renderFontIncomplete(font) : nothing}

                ${this._renderSegField(this.msg.fontSource, FONT_SOURCES, source, v => { font.source = v as DsFont['source']; this._touch(); this.requestUpdate(); })}

                <div class="grid grid-cols-2 gap-2">
                    <div class="flex flex-col gap-1">
                        <label class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">${this.msg.fontFamily}</label>
                        ${source === 'system'
                            ? this._renderInlineSelect(SYSTEM_FONTS, font.family, v => { font.family = v; this._touch(); this.requestUpdate(); })
                            : html`<input class="min-w-0 text-[11px]! px-2 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 focus:outline-none focus:border-indigo-400"
                                list=${source === 'google' ? 'ds-google-fonts' : nothing}
                                .value=${font.family} placeholder=${this.msg.fontFamilyPlaceholder}
                                @input=${(e: Event) => { font.family = (e.target as HTMLInputElement).value; this._touch(true); this.requestUpdate(); }} />`}
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">${this.msg.fontFallback}</label>
                        ${this._renderInlineSelect(FALLBACKS, font.fallback ?? 'sans-serif', v => { font.fallback = v; this._touch(); this.requestUpdate(); })}
                    </div>
                </div>

                ${source !== 'system' ? html`
                    <div class="flex flex-col gap-1">
                        <label class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">${this.msg.fontWeights}</label>
                        <input class="text-[11px]! px-2 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 focus:outline-none focus:border-indigo-400"
                            .value=${(font.weights ?? []).join(', ')} placeholder="400, 600, 700"
                            @change=${(e: Event) => { font.weights = this._parseWeights((e.target as HTMLInputElement).value); this._touch(); }} />
                    </div>` : nothing}

                ${source === 'custom' ? html`
                    <div class="flex flex-col gap-1">
                        <label class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">${this.msg.fontUrl}</label>
                        <input class="text-[11px]! px-2 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 focus:outline-none focus:border-indigo-400 font-mono"
                            .value=${font.url ?? ''} placeholder=${this.msg.fontUrlPlaceholder}
                            @input=${(e: Event) => { font.url = (e.target as HTMLInputElement).value.trim() || undefined; this._touch(true); }} />
                        <span class="text-[10px] text-gray-400 dark:text-gray-500 leading-snug">${this.msg.fontUrlHint}</span>
                    </div>
                    ${this._renderFontFiles(font)}` : nothing}

                ${this._renderUseFont(font)}
            </div>
        `;
    }

    // ── custom font files: @font-face sources from the project's media (l3/assets) ──
    /** Font files of the project, by final url (the one the published app serves). */
    private _projectFontFiles(): { url: string; name: string }[] {
        const project = this.projectId;
        if (!project) return [];
        const files = (globalThis as { mls?: typeof mls }).mls?.stor.files ?? {};
        return Object.values(files)
            .filter(f => isProjectMediaFile(f, project) && categoryOf(f.extension) === 'font')
            .map(f => ({ url: assetUrl(project, f.folder, f.shortName, f.extension.toLowerCase()), name: `${f.shortName}${f.extension.toLowerCase()}` }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }

    /**
     * A file was chosen for a face: its weight / style come from the file name, and an empty family or
     * role is filled from it too — without both the card is dropped on save, and nothing on screen
     * would tell the user why.
     */
    private _fillFromFile(font: DsFont, face: DsFontFace, url: string): void {
        const guess = fontFromFileName(url);
        face.src = url;
        face.weight = guess.weight;
        face.style = guess.style;
        if (!font.family.trim()) font.family = guess.family;
        if (!font.name.trim()) font.name = roleFromFamily(font.family);
    }

    /** The card would be dropped on save: say so, and offer the file's own name when there is a file. */
    private _renderFontIncomplete(font: DsFont) {
        const face = font.source === 'custom' ? (font.faces ?? []).find(f => f.src) : undefined;
        return html`
            <div class="flex items-center gap-2 flex-wrap">
                <span class="text-[10px] leading-snug text-amber-600 dark:text-amber-400">${this.msg.fontIncomplete}</span>
                ${face ? html`<button class="text-[11px] font-semibold text-indigo-500 hover:text-indigo-600 cursor-pointer"
                    @click=${() => { this._fillFromFile(font, face, face.src); this._touch(); this.requestUpdate(); }}>${this.msg.fontFillFromFile}</button>` : nothing}
            </div>
        `;
    }

    private _renderFontFiles(font: DsFont) {
        const files = this._projectFontFiles();
        const faces = font.faces ?? [];
        const field = 'text-[11px]! px-2 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 focus:outline-none focus:border-indigo-400';
        const update = () => { this._touch(); this.requestUpdate(); };
        return html`
            <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">${this.msg.fontFiles}</label>
                ${faces.map((face, i) => {
                    // A src not in the list (typed by hand, or a file since removed) stays selectable.
                    const options = files.some(f => f.url === face.src) || !face.src ? files : [{ url: face.src, name: face.src }, ...files];
                    return html`
                    <div class="flex items-center gap-1.5">
                        <select class="min-w-0 flex-1 ${field}" .value=${face.src}
                            @change=${(e: Event) => { this._fillFromFile(font, face, (e.target as HTMLSelectElement).value); update(); }}>
                            ${options.map(o => html`<option value=${o.url} ?selected=${o.url === face.src}>${o.name}</option>`)}
                        </select>
                        <input class="w-16 ${field}" type="number" min="100" max="900" step="100"
                            title=${this.msg.fontFileWeight} .value=${String(face.weight ?? 400)}
                            @change=${(e: Event) => { const w = Number((e.target as HTMLInputElement).value); face.weight = Number.isFinite(w) && w > 0 ? w : undefined; update(); }} />
                        <select class="w-20 ${field}" title=${this.msg.fontFileStyle} .value=${face.style ?? 'normal'}
                            @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value; face.style = v === 'normal' ? undefined : v; update(); }}>
                            ${['normal', 'italic'].map(v => html`<option value=${v} ?selected=${(face.style ?? 'normal') === v}>${v}</option>`)}
                        </select>
                        <button class="text-gray-400 hover:text-red-500 text-base leading-none cursor-pointer"
                            @click=${() => { font.faces = faces.filter((_, j) => j !== i); update(); }}>×</button>
                    </div>`;
                })}
                ${files.length
                    ? html`<button class="self-start text-[11px] text-indigo-500 hover:text-indigo-600 cursor-pointer"
                        @click=${() => { const face: DsFontFace = { src: '' }; this._fillFromFile(font, face, files[0].url); font.faces = [...faces, face]; update(); }}>${this.msg.fontFileAdd}</button>`
                    : html`<span class="text-[10px] text-gray-400 dark:text-gray-500 leading-snug">${this.msg.fontFilesEmpty}</span>`}
                ${files.length ? html`<span class="text-[10px] text-gray-400 dark:text-gray-500 leading-snug">${this.msg.fontFilesHint}</span>` : nothing}
            </div>
        `;
    }

    // ── "use font": a loaded family only paints once a `font-family-*` typography token points at it ──
    private _fontTargets = new WeakMap<DsFont, string>();

    /** Typography tokens that hold a font family — where a font card can be applied. */
    private get _familyTokens(): string[] {
        return this._typo.map(r => r.name.trim()).filter(n => n.startsWith('font-family'));
    }

    /** CSS value for a font card: the quoted family + its generic fallback. */
    private _fontFamilyValue(font: DsFont): string {
        return `'${font.family.trim().replace(/'/g, '')}', ${font.fallback || 'sans-serif'}`;
    }

    /** Target token of a card: the user's pick, else the one named after the role, else the first. */
    private _fontTarget(font: DsFont): string | undefined {
        const tokens = this._familyTokens;
        const picked = this._fontTargets.get(font);
        if (picked && tokens.includes(picked)) return picked;
        return tokens.find(t => t === `font-family-${font.name.trim()}`) ?? tokens[0];
    }

    private _useFont(font: DsFont, token: string): void {
        const value = this._fontFamilyValue(font);
        const row = this._typo.find(r => r.name.trim() === token);
        if (row) row.value = value;
        else this._typo = [...this._typo, { name: token, value }];
        this._touch();
        this.requestUpdate();
    }

    private _renderUseFont(font: DsFont) {
        if (!font.family.trim()) return nothing;
        const target = this._fontTarget(font);
        if (!target) return nothing;
        const family = font.family.trim().replace(/'/g, '').toLowerCase();
        const inUse = this._typo.filter(r => r.name.startsWith('font-family')
            && r.value.trim().replace(/^['"]/, '').toLowerCase().startsWith(family));
        return html`
            <div class="flex items-center gap-2 border-t border-gray-100 dark:border-gray-800/70 pt-2">
                <span class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 shrink-0">${this.msg.useFontIn}</span>
                ${this._renderInlineSelect(this._familyTokens, target, v => { this._fontTargets.set(font, v); this.requestUpdate(); })}
                <button class="shrink-0 text-[11px] font-semibold px-2 py-1 rounded bg-indigo-500 dark:bg-indigo-600 text-white hover:bg-indigo-600 dark:hover:bg-indigo-500 transition-colors cursor-pointer"
                    @click=${() => this._useFont(font, target)}>${this.msg.useFont}</button>
                ${inUse.length ? html`
                    <span class="ml-auto shrink-0 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400" title=${inUse.map(r => r.name).join(', ')}>
                        ✓ ${this.msg.fontInUse}</span>` : nothing}
            </div>
        `;
    }

    private _renderInlineSelect(options: string[], current: string | undefined, onPick: (v: string) => void) {
        return html`
            <select class="min-w-0 text-[11px]! px-1.5 py-1.5 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 focus:outline-none focus:border-indigo-400"
                @change=${(e: Event) => onPick((e.target as HTMLSelectElement).value)}>
                ${options.map(o => html`<option ?selected=${o === current}>${o}</option>`)}
            </select>
        `;
    }

    private _renderSegField(label: string, options: string[], current: string, onPick: (v: string) => void) {
        return html`
            <div class="flex flex-col gap-1.5">
                <label class="text-[11px] font-semibold text-gray-500 dark:text-gray-400">${label}</label>
                <div class="flex gap-1 p-1 rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
                    ${options.map(o => html`
                        <button class="flex-1 text-[11px] font-semibold capitalize px-1.5 py-1 rounded transition-colors cursor-pointer
                            ${o === current ? 'bg-indigo-500 text-white' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'}"
                            @click=${() => onPick(o)}>${o}</button>
                    `)}
                </div>
            </div>
        `;
    }

    private _parseWeights(raw: string): number[] {
        return raw.split(/[,\s]+/).map(s => parseInt(s, 10)).filter(n => Number.isFinite(n) && n > 0);
    }

    // ── name + save ─────────────────────────────────────────────────────
    private _renderNameField() {
        return html`
            <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-gray-600 dark:text-gray-300">${this.msg.nameLabel}</label>
                <input type="text"
                    class="w-full text-[11px]! px-2.5 py-1.5 rounded-md border bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-indigo-400
                        ${this._nameError ? 'border-red-400 dark:border-red-500' : 'border-gray-200 dark:border-gray-700'}"
                    data-ds-name
                    placeholder=${this.msg.namePlaceholder} .value=${this._name}
                    @input=${(e: Event) => { this._name = (e.target as HTMLInputElement).value; this._nameError = false; this._nameTaken = false; this._touch(); }} />
                ${this._nameError ? html`<span class="text-[11px] text-red-500 dark:text-red-400">${this._nameTaken ? this.msg.nameTaken : this.msg.nameRequired}</span>` : nothing}
            </div>
        `;
    }

    private _renderDescField() {
        return html`
            <div class="flex flex-col gap-1">
                <label class="text-[11px] font-semibold text-gray-600 dark:text-gray-300">${this.msg.descLabel}</label>
                <textarea rows="2"
                    class="w-full text-[11px]! px-2.5 py-1.5 rounded-md resize-y border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 placeholder-gray-400 dark:placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                    placeholder=${this.msg.descPlaceholder} .value=${this._desc}
                    @input=${(e: Event) => { this._desc = (e.target as HTMLTextAreaElement).value; this._touch(); }}></textarea>
            </div>
        `;
    }

    /** Top-of-form banner: unsaved work (with a save shortcut) or the save confirmation. */
    private _renderStatusBar() {
        if (this._saved) {
            return html`
                <div class="flex items-center gap-2 rounded-md border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-900/10 px-2.5 py-1.5">
                    <span class="text-xs text-emerald-500 dark:text-emerald-400">✓</span>
                    <span class="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">${this.msg.savedOk}</span>
                </div>
            `;
        }
        if (!this._dirty) return nothing;
        const hasDraft = this._isAdd && !!_draftCache;
        const canUndo = !this._isAdd && !!this._selectedEntry;
        return html`
            <div class="flex items-center gap-2 rounded-md border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10 px-2.5 py-1.5">
                <span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
                <span class="text-[11px] font-semibold text-amber-600 dark:text-amber-400">${this.msg.unsavedChanges}</span>
                ${hasDraft ? html`
                    <button class="ml-auto shrink-0 text-[11px] text-gray-500 dark:text-gray-400 hover:text-red-500 hover:underline cursor-pointer whitespace-nowrap"
                        @click=${() => this._discardDraft()}>${this.msg.discardDraft}</button>` : nothing}
                ${canUndo ? html`
                    <button class="ml-auto shrink-0 text-[11px] text-gray-500 dark:text-gray-400 hover:text-red-500 hover:underline cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                        ?disabled=${this._saving} @click=${() => this._undoChanges()}>${this.msg.undoChanges}</button>` : nothing}
                <button class="shrink-0 text-[11px] font-semibold px-2 py-1 rounded bg-amber-500 dark:bg-amber-600 text-white hover:bg-amber-600 dark:hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer
                        ${hasDraft || canUndo ? '' : 'ml-auto'}"
                    ?disabled=${this._saving} @click=${() => this._onSave()}>${this._saving ? this.msg.saving : this.msg.saveNow}</button>
            </div>
        `;
    }

    // Sticky footer: the form is long and the save button used to scroll out of sight — pin it.
    // Two lines for the narrow panel: the state (+ undo) above, the full-width button below.
    private _renderSave(label: string) {
        const dirty = this._dirty && !this._saved;
        const canUndo = dirty && !this._isAdd && !!this._selectedEntry;
        return html`
            <div data-tour="ds-save" class="sticky bottom-0 z-10 mt-1 py-2.5 flex flex-col gap-2 border-t border-gray-200 dark:border-gray-800 bg-white/95 dark:bg-gray-950/95 backdrop-blur-sm">
                ${dirty && this._showDiff ? this._renderDiffList() : nothing}
                ${dirty || this._saved ? html`
                    <div class="flex items-center gap-2 min-w-0">
                        ${dirty ? this._renderDiffToggle() : html`
                            <span class="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 truncate">✓ ${this.msg.savedOk}</span>`}
                        ${canUndo ? html`
                            <button class="ml-auto shrink-0 text-[11px] text-gray-500 dark:text-gray-400 hover:text-red-500 hover:underline cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                                ?disabled=${this._saving} @click=${() => this._undoChanges()}>${this.msg.undoChanges}</button>` : nothing}
                    </div>` : nothing}
                <button class="w-full flex items-center justify-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-md bg-indigo-500 dark:bg-indigo-600 text-white hover:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                    ?disabled=${this._saving} @click=${() => this._onSave()}>
                    ${this._saving ? this._renderSpinner('border-white') : nothing}
                    ${this._saving ? this.msg.saving : label}</button>
            </div>
        `;
    }

    /** "● Unsaved changes · 2 changed · 1 new ▸" — opens the list above the save button. */
    private _renderDiffToggle() {
        const c = this._diff?.counts;
        const parts = c ? [
            c.changed ? `${c.changed} ${this.msg.changedN}` : '',
            c.added ? `${c.added} ${this.msg.addedN}` : '',
            c.removed ? `${c.removed} ${this.msg.removedN}` : '',
        ].filter(Boolean) : [];
        const label = html`
            <span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
            <span class="text-[11px] font-semibold text-amber-600 dark:text-amber-400 truncate">${this.msg.unsavedChanges}${parts.length ? ` · ${parts.join(' · ')}` : ''}</span>`;
        if (!parts.length) return html`<span class="flex items-center gap-1.5 min-w-0">${label}</span>`;
        return html`
            <button class="flex items-center gap-1.5 min-w-0 cursor-pointer hover:underline decoration-amber-400" title=${this.msg.diffHint}
                @click=${() => { this._showDiff = !this._showDiff; }}>
                ${label}
                <svg class="w-3 h-3 shrink-0 text-amber-500 transition-transform ${this._showDiff ? '-rotate-90' : 'rotate-90'}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>`;
    }

    /** `token: old → new`, with swatches for colors; the name jumps to the row, ↺ reverts that token. */
    private _renderDiffList() {
        const changes = this._diff?.changes ?? [];
        if (!changes.length) return nothing;
        const swatch = (section: TokenSection, v?: string) => section === 'color' && v
            ? html`<span class="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/10" style="background:${v}"></span>` : nothing;
        const val = (v?: string) => html`<span class="font-mono truncate max-w-[90px]" title=${v ?? ''}>${v?.trim() || '—'}</span>`;
        return html`
            <div class="max-h-48 overflow-y-auto flex flex-col gap-0.5 rounded-md border border-amber-200 dark:border-amber-800/40 bg-amber-50/60 dark:bg-amber-900/10 px-2 py-1.5">
                ${changes.map(c => {
                    const name = baseName(c.key);
                    const dark = c.key !== name;
                    return html`
                        <div class="flex items-center gap-1.5 min-w-0 text-[10px] text-gray-600 dark:text-gray-300">
                            <button class="min-w-0 truncate font-mono font-semibold text-left hover:text-indigo-500 hover:underline cursor-pointer ${c.kind === 'removed' ? 'line-through text-red-500' : ''}"
                                title=${c.key} @click=${() => this._revealToken(name)}>${name}${dark ? html`<span class="font-normal text-gray-400"> (dark)</span>` : nothing}</button>
                            <span class="ml-auto flex items-center gap-1 shrink-0">
                                ${c.kind !== 'added' ? html`${swatch(c.section, c.from)}${val(c.from)}` : html`<span class="text-emerald-600 dark:text-emerald-400 font-semibold">${this.msg.newBadge}</span>`}
                                ${c.kind !== 'removed' ? html`<span class="text-gray-400">→</span>${swatch(c.section, c.to)}${val(c.to)}` : nothing}
                            </span>
                            <button class="shrink-0 w-4 text-[12px] leading-none text-amber-600 dark:text-amber-400 hover:text-amber-700 cursor-pointer"
                                title=${c.kind === 'removed' ? this.msg.restore : this.msg.revertRow}
                                @click=${() => c.kind === 'removed' ? this._restoreRemoved(c.section, name) : this._revertTokens(c.section, [name])}>↺</button>
                        </div>`;
                })}
            </div>
        `;
    }

    // ── persistence ─────────────────────────────────────────────────────
    /** The form rows, back as ONE theme entry (exactly what will live in designSystem.ts). */
    private _buildTheme(dsIndex: string, name: string, description: string): IDesignSystemTokens {
        // Two passes so the entry lists ALL light tokens first, then ALL `_dark-` tokens —
        // not interleaved light/dark/light/dark (matches the canonical entry shape + getCssVars).
        // The molecule tokens go back into `color` / `global`, after the theme's own rows.
        const colorRows = [...this._colors, ...this._mlColors];
        const color: Record<string, string> = {};
        for (const r of colorRows) {
            const n = r.name.trim();
            if (n) color[n] = r.light;
        }
        for (const r of colorRows) {
            const n = r.name.trim();
            if (n && r.dark.trim()) color[`_dark-${n}`] = r.dark.trim();
        }
        const typography: Record<string, string> = {};
        for (const r of this._typo) if (r.name.trim()) typography[r.name.trim()] = r.value;
        const global: Record<string, string> = {};
        for (const r of [...this._global, ...this._mlValues]) if (r.name.trim()) global[r.name.trim()] = r.value;

        const fonts: DsFont[] = this._fonts
            .filter(f => f.name.trim() && f.family.trim())
            .map(f => {
                const out: DsFont = { name: f.name.trim(), source: f.source ?? 'system', family: f.family.trim() };
                if (f.fallback) out.fallback = f.fallback;
                if (f.source !== 'system' && f.weights?.length) out.weights = [...f.weights];
                if (f.source === 'custom' && f.url) out.url = f.url;
                const faces = f.source === 'custom' ? (f.faces ?? []).filter(face => face.src) : [];
                if (faces.length) out.faces = faces.map(face => ({ ...face }));
                return out;
            });

        // Defensive: never let a mandatory token go missing (e.g. a stale entry, or a rename that
        // slipped past the read-only lock) — re-inject the template default for any absent key.
        const template = defaultTokensTemplate();
        for (const k of Object.keys(template.color)) if (!(k in color)) color[k] = template.color[k];
        for (const k of Object.keys(template.typography)) if (!(k in typography)) typography[k] = template.typography[k];
        for (const k of Object.keys(template.global)) if (!(k in global)) global[k] = template.global[k];

        const theme: IDesignSystemTokens = { themeName: name, description, color, typography, global, dsIndex };
        if (fonts.length) theme.fonts = fonts;
        // writeTheme replaces the whole entry: every field of it must be built here.
        const components = componentRowsToMap(this._components);
        if (Object.keys(components).length) theme.components = components;
        return theme;
    }

    private async _onSave(): Promise<void> {
        const name = this._name.trim();
        const others = this._entries.filter(e => this._isAdd || e.key !== this._selectedEntry?.key).map(e => e.name);
        this._nameTaken = isNameTaken(name, others);
        if (!name || this._nameTaken) {
            // Saving from the sticky footer: the field that blocks the save is far above — take
            // the user there instead of failing silently.
            this._nameError = true;
            const nameInput = this.querySelector<HTMLElement>('[data-ds-name]');
            const details = nameInput?.closest('details');
            if (details) details.open = true;   // the identity panel is collapsed by default
            nameInput?.scrollIntoView({ block: 'center', behavior: 'smooth' });
            return;
        }
        if (!this.projectId || this._saving) return;

        const isNew = this._isAdd;
        const dsIndex = isNew ? String(this._customKey) : (this._selectedEntry?.dsIndex ?? String(this._customKey));
        const key = Number(dsIndex);

        const theme = this._buildTheme(dsIndex, name, this._desc.trim());

        this._saving = true;
        this._saveError = '';
        try {
            // designSystem.ts — identity + tokens (the single home), matched by dsIndex.
            await writeTheme(this.projectId, theme);
            // project.json — only the generation config bucket for this dsIndex.
            await this._persistConfig(this.projectId, dsIndex);
        } catch (err) {
            console.error('[selectDesignSystem] save failed', err);
            // A refused write left the file untouched: say why, instead of a generic failure.
            this._saveError = isDsWriteRefused(err) ? this.msg.saveRefused : this.msg.saveError;
            this._saving = false;
            return;
        }
        // The published app's list of DS (l5/config.json) follows: a new or renamed DS reaches the app on the
        // next release, like the menu and the header. A failure here does not undo the saved DS.
        if (!(await this._syncModuleDsList(this.projectId))) this._saveError = this.msg.dsListError;

        // What is on screen IS the saved DS now — keep it (and follow a rename).
        // Flush a pending (debounced) edit first so the screen matches what was written.
        clearTimeout(this._liveTimer);
        this._applyLivePreview();
        this._live.commit(name);
        await this._load(this.projectId);
        // The compiled designSystem.js lags behind the just-written .ts, so _load can miss a
        // brand-new entry — upsert it optimistically so the list + knob reflect the save now.
        this._ensureEntry(key, dsIndex, name, this._desc.trim(), theme);
        this._saving = false;
        this._dirty = false;
        this._saved = true;
        this._showDiff = false;
        this._snapshotBaseline();   // what is on screen IS the saved DS now
        this._savedKey = key;

        if (isNew) {
            // The draft is now a real entry — drop the cache and the generation cards.
            _draftCache = null;
            this._copyOf = null;
            clearScope('ds:generate');
            // Notify the host so it rebuilds the DS knob (new entry + fresh "+" slot) and selects it.
            this._editingKey = key;
            // The saved entry goes along: the compiled designSystem.js lags behind, and the knob paints from it.
            this.dispatchEvent(new CustomEvent('ds-created', { detail: { value: key, theme }, bubbles: true, composed: true }));
        } else {
            this._editingKey = key;
            this.dispatchEvent(new CustomEvent('save-ds', { detail: { key, isNew, name }, bubbles: true, composed: true }));
        }
    }

    /** Optimistically add/replace an entry in the in-memory list (heals stale post-save reads). */
    private _ensureEntry(key: number, dsIndex: string, name: string, description: string, theme: IDesignSystemTokens): void {
        const entry: IDsEntry = { key, dsIndex, name, description, theme };
        const idx = this._entries.findIndex(e => e.key === key);
        const next = idx >= 0 ? this._entries.map((e, i) => (i === idx ? entry : e)) : [...this._entries, entry];
        this._entries = next.sort((a, b) => a.key - b.key);
    }

    /**
     * `designSystems` of every module in l5/config.json = the names of the project's DS, in file order. Read
     * right before writing (the menu or the header may have just written the same file) and only that field
     * changes. False when the file could not be read or written.
     */
    private async _syncModuleDsList(projectId: number): Promise<boolean> {
        try {
            const names = designSystemNames(await readThemes(projectId));
            if (!names.length) return true;
            const { config, changed } = withModuleDesignSystems(await readConfig(projectId), projectId, names);
            if (changed) await writeConfig(projectId, config);
            return true;
        } catch (err) {
            console.warn('[selectDesignSystem] l5/config.json designSystems not updated', err);
            return false;
        }
    }

    /** project.json designSystems[dsIndex] = GENERATION config only (no identity, no tokens). */
    private async _persistConfig(projectId: number, dsIndex: string): Promise<void> {
        const config: any = await getConfigProject(projectId);
        if (!config) throw new Error('project config not found');
        const current = config.designSystems;
        const designSystems: Record<string, any> =
            (current && typeof current === 'object' && !Array.isArray(current)) ? current : {};
        const existing = designSystems[dsIndex] ?? {};
        const entry: Record<string, any> = { ...existing };
        delete entry.name;
        delete entry.description;
        delete entry.tokens;
        delete entry.styleHints;
        designSystems[dsIndex] = entry;
        config.designSystems = designSystems;
        await updateConfigProject(projectId, config);
    }

    // ── shared chrome ───────────────────────────────────────────────────
    /** 0 = All, each design system at its own key (holes stay empty), `_maxValue` = Add. */
    private _dsNavOptions(): INavOption[] {
        const max = this._maxValue;
        if (!Number.isInteger(max)) {
            console.warn(`[selectDesignSystem] knob list skipped: max is ${String(max)}`);
            return [];
        }
        const options: INavOption[] = [{ value: 0, label: this.msg.allTitle }];
        const seen = new Set<number>();
        for (const entry of this._entries) {
            if (!Number.isInteger(entry.key) || entry.key <= 0 || entry.key >= max) {
                console.warn(`[selectDesignSystem] knob skip: key ${String(entry.key)} is not a design-system position`);
                continue;
            }
            if (seen.has(entry.key)) {
                console.warn(`[selectDesignSystem] knob skip: duplicate key ${entry.key}`);
                continue;
            }
            const name = entry.name.trim();
            if (!name) {
                console.warn(`[selectDesignSystem] knob skip: design system ${entry.key} has no name`);
                continue;
            }
            seen.add(entry.key);
            options.push({ value: entry.key, label: name });
        }
        options.push({ value: max, label: this.msg.addTitle });
        return options;
    }

    private _navHeader(itemName: string, desc: string, value: number) {
        return html`
            <div class="flex items-start gap-1.5">
                <aura--plugins--nav-header-102020
                    class="flex-1 min-w-0"
                    data-tour="ds-nav"
                    .fixedLabel=${this.msg.title}
                    .itemName=${itemName}
                    .desc=${desc}
                    .value=${value}
                    .min=${0}
                    .max=${this._maxValue}
                    .options=${this._dsNavOptions()}
                    @nav-change=${(e: CustomEvent) => this._dispatchSelect(e.detail.value)}
                ></aura--plugins--nav-header-102020>
                <collab-tour-help-102027 .tour=${DESIGN_SYSTEM_TOUR}></collab-tour-help-102027>
            </div>
        `;
    }

    // The first time the design systems are on screen, their tour is offered (once per version: studioTour remembers).
    private _tourOffered = false;

    updated(changed: Map<string, unknown>) {
        super.updated(changed);
        if (this._tourOffered || !this.projectId || this._loading) return;
        this._tourOffered = true;
        setTimeout(() => offerTour(DESIGN_SYSTEM_TOUR, { busy: this._generating || hasRunning('ds:generate') }), 800);
    }

    private _renderNeedsProject() {
        return html`<div class="flex flex-col gap-3">${this._renderHeader(this.msg.title, this.msg.desc)}${this._renderNotice(this.msg.needsProject)}</div>`;
    }

    private _renderLoading() {
        return html`<div class="flex flex-col gap-3">${this._renderHeader(this.msg.title, this.msg.desc)}<span class="text-sm text-gray-400 dark:text-gray-600 italic">${this.msg.loading}</span></div>`;
    }

    private _renderHeader(title: string, description: string) {
        return html`
            <div class="flex flex-col gap-1 border-b border-gray-200 dark:border-gray-700 pb-4">
                <span class="text-base font-semibold text-gray-700 dark:text-gray-200 text-center">${title}</span>
                <span class="text-xs text-gray-400 dark:text-gray-500 leading-relaxed text-center">${description}</span>
            </div>
        `;
    }

    private _renderNotice(text: string) {
        return html`<div class="rounded-lg border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10 px-3 py-2.5"><span class="text-sm text-amber-600 dark:text-amber-400 leading-relaxed">${text}</span></div>`;
    }

    private _dispatchSelect(value: number) {
        this.dispatchEvent(new CustomEvent('select-ds', { detail: { value }, bubbles: true, composed: true }));
    }
}
