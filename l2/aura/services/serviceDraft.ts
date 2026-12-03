/// <mls fileReference="_102020_/l2/aura/services/serviceDraft.ts" enhancement="_102027_/l2/enhancementLit"/>

import { html, nothing, svg as svgPart } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { ServiceBase, IService, IToolbarContent, IServiceMenu } from '/_102027_/l2/serviceBase.js';
import { saveL5File } from '/_102033_/l2/cbe/l5Save.js';
import { activeDraft, enterDraft, isVmDriver, postDraftEnter, requestModeChange, sendServiceWorkerMode } from '/_102033_/l2/cbe/studioDraft.js';
import { askScreensRefresh } from '/_102033_/l2/cbe/studioEditSlot.js';
import { requestDraftRecount } from '/_102033_/l2/cbe/studioDraftFiles.js';
import { loadProjectDefinitions } from '/_102033_/l2/cbe/initStudio.js';
import { discardModuleInStudio } from '/_102020_/l2/aura/helpers/draftModuleDiscard.js';
import {
    branchForSlug,
    actionCounts,
    draftSaveTotals,
    buildPanelTree,
    collectEditedFiles,
    discard,
    filesByShortPath,
    resetDraftDatabase,
    loadDraftData,
    applyDraftDataChoice,
    draftDataChoices,
    draftDataConfirm,
    showsDraftDataWarning,
    DraftDataRequestError,
    loadPanel,
    localEdits,
    rememberOpenedDraftText,
    modulePendingCount,
    panelModel,
    draftCountText,
    draftNodeActions,
    findDraftNode,
    pendingFiles,
    visibleTreeRows,
    publish,
    readPublished,
    siteUpdateClock,
    saveDefaultDraft,
    applyDraftUpload,
    COLLAB_DRAFT_UPLOAD,
    draftBlockReason,
    formatDraftBlockReason,
    draftUploadLine,
    slugForBranch,
    syncWithPublished,
    undoFile,
    viewDiff,
    notifyDraftDiscarded,
    readPreviewUpdateFailure,
    COLLAB_PREVIEW_UPDATE_FAILED,
    type FetchImpl,
    type DraftDataChoiceId,
    type IDraftDataChoice,
    type IDraftDataView,
    type ICollabDraftUploadDetail,
    type IDraftUploadProgress,
    type IDraftWaitResult,
    type DraftNodeAction,
    type IActionCounts,
    type IDraftTreeNode,
    type IListedDraft,
    type ILocalEdit,
    type IPanelPersonInput,
    type IPendingFile,
    type IPublishedRecord,
    type IVisibleTreeRow,
    type DraftPanelLang,
} from '/_102020_/l2/aura/helpers/draftPanelCore.js';
import {
    bindDraftSaveHost,
    listedOwner,
    noteDraftPending,
    releaseDraftSaveHost,
    runDraftSave,
    subscribeDraftFiles,
    type IDraftSaveHost,
    type IDraftSaveOutcome,
} from '/_102020_/l2/aura/studio/studioEditTool.js';
import { lockedDraftWrite } from '/_102020_/l2/aura/studio/studioModuleLock.js';
import { deleteFile } from '/_102027_/l2/libStor.js';
import { offerTour } from '/_102027_/l2/tour/tour.js';
import '/_102027_/l2/tour/tourHelp.js';
import { DRAFT_TOUR } from '/_102020_/l2/aura/tour/tours.js';

/// **collab_i18n_start**
const message_en = {
    svcTitle: 'Draft',
    notVm: 'This project saves on {driver}; the draft is only for projects on the VM.',
    unknownDriver: 'unknown driver',
    loading: 'Loading the draft…',
    slug: 'Draft',
    branch: 'Branch',
    ahead: 'Ahead',
    behind: 'Behind',
    touched: 'Touched files',
    noFiles: 'No touched files.',
    saveAll: 'Save all ({count})',
    publishAll: 'Publish ({count})',
    discardAll: 'Discard all ({count})',
    markBrowser: 'in the browser',
    markDraft: 'in the draft',
    discardModule: 'Discard this module ({count})',
    askComment: 'Message',
    confirmPublish: 'Publish your {count} changes?',
    confirmDiscard: 'Discard your {count} source changes and keep the test data?',
    resetDatabase: 'Reset test database',
    confirmResetDatabase: 'Delete the draft test data and recreate it from the seed?',
    databaseReset: 'Test database reset: {database}.',
    promoting: 'Publishing the draft…',
    rebuilding: 'Rebuilding the release…',
    blocked: 'Not saved because of errors:',
    fileTooBig: '{path} is {size}; the limit per send is {limit}. The file stays in the browser.',
    fileRefused: '{path} was not saved: {reason}.',
    uploadingPart: 'Sending {file} (part {part} of {total})',
    conflict: 'Publish conflict.',
    nothingToPromote: 'Nothing to publish.',
    emptyComment: 'A message is required.',
    noProject: 'No project is open.',
    noReleaseHelper: 'The release watcher is not available.',
    mine: 'Mine',
    unownedDrafts: 'Drafts without owner',
    team: 'Team',
    others: 'Other drafts',
    noOthers: 'No other drafts.',
    unknownPerson: 'Unknown person',
    view: 'View',
    experiment: 'Try',
    experimentDisabled: 'This draft cannot be tried: its address does not round-trip.',
    experimentFailed: 'Could not try this draft.',
    bring: 'Bring',
    bringDisabled: 'Bringing another draft is not available yet.',
    makeDefault: 'Project default',
    defaultSaved: 'Saved as the project default.',
    configMissing: 'The project config could not be read.',
    noActiveDraft: 'There is no active draft.',
    noDiff: 'No differences.',
    localTitle: 'In your browser (not saved)',
    oneFile: '{count} file',
    manyFiles: '{count} files',
    withError: 'with error',
    undoLocal: 'Undo',
    confirmUndo: 'Discard the local copy of {file}?',
    confirmUndoPublished: 'Undo {file}? The file goes back to the published version, in the draft too.',
    confirmUndoNew: 'Remove the new file {file} from the draft?',
    confirmDiscardModule: 'Discard {count} changes in {module}?',
    moduleDiscarded: 'Discarded module {module}.',
    draftRefInvalid: 'The published version to restore is not valid.',
    draftRefNotAncestor: 'That version is not an ancestor of this draft.',
    draftPathInvalid: 'A module path is not valid.',
    draftPathOutsideLayers: 'A module path is outside the project layers.',
    draftPathLocal: 'A module path is local-only and cannot be restored.',
    draftPathsRequired: 'The module has no paths to restore.',
    draftNotOwner: 'This draft belongs to someone else.',
    draftBadSlug: 'This draft address is not valid.',
    draftTitle: 'In draft {slug} (saved, not published)',
    publishedTitle: 'Published',
    release: 'Release',
    noLocal: 'No files in the browser.',
    noPublished: 'Nothing published from this browser yet.',
    syncPublished: 'Bring in published changes',
    syncConflict: 'Conflicts with the published version in: {files}. Nothing was changed.',
    syncReopen: 'What came from the published version appears when you reopen the page.',
    siteUpdating: 'Published. Updating the site… ({time})',
    releasePending: 'The draft was published, but the site has not been updated yet: {reason}.',
    releaseTimeout: 'the update timed out',
    releaseBuildFailed: 'the site build failed',
    data: 'Data',
    dataBack: 'Back',
    dataCurrent: 'Current data: {source}',
    dataWhen: 'Set at {at} by {by}.',
    dataWhenUnknown: 'Nobody has set this yet.',
    dataUnknown: 'The current data source could not be read.',
    dataSourceSeed: 'Example data',
    dataSourceCopy: 'Copy of production',
    dataSourceReadonly: 'Production, read-only',
    dataSourceSame: 'Same database as production',
    dataSeedTitle: 'Clear and reload example data',
    dataSeedDesc: 'Deletes the draft data and loads the initial data again. The draft code stays. Data written in the draft is lost.',
    dataCopyTitle: 'Copy production',
    dataCopyDesc: 'Copies the data of all the app\'s modules into the draft, replacing the draft data. Writing in the draft does not change production. A module whose tables changed in the draft can fail; the draft then returns to example data.',
    dataReadonlyTitle: 'Production, read-only',
    dataReadonlyDesc: 'The draft reads the real app data and cannot write. A table change in the draft stops the draft from starting.',
    dataSameTitle: 'Same database as production',
    dataSameDesc: 'The draft reads and writes the app database. A saved row appears in production before Publish. A table change in the draft stops the draft from starting.',
    dataConfirmSeed: 'Clear the draft data and reload the example data?',
    dataConfirmCopy: 'Replace the draft data of all the app\'s modules with a copy of production?',
    dataConfirmReadonly: 'Point this draft at production, read-only?',
    dataConfirmSame: 'Use the production database for this draft? Writes change production.',
    dataAffectsAll: 'This is the team draft: it affects everyone.',
    dataWarnReadonly: 'This draft is reading production and cannot write.',
    dataWarnSame: 'This draft writes to the production database.',
    dataCopied: 'Production data copied.',
    dataReadonlyOn: 'This draft now reads production.',
    dataSameOn: 'This draft now uses the production database.',
    dataOptionUnavailable: 'This option is not available.',
};
type MessageType = typeof message_en;
const messages: Record<string, MessageType> = {
    en: message_en,
    pt: {
        svcTitle: 'Rascunho',
        notVm: 'Este projeto salva no {driver}; o rascunho é só para projetos na VM.',
        unknownDriver: 'driver desconhecido',
        loading: 'Carregando o rascunho…',
        slug: 'Rascunho',
        branch: 'Branch',
        ahead: 'À frente',
        behind: 'Atrás',
        touched: 'Arquivos tocados',
        noFiles: 'Nenhum arquivo tocado.',
        saveAll: 'Salvar tudo ({count})',
        publishAll: 'Publicar ({count})',
        discardAll: 'Descartar tudo ({count})',
        markBrowser: 'no navegador',
        markDraft: 'no rascunho',
        discardModule: 'Descartar este módulo ({count})',
        askComment: 'Mensagem',
        confirmPublish: 'Publicar as suas {count} alterações?',
        confirmDiscard: 'Descartar as suas {count} alterações de fontes e manter os dados de teste?',
        resetDatabase: 'Reiniciar BD de teste',
        confirmResetDatabase: 'Apagar os dados de teste do rascunho e recriá-los com a semente?',
        databaseReset: 'BD de teste reiniciado: {database}.',
        promoting: 'Publicando o rascunho…',
        rebuilding: 'Reconstruindo a release…',
        blocked: 'Não salvos por causa de erro:',
        fileTooBig: '{path} tem {size}; o limite por envio é {limit}. O arquivo continua no navegador.',
        fileRefused: '{path} não foi salvo: {reason}.',
        uploadingPart: 'Enviando {file} (parte {part} de {total})',
        conflict: 'Conflito ao publicar.',
        nothingToPromote: 'Nada para publicar.',
        emptyComment: 'A mensagem é obrigatória.',
        noProject: 'Nenhum projeto aberto.',
        noReleaseHelper: 'O observador da release não está disponível.',
        mine: 'Meu',
        unownedDrafts: 'Rascunhos sem dono',
        team: 'Time',
        others: 'Outros rascunhos',
        noOthers: 'Nenhum outro rascunho.',
        unknownPerson: 'Pessoa desconhecida',
        view: 'Ver',
        experiment: 'Experimentar',
        experimentDisabled: 'Este rascunho não pode ser experimentado: o endereço não faz ida e volta.',
        experimentFailed: 'Não foi possível experimentar este rascunho.',
        bring: 'Trazer',
        bringDisabled: 'Trazer outro rascunho ainda não está disponível.',
        makeDefault: 'Padrão do projeto',
        defaultSaved: 'Gravado como padrão do projeto.',
        configMissing: 'Não foi possível ler o config do projeto.',
        noActiveDraft: 'Não há rascunho ativo.',
        noDiff: 'Sem diferenças.',
        localTitle: 'No seu navegador (não salvo)',
        oneFile: '{count} arquivo',
        manyFiles: '{count} arquivos',
        withError: 'com erro',
        undoLocal: 'Desfazer',
        confirmUndo: 'Descartar a cópia local de {file}?',
        confirmUndoPublished: 'Desfazer {file}? O arquivo volta à versão publicada, também no rascunho.',
        confirmUndoNew: 'Remover o arquivo novo {file} do rascunho?',
        confirmDiscardModule: 'Descartar {count} alterações do módulo {module}?',
        moduleDiscarded: 'Módulo {module} descartado.',
        draftRefInvalid: 'A versão publicada para restaurar não é válida.',
        draftRefNotAncestor: 'Essa versão não é ancestral deste rascunho.',
        draftPathInvalid: 'Um caminho do módulo não é válido.',
        draftPathOutsideLayers: 'Um caminho do módulo está fora das camadas do projeto.',
        draftPathLocal: 'Um caminho do módulo é só local e não pode ser restaurado.',
        draftPathsRequired: 'O módulo não tem caminhos para restaurar.',
        draftNotOwner: 'Este rascunho é de outra pessoa.',
        draftBadSlug: 'O endereço deste rascunho não é válido.',
        draftTitle: 'No rascunho {slug} (salvo, não publicado)',
        publishedTitle: 'Publicado',
        release: 'Release',
        noLocal: 'Nenhum arquivo no navegador.',
        noPublished: 'Nada publicado a partir deste navegador.',
        syncPublished: 'Trazer o publicado',
        syncConflict: 'Conflito com o publicado em: {files}. Nada foi alterado.',
        syncReopen: 'O que veio do publicado aparece ao reabrir a página.',
        siteUpdating: 'Publicado. Atualizando o site… ({time})',
        releasePending: 'O rascunho foi publicado, mas o site ainda não foi atualizado: {reason}.',
        releaseTimeout: 'a atualização expirou',
        releaseBuildFailed: 'a construção do site falhou',
        data: 'Dados',
        dataBack: 'Voltar',
        dataCurrent: 'Dados atuais: {source}',
        dataWhen: 'Definido em {at} por {by}.',
        dataWhenUnknown: 'Ninguém definiu isto ainda.',
        dataUnknown: 'Não foi possível ler a fonte atual dos dados.',
        dataSourceSeed: 'Dados de exemplo',
        dataSourceCopy: 'Cópia da produção',
        dataSourceReadonly: 'Produção, só leitura',
        dataSourceSame: 'O mesmo banco da produção',
        dataSeedTitle: 'Limpar e recarregar os dados de exemplo',
        dataSeedDesc: 'Apaga os dados do rascunho e carrega de novo os dados iniciais. O código do rascunho fica. O que foi gravado no rascunho se perde.',
        dataCopyTitle: 'Copiar a produção',
        dataCopyDesc: 'Copia os dados de todos os módulos do aplicativo para o rascunho, substituindo os do rascunho. Gravar no rascunho não muda a produção. Um módulo cuja tabela mudou no rascunho pode falhar; o rascunho volta aos dados de exemplo.',
        dataReadonlyTitle: 'Produção, só leitura',
        dataReadonlyDesc: 'O rascunho lê os dados reais e não grava. Uma mudança de tabela no rascunho impede o rascunho de subir.',
        dataSameTitle: 'O mesmo banco da produção',
        dataSameDesc: 'O rascunho lê e grava o banco do aplicativo. Uma linha salva aparece na produção antes do Publicar. Uma mudança de tabela no rascunho impede o rascunho de subir.',
        dataConfirmSeed: 'Limpar os dados do rascunho e recarregar os dados de exemplo?',
        dataConfirmCopy: 'Substituir os dados de todos os módulos do rascunho por uma cópia da produção?',
        dataConfirmReadonly: 'Apontar este rascunho para a produção, só leitura?',
        dataConfirmSame: 'Usar o banco da produção neste rascunho? As gravações mudam a produção.',
        dataAffectsAll: 'Este é o rascunho do time: afeta todos.',
        dataWarnReadonly: 'Este rascunho está lendo a produção e não pode gravar.',
        dataWarnSame: 'Este rascunho grava no banco da produção.',
        dataCopied: 'Dados da produção copiados.',
        dataReadonlyOn: 'Este rascunho agora lê a produção.',
        dataSameOn: 'Este rascunho agora usa o banco da produção.',
        dataOptionUnavailable: 'Esta opção não está disponível.',
    },
    es: {
        svcTitle: 'Borrador',
        notVm: 'Este proyecto se guarda en {driver}; el borrador es solo para proyectos en la VM.',
        unknownDriver: 'driver desconocido',
        loading: 'Cargando el borrador…',
        slug: 'Borrador',
        branch: 'Rama',
        ahead: 'Por delante',
        behind: 'Por detrás',
        touched: 'Archivos tocados',
        noFiles: 'Ningún archivo tocado.',
        saveAll: 'Guardar todo ({count})',
        publishAll: 'Publicar ({count})',
        discardAll: 'Descartar todo ({count})',
        markBrowser: 'en el navegador',
        markDraft: 'en el borrador',
        discardModule: 'Descartar este módulo ({count})',
        askComment: 'Mensaje',
        confirmPublish: '¿Publicar sus {count} cambios?',
        confirmDiscard: '¿Descartar sus {count} cambios de fuentes y mantener los datos de prueba?',
        resetDatabase: 'Reiniciar BD de prueba',
        confirmResetDatabase: '¿Borrar los datos de prueba del borrador y recrearlos con la semilla?',
        databaseReset: 'BD de prueba reiniciado: {database}.',
        promoting: 'Publicando el borrador…',
        rebuilding: 'Reconstruyendo la release…',
        blocked: 'No se guardaron por errores:',
        fileTooBig: '{path} tiene {size}; el límite por envío es {limit}. El archivo sigue en el navegador.',
        fileRefused: '{path} no se guardó: {reason}.',
        uploadingPart: 'Enviando {file} (parte {part} de {total})',
        conflict: 'Conflicto al publicar.',
        nothingToPromote: 'Nada que publicar.',
        emptyComment: 'El mensaje es obligatorio.',
        noProject: 'No hay un proyecto abierto.',
        noReleaseHelper: 'El observador de la release no está disponible.',
        mine: 'Mío',
        unownedDrafts: 'Borradores sin dueño',
        team: 'Equipo',
        others: 'Otros borradores',
        noOthers: 'Ningún otro borrador.',
        unknownPerson: 'Persona desconocida',
        view: 'Ver',
        experiment: 'Probar',
        experimentDisabled: 'Este borrador no se puede probar: la dirección no hace ida y vuelta.',
        experimentFailed: 'No se pudo probar este borrador.',
        bring: 'Traer',
        bringDisabled: 'Traer otro borrador todavía no está disponible.',
        makeDefault: 'Predeterminado del proyecto',
        defaultSaved: 'Guardado como predeterminado del proyecto.',
        configMissing: 'No se pudo leer la config del proyecto.',
        noActiveDraft: 'No hay un borrador activo.',
        noDiff: 'Sin diferencias.',
        localTitle: 'En su navegador (no guardado)',
        oneFile: '{count} archivo',
        manyFiles: '{count} archivos',
        withError: 'con error',
        undoLocal: 'Deshacer',
        confirmUndo: '¿Descartar la copia local de {file}?',
        confirmUndoPublished: '¿Deshacer {file}? El archivo vuelve a la versión publicada, también en el borrador.',
        confirmUndoNew: '¿Quitar el archivo nuevo {file} del borrador?',
        confirmDiscardModule: '¿Descartar {count} cambios del módulo {module}?',
        moduleDiscarded: 'Módulo {module} descartado.',
        draftRefInvalid: 'La versión publicada para restaurar no es válida.',
        draftRefNotAncestor: 'Esa versión no es antepasada de este borrador.',
        draftPathInvalid: 'Una ruta del módulo no es válida.',
        draftPathOutsideLayers: 'Una ruta del módulo está fuera de las capas del proyecto.',
        draftPathLocal: 'Una ruta del módulo es solo local y no se puede restaurar.',
        draftPathsRequired: 'El módulo no tiene rutas para restaurar.',
        draftNotOwner: 'Este borrador es de otra persona.',
        draftBadSlug: 'La dirección de este borrador no es válida.',
        draftTitle: 'En el borrador {slug} (guardado, no publicado)',
        publishedTitle: 'Publicado',
        release: 'Release',
        noLocal: 'Ningún archivo en el navegador.',
        noPublished: 'Nada publicado desde este navegador.',
        syncPublished: 'Traer lo publicado',
        syncConflict: 'Conflicto con lo publicado en: {files}. No se cambió nada.',
        syncReopen: 'Lo que vino de lo publicado aparece al reabrir la página.',
        siteUpdating: 'Publicado. Actualizando el sitio… ({time})',
        releasePending: 'El borrador se publicó, pero el sitio todavía no se actualizó: {reason}.',
        releaseTimeout: 'la actualización expiró',
        releaseBuildFailed: 'la construcción del sitio falló',
        data: 'Datos',
        dataBack: 'Volver',
        dataCurrent: 'Datos actuales: {source}',
        dataWhen: 'Definido el {at} por {by}.',
        dataWhenUnknown: 'Nadie lo ha definido todavía.',
        dataUnknown: 'No se pudo leer la fuente actual de los datos.',
        dataSourceSeed: 'Datos de ejemplo',
        dataSourceCopy: 'Copia de producción',
        dataSourceReadonly: 'Producción, solo lectura',
        dataSourceSame: 'La misma base de producción',
        dataSeedTitle: 'Borrar y recargar los datos de ejemplo',
        dataSeedDesc: 'Borra los datos del borrador y carga de nuevo los datos iniciales. El código del borrador se queda. Lo escrito en el borrador se pierde.',
        dataCopyTitle: 'Copiar producción',
        dataCopyDesc: 'Copia los datos de todos los módulos de la aplicación al borrador, reemplazando los del borrador. Escribir en el borrador no cambia la producción. Un módulo cuya tabla cambió en el borrador puede fallar; el borrador vuelve a los datos de ejemplo.',
        dataReadonlyTitle: 'Producción, solo lectura',
        dataReadonlyDesc: 'El borrador lee los datos reales y no escribe. Un cambio de tabla en el borrador impide que el borrador arranque.',
        dataSameTitle: 'La misma base de producción',
        dataSameDesc: 'El borrador lee y escribe la base de la aplicación. Una fila guardada aparece en producción antes de Publicar. Un cambio de tabla en el borrador impide que el borrador arranque.',
        dataConfirmSeed: '¿Borrar los datos del borrador y recargar los datos de ejemplo?',
        dataConfirmCopy: '¿Reemplazar los datos de todos los módulos del borrador por una copia de producción?',
        dataConfirmReadonly: '¿Apuntar este borrador a producción, solo lectura?',
        dataConfirmSame: '¿Usar la base de producción en este borrador? Las escrituras cambian la producción.',
        dataAffectsAll: 'Este es el borrador del equipo: afecta a todos.',
        dataWarnReadonly: 'Este borrador está leyendo producción y no puede escribir.',
        dataWarnSame: 'Este borrador escribe en la base de producción.',
        dataCopied: 'Datos de producción copiados.',
        dataReadonlyOn: 'Este borrador ahora lee producción.',
        dataSameOn: 'Este borrador ahora usa la base de producción.',
        dataOptionUnavailable: 'Esta opción no está disponible.',
    },
};
/// **collab_i18n_end**

interface IDriverView {
    driverVersion?: string;
    shortName?: string;
}

/** Fields `collabRelease()` may report while a promote is in flight. */
interface IDraftPing {
    promoting?: unknown;
    rebuilding?: boolean;
    release?: { id?: string } | null;
}

// Same strings as the Studio header buttons. Duplicated here so this panel does not add a shared module.
const BUTTON = 'rounded-md border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-sm cursor-pointer'
  + ' hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed';
const BUTTON_DANGER = 'rounded-md border border-red-300 dark:border-red-700 px-3 py-1.5 text-sm text-red-700 dark:text-red-400 cursor-pointer'
  + ' hover:bg-red-50 dark:hover:bg-red-950 disabled:opacity-50 disabled:cursor-not-allowed';
const BUTTON_PRIMARY = 'rounded-md bg-indigo-600 hover:bg-indigo-500 px-3 py-1.5 text-sm text-white cursor-pointer'
  + ' disabled:opacity-50 disabled:cursor-not-allowed';

const SPINNER = html`<span class="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"></span>`;
const WARN_ICON = html`<svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4"/><path d="M12 17.5h.01"/></svg>`;

// Inner shapes use lit's svg tag so they land in the SVG namespace when nested.
const svgPaths = {
    root: svgPart`<path d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M9 13h6"/>`,
    person: svgPart`<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>`,
    module: svgPart`<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5"/><path d="M12 12v9"/>`,
    folder: svgPart`<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>`,
    file: svgPart`<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M14 3v5h5"/>`,
};

/** Small outline icon per tree level, same stroke as the rest of the studio icons. */
function kindIcon(kind: IVisibleTreeRow['kind']) {
    const svg = (body: unknown) => html`<svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
    if (kind === 'root') return svg(svgPaths.root);
    if (kind === 'person') return svg(svgPaths.person);
    if (kind === 'module') return svg(svgPaths.module);
    if (kind === 'file') return svg(svgPaths.file);
    return svg(svgPaths.folder);
}

function publishedStorageKey(project: number): string {
    return `collab-draft-published-${project}`;
}

type SiteMode = 'studio' | 'production';

function sitesModeApi(): { getMode?: () => SiteMode | undefined; setMode?: (mode: SiteMode) => Promise<void> } {
    return (mls.sites as { getMode?: () => SiteMode | undefined; setMode?: (mode: SiteMode) => Promise<void> } | undefined) ?? {};
}

let reportedMissingMode = false;

function siteMode(): SiteMode | undefined {
    const getMode = sitesModeApi().getMode;
    if (typeof getMode !== 'function') {
        if (!reportedMissingMode) {
            reportedMissingMode = true;
            console.error('[serviceDraft] mls.sites.getMode is missing');
        }
        return undefined;
    }
    return getMode();
}

function readStoredPublished(project: number): IPublishedRecord | null {
    try {
        return readPublished(sessionStorage.getItem(publishedStorageKey(project)));
    } catch (err) {
        console.error('[serviceDraft] sessionStorage read failed:', err);
        return null;
    }
}

function releaseIdOf(ping: IDraftPing): string | null {
    const id = ping.release?.id;
    if (typeof id !== 'string' || id.trim() === '') return null;
    return id;
}

interface ICollabRelease {
    (): Promise<IDraftPing>;
    waitForNew: (options?: { onTick?: (ping: IDraftPing) => void }) => Promise<IDraftWaitResult>;
}

const fetchImpl: FetchImpl = (input, init) => fetch(input, init);

function collabReleaseApi(): ICollabRelease | undefined {
    return (window as unknown as { collabRelease?: ICollabRelease }).collabRelease;
}

function readPing(ping: IDraftPing): IDraftPing {
    return { promoting: !!ping.promoting, rebuilding: ping.rebuilding === true };
}

function driverText(driver: IDriverView | null, unknownLabel: string): string {
    const name = driver?.shortName?.trim() ?? '';
    const version = driver?.driverVersion?.trim() ?? '';
    if (name && version) return `${name} (${version})`;
    return name || version || unknownLabel;
}

function fileLabel(file: mls.stor.IFileInfo): string {
    return `${file.folder}/${file.shortName}${file.extension}`;
}

const reportedFileErrors = new Set<string>();
let reportedMissingEditor = false;

function diagnosticText(messageText: unknown): string {
    if (typeof messageText === 'string') return messageText.trim();
    if (typeof messageText === 'object' && messageText !== null && 'messageText' in messageText) {
        const inner = (messageText as { messageText?: unknown }).messageText;
        return typeof inner === 'string' ? inner.trim() : '';
    }
    return '';
}

/** Compiler text of an open model. Empty when the file is not open or the editor has no message. */
function fileErrorMessage(file: mls.stor.IFileInfo): string {
    const getKeyModel = mls.editor?.getKeyModel;
    const models = mls.editor?.models;
    if (typeof getKeyModel !== 'function' || !models) {
        if (!reportedMissingEditor) {
            reportedMissingEditor = true;
            console.error('[serviceDraft] mls.editor is missing; a file error has no message');
        }
        return '';
    }
    let key = '';
    try {
        key = getKeyModel(file.project, file.shortName, file.folder, file.level);
    } catch (err) {
        console.error('[serviceDraft] could not read the model key', file.shortName, err);
        return '';
    }
    const slot = models[key];
    if (!slot) return '';
    const lines: string[] = [];
    for (const model of [slot.ts, slot.test, slot.defs]) {
        const errors = model?.compilerResults?.errors;
        if (!errors) continue;
        for (const item of errors) {
            const text = diagnosticText(item.messageText);
            if (text) lines.push(text);
        }
    }
    return lines.join('\n');
}

@customElement('aura--services--service-draft-102020')
export class ServiceDraft102020 extends ServiceBase {

    public details: IService = {
        icon: '&#xf126',
        state: 'foreground',
        position: 'left',
        tooltip: 'Draft',
        visible: true,
        widget: '_102020_/l2/aura/services/serviceDraft',
        level: [5],
    };

    public onClickMain(op: string): void {
        if (this.menu.setMode) this.menu.setMode('initial');
    }

    public menu: IServiceMenu = {
        title: '',
        main: {},
        tools: {},
        tabs: undefined,
        onClickMain: this.onClickMain.bind(this),
    };

    @state() private msg: MessageType = message_en;
    @state() private _phase: 'loading' | 'idle' | 'publishing' | 'updating' | 'error' = 'loading';
    @state() private _driverChecked = false;
    @state() private _driver: IDriverView | null = null;
    @state() private _slug = '';
    @state() private _branch: string | null = null;
    @state() private _current: IListedDraft | null = null;
    @state() private _others: IListedDraft[] = [];
    @state() private _blocked: mls.stor.IFileInfo[] = [];
    @state() private _error = '';
    @state() private _updateElapsed = 0;
    @state() private _errorFiles: string[] = [];
    @state() private _note = '';
    @state() private _ping: IDraftPing | null = null;
    @state() private _releaseId: string | null = null;
    @state() private _diffBranch = '';
    @state() private _diffText: string | null = null;

    private _projectId: number | undefined;
    /** Set while a tab update fails during `_load`, which would otherwise hide the line. */
    private _previewFailure = '';
    private _saveHost: IDraftSaveHost | null = null;
    private _pingTimer = 0;
    private _updateStarted = 0;
    private _unsubDraftFiles: (() => void) | undefined;
    @state() private _upload: IDraftUploadProgress | null = null;
    @state() private _open = new Set<string>(['draft']);
    @state() private _selected = '';
    @state() private _dataOpen = false;
    @state() private _data: IDraftDataView | null = null;
    @state() private _dataDenied: Partial<Record<DraftDataChoiceId, string>> = {};

    connectedCallback(): void {
        super.connectedCallback();
        this._saveHost = {
            project: () => this._projectId,
            driver: () => this._driver,
            messages: () => this.msg,
            apply: (outcome) => this.applyDraftSave(outcome),
        };
        bindDraftSaveHost(this._saveHost);
        this._unsubDraftFiles = subscribeDraftFiles(() => { this.requestUpdate(); });
        window.addEventListener(COLLAB_DRAFT_UPLOAD, this._onDraftUpload);
        window.addEventListener(COLLAB_PREVIEW_UPDATE_FAILED, this._onPreviewUpdateFailed);
        void this._load();
    }

    disconnectedCallback(): void {
        window.removeEventListener(COLLAB_DRAFT_UPLOAD, this._onDraftUpload);
        window.removeEventListener(COLLAB_PREVIEW_UPDATE_FAILED, this._onPreviewUpdateFailed);
        if (this._saveHost) releaseDraftSaveHost(this._saveHost);
        this._saveHost = null;
        this._unsubDraftFiles?.();
        this._unsubDraftFiles = undefined;
        this._stopPing();
        super.disconnectedCallback();
    }

    onServiceClick(visible: boolean, _reinit: boolean, _el: IToolbarContent | null): void {
        if (!visible) return;
        this.msg = messages[this.getMessageKey(messages)] || messages.en;
        this.menu.title = this.msg.svcTitle;
        this.menu.updateTitle?.();
        void this._load();
    }

    // The first time the draft panel is on screen and ready, its tour is offered (once per version: the engine
    // remembers). A service can render while hidden: the offer waits until the panel is really visible.
    private _tourOffered = false;

    updated(changed: Map<string | number | symbol, unknown>) {
        super.updated(changed);
        if (this._tourOffered || !this._driverChecked || !isVmDriver(this._driver) || this._phase !== 'idle') return;
        this._tourOffered = true;
        setTimeout(() => {
            if (!this.getClientRects().length) { this._tourOffered = false; return; }
            offerTour(DRAFT_TOUR, { busy: this._phase !== 'idle' });
        }, 800);
    }

    render() {
        this.msg = messages[this.getMessageKey(messages)] || messages.en;
        if (this._phase === 'error' && !this._driverChecked) {
            return html`<div class="p-4"><p class="error rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300">${this._error}</p></div>`;
        }
        if (!this._driverChecked) {
            return html`<p class="loading flex items-center gap-2 p-4 text-sm text-gray-500 dark:text-gray-400">${SPINNER}${this.msg.loading}</p>`;
        }
        if (!isVmDriver(this._driver)) {
            const driver = driverText(this._driver, this.msg.unknownDriver);
            return html`<div class="flex flex-col min-h-full bg-white dark:bg-gray-950 text-gray-800 dark:text-gray-200 text-sm"><p class="m-4 rounded-lg border border-dashed border-gray-300 dark:border-gray-700 px-4 py-6 text-center text-gray-500 dark:text-gray-400">${this.msg.notVm.replace('{driver}', driver)}</p></div>`;
        }
        return this._renderPanel();
    }

    private _toggleNode(id: string): void {
        const next = new Set(this._open);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        this._open = next;
    }

    private _selectNode(id: string): void {
        this._selected = id;
    }

    private _withFileErrors(edited: readonly mls.stor.IFileInfo[], local: readonly ILocalEdit[]): ILocalEdit[] {
        return local.map((edit, index) => {
            const file = edited[index];
            if (!file || !edit.hasError) return edit;
            const error = fileErrorMessage(file);
            return error ? { ...edit, error } : edit;
        });
    }

    private _renderPanel() {
        const project = this._projectId;
        const edited = project ? collectEditedFiles(mls.stor.files, project) : [];
        const listed = project ? localEdits(mls.stor.files, project) : [];
        if (edited.length !== listed.length) {
            console.error('[serviceDraft] local list and localEdits diverged', edited.length, listed.length);
        }
        const local = this._withFileErrors(edited, listed);
        const model = panelModel({
            local,
            draft: this._current ? this._current.files : null,
            published: project ? readStoredPublished(project) : null,
            release: this._releaseId,
        });
        const mineFiles = pendingFiles(model.local.files, model.draft.files);
        const tree = buildPanelTree(this.msg.svcTitle, this._panelPeople(mineFiles), this.msg.unownedDrafts);
        const rows = visibleTreeRows([tree], this._open);
        const saveCount = project ? draftSaveTotals(mls.stor.files, project).count : 0;
        const counts = actionCounts(model.local.files, model.draft.files, saveCount);
        noteDraftPending();
        const byPath = project
            ? filesByShortPath(mls.stor.files, project)
            : new Map<string, mls.stor.IFileInfo>();
        const busy = this._phase === 'loading' || this._phase === 'publishing';
        const uploadLine = this._upload ? draftUploadLine(this._upload, this.msg.uploadingPart) : '';
        if (this._dataOpen) {
            return html`
                <div class="flex flex-col min-h-full bg-white dark:bg-gray-950 text-gray-800 dark:text-gray-200 text-sm">
                    ${this._renderData(busy)}
                </div>
            `;
        }
        return html`
            <div class="flex flex-col min-h-full bg-white dark:bg-gray-950 text-gray-800 dark:text-gray-200 text-sm">
                ${this._renderDataWarning()}
                ${this._renderActions(counts, busy)}
                <div class="flex flex-col gap-2 px-4 empty:hidden [&:not(:empty)]:pt-3">
                    ${uploadLine ? this._notice('warn', html`${SPINNER}${uploadLine}`) : nothing}
                    ${this._phase === 'loading' ? this._notice('info', html`${SPINNER}${this.msg.loading}`) : nothing}
                    ${this._phase === 'publishing' ? this._notice('info', html`${SPINNER}${this._pingText()}`) : nothing}
                    ${this._phase === 'updating' ? this._notice('info', html`${SPINNER}${this.msg.siteUpdating.replace('{time}', siteUpdateClock(this._updateElapsed))}`) : nothing}
                    ${this._phase === 'error' ? this._notice('warn', this._error) : nothing}
                    ${this._errorFiles.length
                        ? html`<div class="flex flex-col gap-0.5 font-mono text-xs text-gray-600 dark:text-gray-400">${this._errorFiles.map((file) => html`<div class="truncate">${file}</div>`)}</div>`
                        : nothing}
                    ${this._blocked.length
                        ? this._notice('warn', html`<div class="flex flex-col gap-1">
                            <p class="font-medium">${this.msg.blocked}</p>
                            ${this._blocked.map((file) => html`<div class="text-xs">${this._blockedLine(file)}</div>`)}
                        </div>`)
                        : nothing}
                    ${this._note ? this._notice('ok', this._note) : nothing}
                </div>
                ${this._renderTree(rows)}
                ${this._renderNodeBox(findDraftNode([tree], this._selected), busy, byPath)}
            </div>
        `;
    }

    /** One status line of the panel: info (blue), warn (amber) or ok (green), in light and dark. */
    private _notice(kind: 'info' | 'warn' | 'ok', content: unknown) {
        const tone = kind === 'warn'
            ? 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
            : kind === 'ok'
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                : 'border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300';
        return html`<div class="flex items-center gap-2 rounded-lg border px-3 py-2 ${tone}">${content}</div>`;
    }

    private _renderActions(counts: IActionCounts, busy: boolean) {
        const save = this.msg.saveAll.replace('{count}', String(counts.save));
        const publish = this.msg.publishAll.replace('{count}', String(counts.publish));
        const discard = this.msg.discardAll.replace('{count}', String(counts.discard));
        return html`
            <div class="draft-actions flex flex-col gap-2 px-4 py-3 bg-white/95 dark:bg-gray-950/95 backdrop-blur border-b border-gray-200 dark:border-gray-800">
                <div class="flex flex-wrap items-center gap-2">
                    <button class=${BUTTON} data-tour="draft-save" ?disabled=${busy} @click=${() => { void this._onSave(); }}>${save}</button>
                    <button class=${BUTTON_PRIMARY} data-tour="draft-publish" ?disabled=${busy} @click=${() => { void this._onPublish(); }}>${publish}</button>
                    <collab-tour-help-102027 class="ml-auto" .tour=${DRAFT_TOUR}></collab-tour-help-102027>
                </div>
                <div class="flex flex-wrap gap-2 [&>button]:text-xs [&>button]:py-1">
                    <button class=${BUTTON_DANGER} data-tour="draft-discard" ?disabled=${busy} @click=${() => { void this._onDiscard(); }}>${discard}</button>
                    <button class=${BUTTON_DANGER} data-tour="draft-reset-db" ?disabled=${busy} @click=${() => { void this._onResetDatabase(); }}>${this.msg.resetDatabase}</button>
                    <button class=${BUTTON} data-tour="draft-data" ?disabled=${busy} @click=${() => { this._dataOpen = true; }}>${this.msg.data}<span aria-hidden="true"> ›</span></button>
                </div>
            </div>
        `;
    }

    private _renderTree(rows: readonly IVisibleTreeRow[]) {
        return html`
            <div class="draft-tree px-2 py-3" data-tour="draft-tree">
                ${rows.map((row) => this._renderTreeRow(row))}
            </div>
        `;
    }

    private _renderTreeRow(row: IVisibleTreeRow) {
        const selected = this._selected === row.id;
        const tone = selected
            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-100'
            : 'hover:bg-gray-100 dark:hover:bg-gray-900';
        const strong = row.kind === 'root' || row.kind === 'person' ? 'font-semibold' : '';
        const count = draftCountText(row).replace(/[()]/g, '');
        return html`
            <div class="draft-tree-row group min-h-7 rounded-md pr-2 ${tone}" style="padding-left: ${8 + row.depth * 14}px">
                ${row.expandable
                    ? html`<button type="button" class="flex h-5 w-5 shrink-0 items-center justify-center rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 cursor-pointer" @click=${() => { this._toggleNode(row.id); }}>
                        <svg viewBox="0 0 24 24" class="h-3.5 w-3.5 transition-transform ${this._open.has(row.id) ? 'rotate-90' : ''}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
                    </button>`
                    : html`<span class="h-5 w-5 shrink-0"></span>`}
                <span class="shrink-0 text-gray-400 dark:text-gray-500">${kindIcon(row.kind)}</span>
                <button type="button" class="flex min-w-0 flex-1 items-center gap-2 py-1 text-left cursor-pointer" @click=${() => { this._selectNode(row.id); }}>
                    <span class="truncate ${strong}">${row.name}</span>
                    ${row.withError > 0 ? html`<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" title=${this.msg.withError}></span>` : nothing}
                    <span class="ml-auto shrink-0 rounded-full bg-gray-100 dark:bg-gray-800 px-1.5 text-[11px] tabular-nums text-gray-500 dark:text-gray-400"
                        title=${row.showUnsaved ? `${row.inBrowser} ${this.msg.markBrowser} / ${row.count}` : nothing}>${count}</span>
                </button>
            </div>
        `;
    }

    private readonly _onDraftUpload = (event: Event): void => {
        const detail = (event as CustomEvent<ICollabDraftUploadDetail>).detail;
        const next = applyDraftUpload(this._upload, detail);
        if (next === this._upload) return;
        this._upload = next;
    };

    private _panelPeople(mineFiles: readonly IPendingFile[]): IPanelPersonInput[] {
        const current = this._current;
        const mine: IPanelPersonInput = {
            id: 'mine',
            name: this.msg.mine,
            mine: true,
            branch: current?.branch ?? this._branch ?? '',
            ahead: current ? current.ahead : 0,
            behind: current ? current.behind : 0,
            files: mineFiles,
        };
        const others = [...this._others].sort((a, b) => this._personName(a).localeCompare(this._personName(b)));
        return [
            mine,
            ...others.map((item) => ({
                id: item.branch,
                name: this._personName(item),
                mine: false,
                branch: item.branch,
                ahead: item.ahead,
                behind: item.behind,
                owner: listedOwner(item),
                files: pendingFiles([], item.files ?? []),
            })),
        ];
    }

    /** Team drafts use the team label. Anyone else uses `listDrafts.owner`, never the slug. */
    private _personName(item: IListedDraft): string {
        if (item.branch.startsWith('team/')) return this.msg.team;
        return this.draftPerson(item);
    }

    private _renderNodeBox(node: IDraftTreeNode | null, busy: boolean, byPath: ReadonlyMap<string, mls.stor.IFileInfo>) {
        if (!node) return nothing;
        const actions = draftNodeActions(node);
        const info = node.kind === 'person' && node.showUnsaved;
        const fileError = node.kind === 'file' && node.withError > 0;
        if (actions.length === 0 && !info && !fileError) return nothing;
        const label = 'text-xs text-gray-500 dark:text-gray-400';
        return html`
            <div class="draft-node-box mx-4 mb-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-3" data-tour="draft-node">
                ${info ? html`
                    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                        <dt class=${label}>${this.msg.branch}</dt><dd class="truncate font-mono text-xs">${node.branch}</dd>
                        <dt class=${label}>${this.msg.ahead}</dt><dd class="tabular-nums">${node.ahead}</dd>
                        <dt class=${label}>${this.msg.behind}</dt><dd class="tabular-nums ${node.behind > 0 ? 'text-amber-700 dark:text-amber-300' : ''}">${node.behind}</dd>
                        <dt class=${label}>${this.msg.release}</dt><dd class="truncate font-mono text-xs">${this._releaseId ?? ''}</dd>
                    </dl>
                ` : nothing}
                ${actions.length
                    ? html`<div class="flex flex-wrap gap-2">${actions.map((action) => this._renderNodeAction(action, node, busy, byPath))}</div>`
                    : nothing}
                ${fileError ? this._notice('warn', this._fileErrorLine(node)) : nothing}
                ${node.kind === 'person' && !node.showUnsaved && this._diffBranch === node.branch && this._diffText !== null
                    ? html`<pre class="diff">${this._diffText || this.msg.noDiff}</pre>`
                    : nothing}
            </div>
        `;
    }

    private _fileErrorLine(node: IDraftTreeNode): string {
        if (node.error) return node.error;
        if (!reportedFileErrors.has(node.path)) {
            reportedFileErrors.add(node.path);
            console.error('[serviceDraft] file has an error with no message', node.path || node.id);
        }
        return this.msg.withError;
    }

    private _renderNodeAction(action: DraftNodeAction, node: IDraftTreeNode, busy: boolean, byPath: ReadonlyMap<string, mls.stor.IFileInfo>) {
        if (action === 'makeDefault') {
            return html`<button class=${BUTTON} ?disabled=${busy} @click=${() => { void this._onSetDefault(); }}>${this.msg.makeDefault}</button>`;
        }
        if (action === 'syncPublished') {
            return html`<button class=${BUTTON} ?disabled=${busy} @click=${() => { void this._onSyncPublished(); }}>${this.msg.syncPublished}</button>`;
        }
        if (action === 'discardModule') {
            const label = this.msg.discardModule.replace('{count}', String(node.count));
            return html`<button class=${BUTTON} ?disabled=${busy} @click=${() => { void this._onModuleDiscard(node.name); }}>${label}</button>`;
        }
        if (action === 'undoFile') {
            const file = byPath.get(node.path) ?? null;
            const canUndo = file !== null || node.inDraft > 0;
            return html`<button class=${BUTTON} ?disabled=${busy || !canUndo} @click=${() => { if (canUndo) void this._onUndoLocal(file, node.path); }}>${this.msg.undoLocal}</button>`;
        }
        if (action === 'view') {
            return html`<button class=${BUTTON} ?disabled=${busy} @click=${() => { void this._onView(node.branch); }}>${this.msg.view}</button>`;
        }
        const slug = slugForBranch(node.branch);
        return html`<button
            class=${BUTTON}
            ?disabled=${busy || slug === null}
            title=${slug === null ? this.msg.experimentDisabled : nothing}
            @click=${() => { if (slug) void this._onExperiment(slug); }}
        >${this.msg.experiment}</button>`;
    }

    /** Person from `listDrafts.owner`. Never the slug. */
    private draftPerson(item: IListedDraft): string {
        return listedOwner(item) ?? this.msg.unknownPerson;
    }

    private _warnMissingOwners(items: readonly IListedDraft[]): void {
        for (const item of items) {
            if (listedOwner(item) === null) console.warn('[serviceDraft] listDrafts owner is missing');
        }
    }

    private _pingText(): string {
        if (this._ping?.rebuilding) return this.msg.rebuilding;
        if (this._ping?.promoting) return this.msg.promoting;
        return this.msg.promoting;
    }

    private _project(): number | undefined {
        const project = mls.actualProject;
        if (!project) {
            console.error('[serviceDraft] mls.actualProject is empty');
            this._error = this.msg.noProject;
            this._phase = 'error';
            return undefined;
        }
        return project;
    }

    private async _load(keepBlocked = false): Promise<boolean> {
        if (this._phase === 'publishing' || this._phase === 'updating') return false;
        if (!keepBlocked) this._blocked = [];
        this._error = '';
        this._errorFiles = [];
        this._note = '';
        this._diffText = null;
        this._diffBranch = '';
        this._phase = 'loading';
        const project = this._project();
        if (!project) return false;
        this._projectId = project;

        let driver: IDriverView | null;
        try {
            driver = await mls.stor.others.getDefaultDriver(project);
        } catch (err) {
            console.error('[serviceDraft] getDefaultDriver failed:', err);
            this._error = err instanceof Error ? err.message : String(err);
            this._phase = 'error';
            return false;
        }
        this._driver = driver;
        this._driverChecked = true;
        if (!isVmDriver(driver)) {
            this._phase = 'idle';
            return true;
        }

        const mode = siteMode();
        const active = mode === 'studio' ? activeDraft() : undefined;
        if (mode === 'studio' && !active) console.error('[serviceDraft] studio mode has no active draft');
        const slug = active ?? `team-${project}`;
        this._slug = slug;
        const branch = branchForSlug(slug);
        this._branch = branch;
        if (!branch) console.warn('[serviceDraft] slug is not a draft slug:', slug);
        this.menu.title = slug;
        this.menu.updateTitle?.();

        try {
            const panel = await loadPanel(fetchImpl, project, slug);
            this._current = panel.current;
            this._others = panel.others;
            this._warnMissingOwners(panel.others);
            if (!panel.current) console.warn('[serviceDraft] listDrafts has no row for', slug);
        } catch (err) {
            console.error('[serviceDraft] loadPanel failed:', err);
            this._error = err instanceof Error ? err.message : String(err);
            this._phase = 'error';
            return false;
        }
        await this._readRelease();
        await this._rememberLocalText();
        this._rememberBlockedReasons(project);
        this._showPreviewFailureOrIdle();
        await this._readDraftData(project);
        return true;
    }

    /** The main scenario reads the source even while the Data scenario is closed. */
    private async _readDraftData(project: number): Promise<void> {
        if (!this._slug) return;
        try {
            const view = await loadDraftData(fetchImpl, project, this._slug);
            this._data = view;
            this._dataDenied = view.denied;
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error('[serviceDraft] draft data failed:', message);
            this._data = null;
            const shown = this._draftReason(message);
            if (err instanceof DraftDataRequestError && err.code === 'DRAFT_DATA_FORBIDDEN') {
                this._dataDenied = { seed: shown, copy: shown, readonly: shown, same: shown };
            } else {
                this._dataDenied = {};
            }
            if (this._phase !== 'error') {
                this._error = shown;
                this._phase = 'error';
            }
        }
    }

    /** A tab update that failed while the list was loading stays on the panel. */
    private _showPreviewFailureOrIdle(): void {
        if (this._previewFailure.length > 0) {
            this._error = this._previewFailure;
            this._previewFailure = '';
            this._phase = 'error';
            return;
        }
        this._phase = 'idle';
    }

    private readonly _onPreviewUpdateFailed = (event: Event): void => {
        const detail = readPreviewUpdateFailure((event as CustomEvent<unknown>).detail);
        if (!detail) {
            console.error('[serviceDraft] collabPreviewUpdateFailed detail is invalid; the panel was not updated');
            return;
        }
        if (this._projectId !== undefined && detail.project !== this._projectId) return;
        console.error('[serviceDraft] preview tabs were not updated:', detail.message);
        this._previewFailure = detail.message;
        if (this._phase !== 'loading') {
            this._error = detail.message;
            this._phase = 'error';
        }
    };

    /** The unsaved count reads the open model, or the local copy when the model is closed. */
    private async _rememberLocalText(): Promise<void> {
        const opened: mls.stor.IFileInfo[] = [];
        for (const file of Object.values(mls.stor.files)) {
            if (file) opened.push(file);
        }
        await rememberOpenedDraftText(opened);
    }

    /** Sentence in the panel language. The reason itself has no language. */
    private _blockedLine(file: mls.stor.IFileInfo): string {
        const block = draftBlockReason(file);
        if (!block) return fileLabel(file);
        const key = this.getMessageKey(messages);
        const lang: DraftPanelLang = key === 'pt' || key === 'es' ? key : 'en';
        return formatDraftBlockReason(block, lang, this.msg.fileTooBig, this.msg.fileRefused);
    }

    /** A reload keeps files the auto-save refused. The reason map is filled by `saveToDraft`. */
    private _rememberBlockedReasons(project: number): void {
        const extra: mls.stor.IFileInfo[] = [];
        const seen = new Set(this._blocked);
        for (const file of Object.values(mls.stor.files)) {
            if (!file || file.project !== project || seen.has(file)) continue;
            if (!draftBlockReason(file)) continue;
            seen.add(file);
            extra.push(file);
        }
        if (extra.length === 0) return;
        this._blocked = [...this._blocked, ...extra];
    }

    private async _readRelease(): Promise<void> {
        const release = collabReleaseApi();
        if (!release) {
            console.error('[serviceDraft] collabRelease is not installed');
            this._releaseId = null;
            return;
        }
        try {
            const ping = await release();
            this._releaseId = releaseIdOf(ping);
        } catch (err) {
            console.error('[serviceDraft] ping failed:', err);
            this._releaseId = null;
        }
    }

    private _askComment(): string | undefined {
        const comment = prompt(this.msg.askComment);
        if (comment === null) return undefined;
        const trimmed = comment.trim();
        if (!trimmed) {
            console.warn('[serviceDraft] empty message');
            this._error = this.msg.emptyComment;
            this._phase = 'error';
            return undefined;
        }
        return trimmed;
    }

    private async _onSave(): Promise<void> {
        const project = this._projectId;
        if (!project || !isVmDriver(this._driver)) return;
        const saved = await runDraftSave(project, this.msg, this._driver);
        await this.applyDraftSave(saved);
    }

    /** What the panel shows after Save. The window request uses the same outcome when this panel is open. */
    private async applyDraftSave(saved: IDraftSaveOutcome): Promise<void> {
        if (saved.kind === 'idle') return;
        if (saved.kind === 'failed') {
            this._error = saved.message;
            this._phase = 'error';
            return;
        }
        if (saved.kind === 'error') {
            this._blocked = [];
            this._error = saved.message;
            this._phase = 'error';
            return;
        }
        this._blocked = saved.blocked;
        await this._load(true);
        if (saved.refused && this._phase !== 'error') {
            this._error = saved.refused;
            this._phase = 'error';
        }
    }

    private async _onUndoLocal(file: mls.stor.IFileInfo | null, shortPath: string): Promise<void> {
        const project = this._projectId;
        if (!project || !isVmDriver(this._driver)) return;
        if (file) {
            const refused = lockedDraftWrite(file);
            if (refused) {
                this._error = refused;
                this._phase = 'error';
                return;
            }
        }
        const draftPaths = this._current ? this._current.files : [];
        const inDraft = draftPaths.includes(shortPath);
        if (inDraft && !this._slug) {
            console.error('[serviceDraft] undo has no active draft', shortPath);
            this._error = this.msg.noActiveDraft;
            this._phase = 'error';
            return;
        }
        const template = !inDraft
            ? this.msg.confirmUndo
            : (file?.status === 'new' ? this.msg.confirmUndoNew : this.msg.confirmUndoPublished);
        if (!confirm(template.replace('{file}', shortPath))) return;
        this._error = '';
        this._note = '';
        if (this._phase === 'error') this._phase = 'idle';
        try {
            const next = await undoFile({
                fetchImpl,
                file,
                clearLocal: async (item) => {
                    await mls.stor.localStor.setContent(item as mls.stor.IFileInfo, { content: null });
                    item.status = 'nochange';
                },
                removeNew: async (item) => {
                    await deleteFile(item as mls.stor.IFileInfo);
                },
            }, project, this._slug ?? '', shortPath, inDraft, draftPaths);
            if (this._current) this._current = { ...this._current, files: next };
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error('[serviceDraft] undo local failed:', message);
            this._error = this._draftReason(message);
            this._phase = 'error';
            return;
        }
        this.requestUpdate();
    }

    private async _onPublish(): Promise<void> {
        const project = this._projectId;
        if (!project || !this._slug || !isVmDriver(this._driver)) return;
        const release = collabReleaseApi();
        if (!release) {
            console.error('[serviceDraft] collabRelease is not installed');
            this._error = this.msg.noReleaseHelper;
            this._phase = 'error';
            return;
        }
        const n = this._current ? this._current.files.length : 0;
        if (!confirm(this.msg.confirmPublish.replace('{count}', String(n)))) return;
        const comment = this._askComment();
        if (!comment) return;
        this._error = '';
        this._errorFiles = [];
        this._previewFailure = '';
        this._updateStarted = 0;
        this._updateElapsed = 0;
        this._ping = null;
        this._phase = 'publishing';
        this._startPing();
        const draftFiles = this._current ? this._current.files : [];
        try {
            const result = await publish({
                fetchImpl,
                waitForNew: () => release.waitForNew({
                    onTick: (ping) => {
                        this._ping = readPing(ping);
                        this._releaseId = releaseIdOf(ping);
                        if (this._phase === 'updating' && this._updateStarted > 0) {
                            this._updateElapsed = Date.now() - this._updateStarted;
                        }
                    },
                }),
                onMerged: () => {
                    this._updateStarted = Date.now();
                    this._updateElapsed = 0;
                    this._phase = 'updating';
                },
                rememberPublished: (record) => {
                    try {
                        sessionStorage.setItem(publishedStorageKey(project), JSON.stringify(record));
                    } catch (err) {
                        console.error('[serviceDraft] sessionStorage write failed:', err);
                    }
                },
                storFiles: mls.stor.files,
                clearLocal: async (file) => {
                    await mls.stor.localStor.setContent(file as mls.stor.IFileInfo, { content: null });
                    file.status = 'nochange';
                },
            }, project, this._slug, comment, draftFiles);
            if (result.outcome === 'conflict') {
                console.error('[serviceDraft] promote conflict:', result.files);
                this._error = this.msg.conflict;
                this._errorFiles = result.files;
                this._phase = 'error';
                return;
            }
            if (result.outcome === 'nothing') {
                console.warn('[serviceDraft] nothing to promote');
                this._error = this.msg.nothingToPromote;
                this._phase = 'error';
                return;
            }
            if (result.outcome === 'merged') {
                this._phase = 'idle';
                await this._load(true);
                return;
            }
            if (result.outcome === 'release-pending') {
                console.error('[serviceDraft] published, site not updated:', result.reason);
                const reason = result.reason === 'timeout' ? this.msg.releaseTimeout : this.msg.releaseBuildFailed;
                this._error = this.msg.releasePending.replace('{reason}', reason);
                this._phase = 'error';
                return;
            }
        } catch (err) {
            console.error('[serviceDraft] publish failed:', err);
            this._error = err instanceof Error ? err.message : String(err);
            this._phase = 'error';
        } finally {
            this._stopPing();
        }
    }

    private async _onView(branch: string): Promise<void> {
        const project = this._projectId;
        if (!project || !isVmDriver(this._driver)) return;
        try {
            const text = await viewDiff(fetchImpl, project, branch);
            this._diffBranch = branch;
            this._diffText = text;
            this._error = '';
            this._errorFiles = [];
            if (this._phase === 'error') this._phase = 'idle';
        } catch (err) {
            console.error('[serviceDraft] draftDiff failed:', err);
            this._diffText = null;
            this._error = err instanceof Error ? err.message : String(err);
            this._phase = 'error';
        }
    }

    private async _onExperiment(slug: string): Promise<void> {
        if (!isVmDriver(this._driver)) return;
        const project = this._projectId;
        if (!project) {
            console.error('[serviceDraft] experiment has no project');
            return;
        }
        const mode = siteMode();
        if (mode !== 'studio' && mode !== 'production') {
            this._error = this.msg.experimentFailed;
            this._phase = 'error';
            return;
        }
        const setMode = sitesModeApi().setMode;
        try {
            if (mode !== 'studio') {
                if (typeof setMode !== 'function') {
                    console.error('[serviceDraft] mls.sites.setMode is missing');
                    this._error = this.msg.experimentFailed;
                    this._phase = 'error';
                    return;
                }
                await setMode('studio');
                if (siteMode() !== 'studio') {
                    console.error('[serviceDraft] experiment did not enter studio');
                    this._error = this.msg.experimentFailed;
                    this._phase = 'error';
                    return;
                }
            }
            const outcome = await requestModeChange('studio', 'studio', {
                project,
                resolveDraft: async () => slug,
                enterDraft: (id, draft) => enterDraft(id, draft, { postExec: postDraftEnter }),
                sendToServiceWorker: (message) => sendServiceWorkerMode(message),
                reportError: (message) => console.error('[serviceDraft]', message),
            });
            if (outcome.mode !== 'studio' || activeDraft() !== slug) {
                console.error('[serviceDraft] experiment did not activate', slug);
                this._error = this.msg.experimentFailed;
                this._phase = 'error';
                return;
            }
            try {
                await loadProjectDefinitions(project);
            } catch (err) {
                console.error('[serviceDraft] experiment failed:', err);
                this._error = this.msg.experimentFailed;
                this._phase = 'error';
                return;
            }
            await this._load();
        } catch (err) {
            console.error('[serviceDraft] experiment failed:', err);
            this._error = err instanceof Error ? err.message : String(err);
            this._phase = 'error';
        }
    }

    private async _readConfigJson(project: number): Promise<string> {
        const key = mls.stor.getKeyToFile({ project, level: 5, shortName: 'config', folder: '', extension: '.json' });
        const file = mls.stor.files[key];
        if (!file) {
            console.error('[serviceDraft] l5/config.json is not in stor:', key);
            throw new Error(this.msg.configMissing);
        }
        const content = await file.getContent();
        if (typeof content !== 'string') {
            console.error('[serviceDraft] l5/config.json content is not text');
            throw new Error(this.msg.configMissing);
        }
        return content;
    }

    private async _onSetDefault(): Promise<void> {
        const project = this._projectId;
        if (!project || !this._slug || !isVmDriver(this._driver)) return;
        this._note = '';
        try {
            const current = await this._readConfigJson(project);
            await saveDefaultDraft(
                current,
                project,
                this._slug,
                'studio.defaultDraft',
                (id, shortName, content, comment) => saveL5File(id, shortName, content, comment),
            );
            this._note = this.msg.defaultSaved;
            this._error = '';
            if (this._phase === 'error') this._phase = 'idle';
        } catch (err) {
            console.error('[serviceDraft] default draft save failed:', err);
            this._error = err instanceof Error ? err.message : String(err);
            this._phase = 'error';
        }
    }

    private _moduleCount(moduleName: string): number {
        const project = this._projectId;
        if (!project) return 0;
        const local = localEdits(mls.stor.files, project);
        const draft = this._current ? this._current.files : [];
        return modulePendingCount(pendingFiles(local, draft), moduleName);
    }

    /** Known `draft.*` reasons from the restore route. Anything else stays as the server sent it. */
    private _draftReason(reason: string): string {
        const known: Record<string, string> = {
            'draft.ref_invalid': this.msg.draftRefInvalid,
            'draft.ref_not_ancestor': this.msg.draftRefNotAncestor,
            'draft.path_invalid': this.msg.draftPathInvalid,
            'draft.path_outside_layers': this.msg.draftPathOutsideLayers,
            'draft.path_local': this.msg.draftPathLocal,
            'draft.paths_required': this.msg.draftPathsRequired,
            'draft.not_owner': this.msg.draftNotOwner,
            'draft.bad_slug': this.msg.draftBadSlug,
            'draft.no_active_draft': this.msg.noActiveDraft,
            'draft.config_missing': this.msg.configMissing,
        };
        return known[reason] ?? reason;
    }

    private async _onModuleDiscard(moduleName: string): Promise<void> {
        const project = this._projectId;
        if (!project || !this._slug || !isVmDriver(this._driver)) return;
        const count = this._moduleCount(moduleName);
        const question = this.msg.confirmDiscardModule.replace('{count}', String(count)).replace('{module}', moduleName);
        if (!confirm(question)) return;
        this._error = '';
        this._note = '';
        this._previewFailure = '';
        this._phase = 'loading';
        const draftFiles = this._current ? [...this._current.files] : [];
        try {
            await discardModuleInStudio(project, moduleName, draftFiles);
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error('[serviceDraft] discard module failed:', message);
            this._error = this._draftReason(message);
            this._phase = 'error';
            return;
        }
        await this._load(true);
        this._noteModuleDiscarded(moduleName);
    }

    /** `_load` clears the note. Put it back only when the refresh itself did not fail. */
    private _noteModuleDiscarded(moduleName: string): void {
        if (this._phase === 'error') return;
        this._note = this.msg.moduleDiscarded.replace('{module}', moduleName);
    }

    private async _onDiscard(): Promise<void> {
        const project = this._projectId;
        if (!project || !this._slug || !isVmDriver(this._driver)) return;
        const n = this._current ? this._current.files.length : 0;
        if (!confirm(this.msg.confirmDiscard.replace('{count}', String(n)))) return;
        const changed = this._current ? [...this._current.files] : [];
        this._previewFailure = '';
        try {
            await discard({
                fetchImpl,
                storFiles: mls.stor.files,
                clearLocal: async (file) => {
                    await mls.stor.localStor.setContent(file as mls.stor.IFileInfo, { content: null });
                    file.status = 'nochange';
                },
            }, project, this._slug, changed);
            await this._load(true);
        } catch (err) {
            console.error('[serviceDraft] discard failed:', err);
            this._error = err instanceof Error ? err.message : String(err);
            this._phase = 'error';
        }
    }

    private async _onResetDatabase(): Promise<void> {
        const project = this._projectId;
        if (!project || !this._slug || !isVmDriver(this._driver)) return;
        if (!confirm(this.msg.confirmResetDatabase)) return;
        this._error = '';
        this._note = '';
        this._phase = 'loading';
        let database = '';
        try {
            const reset = await resetDraftDatabase(fetchImpl, project, this._slug);
            database = reset.database;
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error('[serviceDraft] reset test database failed:', message);
            this._error = this._draftReason(message);
            this._phase = 'error';
            return;
        }
        await this._load(true);
        if (this._phaseAfterLoad() !== 'error') {
            try {
                await askScreensRefresh();
            } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                console.error('[serviceDraft] screens refresh failed:', message);
                this._error = message;
            }
        }
        this._noteDatabaseReset(database);
    }

    /**
     * The phase after `_load`. A direct `this._phase` in the caller stays `'loading'`:
     * that is the value written before the call, and the checker does not see the write inside `_load`.
     */
    private _phaseAfterLoad(): 'loading' | 'idle' | 'publishing' | 'updating' | 'error' {
        return this._phase;
    }

    /** `_load` clears the note. Put it back only when the refresh itself did not fail. */
    private _noteDatabaseReset(database: string): void {
        if (this._phase === 'error') return;
        this._note = this.msg.databaseReset.replace('{database}', database);
    }

    /** Fixed line on the main scenario while the draft reads or writes production. */
    private _renderDataWarning() {
        const which = showsDraftDataWarning(this._data?.source);
        if (!which) return nothing;
        const text = which === 'readonly' ? this.msg.dataWarnReadonly : this.msg.dataWarnSame;
        return html`<p class="draft-data-warn flex items-center gap-2 border-b border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 px-4 py-2 text-sm font-medium text-amber-800 dark:text-amber-300">${WARN_ICON}${text}</p>`;
    }

    private _sourceLabel(source: IDraftDataView['source']): string {
        if (source === 'seed') return this.msg.dataSourceSeed;
        if (source === 'copy') return this.msg.dataSourceCopy;
        if (source === 'readonly') return this.msg.dataSourceReadonly;
        return this.msg.dataSourceSame;
    }

    private _dataQuestion(id: DraftDataChoiceId): string {
        if (id === 'seed') return this.msg.dataConfirmSeed;
        if (id === 'copy') return this.msg.dataConfirmCopy;
        if (id === 'readonly') return this.msg.dataConfirmReadonly;
        return this.msg.dataConfirmSame;
    }

    private _dataCopy(id: DraftDataChoiceId): { title: string; desc: string } {
        if (id === 'seed') return { title: this.msg.dataSeedTitle, desc: this.msg.dataSeedDesc };
        if (id === 'copy') return { title: this.msg.dataCopyTitle, desc: this.msg.dataCopyDesc };
        if (id === 'readonly') return { title: this.msg.dataReadonlyTitle, desc: this.msg.dataReadonlyDesc };
        return { title: this.msg.dataSameTitle, desc: this.msg.dataSameDesc };
    }

    /** Same panel space as the file list. Back closes it; it does not open another service. */
    private _renderData(busy: boolean) {
        const view = this._data;
        const source = view ? this._sourceLabel(view.source) : this.msg.dataUnknown;
        const when = view && view.at && view.by
            ? this.msg.dataWhen.replace('{at}', view.at).replace('{by}', view.by)
            : this.msg.dataWhenUnknown;
        const choices = draftDataChoices(this._dataDenied);
        return html`
            <div class="draft-data" data-tour="draft-data-view">
                <div class="flex items-center gap-2">
                    <button class=${BUTTON} @click=${() => { this._dataOpen = false; }}>← ${this.msg.dataBack}</button>
                    <collab-tour-help-102027 class="ml-auto" .tour=${DRAFT_TOUR}></collab-tour-help-102027>
                </div>
                <div class="rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-900/40 p-3">
                    <p class="draft-data-title">${this.msg.dataCurrent.replace('{source}', source)}</p>
                    <p class="text-xs text-gray-500 dark:text-gray-400">${when}</p>
                </div>
                ${this._phase === 'error' ? this._notice('warn', this._error) : nothing}
                ${this._note ? this._notice('ok', this._note) : nothing}
                ${choices.map((choice) => this._renderDataChoice(choice, busy))}
            </div>
        `;
    }

    private _renderDataChoice(choice: IDraftDataChoice, busy: boolean) {
        const copy = this._dataCopy(choice.id);
        const reason = choice.enabled ? '' : (choice.reason || this.msg.dataOptionUnavailable);
        const buttonClass = choice.id === 'copy' || choice.id === 'seed' ? BUTTON_DANGER : BUTTON;
        return html`
            <div class="draft-data-option rounded-xl border border-gray-200 dark:border-gray-800 p-3 ${choice.enabled ? '' : 'opacity-70'}">
                <p class="draft-data-title">${copy.title}</p>
                <p class="draft-data-desc text-xs leading-relaxed text-gray-600 dark:text-gray-400">${copy.desc}</p>
                ${reason ? html`<p class="draft-data-reason text-xs text-amber-700 dark:text-amber-300">${reason}</p>` : nothing}
                <div class="pt-1"><button class=${buttonClass} ?disabled=${busy || !choice.enabled} @click=${() => { void this._onDataChoice(choice.id); }}>${copy.title}</button></div>
            </div>
        `;
    }

    private async _onDataChoice(id: DraftDataChoiceId): Promise<void> {
        const project = this._projectId;
        if (!project || !this._slug || !isVmDriver(this._driver)) return;
        const choice = draftDataChoices(this._dataDenied).find((item) => item.id === id);
        if (!choice || !choice.enabled) {
            console.error('[serviceDraft] data option is off:', id, choice?.reason ?? '');
            return;
        }
        const question = draftDataConfirm(this._dataQuestion(id), this._slug.startsWith('team-'), this.msg.dataAffectsAll);
        if (!confirm(question)) return;
        this._error = '';
        this._note = '';
        this._phase = 'loading';
        let done: { source: IDraftDataView['source']; database?: string };
        try {
            done = await applyDraftDataChoice(fetchImpl, project, this._slug, id);
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error('[serviceDraft] draft data action failed:', id, message);
            this._error = this._draftReason(message);
            this._phase = 'error';
            if (err instanceof DraftDataRequestError && (err.code === 'DRAFT_DATA_FORBIDDEN' || err.code === 'DRAFT_DATA_UNCONFIGURED')) {
                this._dataDenied = { ...this._dataDenied, [id]: this._error };
            }
            return;
        }
        await this._load(true);
        if (this._phaseAfterLoad() !== 'error') {
            try {
                await askScreensRefresh();
            } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                console.error('[serviceDraft] screens refresh failed:', message);
                this._error = message;
            }
        }
        this._noteDataChoice(id, done.database);
    }

    /** `_load` clears the note. Put it back only when the refresh itself did not fail. */
    private _noteDataChoice(id: DraftDataChoiceId, database: string | undefined): void {
        if (this._phase === 'error') return;
        if (id === 'seed') {
            this._note = this.msg.databaseReset.replace('{database}', database ?? '');
            return;
        }
        if (id === 'copy') this._note = this.msg.dataCopied;
        else if (id === 'readonly') this._note = this.msg.dataReadonlyOn;
        else this._note = this.msg.dataSameOn;
    }

    private async _onSyncPublished(): Promise<void> {
        const project = this._projectId;
        if (!project || !this._slug || !isVmDriver(this._driver)) return;
        const before = this._current ? [...this._current.files] : [];
        this._previewFailure = '';
        try {
            await syncWithPublished({ fetchImpl }, project, this._slug);
            const listed = await this._load(true);
            if (!listed) console.error('[serviceDraft] draft sync landed but the panel list was not reread');
            const after = listed && this._current ? [...this._current.files] : [];
            notifyDraftDiscarded(project, before, after);
            // _load clears the note. The files that arrived from published are not in the draft diff, so the tabs stay. Say so.
            if (this._phase !== 'error') this._note = this.msg.syncReopen;
        } catch (err) {
            console.error('[serviceDraft] draft sync failed:', err);
            const message = err instanceof Error ? err.message : String(err);
            const conflictPrefix = 'DRAFT_CONFLICT: ';
            this._error = message.startsWith(conflictPrefix)
                ? this.msg.syncConflict.replace('{files}', message.slice(conflictPrefix.length))
                : message;
            this._phase = 'error';
        }
    }

    private _startPing(): void {
        const release = collabReleaseApi();
        if (!release) return;
        const tick = async (): Promise<void> => {
            if (this._phase !== 'publishing') return;
            try {
                const ping = await release();
                if (this._phase === 'publishing') {
                    this._ping = readPing(ping);
                    this._releaseId = releaseIdOf(ping);
                }
            } catch (err) {
                console.error('[serviceDraft] ping failed:', err);
            }
        };
        void tick();
        this._pingTimer = window.setInterval(() => { void tick(); }, 1000);
    }

    private _stopPing(): void {
        if (!this._pingTimer) return;
        clearInterval(this._pingTimer);
        this._pingTimer = 0;
    }
}
