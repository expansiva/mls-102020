/// <mls fileReference="_102020_/l2/helpers/registers/texts.ts" enhancement="_blank"/>

// The fixed sentences of a register screen (l2_d2_409 s1). Titles, explanations, questions of confirmation and
// names of fields come from the L4; the sentence of a refusal comes from the server, in `error.message`.
// The agent copies these into the catalogue of the generated module. `{singular}` and `{name}` are filled there.

export type RegisterTextsLanguage = 'en' | 'pt' | 'es';

const EN = {
  add: 'Add {singular}',
  back: 'Back',
  edit: 'Edit',
  save: 'Save',
  cancel: 'Cancel',
  delete: 'Delete',
  deactivate: 'Deactivate',
  reactivate: 'Reactivate',
  actions: 'Actions',
  search: 'Search',
  all: 'All',
  inUse: 'In use',
  outOfUse: 'Out of use',
  yes: 'Yes',
  no: 'No',
  loading: 'Loading…',
  empty: 'No records.',
  loadFailed: 'The list could not be loaded.',
  saveFailed: 'It could not be saved. Try again.',
  retry: 'Try again',
  changed: 'Changed by someone else.',
  reload: 'Load the current record',
  reused: 'It already existed in the organization and is now part of this too.',
  reactivateQuestion: '{name} is already registered here, out of use. Reactivate it?',
  leaveQuestion: 'Leave without saving? What you typed will be lost.',
};

export type RegisterScreenTexts = typeof EN;

const PT: RegisterScreenTexts = {
  add: 'Incluir {singular}',
  back: 'Voltar',
  edit: 'Corrigir',
  save: 'Salvar',
  cancel: 'Cancelar',
  delete: 'Excluir',
  deactivate: 'Desativar',
  reactivate: 'Reativar',
  actions: 'Ações',
  search: 'Buscar',
  all: 'Todos',
  inUse: 'Em uso',
  outOfUse: 'Fora de uso',
  yes: 'Sim',
  no: 'Não',
  loading: 'Carregando…',
  empty: 'Nenhum registro.',
  loadFailed: 'Não foi possível carregar a lista.',
  saveFailed: 'Não foi possível salvar. Tente de novo.',
  retry: 'Tentar de novo',
  changed: 'Alterado por outra pessoa.',
  reload: 'Carregar o registro atual',
  reused: 'Já existia na organização e agora faz parte daqui.',
  reactivateQuestion: '{name} já está cadastrado aqui, fora de uso. Reativar?',
  leaveQuestion: 'Sair sem salvar? O que você digitou se perde.',
};

const ES: RegisterScreenTexts = {
  add: 'Agregar {singular}',
  back: 'Volver',
  edit: 'Corregir',
  save: 'Guardar',
  cancel: 'Cancelar',
  delete: 'Eliminar',
  deactivate: 'Desactivar',
  reactivate: 'Reactivar',
  actions: 'Acciones',
  search: 'Buscar',
  all: 'Todos',
  inUse: 'En uso',
  outOfUse: 'Fuera de uso',
  yes: 'Sí',
  no: 'No',
  loading: 'Cargando…',
  empty: 'Ningún registro.',
  loadFailed: 'No se pudo cargar la lista.',
  saveFailed: 'No se pudo guardar. Inténtelo de nuevo.',
  retry: 'Intentar de nuevo',
  changed: 'Otra persona lo cambió.',
  reload: 'Cargar el registro actual',
  reused: 'Ya existía en la organización y ahora también forma parte de aquí.',
  reactivateQuestion: '{name} ya está dado de alta aquí, fuera de uso. ¿Reactivar?',
  leaveQuestion: '¿Salir sin guardar? Lo que escribió se pierde.',
};

const TEXTS: Readonly<Record<RegisterTextsLanguage, RegisterScreenTexts>> = { en: EN, pt: PT, es: ES };

/** `pt-BR` reads as `pt`; none is English. Null: the module's language needs the catalogue translated. */
export function registerTextsLanguage(userLanguage: string): RegisterTextsLanguage | null {
  const tag = userLanguage.trim().toLowerCase().split(/[-_]/u)[0];
  if (!tag) return 'en';
  return tag === 'en' || tag === 'pt' || tag === 'es' ? tag : null;
}

/** `singular` inside a button, "Incluir plano": lower first letter, unless the second is a capital (an acronym). */
export function registerSingularInButton(singular: string): string {
  const [first = '', second = ''] = singular;
  const acronym = second !== second.toLowerCase();
  return acronym ? singular : first.toLowerCase() + singular.slice(first.length);
}

/** A copy; a language with no sentences here gives the English ones, the source to translate. */
export function registerScreenTexts(userLanguage: string): RegisterScreenTexts {
  return { ...TEXTS[registerTextsLanguage(userLanguage) ?? 'en'] };
}
