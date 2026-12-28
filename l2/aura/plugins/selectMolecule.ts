/// <mls fileReference="_102020_/l2/aura/plugins/selectMolecule.ts" enhancement="_102027_/l2/enhancementLit.ts"/>

import { html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { StateLitElement } from '/_102029_/l2/stateLitElement.js';
import '/_102020_/l2/aura/plugins/navHeader.js';
import { offerTour } from '/_102027_/l2/tour/tour.js';
import '/_102027_/l2/tour/tourHelp.js';
import { MOLECULES_TOUR } from '/_102020_/l2/aura/tour/tours.js';
import { getGroupLabel, groupLabels } from '/_102020_/l2/aura/molecules/skills/groupLabels.js';

// ─── i18n ─────────────────────────────────────────────────────────────
/// **collab_i18n_start**
const message_en = {
    title: 'Molecules',
    desc: 'Switch between molecule variants for the selected widget.',
    noMolecule: 'Select a web component in the preview to enable molecule variants.',
    applyToAll: 'Apply to all occurrences',
    previewing: 'previewing',
    previewUnavailable: 'preview unavailable',
    fromProject: 'project',
    fromProjectTitle: 'This molecule lives in this project; the others come from the library.',
    catalog: 'View catalog',
    moduleSwapTitle: 'Also in other pages of the module',
    moduleSwapDesc: 'These pages still use {from}. Swap it for {to} in them too (every occurrence)?',
    moduleSwapApply: 'Swap in {n} pages',
    moduleSwapBusy: 'Swapping…',
    moduleSwapDismiss: 'Not now',
    moduleSwapDone: 'Swapped in {n} pages: changed in the Studio, not saved.',
    moduleSwapFailed: 'Not swapped: {list}',
    moduleSwapClose: 'Close',
    customize: 'Customize',
    customizeHint: 'Copy this molecule into the project to change it',
    customizeTitle: 'Customize {name}',
    customizeProject: 'For the whole project',
    customizeProjectDesc: 'Copies it into the project with the same tag. The {n} pages that use it switch to the copy.',
    customizePage: 'Only this page',
    customizePageDesc: 'A new molecule based on this one, with another name. Only this element changes.',
    customizeSoon: 'coming soon',
    customizeContinue: 'Continue',
    cancel: 'Cancel',
    back: 'Back',
    customizeConfirmIntro: 'These {n} pages will use the project copy:',
    customizeConfirmNone: 'No page imports this molecule directly. The copy is created, and the pages that import it later will use it.',
    customizeAllTogether: 'All together: a molecule with the same tag can have only one version in the app.',
    customizeCopy: 'Copy into the project',
    customizeRunCopy: 'Copying into the project…',
    customizeRunActivate: 'Updating the screen…',
    customizeRunPages: 'Updating the pages ({i} of {n})…',
    customizeDone: 'Copy created. {n} pages now use the project version: changed in the Studio, not saved.',
    customizeReload: 'Reload the page to see the copy on screen.',
    customizeFailedPages: 'Not updated: {list}',
    customizeFailed: 'Could not customize: {reason}',
    customizeNoCopy: 'the copy did not show up in the project.',
    close: 'Close',
    staleTitle: 'This page uses the library version of {name}. The project has its own version.',
    staleUse: 'Use the project version',
    staleBusy: 'Updating…',
    followTask: 'Follow task',
    createButton: 'New molecule in this group',
    createTitle: 'Describe the new molecule',
    createPlaceholder: 'e.g. a KPI card with the value, the variation against last month and a small chart',
    createHint: 'Created in this project, in this group. Before generating, the AI asks you to confirm the name, the requirements and the layout in the task card.',
    createSubmit: 'Create',
    createRunning: 'Preparing the new molecule…',
    createWaiting: 'The AI is waiting for your confirmation in the task card (name, requirements and layout). When it finishes, the molecule shows up in this list.',
    createTimeout: 'The new molecule has not shown up yet. Check the task card; when it finishes, select the element again to see it in the list.',
    createOpenTask: 'Open the task card',
    createStopWatching: 'Stop following',
    createFailed: 'The molecule was not created: {reason}',
    createDone: '{name} created in the project.',
    createUse: 'Use on this element',
    customizeNameLabel: 'Name of the new molecule',
    customizeNameHint: 'A new molecule based on {name}. Only this page switches to it; the other pages keep the library one.',
    customizeCreateHere: 'Create and use here',
    customizeRunApply: 'Applying on this page…',
    customizePageDone: '{name} created and applied on this page.',
    customizeName_empty: 'Type a name.',
    customizeName_format: 'Use ml- followed by lowercase words joined by hyphens.',
    customizeName_same: 'That is the original name: to keep it, choose "For the whole project".',
    customizeName_exists: 'This name already exists in the project. Choose another.',
    improve: 'Change with AI',
    improveTitle: 'What to change in {name}?',
    improvePlaceholder: 'e.g. striped rows and a header that stays on top while scrolling',
    improveScope: 'Applies to every page of the project that uses this molecule. Style, fixes and texts; new properties, slots or events are not supported yet.',
    improveSubmit: 'Change',
    improveRunning: 'Changing {name}… the AI takes a few minutes.',
    improveRefused: 'The AI did not change the molecule.',
    improveWaiting: 'This request changes the molecule contract. The AI is waiting for a confirmation in the task card.',
    improveFailed: 'The change did not finish: {reason}',
    improveDone: 'Changed. The screen already shows the new version.',
    improveDoneReload: 'Changed. Reload the page to see the new version.',
    improveSummary: 'What the AI did',
    improveAgain: 'Ask for another change',
    revert: 'Back to the library',
    revertHint: 'Delete this copy and go back to the {origin} version',
    revertUnavailable: 'The original molecule ({origin}) is not available in this project',
    revertTitle: 'Back to the library: {name}',
    revertLoading: 'Looking for the pages that use the copy…',
    revertConfirmIntro: 'These {n} pages go back to the {origin} version:',
    revertConfirmNone: 'No page imports the copy. It is deleted, and the pages use the {origin} version.',
    revertWarning: 'The changes made to this molecule are lost: the files of the copy are deleted.',
    revertConfirm: 'Delete the copy and go back',
    revertRunDelete: 'Deleting the copy…',
    revertDone: 'Back to the {origin} version. {n} pages updated: changed in the Studio, not saved.',
    revertReload: 'Reload the page to see the library version on screen.',
    revertPublished: 'The copy had been published: publish the project to remove it from the server.',
    revertNotDeleted: 'Not deleted: {list}',
    revertKept: 'The copy was kept: some pages still import it, and deleting it would break them. Try again once they can be edited.',
};
type MessageType = typeof message_en;
const messages: Record<string, MessageType> = {
    en: message_en,
    pt: {
        title: 'Moléculas',
        desc: 'Alterne entre variantes de molécula para o widget selecionado.',
        noMolecule: 'Selecione um web component no preview para habilitar as variantes.',
        applyToAll: 'Aplicar a todas as ocorrências',
        previewing: 'pré-visualizando',
        previewUnavailable: 'pré-visualização indisponível',
        fromProject: 'do projeto',
        fromProjectTitle: 'Esta molécula é do projeto; as outras vêm da biblioteca.',
        catalog: 'Ver catálogo',
        moduleSwapTitle: 'Também nas outras páginas do módulo',
        moduleSwapDesc: 'Estas páginas ainda usam {from}. Trocar por {to} nelas também (todas as ocorrências)?',
        moduleSwapApply: 'Trocar em {n} páginas',
        moduleSwapBusy: 'Trocando…',
        moduleSwapDismiss: 'Agora não',
        moduleSwapDone: 'Trocada em {n} páginas: alteradas no Studio, não salvas.',
        moduleSwapFailed: 'Não trocadas: {list}',
        moduleSwapClose: 'Fechar',
        customize: 'Personalizar',
        customizeHint: 'Copiar esta molécula para o projeto, para poder alterá-la',
        customizeTitle: 'Personalizar {name}',
        customizeProject: 'Para o projeto inteiro',
        customizeProjectDesc: 'Copia para o projeto com a mesma tag. As {n} páginas que a usam passam a usar a cópia.',
        customizePage: 'Só nesta página',
        customizePageDesc: 'Uma molécula nova a partir desta, com outro nome. Só este elemento troca.',
        customizeSoon: 'em breve',
        customizeContinue: 'Continuar',
        cancel: 'Cancelar',
        back: 'Voltar',
        customizeConfirmIntro: 'Estas {n} páginas vão usar a cópia do projeto:',
        customizeConfirmNone: 'Nenhuma página importa esta molécula diretamente. A cópia é criada, e as páginas que a importarem depois vão usá-la.',
        customizeAllTogether: 'Todas juntas: uma molécula com a mesma tag só pode ter uma versão no app.',
        customizeCopy: 'Copiar para o projeto',
        customizeRunCopy: 'Copiando para o projeto…',
        customizeRunActivate: 'Atualizando a tela…',
        customizeRunPages: 'Atualizando as páginas ({i} de {n})…',
        customizeDone: 'Cópia criada. {n} páginas agora usam a versão do projeto: alteradas no Studio, não salvas.',
        customizeReload: 'Recarregue a página para ver a cópia na tela.',
        customizeFailedPages: 'Não atualizadas: {list}',
        customizeFailed: 'Não foi possível personalizar: {reason}',
        customizeNoCopy: 'a cópia não apareceu no projeto.',
        close: 'Fechar',
        staleTitle: 'Esta página usa a versão da biblioteca de {name}. O projeto tem uma versão própria.',
        staleUse: 'Usar a versão do projeto',
        staleBusy: 'Atualizando…',
        followTask: 'Acompanhar task',
        createButton: 'Nova molécula neste grupo',
        createTitle: 'Descreva a nova molécula',
        createPlaceholder: 'ex.: card de indicador com o valor, a variação em relação ao mês anterior e um gráfico pequeno',
        createHint: 'Criada neste projeto, neste grupo. Antes de gerar, a IA pede que você confirme o nome, os requisitos e o layout no card da tarefa.',
        createSubmit: 'Criar',
        createRunning: 'Preparando a nova molécula…',
        createWaiting: 'A IA está esperando sua confirmação no card da tarefa (nome, requisitos e layout). Quando terminar, a molécula aparece nesta lista.',
        createTimeout: 'A nova molécula ainda não apareceu. Confira o card da tarefa; quando terminar, selecione o elemento de novo para vê-la na lista.',
        createOpenTask: 'Abrir o card da tarefa',
        createStopWatching: 'Parar de acompanhar',
        createFailed: 'A molécula não foi criada: {reason}',
        createDone: '{name} criada no projeto.',
        createUse: 'Usar neste elemento',
        customizeNameLabel: 'Nome da nova molécula',
        customizeNameHint: 'Uma molécula nova a partir de {name}. Só esta página passa a usá-la; as outras continuam com a da biblioteca.',
        customizeCreateHere: 'Criar e usar aqui',
        customizeRunApply: 'Aplicando nesta página…',
        customizePageDone: '{name} criada e aplicada nesta página.',
        customizeName_empty: 'Digite um nome.',
        customizeName_format: 'Use ml- seguido de palavras minúsculas separadas por hífen.',
        customizeName_same: 'Esse é o nome original: para mantê-lo, escolha "Para o projeto inteiro".',
        customizeName_exists: 'Esse nome já existe no projeto. Escolha outro.',
        improve: 'Alterar com IA',
        improveTitle: 'O que mudar em {name}?',
        improvePlaceholder: 'ex.: linhas zebradas e cabeçalho fixo ao rolar',
        improveScope: 'Vale para todas as páginas do projeto que usam esta molécula. Estilo, consertos e textos; propriedades, slots ou eventos novos ainda não.',
        improveSubmit: 'Alterar',
        improveRunning: 'Alterando {name}… a IA leva alguns minutos.',
        improveRefused: 'A IA não alterou a molécula.',
        improveWaiting: 'Este pedido muda o contrato da molécula. A IA está esperando uma confirmação no card da tarefa.',
        improveFailed: 'A alteração não terminou: {reason}',
        improveDone: 'Alterada. A tela já mostra a nova versão.',
        improveDoneReload: 'Alterada. Recarregue a página para ver a nova versão.',
        improveSummary: 'O que a IA fez',
        improveAgain: 'Pedir outra mudança',
        revert: 'Voltar para a biblioteca',
        revertHint: 'Apaga esta cópia e volta para a versão do {origin}',
        revertUnavailable: 'A molécula original ({origin}) não está disponível neste projeto',
        revertTitle: 'Voltar para a biblioteca: {name}',
        revertLoading: 'Procurando as páginas que usam a cópia…',
        revertConfirmIntro: 'Estas {n} páginas voltam para a versão do {origin}:',
        revertConfirmNone: 'Nenhuma página importa a cópia. Ela é apagada, e as páginas usam a versão do {origin}.',
        revertWarning: 'As alterações feitas nesta molécula serão perdidas: os arquivos da cópia são apagados.',
        revertConfirm: 'Apagar a cópia e voltar',
        revertRunDelete: 'Apagando a cópia…',
        revertDone: 'Voltou para a versão do {origin}. {n} páginas atualizadas: alterado no Studio, não salvo.',
        revertReload: 'Recarregue a página para ver a versão da biblioteca na tela.',
        revertPublished: 'A cópia já estava publicada: publique o projeto para removê-la do servidor.',
        revertNotDeleted: 'Não apagado: {list}',
        revertKept: 'A cópia foi mantida: algumas páginas ainda a importam, e apagá-la as quebraria. Tente de novo quando elas puderem ser editadas.',
    },
    es: {
        title: 'Moléculas',
        desc: 'Cambia entre variantes de molécula para el widget seleccionado.',
        noMolecule: 'Seleccione un componente web en el preview para habilitar las variantes.',
        applyToAll: 'Aplicar a todas las ocurrencias',
        previewing: 'previsualizando',
        previewUnavailable: 'vista previa no disponible',
        fromProject: 'del proyecto',
        fromProjectTitle: 'Esta molécula es del proyecto; las otras vienen de la biblioteca.',
        catalog: 'Ver catálogo',
        moduleSwapTitle: 'También en otras páginas del módulo',
        moduleSwapDesc: 'Estas páginas aún usan {from}. ¿Cambiarlo por {to} en ellas también (todas las ocurrencias)?',
        moduleSwapApply: 'Cambiar en {n} páginas',
        moduleSwapBusy: 'Cambiando…',
        moduleSwapDismiss: 'Ahora no',
        moduleSwapDone: 'Cambiada en {n} páginas: modificadas en el Studio, sin guardar.',
        moduleSwapFailed: 'No cambiadas: {list}',
        moduleSwapClose: 'Cerrar',
        customize: 'Personalizar',
        customizeHint: 'Copiar esta molécula al proyecto para poder cambiarla',
        customizeTitle: 'Personalizar {name}',
        customizeProject: 'Para todo el proyecto',
        customizeProjectDesc: 'La copia al proyecto con la misma etiqueta. Las {n} páginas que la usan pasan a usar la copia.',
        customizePage: 'Solo esta página',
        customizePageDesc: 'Una molécula nueva a partir de esta, con otro nombre. Solo cambia este elemento.',
        customizeSoon: 'próximamente',
        customizeContinue: 'Continuar',
        cancel: 'Cancelar',
        back: 'Volver',
        customizeConfirmIntro: 'Estas {n} páginas usarán la copia del proyecto:',
        customizeConfirmNone: 'Ninguna página importa esta molécula directamente. Se crea la copia, y las páginas que la importen después la usarán.',
        customizeAllTogether: 'Todas juntas: una molécula con la misma etiqueta solo puede tener una versión en la app.',
        customizeCopy: 'Copiar al proyecto',
        customizeRunCopy: 'Copiando al proyecto…',
        customizeRunActivate: 'Actualizando la pantalla…',
        customizeRunPages: 'Actualizando las páginas ({i} de {n})…',
        customizeDone: 'Copia creada. {n} páginas usan ahora la versión del proyecto: modificadas en el Studio, sin guardar.',
        customizeReload: 'Recargue la página para ver la copia en pantalla.',
        customizeFailedPages: 'No actualizadas: {list}',
        customizeFailed: 'No se pudo personalizar: {reason}',
        customizeNoCopy: 'la copia no apareció en el proyecto.',
        close: 'Cerrar',
        staleTitle: 'Esta página usa la versión de la biblioteca de {name}. El proyecto tiene su propia versión.',
        staleUse: 'Usar la versión del proyecto',
        staleBusy: 'Actualizando…',
        followTask: 'Seguir tarea',
        createButton: 'Nueva molécula en este grupo',
        createTitle: 'Describa la nueva molécula',
        createPlaceholder: 'ej.: tarjeta de indicador con el valor, la variación respecto al mes anterior y un gráfico pequeño',
        createHint: 'Se crea en este proyecto, en este grupo. Antes de generar, la IA le pide confirmar el nombre, los requisitos y el diseño en la tarjeta de la tarea.',
        createSubmit: 'Crear',
        createRunning: 'Preparando la nueva molécula…',
        createWaiting: 'La IA espera su confirmación en la tarjeta de la tarea (nombre, requisitos y diseño). Cuando termine, la molécula aparece en esta lista.',
        createTimeout: 'La nueva molécula aún no apareció. Revise la tarjeta de la tarea; cuando termine, seleccione el elemento de nuevo para verla en la lista.',
        createOpenTask: 'Abrir la tarjeta de la tarea',
        createStopWatching: 'Dejar de seguir',
        createFailed: 'La molécula no se creó: {reason}',
        createDone: '{name} creada en el proyecto.',
        createUse: 'Usar en este elemento',
        customizeNameLabel: 'Nombre de la nueva molécula',
        customizeNameHint: 'Una molécula nueva a partir de {name}. Solo esta página pasa a usarla; las otras siguen con la de la biblioteca.',
        customizeCreateHere: 'Crear y usar aquí',
        customizeRunApply: 'Aplicando en esta página…',
        customizePageDone: '{name} creada y aplicada en esta página.',
        customizeName_empty: 'Escriba un nombre.',
        customizeName_format: 'Use ml- seguido de palabras en minúsculas separadas por guiones.',
        customizeName_same: 'Ese es el nombre original: para mantenerlo, elija "Para todo el proyecto".',
        customizeName_exists: 'Ese nombre ya existe en el proyecto. Elija otro.',
        improve: 'Cambiar con IA',
        improveTitle: '¿Qué cambiar en {name}?',
        improvePlaceholder: 'ej.: filas alternadas y encabezado fijo al desplazar',
        improveScope: 'Vale para todas las páginas del proyecto que usan esta molécula. Estilo, correcciones y textos; propiedades, slots o eventos nuevos todavía no.',
        improveSubmit: 'Cambiar',
        improveRunning: 'Cambiando {name}… la IA tarda unos minutos.',
        improveRefused: 'La IA no cambió la molécula.',
        improveWaiting: 'Este pedido cambia el contrato de la molécula. La IA espera una confirmación en la tarjeta de la tarea.',
        improveFailed: 'El cambio no terminó: {reason}',
        improveDone: 'Cambiada. La pantalla ya muestra la nueva versión.',
        improveDoneReload: 'Cambiada. Recargue la página para ver la nueva versión.',
        improveSummary: 'Lo que hizo la IA',
        improveAgain: 'Pedir otro cambio',
        revert: 'Volver a la biblioteca',
        revertHint: 'Borra esta copia y vuelve a la versión de {origin}',
        revertUnavailable: 'La molécula original ({origin}) no está disponible en este proyecto',
        revertTitle: 'Volver a la biblioteca: {name}',
        revertLoading: 'Buscando las páginas que usan la copia…',
        revertConfirmIntro: 'Estas {n} páginas vuelven a la versión de {origin}:',
        revertConfirmNone: 'Ninguna página importa la copia. Se borra, y las páginas usan la versión de {origin}.',
        revertWarning: 'Los cambios hechos en esta molécula se pierden: los archivos de la copia se borran.',
        revertConfirm: 'Borrar la copia y volver',
        revertRunDelete: 'Borrando la copia…',
        revertDone: 'Volvió a la versión de {origin}. {n} páginas actualizadas: cambiado en el Studio, no guardado.',
        revertReload: 'Recargue la página para ver la versión de la biblioteca en pantalla.',
        revertPublished: 'La copia ya estaba publicada: publique el proyecto para quitarla del servidor.',
        revertNotDeleted: 'No borrado: {list}',
        revertKept: 'La copia se mantuvo: algunas páginas todavía la importan, y borrarla las rompería. Inténtelo de nuevo cuando se puedan editar.',
    },
};

/// **collab_i18n_end**

/** After a swap on the page on screen: the other pages of the module still using the old tag (serviceGenome). */
export interface IModuleSwap {
    from: string;
    to: string;
    project: number;
    /** The folder of the page on screen: the other pages are its siblings (same device, same UX). */
    folder: string;
    pages: Array<{ name: string; shortName: string; picked: boolean }>;
    busy: boolean;
    done: { done: string[]; failed: Array<{ name: string; reason: string }> } | null;
}

/**
 * "Personalizar" for the applied library variant: copy it into the project and make every page use the
 * copy (serviceGenome). One tag has one definition per window, so the pages are listed to confirm,
 * not to pick.
 */
export interface ICustomize {
    /** The molecule being copied (its file name); after "só nesta página", the new molecule's. */
    name: string;
    step: 'choose' | 'confirm' | 'name' | 'running' | 'done' | 'failed';
    /** "Para o projeto inteiro" (same tag) or "Só nesta página" (a copy with a new name). */
    mode: 'project' | 'page';
    /** The new name typed for "só nesta página", and why it cannot be used (null = it can). */
    newName?: string;
    nameProblem?: 'empty' | 'format' | 'same' | 'exists' | null;
    /** The project files that import the library version, by module. */
    pages: Array<{ module: string; files: string[] }>;
    total: number;
    /** The page scan is still running. */
    loadingPages?: boolean;
    phase?: 'copy' | 'activate' | 'pages' | 'apply';
    /** 1-based page being rewritten, while `phase === 'pages'`. */
    index?: number;
    /** `liveMessage`: why the live update did not rebuild the page on screen (`reload` is then true). */
    done?: { pages: number; failed: Array<{ name: string; reason: string }>; reload: boolean; liveMessage?: string };
    errorCode?: 'noCopy' | 'agent';
    error?: string;
}

/**
 * "Alterar com IA" for the applied project variant (serviceGenome → agentImproveMolecule2). `refused`
 * is the agent's route D (its rationale is the answer); `waiting` is a run that stopped for a person
 * (the definition changes: the confirmation is in the task card).
 */
export interface IImprove {
    name: string;
    step: 'ask' | 'running' | 'done' | 'refused' | 'waiting' | 'failed';
    request: string;
    rationale?: string;
    /** The agent's last completed trace (its summary). */
    summary?: string;
    /** A step failed although the files changed. */
    warning?: string;
    reload?: boolean;
    liveMessage?: string;
    error?: string;
}

/**
 * "Nova molécula" in the selected element's group (serviceGenome → agentNewMolecule2 with the group
 * fixed). `waiting` = the agent stopped at its checkpoint, answered in the task card; the service watches
 * the project until the molecule lands (`done`), or gives up (`timeout`).
 */
export interface ICreate {
    /** The group, lowercase, as the panel has it. */
    group: string;
    step: 'ask' | 'running' | 'waiting' | 'timeout' | 'done' | 'failed';
    request: string;
    /** The new molecule (its file name), once it exists. */
    name?: string;
    error?: string;
}

/** The page on screen imports the library version of a molecule the project has its own copy of. */
export interface IStaleImport {
    name: string;
    busy: boolean;
    error?: string;
}

/** The applied project variant is a copy of another molecule (its `copiedFrom` line), so it can go back. */
export interface IRevertFrom {
    /** The copy (its file name). */
    name: string;
    /** The project the copy came from. */
    project: number;
    /** False when the origin is no longer in the stor: the button shows, disabled, with the reason. */
    available: boolean;
}

/**
 * "Voltar para a biblioteca" of the applied project copy (serviceGenome). `failed` with `failed` pages
 * = some files could not be rewritten, so the copy was kept; `done.notDeleted` = files of the copy the
 * stor refused to delete.
 */
export interface IRevert {
    name: string;
    /** The project the copy came from, for the texts. */
    origin: string;
    step: 'confirm' | 'running' | 'done' | 'failed';
    pages: Array<{ module: string; files: string[] }>;
    total: number;
    /** The page scan is still running. */
    loadingPages?: boolean;
    phase?: 'pages' | 'activate' | 'delete';
    /** 1-based page being rewritten, while `phase === 'pages'`. */
    index?: number;
    /** `published`: the copy had been published, so it leaves the server only on the next publish. */
    done?: { pages: number; reload: boolean; liveMessage?: string; published: boolean; notDeleted?: string[] };
    failed?: Array<{ name: string; reason: string }>;
}

/** Delay before a hovered/focused variant is previewed on the page. */
const PREVIEW_DELAY_MS = 150;
/** Delay before leaving the list puts the page back (short: moving between items cancels it). */
const PREVIEW_CLEAR_MS = 80;

// ─── Types ───────────────────────────────────────────────────────────

interface IMoleculeFile {
    shortName: string;
    folder: string;
    extension: string;
    [key: string]: any;
}

// ─── Component ───────────────────────────────────────────────────────

@customElement('aura--plugins--select-molecule-102020')
export class PluginSelectMolecule extends StateLitElement {

    @property({ attribute: false }) group: string = '';
    @property({ attribute: false }) description: string = '';
    @property({ attribute: false }) files: IMoleculeFile[] = [];
    /** Where each of `files` lives, index for index: the project being edited or a library. */
    @property({ attribute: false }) origins: Array<'project' | 'library'> = [];
    @property({ attribute: false }) value: number | null = null;
    @property({ attribute: false }) replaceMode: 'selected' | 'all' = 'selected';
    @property({ attribute: false }) error: string = '';
    /** The variant shown on screen without being applied (hover/focus), as the service confirmed it. */
    @property({ attribute: false }) previewValue: number | null = null;
    /** The variant whose on-screen preview could not be shown. */
    @property({ attribute: false }) previewUnavailable: number | null = null;
    /** The group has an index page, so "Ver catálogo" can open it. */
    @property({ attribute: false }) catalogAvailable: boolean = false;
    /** The offer to swap in the other pages of the module, after a swap (null = none). */
    @property({ attribute: false }) moduleSwap: IModuleSwap | null = null;
    /** "Personalizar" in progress for the applied library variant (null = only the button). */
    @property({ attribute: false }) customize: ICustomize | null = null;
    /** The page on screen still imports the library version of a molecule the project has a copy of. */
    @property({ attribute: false }) staleImport: IStaleImport | null = null;
    /** "Alterar com IA" for the applied project variant (null = only the button). */
    @property({ attribute: false }) improve: IImprove | null = null;
    /** "Voltar para a biblioteca" in progress for the applied project copy (null = only the button). */
    @property({ attribute: false }) revert: IRevert | null = null;
    /** Where the applied project variant was copied from (null = not a copy: no button). */
    @property({ attribute: false }) revertFrom: IRevertFrom | null = null;
    /** "Nova molécula" in this group (null = only the button). */
    @property({ attribute: false }) create: ICreate | null = null;
    /** Which flow the panel's last agent task belongs to, once the agent created it (null = none yet). */
    @property({ attribute: false }) taskFor: 'customize' | 'improve' | 'create' | null = null;
    /** What the user is typing for "Nova molécula", kept across re-renders. */
    private _createDraft = '';
    /** What the user is typing for "Alterar com IA", kept across re-renders. */
    private _improveDraft = '';

    /** Waits a moment before asking for a preview, so sweeping the list does not mount every variant. */
    private _previewTimer: ReturnType<typeof setTimeout> | null = null;
    /** The last value asked for, so the same request is not sent twice in a row. */
    private _previewAsked: number | null = null;

    /** The variant shown first: the one applied to the element when it was selected on the page. */
    private _pinnedValue: number | null = null;
    /** The panel itself asked for the next value (a click or Enter on a variant). */
    private _selfSelect = false;

    /**
     * The values in display order: the pinned variant first, the others as the group lists them.
     * Re-pinned when an element is selected on the page, not when a variant is chosen here: the
     * chosen card would jump from under the pointer, and the card that takes its place would be
     * previewed.
     */
    private _variantOrder(): number[] {
        const values = this.files.map((_, i) => i + 1);
        const pinned = this._pinnedValue;
        if (!pinned || pinned > values.length) return values;
        return [pinned, ...values.filter((v) => v !== pinned)];
    }

    willUpdate(changed: Map<PropertyKey, unknown>) {
        if (changed.has('group') || changed.has('value')) {
            if (changed.has('group') || !this._selfSelect) this._pinnedValue = this.value;
            if (changed.has('value')) this._selfSelect = false;
        }
        // The service cleared the preview on its own (new selection, real swap, mode toggle): the next
        // hover on the same variant has to be sent again.
        if ((changed.has('previewValue') || changed.has('previewUnavailable'))
            && this.previewValue === null && this.previewUnavailable === null) {
            this._previewAsked = null;
        }
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        // Leaving the panel (another knob, another service) must not leave a preview on the page.
        this._schedulePreview(null, true);
    }

    private get msg(): MessageType {
        return messages[this.getMessageKey(messages)];
    }

    createRenderRoot() { return this; }

    render() {
        if (!this.group || this.files.length === 0) return this._renderNoMolecule();
        return this._renderMolecules();
    }

    // ─── Scenario renders ─────────────────────────────────────────────

    private _renderNoMolecule() {
        return html`
            <div class="flex flex-col gap-3">
                ${this._renderHeader(1, 1)}
                <div data-tour="mol-empty" class="rounded-lg border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-900/10 px-3 py-2.5">
                    <span class="text-sm text-amber-600 dark:text-amber-400">${this.msg.noMolecule}</span>
                </div>
            </div>
        `;
    }

    private _renderMolecules() {
        const max = this.files.length;
        const currentName = this.value ? (this.files[this.value - 1]?.shortName ?? '') : '';
        return html`
            <div class="flex flex-col gap-3">
                ${this._renderHeader(this.value ?? 1, max, currentName)}

                ${this._renderGroupCard()}

                ${this._renderReplaceModeToggle()}

                ${this.error ? html`
                    <div class="rounded-lg border border-rose-200 dark:border-rose-800/40 bg-rose-50 dark:bg-rose-900/10 px-3 py-2">
                        <span class="text-xs text-rose-600 dark:text-rose-400">${this.error}</span>
                    </div>
                ` : nothing}

                ${this._renderStaleImport()}

                ${this._renderModuleSwap()}

                <div
                    class="flex flex-col gap-1"
                    data-tour="mol-variants"
                    @mouseleave=${() => this._schedulePreview(null)}
                    @focusout=${(e: FocusEvent) => this._onListFocusOut(e)}
                >
                    ${this._variantOrder().map((value) => this._renderVariantCard(this.files[value - 1], value))}
                </div>

                ${this._renderCreate()}
            </div>
        `;
    }

    // ─── Sub-renders ─────────────────────────────────────────────────

    /**
     * The group card: its translated title and summary from `groupLabels`. The `description` the
     * service sends is the agents' contract (English, technical), so it only shows for a group that
     * has no label yet — the card is never left empty.
     */
    private _renderGroupCard() {
        const label = getGroupLabel(this.group, this.getMessageKey(groupLabels));
        if (label) {
            return html`
                <div data-tour="mol-group" class="rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 px-3 py-2.5">
                    <div class="flex items-baseline gap-2 mb-1">
                        <span class="text-sm font-semibold text-gray-700 dark:text-gray-200">${label.title}</span>
                        <span class="ml-auto font-mono text-[10px] text-gray-400 dark:text-gray-600 truncate">${this.group}</span>
                    </div>
                    <span class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">${label.summary}</span>
                    ${this._renderCatalogButton()}
                </div>
            `;
        }
        if (!this.description) return nothing;
        return html`
            <div data-tour="mol-group" class="rounded-lg border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 px-3 py-2.5">
                <div class="flex items-center gap-2 mb-1">
                    <span class="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">${this.group}</span>
                </div>
                <span class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">${this.description}</span>
                ${this._renderCatalogButton()}
            </div>
        `;
    }

    /** "Ver catálogo": only when the group has an index page to open. */
    private _renderCatalogButton() {
        if (!this.catalogAvailable) return nothing;
        return html`
            <div class="mt-2">
                <button
                    type="button"
                    class="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border
                        border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300
                        hover:bg-gray-100 dark:hover:bg-gray-800"
                    @click=${() => this.dispatchEvent(new CustomEvent('molecule-catalog', { bubbles: true, composed: true }))}
                >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
                        <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
                    </svg>
                    ${this.msg.catalog}
                </button>
            </div>
        `;
    }

    /** Positions 1..N, the same `shortName` the header shows for the current file. */
    private _moleculeOptions() {
        return this.files.map((file, index) => ({ value: index + 1, label: file.shortName }));
    }

    private _renderHeader(value: number, max: number, itemName: string = '') {
        return html`
            <div class="flex items-start gap-1.5">
                <aura--plugins--nav-header-102020
                    class="flex-1 min-w-0"
                    data-tour="mol-nav"
                    .fixedLabel=${this.msg.title}
                    .itemName=${itemName}
                    .desc=${this.msg.desc}
                    .value=${value}
                    .min=${1}
                    .max=${max}
                    .options=${this._moleculeOptions()}
                    @nav-change=${(e: CustomEvent) => this._dispatchSelect(e.detail.value)}
                ></aura--plugins--nav-header-102020>
                <collab-tour-help-102027 .tour=${MOLECULES_TOUR}></collab-tour-help-102027>
            </div>
        `;
    }

    // Offered the first time a molecule's variants are on screen (with nothing selected there is little to show).
    private _tourOffered = false;

    updated(changed: Map<string, unknown>) {
        super.updated(changed);
        if (this._tourOffered || !this.group || !this.files.length) return;
        this._tourOffered = true;
        setTimeout(() => offerTour(MOLECULES_TOUR, { busy: !!this.moduleSwap?.busy }), 800);
    }

    private _renderReplaceModeToggle() {
        const isAll = this.replaceMode === 'all';
        return html`
            <div class="flex items-center justify-between gap-2 px-0.5" data-tour="mol-all">
                <span class="text-xs text-gray-500 dark:text-gray-400">${this.msg.applyToAll}</span>
                <button
                    role="switch"
                    aria-checked=${isAll}
                    class="
                        relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full
                        border-2 border-transparent transition-colors duration-200
                        ${isAll ? 'bg-indigo-500 dark:bg-indigo-600' : 'bg-gray-200 dark:bg-gray-700'}
                    "
                    @click=${() => this._dispatchReplaceMode(isAll ? 'selected' : 'all')}
                >
                    <span class="
                        pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow
                        transform transition duration-200
                        ${isAll ? 'translate-x-4' : 'translate-x-0'}
                    "></span>
                </button>
            </div>
        `;
    }

    /** The other pages of the module that still use the old molecule: ticked by default, swapped only on the button. */
    private _renderModuleSwap() {
        const swap = this.moduleSwap;
        if (!swap) return nothing;
        const send = (detail: Record<string, unknown>) => this.dispatchEvent(new CustomEvent('molecule-module-swap', { detail, bubbles: true, composed: true }));
        const picked = swap.pages.filter(p => p.picked).length;
        return html`
            <div data-tour="mol-module-swap" class="rounded-lg border border-indigo-200 dark:border-indigo-800/40 bg-indigo-50 dark:bg-indigo-900/10 px-3 py-2.5 flex flex-col gap-2">
                <span class="text-xs font-semibold text-indigo-700 dark:text-indigo-300">${this.msg.moduleSwapTitle}</span>
                ${swap.done ? html`
                    ${swap.done.done.length ? html`<span class="text-xs text-emerald-700 dark:text-emerald-300">${this.msg.moduleSwapDone.replace('{n}', String(swap.done.done.length))}</span>` : nothing}
                    ${swap.done.failed.length ? html`<span class="text-xs text-rose-600 dark:text-rose-400 whitespace-pre-wrap wrap-break-word">${this.msg.moduleSwapFailed.replace('{list}', swap.done.failed.map(f => `${f.name} (${f.reason})`).join('; '))}</span>` : nothing}
                    <button type="button" class="self-start text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer" @click=${() => send({ action: 'dismiss' })}>${this.msg.moduleSwapClose}</button>
                ` : html`
                    <span class="text-[11px] text-gray-600 dark:text-gray-300">${this.msg.moduleSwapDesc.replace('{from}', swap.from).replace('{to}', swap.to)}</span>
                    <div class="flex flex-col gap-0.5">
                        ${swap.pages.map(p => html`
                            <label class="flex items-center gap-1.5 text-[11px] text-gray-700 dark:text-gray-200 cursor-pointer">
                                <input type="checkbox" class="cursor-pointer disabled:cursor-not-allowed" .checked=${p.picked} ?disabled=${swap.busy}
                                    @change=${() => send({ action: 'toggle', name: p.name })}>
                                ${p.name}
                            </label>`)}
                    </div>
                    <div class="flex items-center gap-2">
                        <button type="button"
                            class="text-xs px-2.5 py-1 rounded-md bg-indigo-500 dark:bg-indigo-600 text-white hover:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            ?disabled=${swap.busy || !picked}
                            @click=${() => send({ action: 'apply' })}>${swap.busy ? this.msg.moduleSwapBusy : this.msg.moduleSwapApply.replace('{n}', String(picked))}</button>
                        <button type="button" class="text-xs text-gray-500 dark:text-gray-400 hover:underline cursor-pointer disabled:opacity-50" ?disabled=${swap.busy}
                            @click=${() => send({ action: 'dismiss' })}>${this.msg.moduleSwapDismiss}</button>
                    </div>
                `}
            </div>
        `;
    }

    private _renderVariantCard(file: IMoleculeFile, selectValue: number) {
        const isSelected = this.value === selectValue;
        const isPreviewing = !isSelected && this.previewValue === selectValue;
        const isUnavailable = !isSelected && this.previewUnavailable === selectValue;
        const isFromProject = this.origins[selectValue - 1] === 'project';
        return html`
            <div class="flex flex-col gap-1">
            <div
                role="button"
                tabindex="0"
                data-variant=${selectValue}
                class="
                    flex items-center gap-2.5 px-3 py-2 rounded-lg border cursor-pointer transition-all
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400
                    ${isSelected
                        ? 'border-indigo-400 dark:border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                        : isPreviewing
                            ? 'border-dashed border-indigo-300 dark:border-indigo-700 bg-gray-50 dark:bg-gray-900/50'
                            : 'border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 hover:border-gray-300 dark:hover:border-gray-700'}
                "
                @click=${() => this._dispatchSelect(selectValue)}
                @keydown=${(e: KeyboardEvent) => this._onVariantKey(e, selectValue)}
                @mouseenter=${() => this._schedulePreview(selectValue)}
                @focus=${() => this._schedulePreview(selectValue)}
            >
                <div class="
                    shrink-0 w-7 h-7 rounded flex items-center justify-center
                    ${isSelected ? 'bg-indigo-100 dark:bg-indigo-900/40' : 'bg-gray-200 dark:bg-gray-700'}
                ">
                    ${this._svgMolecule(isSelected)}
                </div>
                <span class="flex-1 min-w-0 flex flex-col">
                    <span class="text-sm truncate
                        ${isSelected ? 'font-semibold text-indigo-600 dark:text-indigo-400' : 'font-medium text-gray-700 dark:text-gray-300'}
                    ">${file.shortName}</span>
                    ${isUnavailable ? html`<span class="text-[11px] text-amber-600 dark:text-amber-400">${this.msg.previewUnavailable}</span>` : nothing}
                </span>
                ${isFromProject ? html`<span
                    class="shrink-0 text-[10px] px-1.5 py-px rounded-full border border-teal-200 dark:border-teal-800/60 bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300"
                    title=${this.msg.fromProjectTitle}
                >${this.msg.fromProject}</span>` : nothing}
                ${isSelected ? html`<div class="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400 shrink-0"></div>` : nothing}
                ${isPreviewing ? html`<span class="text-[10px] text-indigo-500 dark:text-indigo-400 shrink-0">${this.msg.previewing}</span>` : nothing}
            </div>
            ${isSelected && this.revert?.name === file.shortName ? this._renderRevert()
                : isSelected && (!isFromProject || this.customize?.name === file.shortName) ? this._renderCustomize(file)
                : isSelected && isFromProject ? this._renderImprove(file) : nothing}
            </div>
        `;
    }

    // ─── Personalizar (copy the library molecule into the project) ────

    private _sendCustomize(detail: Record<string, unknown>) {
        this.dispatchEvent(new CustomEvent('molecule-customize', { detail, bubbles: true, composed: true }));
    }

    /**
     * Under the applied variant, when it comes from the library: the "Personalizar" button, then the
     * steps of the run as the service reports them (`customize`). Only "the whole project" is offered
     * for now; "only this page" shows, disabled, so the choice is visible from the start.
     */
    private _renderCustomize(file: IMoleculeFile) {
        const c = this.customize;
        const follow = c && (c.step === 'running' || c.step === 'done' || c.step === 'failed') ? this._renderFollowTask('customize') : nothing;
        const box = (body: unknown) => html`
            <div class="ml-2 pl-3 border-l-2 border-indigo-200 dark:border-indigo-800/60 py-1.5 flex flex-col gap-2"
                @click=${(e: Event) => e.stopPropagation()}
                @mouseenter=${() => this._schedulePreview(null)}>${body}${follow}</div>`;
        const btn = (label: string, action: string, primary = false, disabled = false) => html`
            <button type="button" ?disabled=${disabled}
                class="${primary
                    ? 'text-xs px-2.5 py-1 rounded-md bg-indigo-500 dark:bg-indigo-600 text-white hover:bg-indigo-600 dark:hover:bg-indigo-500'
                    : 'text-xs px-2 py-1 rounded-md text-gray-500 dark:text-gray-400 hover:underline'} disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                @click=${() => this._sendCustomize({ action })}>${label}</button>`;

        if (!c || c.name !== file.shortName) {
            return box(html`
                <button type="button" data-tour="mol-customize"
                    class="self-start inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                    title=${this.msg.customizeHint}
                    @click=${() => this._sendCustomize({ action: 'open' })}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    ${this.msg.customize}
                </button>`);
        }

        if (c.step === 'choose') {
            const n = c.loadingPages ? '…' : String(c.total);
            const option = (mode: 'project' | 'page', title: string, desc: string) => html`
                <label class="flex gap-2 rounded-md border px-2.5 py-2 cursor-pointer ${c.mode === mode
                    ? 'border-indigo-400 bg-white dark:bg-gray-950'
                    : 'border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700'}">
                    <input type="radio" name="customize-mode" .checked=${c.mode === mode} class="mt-0.5 accent-indigo-600"
                        @change=${() => this._sendCustomize({ action: 'mode', mode })}>
                    <span class="flex flex-col">
                        <span class="text-xs font-semibold text-gray-700 dark:text-gray-200">${title}</span>
                        <span class="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">${desc}</span>
                    </span>
                </label>`;
            return box(html`
                <span class="text-xs font-semibold text-gray-700 dark:text-gray-200">${this.msg.customizeTitle.replace('{name}', c.name)}</span>
                ${option('project', this.msg.customizeProject, this.msg.customizeProjectDesc.replace('{n}', n))}
                ${option('page', this.msg.customizePage, this.msg.customizePageDesc)}
                <div class="flex items-center justify-end gap-1">${btn(this.msg.cancel, 'cancel')}${btn(this.msg.customizeContinue, 'next', true, c.mode === 'project' && !!c.loadingPages)}</div>`);
        }

        if (c.step === 'name') {
            const problem = c.nameProblem ? this.msg[`customizeName_${c.nameProblem}` as keyof MessageType] as string : '';
            return box(html`
                <span class="text-xs font-semibold text-gray-700 dark:text-gray-200">${this.msg.customizePage}</span>
                <span class="text-[11px] text-gray-500 dark:text-gray-400">${this.msg.customizeNameLabel}</span>
                <input type="text" spellcheck="false"
                    class="w-full text-xs font-mono rounded-md border ${problem ? 'border-rose-300 dark:border-rose-700' : 'border-gray-300 dark:border-gray-700'} bg-white dark:bg-gray-950 px-2 py-1.5 text-gray-700 dark:text-gray-200"
                    .value=${c.newName ?? ''}
                    @input=${(e: Event) => this._sendCustomize({ action: 'name', value: (e.target as HTMLInputElement).value })}
                    @keydown=${(e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Enter' && !c.nameProblem) this._sendCustomize({ action: 'confirm' }); }}>
                ${problem
                    ? html`<span class="text-[11px] text-rose-600 dark:text-rose-400">${problem}</span>`
                    : html`<span class="text-[11px] text-gray-400 leading-snug">${this.msg.customizeNameHint.replace('{name}', c.name)}</span>`}
                <div class="flex items-center justify-end gap-1">${btn(this.msg.back, 'back')}${btn(this.msg.customizeCreateHere, 'confirm', true, !!c.nameProblem)}</div>`);
        }

        if (c.step === 'confirm') {
            return box(html`
                <span class="text-xs font-semibold text-gray-700 dark:text-gray-200">${this.msg.customizeProject}</span>
                <span class="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">${c.total
                    ? this.msg.customizeConfirmIntro.replace('{n}', String(c.total))
                    : this.msg.customizeConfirmNone}</span>
                ${c.total ? html`
                    <div class="max-h-48 overflow-auto rounded-md border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 px-2.5 py-2 flex flex-col gap-1.5">
                        ${c.pages.map(group => html`
                            <div>
                                <div class="text-[10px] uppercase tracking-wide text-gray-400">${group.module} · ${group.files.length}</div>
                                <div class="text-[11px] text-gray-600 dark:text-gray-300 leading-snug">${group.files.join(', ')}</div>
                            </div>`)}
                    </div>
                    <span class="text-[11px] text-gray-400 leading-snug">${this.msg.customizeAllTogether}</span>` : nothing}
                <div class="flex items-center justify-end gap-1">${btn(this.msg.back, 'back')}${btn(this.msg.customizeCopy, 'confirm', true)}</div>`);
        }

        if (c.step === 'running') {
            const text = c.phase === 'copy' ? this.msg.customizeRunCopy
                : c.phase === 'activate' ? this.msg.customizeRunActivate
                : c.phase === 'apply' ? this.msg.customizeRunApply
                : this.msg.customizeRunPages.replace('{i}', String(c.index)).replace('{n}', String(c.total));
            return box(html`
                <span class="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                    <span class="w-3.5 h-3.5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin shrink-0"></span>${text}
                </span>`);
        }

        if (c.step === 'failed') {
            const reason = c.errorCode === 'noCopy' ? this.msg.customizeNoCopy : (c.error || '');
            return box(html`
                <span class="text-xs text-rose-600 dark:text-rose-400 whitespace-pre-wrap">${this.msg.customizeFailed.replace('{reason}', reason)}</span>
                <div class="flex justify-end">${btn(this.msg.close, 'dismiss')}</div>`);
        }

        // done
        const done = c.done;
        return box(html`
            <span class="text-xs text-emerald-700 dark:text-emerald-300">${c.mode === 'page'
                ? this.msg.customizePageDone.replace('{name}', c.name)
                : this.msg.customizeDone.replace('{n}', String(done?.pages ?? 0))}</span>
            ${done?.reload ? html`<span class="text-[11px] text-amber-600 dark:text-amber-400">${this.msg.customizeReload}${done.liveMessage ? html` (${done.liveMessage})` : nothing}</span>` : nothing}
            ${done?.failed.length ? html`<span class="text-[11px] text-rose-600 dark:text-rose-400 whitespace-pre-wrap">${this.msg.customizeFailedPages.replace('{list}', done.failed.map(f => `${f.name} (${f.reason})`).join('; '))}</span>` : nothing}
            <div class="flex justify-end">${btn(this.msg.close, 'dismiss')}</div>`);
    }

    /** "Acompanhar task": the same link the Page and Design System panels show during an AI run. */
    private _renderFollowTask(flow: 'customize' | 'improve' | 'create') {
        if (this.taskFor !== flow) return nothing;
        return html`
            <button type="button" class="self-end text-xs text-indigo-500 dark:text-indigo-400 hover:underline cursor-pointer whitespace-nowrap"
                @click=${(e: Event) => { e.stopPropagation(); this.dispatchEvent(new CustomEvent('molecule-open-task', { bubbles: true, composed: true })); }}>${this.msg.followTask}</button>`;
    }

    // ─── Nova molécula (in this group) ───────────────────────────────

    private _sendCreate(detail: Record<string, unknown>) {
        this.dispatchEvent(new CustomEvent('molecule-create', { detail, bubbles: true, composed: true }));
    }

    /** At the end of the list: the button, then the description, the wait for the checkpoint and the result. */
    private _renderCreate() {
        const c = this.create && this.create.group === this.group.toLowerCase() ? this.create : null;
        const link = (label: string, action: string) => html`
            <button type="button" class="text-xs px-2 py-1 rounded-md text-gray-500 dark:text-gray-400 hover:underline cursor-pointer"
                @click=${() => this._sendCreate({ action })}>${label}</button>`;
        const primary = (label: string, action: string, disabled = false, onClick?: () => void) => html`
            <button type="button" ?disabled=${disabled}
                class="text-xs px-2.5 py-1 rounded-md bg-indigo-500 dark:bg-indigo-600 text-white hover:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                @click=${onClick ?? (() => this._sendCreate({ action }))}>${label}</button>`;
        const follow = c && c.step !== 'ask' && c.step !== 'waiting' ? this._renderFollowTask('create') : nothing;
        const box = (body: unknown) => html`
            <div class="rounded-lg border border-indigo-200 dark:border-indigo-800/60 bg-white dark:bg-gray-950 p-3 flex flex-col gap-2"
                @keydown=${(e: Event) => e.stopPropagation()}>${body}${follow}</div>`;

        if (!c) {
            return html`
                <button type="button" data-tour="mol-create"
                    class="w-full flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-gray-300 dark:border-gray-700 px-3 py-2 text-xs font-medium text-gray-500 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                    @click=${() => { this._createDraft = ''; this._sendCreate({ action: 'open' }); }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
                    ${this.msg.createButton}
                </button>`;
        }

        if (c.step === 'ask') {
            const submit = () => { const request = this._createDraft.trim(); if (request) this._sendCreate({ action: 'submit', request }); };
            return box(html`
                <span class="text-xs font-semibold text-gray-700 dark:text-gray-200">${this.msg.createTitle}</span>
                <textarea rows="3" placeholder=${this.msg.createPlaceholder}
                    class="w-full text-xs rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-2 py-1.5 text-gray-700 dark:text-gray-200 placeholder:text-gray-400"
                    .value=${this._createDraft}
                    @input=${(e: Event) => { this._createDraft = (e.target as HTMLTextAreaElement).value; this.requestUpdate(); }}
                    @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(); }}></textarea>
                <span class="text-[11px] text-gray-400 leading-snug">${this.msg.createHint}</span>
                <div class="flex items-center justify-end gap-1">${link(this.msg.cancel, 'cancel')}${primary(this.msg.createSubmit, 'submit', !this._createDraft.trim(), submit)}</div>`);
        }

        if (c.step === 'running') {
            return box(html`
                <span class="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                    <span class="w-3.5 h-3.5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin shrink-0"></span>${this.msg.createRunning}
                </span>`);
        }

        if (c.step === 'waiting' || c.step === 'timeout') {
            return box(html`
                <span class="text-xs text-amber-700 dark:text-amber-300 leading-snug">${c.step === 'waiting' ? this.msg.createWaiting : this.msg.createTimeout}</span>
                <span class="text-[11px] text-gray-400 leading-snug italic">${c.request}</span>
                <div class="flex items-center gap-2">
                    ${this.taskFor === 'create' ? primary(this.msg.createOpenTask, 'open-task', false, () => this.dispatchEvent(new CustomEvent('molecule-open-task', { bubbles: true, composed: true }))) : nothing}
                    ${link(c.step === 'waiting' ? this.msg.createStopWatching : this.msg.close, 'dismiss')}
                </div>`);
        }

        if (c.step === 'failed') {
            return box(html`
                <span class="text-xs text-rose-600 dark:text-rose-400 whitespace-pre-wrap">${this.msg.createFailed.replace('{reason}', c.error ?? '')}</span>
                <div class="flex justify-end">${link(this.msg.close, 'dismiss')}</div>`);
        }

        // done
        return box(html`
            <span class="text-xs text-emerald-700 dark:text-emerald-300">${this.msg.createDone.replace('{name}', c.name ?? '')}</span>
            <div class="flex items-center gap-2">${primary(this.msg.createUse, 'use')}${link(this.msg.close, 'dismiss')}</div>`);
    }


    // ─── Alterar com IA (a molecule of the project) ──────────────────

    private _sendImprove(detail: Record<string, unknown>) {
        this.dispatchEvent(new CustomEvent('molecule-improve', { detail, bubbles: true, composed: true }));
    }

    /** Under the applied variant, when it lives in the project: the request, the run and its answer. */
    private _renderImprove(file: IMoleculeFile) {
        const c = this.improve && this.improve.name === file.shortName ? this.improve : null;
        const box = (body: unknown) => html`
            <div class="ml-2 pl-3 border-l-2 border-teal-200 dark:border-teal-800/60 py-1.5 flex flex-col gap-2"
                @click=${(e: Event) => e.stopPropagation()}
                @keydown=${(e: Event) => e.stopPropagation()}
                @mouseenter=${() => this._schedulePreview(null)}>${body}${c && c.step !== 'ask' ? this._renderFollowTask('improve') : nothing}</div>`;
        const link = (label: string, action: string) => html`
            <button type="button" class="text-xs px-2 py-1 rounded-md text-gray-500 dark:text-gray-400 hover:underline cursor-pointer"
                @click=${() => this._sendImprove({ action })}>${label}</button>`;
        const again = () => html`<button type="button"
            class="self-start text-xs px-2.5 py-1 rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
            @click=${() => { this._improveDraft = c?.request ?? ''; this._sendImprove({ action: 'open' }); }}>${this.msg.improveAgain}</button>`;

        if (!c) {
            const from = this.revertFrom && this.revertFrom.name === file.shortName ? this.revertFrom : null;
            return box(html`
                <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" data-tour="mol-improve"
                    class="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                    @click=${() => { this._improveDraft = ''; this._sendImprove({ action: 'open' }); }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/></svg>
                    ${this.msg.improve}
                </button>
                ${from ? html`<button type="button" data-tour="mol-revert" ?disabled=${!from.available}
                    class="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    title=${from.available ? this.msg.revertHint.replace('{origin}', String(from.project)) : this.msg.revertUnavailable.replace('{origin}', String(from.project))}
                    @click=${() => this._sendRevert({ action: 'open' })}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>
                    ${this.msg.revert}
                </button>` : nothing}
                </div>`);
        }

        if (c.step === 'ask') {
            const submit = () => { const request = this._improveDraft.trim(); if (request) this._sendImprove({ action: 'submit', request }); };
            return box(html`
                <span class="text-xs font-semibold text-gray-700 dark:text-gray-200">${this.msg.improveTitle.replace('{name}', c.name)}</span>
                <textarea rows="3" placeholder=${this.msg.improvePlaceholder}
                    class="w-full text-xs rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 px-2 py-1.5 text-gray-700 dark:text-gray-200 placeholder:text-gray-400"
                    .value=${this._improveDraft}
                    @input=${(e: Event) => { this._improveDraft = (e.target as HTMLTextAreaElement).value; this.requestUpdate(); }}
                    @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(); }}></textarea>
                <span class="text-[11px] text-gray-400 leading-snug">${this.msg.improveScope}</span>
                <div class="flex items-center justify-end gap-1">
                    ${link(this.msg.cancel, 'cancel')}
                    <button type="button" ?disabled=${!this._improveDraft.trim()}
                        class="text-xs px-2.5 py-1 rounded-md bg-indigo-500 dark:bg-indigo-600 text-white hover:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        @click=${submit}>${this.msg.improveSubmit}</button>
                </div>`);
        }

        if (c.step === 'running') {
            return box(html`
                <span class="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                    <span class="w-3.5 h-3.5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin shrink-0"></span>${this.msg.improveRunning.replace('{name}', c.name)}
                </span>
                <span class="text-[11px] text-gray-400 leading-snug italic">${c.request}</span>`);
        }

        if (c.step === 'refused') {
            return box(html`
                <span class="text-xs text-amber-700 dark:text-amber-300 leading-snug">${c.rationale || this.msg.improveRefused}</span>
                <div class="flex items-center gap-2">${again()}${link(this.msg.close, 'dismiss')}</div>`);
        }

        if (c.step === 'waiting') {
            return box(html`
                <span class="text-xs text-amber-700 dark:text-amber-300 leading-snug">${this.msg.improveWaiting}</span>
                ${c.rationale ? html`<span class="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">${c.rationale}</span>` : nothing}
                <div class="flex justify-end">${link(this.msg.close, 'dismiss')}</div>`);
        }

        if (c.step === 'failed') {
            return box(html`
                <span class="text-xs text-rose-600 dark:text-rose-400 whitespace-pre-wrap">${this.msg.improveFailed.replace('{reason}', c.error ?? '')}</span>
                <div class="flex items-center gap-2">${again()}${link(this.msg.close, 'dismiss')}</div>`);
        }

        // done
        return box(html`
            <span class="text-xs text-emerald-700 dark:text-emerald-300">${c.reload ? this.msg.improveDoneReload : this.msg.improveDone}</span>
            ${c.reload && c.liveMessage ? html`<span class="text-[11px] text-amber-600 dark:text-amber-400">${c.liveMessage}</span>` : nothing}
            ${c.warning ? html`<span class="text-[11px] text-amber-600 dark:text-amber-400 whitespace-pre-wrap">${c.warning}</span>` : nothing}
            ${c.summary ? html`<details class="text-[11px] text-gray-500 dark:text-gray-400"><summary class="cursor-pointer">${this.msg.improveSummary}</summary><div class="mt-1 whitespace-pre-wrap leading-snug">${c.summary}</div></details>` : nothing}
            <div class="flex items-center gap-2">${again()}${link(this.msg.close, 'dismiss')}</div>`);
    }

    // ─── Voltar para a biblioteca (undo "Personalizar") ───────────────

    private _sendRevert(detail: Record<string, unknown>) {
        this.dispatchEvent(new CustomEvent('molecule-revert', { detail, bubbles: true, composed: true }));
    }

    /**
     * Under the applied variant while "Voltar para a biblioteca" runs: the pages that move back, the
     * warning that the copy's changes are lost, the progress, and the answer — which stays under the
     * same variant once it is the library one again.
     */
    private _renderRevert() {
        const c = this.revert!;
        const box = (body: unknown) => html`
            <div class="ml-2 pl-3 border-l-2 border-amber-200 dark:border-amber-800/60 py-1.5 flex flex-col gap-2"
                @click=${(e: Event) => e.stopPropagation()}
                @mouseenter=${() => this._schedulePreview(null)}>${body}</div>`;
        const btn = (label: string, action: string, primary = false, disabled = false) => html`
            <button type="button" ?disabled=${disabled}
                class="${primary
                    ? 'text-xs px-2.5 py-1 rounded-md bg-amber-600 dark:bg-amber-600 text-white hover:bg-amber-700 dark:hover:bg-amber-500'
                    : 'text-xs px-2 py-1 rounded-md text-gray-500 dark:text-gray-400 hover:underline'} disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                @click=${() => this._sendRevert({ action })}>${label}</button>`;
        const pageList = (pages: IRevert['pages']) => html`
            <div class="max-h-48 overflow-auto rounded-md border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 px-2.5 py-2 flex flex-col gap-1.5">
                ${pages.map(group => html`
                    <div>
                        <div class="text-[10px] uppercase tracking-wide text-gray-400">${group.module} · ${group.files.length}</div>
                        <div class="text-[11px] text-gray-600 dark:text-gray-300 leading-snug">${group.files.join(', ')}</div>
                    </div>`)}
            </div>`;

        if (c.step === 'confirm') {
            const intro = c.loadingPages ? this.msg.revertLoading
                : c.total ? this.msg.revertConfirmIntro.replace('{n}', String(c.total)).replace('{origin}', c.origin)
                : this.msg.revertConfirmNone.replace('{origin}', c.origin);
            return box(html`
                <span class="text-xs font-semibold text-gray-700 dark:text-gray-200">${this.msg.revertTitle.replace('{name}', c.name)}</span>
                <span class="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">${intro}</span>
                ${!c.loadingPages && c.total ? pageList(c.pages) : nothing}
                <span class="text-[11px] text-amber-700 dark:text-amber-300 leading-snug">${this.msg.revertWarning}</span>
                <div class="flex items-center justify-end gap-1">${btn(this.msg.cancel, 'cancel')}${btn(this.msg.revertConfirm, 'confirm', true, !!c.loadingPages)}</div>`);
        }

        if (c.step === 'running') {
            const text = c.phase === 'activate' ? this.msg.customizeRunActivate
                : c.phase === 'delete' ? this.msg.revertRunDelete
                : this.msg.customizeRunPages.replace('{i}', String(c.index)).replace('{n}', String(c.total));
            return box(html`
                <span class="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                    <span class="w-3.5 h-3.5 rounded-full border-2 border-amber-500 border-t-transparent animate-spin shrink-0"></span>${text}
                </span>`);
        }

        if (c.step === 'failed') {
            return box(html`
                <span class="text-xs text-rose-600 dark:text-rose-400 leading-snug">${this.msg.revertKept}</span>
                <span class="text-[11px] text-rose-600 dark:text-rose-400 whitespace-pre-wrap">${this.msg.customizeFailedPages.replace('{list}', (c.failed ?? []).map(f => `${f.name} (${f.reason})`).join('; '))}</span>
                <div class="flex justify-end">${btn(this.msg.close, 'dismiss')}</div>`);
        }

        // done
        const done = c.done;
        return box(html`
            <span class="text-xs text-emerald-700 dark:text-emerald-300">${this.msg.revertDone.replace('{origin}', c.origin).replace('{n}', String(done?.pages ?? 0))}</span>
            ${done?.reload ? html`<span class="text-[11px] text-amber-600 dark:text-amber-400">${this.msg.revertReload}${done.liveMessage ? html` (${done.liveMessage})` : nothing}</span>` : nothing}
            ${done?.published ? html`<span class="text-[11px] text-gray-500 dark:text-gray-400 leading-snug">${this.msg.revertPublished}</span>` : nothing}
            ${done?.notDeleted?.length ? html`<span class="text-[11px] text-rose-600 dark:text-rose-400 whitespace-pre-wrap">${this.msg.revertNotDeleted.replace('{list}', done.notDeleted.join('; '))}</span>` : nothing}
            <div class="flex justify-end">${btn(this.msg.close, 'dismiss')}</div>`);
    }

    /** The page on screen imports the library version of a molecule the project has its own copy of. */
    private _renderStaleImport() {
        const s = this.staleImport;
        if (!s) return nothing;
        return html`
            <div class="rounded-lg border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-900/10 px-3 py-2.5 flex flex-col gap-2">
                <span class="text-xs text-amber-800 dark:text-amber-200 leading-snug">${this.msg.staleTitle.replace('{name}', s.name)}</span>
                ${s.error ? html`<span class="text-[11px] text-rose-600 dark:text-rose-400">${s.error}</span>` : nothing}
                <div class="flex items-center gap-2">
                    <button type="button" ?disabled=${s.busy}
                        class="text-xs px-2.5 py-1 rounded-md bg-indigo-500 dark:bg-indigo-600 text-white hover:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
                        @click=${() => this._sendCustomize({ action: 'use-project-version' })}>${s.busy ? this.msg.staleBusy : this.msg.staleUse}</button>
                </div>
            </div>`;
    }

    // ─── SVG icon ─────────────────────────────────────────────────────

    private _svgMolecule(active: boolean) {
        const color = active ? 'text-indigo-500 dark:text-indigo-400' : 'text-gray-400 dark:text-gray-500';
        return html`
            <svg class="${color}" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="3"/>
                <circle cx="4" cy="6" r="2"/>
                <circle cx="20" cy="6" r="2"/>
                <circle cx="4" cy="18" r="2"/>
                <circle cx="20" cy="18" r="2"/>
                <line x1="6" y1="6" x2="9.5" y2="10.5"/>
                <line x1="18" y1="6" x2="14.5" y2="10.5"/>
                <line x1="6" y1="18" x2="9.5" y2="13.5"/>
                <line x1="18" y1="18" x2="14.5" y2="13.5"/>
            </svg>
        `;
    }

    // ─── Preview (hover / focus) ──────────────────────────────────────

    /**
     * Asks the service to show `value` on the page without applying it, or to put the page back
     * (`null`). Entering a variant waits a little (sweeping the list is not a request for each one);
     * leaving the list is quicker. The variant already applied is the page as it is: asking for it
     * means "put it back".
     */
    private _schedulePreview(value: number | null, immediate = false) {
        if (this._previewTimer) clearTimeout(this._previewTimer);
        this._previewTimer = null;
        const wanted = value === this.value ? null : value;
        const send = () => {
            this._previewTimer = null;
            if (wanted === this._previewAsked) return;
            this._previewAsked = wanted;
            this.dispatchEvent(new CustomEvent('molecule-preview', {
                detail: { value: wanted },
                bubbles: true,
                composed: true,
            }));
        };
        if (immediate) { send(); return; }
        this._previewTimer = setTimeout(send, wanted === null ? PREVIEW_CLEAR_MS : PREVIEW_DELAY_MS);
    }

    private _onListFocusOut(e: FocusEvent) {
        const next = e.relatedTarget as Node | null;
        if (next && (e.currentTarget as HTMLElement).contains(next)) return;
        this._schedulePreview(null);
    }

    private _onVariantKey(e: KeyboardEvent, value: number) {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this._schedulePreview(null, true);
            this._dispatchSelect(value);
        } else if (e.key === 'Escape') {
            this._schedulePreview(null, true);
        }
    }

    // ─── Event dispatchers ────────────────────────────────────────────

    private _dispatchSelect(value: number) {
        // The real swap replaces whatever was being previewed; the service clears it first.
        if (this._previewTimer) clearTimeout(this._previewTimer);
        this._previewTimer = null;
        this._previewAsked = null;
        if (value !== this.value) this._selfSelect = true;
        this.dispatchEvent(new CustomEvent('select-molecule', {
            detail: { value },
            bubbles: true,
            composed: true,
        }));
    }

    private _dispatchReplaceMode(mode: 'selected' | 'all') {
        this.dispatchEvent(new CustomEvent('molecule-replace-mode', {
            detail: { value: mode },
            bubbles: true,
            composed: true,
        }));
    }
}
