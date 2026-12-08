/// <mls fileReference="_102047_/l2/slack/web/mobile/page11/bot.ts" enhancement="_102020_/l2/enhancementAura"/>
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SlackBotShared } from '/_102047_/l2/slack/web/shared/bot.js';
import type { BotView, ActivityEntry, ErrorState } from '/_102047_/l2/slack/web/shared/bot.js';
import '/_102040_/l2/molecules/groupviewcard/ml-vertical-card.js';
import '/_102040_/l2/molecules/groupentertext/ml-enter-text.js';
import '/_102040_/l2/molecules/groupentertext/ml-multiline-text.js';
import '/_102040_/l2/molecules/groupselectone/ml-select-one-autocomplete.js';
import '/_102040_/l2/molecules/grouptriggeraction/ml-button-standard.js';
import '/_102040_/l2/molecules/groupnotifyuser/ml-contextual-feedback.js';
import '/_102040_/l2/molecules/groupnavigatesteps/ml-vertical-stepper.js';
import '/_102040_/l2/molecules/groupviewdata/ml-vertical-record-list.js';

/// **collab_i18n_start**
const pageMessage_en = {
page: 'Slack bot',
intro: 'Manage direct-message delivery for your company.',
loading: 'Loading bot…',
loadError: 'Bot information is unavailable',
missingTitle: 'Company context is missing',
missingBody: 'Open this page from your company’s Slack module to manage its bot.',
back: 'Go to conversations',
retry: 'Try again',
genericError: 'Something went wrong. Please try again.',
refusedTitle: 'Request not accepted',
refusedCm: 'Collab Messages refused this request for this company or administrator.',
refusedSlack: 'Slack refused this request for this bot or administrator.',
refusedGeneric: 'The system refused this request for this company or administrator.',
required: 'Required fields:',
noBot: 'No bot registered',
notConfigured: 'Not configured',
active: 'Active',
paused: 'Paused',
deactivated: 'Deactivated',
checkedAt: 'Last successful Slack check',
checkResult: 'Check result',
successful: 'Successful',
pausedAt: 'Paused at',
pausedBy: 'Paused by',
admin: 'Company admin',
cm: 'Collab Messages',
pauseReason: 'Pause reason',
workspace: 'Slack workspace',
agent: 'Answering agent',
unknown: 'Not available',
key: 'Slack access key',
reveal: 'Request access key',
show: 'Show',
hide: 'Hide',
conversations: 'Direct conversations',
audit: 'Filtered audit',
history: 'This bot is retired. Its conversations and retained audit remain available.',
activate: 'Check and activate',
pause: 'Pause delivery',
resume: 'Resume delivery',
deactivate: 'Deactivate bot',
confirmDeactivate: 'Deactivate this bot? Delivery will stop permanently, but its conversations and retained audit will remain:',
activated: 'Bot checked and activated.',
resumed: 'Delivery resumed.',
deactivatedSuccess: 'Bot deactivated. Its history is retained.',
pausedSuccess: 'Delivery paused.',
registerTitle: 'Registration',
registerHint: 'Register a bot after installing the Slack app. All fields are required.',
botName: 'Bot name',
keyRequired: 'Slack access key (required)',
agentPlaceholder: 'Choose an answering agent',
noAgents: 'No eligible answering agents available.',
agentsError: 'Answering agents are unavailable.',
register: 'Register bot',
registered: 'Bot registered. Check and activate it to start delivery.',
agentChange: 'Change answering agent',
agentHint: 'Choosing an agent does not change its permissions.',
saveAgent: 'Save answering agent',
agentSaved: 'Answering agent saved.',
pauseHint: 'A reason is required. Delivery stops in both directions.',
pauseSubmit: 'Pause bot',
keyChange: 'Replace access key',
keyHint: 'A wrong key stops the bot. Slack checks the replacement before saving it; the existing key stays in place if the check fails.',
newKey: 'New Slack access key (required)',
confirmKey: 'I confirm that I want to replace the access key.',
saveKey: 'Validate and replace key',
keySaved: 'Access key replaced.',
setup: 'Slack setup',
setupIntro: 'Before registering, prepare the Slack app and platform delivery settings.',
step1: 'Create a Slack app',
step1Detail: 'Create an app for your workspace.',
step2: 'Set permissions and messaging',
step2Detail: 'Grant chat:write, im:history and users:read. Allow people to write from the Messages tab on App Home.',
step3: 'Configure the signing secret',
step3Detail: 'Copy Slack’s signing secret into the platform’s External Systems settings before setting the delivery address in Slack.',
step4: 'Configure event delivery',
step4Detail: 'Copy the Slack delivery address from External Systems into Slack event subscriptions and subscribe to message.im.',
step5: 'Install the app',
step5Detail: 'Install it in your workspace, find the Slack access key and use it to register the bot here.',
activity: 'Recent message activity',
activityIntro: 'Inbound and outbound outcomes, including attempts refused during a pause.',
filter: 'Only refusals during a pause',
activityError: 'Recent activity is unavailable.',
activityEmpty: 'No recent outcomes to show.',
activityLoading: 'Loading activity…',
more: 'Load more',
fullAudit: 'Open full audit',
time: 'Message time',
direction: 'Direction',
result: 'Result',
author: 'Author name',
message: 'Message text',
reason: 'Reason',
inbound: 'Incoming',
outbound: 'Outgoing',
delivered: 'Delivered',
refused: 'Refused',
failed: 'Failed'
};
type PageMessageType = typeof pageMessage_en;
const pageMessage_pt_br: PageMessageType = {
page: 'Bot do Slack',
intro: 'Gerencie a entrega de mensagens diretas para sua empresa.',
loading: 'Carregando bot…',
loadError: 'Informações do bot indisponíveis',
missingTitle: 'Contexto da empresa ausente',
missingBody: 'Abra esta página a partir do módulo Slack da sua empresa para gerenciar seu bot.',
back: 'Voltar para conversas',
retry: 'Tentar novamente',
genericError: 'Algo deu errado. Por favor, tente novamente.',
refusedTitle: 'Solicitação não aceita',
refusedCm: 'Collab Messages recusou esta solicitação para esta empresa ou administrador.',
refusedSlack: 'Slack recusou esta solicitação para este bot ou administrador.',
refusedGeneric: 'O sistema recusou esta solicitação para esta empresa ou administrador.',
required: 'Campos obrigatórios:',
noBot: 'Nenhum bot registrado',
notConfigured: 'Não configurado',
active: 'Ativo',
paused: 'Pausado',
deactivated: 'Desativado',
checkedAt: 'Última verificação bem-sucedida no Slack',
checkResult: 'Resultado da verificação',
successful: 'Bem-sucedido',
pausedAt: 'Pausado em',
pausedBy: 'Pausado por',
admin: 'Administrador da empresa',
cm: 'Collab Messages',
pauseReason: 'Motivo da pausa',
workspace: 'Workspace do Slack',
agent: 'Agente de resposta',
unknown: 'Indisponível',
key: 'Chave de acesso do Slack',
reveal: 'Solicitar chave de acesso',
show: 'Mostrar',
hide: 'Ocultar',
conversations: 'Conversas diretas',
audit: 'Auditoria filtrada',
history: 'Este bot está aposentado. Suas conversas e auditoria retida permanecem disponíveis.',
activate: 'Verificar e ativar',
pause: 'Pausar entrega',
resume: 'Retomar entrega',
deactivate: 'Desativar bot',
confirmDeactivate: 'Desativar este bot? A entrega será interrompida permanentemente, mas suas conversas e auditoria retida permanecerão:',
activated: 'Bot verificado e ativado.',
resumed: 'Entrega retomada.',
deactivatedSuccess: 'Bot desativado. Seu histórico foi mantido.',
pausedSuccess: 'Entrega pausada.',
registerTitle: 'Registro',
registerHint: 'Registre um bot após instalar o aplicativo Slack. Todos os campos são obrigatórios.',
botName: 'Nome do bot',
keyRequired: 'Chave de acesso do Slack (obrigatório)',
agentPlaceholder: 'Escolha um agente de resposta',
noAgents: 'Nenhum agente de resposta elegível disponível.',
agentsError: 'Agentes de resposta indisponíveis.',
register: 'Registrar bot',
registered: 'Bot registrado. Verifique e ative para iniciar a entrega.',
agentChange: 'Alterar agente de resposta',
agentHint: 'Escolher um agente não altera suas permissões.',
saveAgent: 'Salvar agente de resposta',
agentSaved: 'Agente de resposta salvo.',
pauseHint: 'Um motivo é obrigatório. A entrega para em ambas as direções.',
pauseSubmit: 'Pausar bot',
keyChange: 'Substituir chave de acesso',
keyHint: 'Uma chave incorreta para o bot. O Slack verifica a substituição antes de salvar; a chave existente permanece se a verificação falhar.',
newKey: 'Nova chave de acesso do Slack (obrigatório)',
confirmKey: 'Confirmo que desejo substituir a chave de acesso.',
saveKey: 'Validar e substituir chave',
keySaved: 'Chave de acesso substituída.',
setup: 'Configuração do Slack',
setupIntro: 'Antes de registrar, prepare o aplicativo Slack e as configurações de entrega da plataforma.',
step1: 'Crie um aplicativo Slack',
step1Detail: 'Crie um aplicativo para seu workspace.',
step2: 'Defina permissões e mensagens',
step2Detail: 'Conceda chat:write, im:history e users:read. Permita que as pessoas escrevam na aba Mensagens no App Home.',
step3: 'Configure o segredo de assinatura',
step3Detail: 'Copie o segredo de assinatura do Slack para as configurações de Sistemas Externos da plataforma antes de definir o endereço de entrega no Slack.',
step4: 'Configure a entrega de eventos',
step4Detail: 'Copie o endereço de entrega do Slack dos Sistemas Externos para as assinaturas de eventos do Slack e inscreva-se em message.im.',
step5: 'Instale o aplicativo',
step5Detail: 'Instale no seu workspace, encontre a chave de acesso do Slack e use-a para registrar o bot aqui.',
activity: 'Atividade recente de mensagens',
activityIntro: 'Resultados de entrada e saída, incluindo tentativas recusadas durante uma pausa.',
filter: 'Apenas recusas durante uma pausa',
activityError: 'Atividade recente indisponível.',
activityEmpty: 'Nenhum resultado recente para mostrar.',
activityLoading: 'Carregando atividade…',
more: 'Carregar mais',
fullAudit: 'Abrir auditoria completa',
time: 'Hora da mensagem',
direction: 'Direção',
result: 'Resultado',
author: 'Nome do autor',
message: 'Texto da mensagem',
reason: 'Motivo',
inbound: 'Entrada',
outbound: 'Saída',
delivered: 'Entregue',
refused: 'Recusado',
failed: 'Falhou'
};
const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en, 'pt-br': pageMessage_pt_br };
/// **collab_i18n_end**

const STATUS: Record<BotView['status'], keyof PageMessageType> = {
  notConfigured: 'notConfigured', active: 'active', paused: 'paused', deactivated: 'deactivated'
};
const DIRECTION: Record<ActivityEntry['direction'], keyof PageMessageType> = { inbound: 'inbound', outbound: 'outbound' };
const RESULT: Record<ActivityEntry['result'], keyof PageMessageType> = { delivered: 'delivered', refused: 'refused', failed: 'failed' };
const FIELD: Record<string, keyof PageMessageType> = {
  'details.name': 'botName', name: 'botName',
  'details.accessKey': 'key', accessKey: 'key',
  'agent.agentId': 'agent', agentId: 'agent',
  'details.pause.reason': 'pauseReason', reason: 'pauseReason',
  confirmed: 'confirmKey'
};
function dateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(document.documentElement.lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
function missingLabels(error: ErrorState, msg: PageMessageType): string {
  if (!error || error.code !== 'client.requiredMissing' || !error.details || typeof error.details !== 'object') return '';
  const details = error.details as { stateKeys?: unknown };
  if (!Array.isArray(details.stateKeys)) return '';
  return details.stateKeys.map((key: unknown) => typeof key === 'string' && FIELD[key] ? msg[FIELD[key]] : '').filter(Boolean).join(', ');
}
function toggleSecret(event: Event, show: string, hide: string): void {
  const button = event.currentTarget as HTMLButtonElement;
  const input = button.parentElement?.querySelector('input');
  if (!input) return;
  const reveal = input.type === 'password';
  input.type = reveal ? 'text' : 'password';
  button.setAttribute('aria-pressed', String(reveal));
  button.textContent = reveal ? hide : show;
}

@customElement('slack--web--mobile--page11--bot-102047')
export class SlackMobilePage11BotPage extends SlackBotShared {
  private msg: PageMessageType = pageMessage_en;

  private renderError(error: ErrorState, fallback: string, refused: string) {
    if (!error) return html``;
    const labels = missingLabels(error, this.msg);
    const text = error.code === 'refused' ? refused : error.code === 'client.requiredMissing' && labels ? `${this.msg.required} ${labels}` : error.message || fallback;
    return html`<groupnotifyuser--ml-contextual-feedback type="error" .visible=${true} .dismissible=${false}>
      ${error.code === 'refused' ? html`<Title>${this.msg.refusedTitle}</Title>` : html``}<Message>${text}</Message>
    </groupnotifyuser--ml-contextual-feedback>`;
  }

  private renderAgents(value: string | null, change: (value: string | null) => void) {
    return html`
      <groupselectone--ml-select-one-autocomplete .value=${value} .required=${true}
        .placeholder=${this.msg.agentPlaceholder} .loading=${this.listAnsweringAgentsStatus === 'loading'}
        @change=${(e: CustomEvent<{ value: string | null }>) => change(e.detail.value)}>
        <Label>${this.msg.agent}</Label>
        ${this.agents.map(agent => html`<Item value=${agent.agentId}>${agent.name}</Item>`)}
        <Empty>${this.msg.noAgents}</Empty>
      </groupselectone--ml-select-one-autocomplete>
      ${this.listAnsweringAgentsStatus === 'error' ? html`
        ${this.renderError(this.listAnsweringAgentsError, this.msg.agentsError, this.msg.refusedCm)}
        ${this.listAnsweringAgentsError?.code !== 'refused' ? html`<grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" @action=${() => this.listAnsweringAgents()}><Label>${this.msg.retry}</Label></grouptriggeraction--ml-button-standard>` : html``}
      ` : html``}`;
  }

  private renderOverview() {
    const bot = this.bot;
    return html`<section data-organism-id="botOverview" class="space-y-3">
      <groupviewcard--ml-vertical-card>
        <CardContent>
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-lg font-semibold text-[var(--text-strong,currentColor)]">${bot?.details.name || this.msg.noBot}</span>
            <span class="rounded-full px-3 py-1 text-sm font-medium bg-[var(--status-neutral-bg,transparent)] text-[var(--status-neutral-text,currentColor)]">${bot ? this.msg[STATUS[bot.status]] : this.msg.notConfigured}</span>
          </div>
          ${bot?.details.activationCheck ? html`<dl class="mt-4 space-y-2 text-sm">
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.checkedAt}</dt><dd>${dateTime(bot.details.activationCheck.checkedAt)}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.checkResult}</dt><dd>${this.msg.successful}</dd></div>
          </dl>` : html``}
          ${bot?.status === 'paused' && bot.details.pause ? html`<dl class="mt-4 space-y-2 text-sm">
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.pausedAt}</dt><dd>${dateTime(bot.details.pause.pausedAt)}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.pausedBy}</dt><dd>${bot.details.pause.source === 'cm' ? this.msg.cm : this.msg.admin}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.pauseReason}</dt><dd class="whitespace-pre-wrap break-words">${bot.details.pause.reason}</dd></div>
          </dl>` : html``}
        </CardContent>
      </groupviewcard--ml-vertical-card>
    </section>`;
  }

  private renderActions() {
    const bot = this.bot;
    return html`<section data-organism-id="botActions" class="space-y-3" aria-live="polite">
      ${bot ? html`<div class="flex flex-wrap gap-2">
        ${bot.status === 'notConfigured' ? html`<grouptriggeraction--ml-button-standard size="lg" .loading=${this.activateBotStatus === 'loading'} @action=${() => this.activateBot()}><Label>${this.msg.activate}</Label></grouptriggeraction--ml-button-standard>` : html``}
        ${bot.status === 'paused' ? html`<grouptriggeraction--ml-button-standard size="lg" .loading=${this.resumeBotStatus === 'loading'} @action=${() => this.resumeBot()}><Label>${this.msg.resume}</Label></grouptriggeraction--ml-button-standard>` : html``}
        ${bot.status !== 'deactivated' ? html`<grouptriggeraction--ml-button-standard size="lg" data-variant="danger" .loading=${this.deactivateBotStatus === 'loading'} @action=${() => { if (window.confirm(`${this.msg.confirmDeactivate} ${bot.details.name}`)) this.deactivateBot(); }}><Label>${this.msg.deactivate}</Label></grouptriggeraction--ml-button-standard>` : html``}
      </div>` : html``}
      ${this.activateBotStatus === 'error' ? this.renderError(this.activateBotError, this.msg.genericError, this.msg.refusedSlack) : html``}
      ${this.resumeBotStatus === 'error' ? this.renderError(this.resumeBotError, this.msg.genericError, this.msg.refusedGeneric) : html``}
      ${this.deactivateBotStatus === 'error' ? this.renderError(this.deactivateBotError, this.msg.genericError, this.msg.refusedGeneric) : html``}
      ${this.activateBotStatus === 'success' ? html`<p>${this.msg.activated}</p>` : html``}
      ${this.resumeBotStatus === 'success' ? html`<p>${this.msg.resumed}</p>` : html``}
      ${this.deactivateBotStatus === 'success' ? html`<p>${this.msg.deactivatedSuccess}</p>` : html``}
      ${this.pauseBotStatus === 'success' ? html`<p>${this.msg.pausedSuccess}</p>` : html``}
      ${this.registerBotStatus === 'success' ? html`<p>${this.msg.registered}</p>` : html``}
    </section>`;
  }

  private renderDetails() {
    const bot = this.bot;
    return html`<section data-organism-id="botDetails" class="space-y-3">
      ${bot ? html`<groupviewcard--ml-vertical-card><CardContent>
        <dl class="space-y-3 text-sm">
          <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.workspace}</dt><dd class="break-words">${bot.details.workspaceName || this.msg.unknown}</dd></div>
          <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.agent}</dt><dd class="break-words">${bot.agent?.name || this.msg.unknown}</dd></div>
        </dl>
        ${bot.status === 'deactivated' ? html`<p class="mt-3 text-sm">${this.msg.history}</p>` : html``}
        <div class="mt-4 space-y-2">
          <grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" .loading=${this.revealAccessKeyStatus === 'loading'} @action=${() => this.revealAccessKey()}><Label>${this.msg.reveal}</Label></grouptriggeraction--ml-button-standard>
          ${this.revealAccessKeyStatus === 'error' ? this.renderError(this.revealAccessKeyError, this.msg.genericError, this.msg.refusedGeneric) : html``}
          ${this.revealAccessKeyStatus === 'success' ? html`<label for="revealed-key" class="block text-sm font-medium">${this.msg.key}</label>
            <div class="flex gap-2"><input id="revealed-key" class="min-w-0 flex-1 rounded border border-[var(--border-default,currentColor)] bg-[var(--input-bg,transparent)] px-3 min-h-11" type="password" autocomplete="new-password" .value=${this.accessKey} readonly>
            <button type="button" class="min-h-11 rounded border border-[var(--border-default,currentColor)] px-4 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-pressed="false" @click=${(e: Event) => toggleSecret(e, this.msg.show, this.msg.hide)}>${this.msg.show}</button></div>` : html``}
        </div>
      </CardContent></groupviewcard--ml-vertical-card>
      <div class="flex flex-wrap gap-2">
        <grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" @action=${() => this.openConversations()}><Label>${this.msg.conversations}</Label></grouptriggeraction--ml-button-standard>
        <grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" @action=${() => this.openAudit()}><Label>${this.msg.audit}</Label></grouptriggeraction--ml-button-standard>
      </div>` : html``}
    </section>`;
  }

  private renderForm() {
    const bot = this.bot;
    const registration = !bot || bot.status === 'deactivated';
    const draft = this.registerBotDraft;
    const registrationValid = !!draft.details.name?.trim() && !!draft.details.accessKey?.trim() && !!draft.agent.agentId;
    const agentDraft = this.saveAnsweringAgentDraft;
    const pauseDraft = this.pauseBotDraft;
    const keyDraft = this.replaceAccessKeyDraft;
    return html`<section data-organism-id="botForm" class="space-y-4">
      ${registration ? html`<div class="rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)] p-4 space-y-4">
        <h2 class="text-base font-semibold">${this.msg.registerTitle}</h2>
        <p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.registerHint}</p>
        <groupentertext--ml-enter-text .value=${draft.details.name || ''} .required=${true} @input=${(e: CustomEvent<{ value: string }>) => this.setRegisterBotDraft({ ...draft, details: { ...draft.details, name: e.detail.value } })}><Label>${this.msg.botName}</Label></groupentertext--ml-enter-text>
        ${this.renderAgents(draft.agent.agentId, value => this.setRegisterBotDraft({ ...draft, agent: { ...draft.agent, agentId: value } }))}
        <div><label for="register-key" class="block text-sm font-medium mb-1">${this.msg.keyRequired}</label>
          <div class="flex gap-2"><input id="register-key" type="password" autocomplete="new-password" required class="min-h-11 min-w-0 flex-1 rounded border border-[var(--border-default,currentColor)] bg-[var(--input-bg,transparent)] px-3 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" .value=${draft.details.accessKey || ''} @input=${(e: Event) => this.setRegisterBotDraft({ ...draft, details: { ...draft.details, accessKey: (e.target as HTMLInputElement).value } })}>
          <button type="button" class="min-h-11 rounded border border-[var(--border-default,currentColor)] px-4 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-pressed="false" @click=${(e: Event) => toggleSecret(e, this.msg.show, this.msg.hide)}>${this.msg.show}</button></div>
        </div>
      </div>
      <div class="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-3">
        ${this.registerBotStatus === 'error' ? html`<div class="mb-2" aria-live="polite">${this.renderError(this.registerBotError, this.msg.genericError, this.msg.refusedGeneric)}</div>` : html``}
        <grouptriggeraction--ml-button-standard data-class="w-full" size="lg" .disabled=${!registrationValid} .loading=${this.registerBotStatus === 'loading'} @action=${() => this.registerBot()}><Label>${this.msg.register}</Label></grouptriggeraction--ml-button-standard>
      </div>` : html``}
      ${bot && bot.status !== 'deactivated' ? html`
        <details class="rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)] p-4">
          <summary class="min-h-11 cursor-pointer font-semibold focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]">${this.msg.agentChange}</summary>
          <div class="space-y-3"><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.agentHint}</p>
            ${this.renderAgents(agentDraft.agent.agentId, value => this.setSaveAnsweringAgentDraft({ ...agentDraft, agent: { ...agentDraft.agent, agentId: value } }))}
            ${this.saveAnsweringAgentStatus === 'error' ? this.renderError(this.saveAnsweringAgentError, this.msg.genericError, this.msg.refusedCm) : html``}
            ${this.saveAnsweringAgentStatus === 'success' ? html`<p aria-live="polite">${this.msg.agentSaved}</p>` : html``}
            <grouptriggeraction--ml-button-standard size="lg" .disabled=${!agentDraft.agent.agentId || agentDraft.agent.agentId === bot.agent?.agentId} .loading=${this.saveAnsweringAgentStatus === 'loading'} @action=${() => this.saveAnsweringAgent()}><Label>${this.msg.saveAgent}</Label></grouptriggeraction--ml-button-standard>
          </div>
        </details>
        ${bot.status === 'active' ? html`<details class="rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)] p-4">
          <summary class="min-h-11 cursor-pointer font-semibold focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]">${this.msg.pause}</summary>
          <div class="space-y-3"><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.pauseHint}</p>
            <groupentertext--ml-multiline-text .rows=${3} .required=${true} .value=${pauseDraft.details.pause.reason || ''} @input=${(e: CustomEvent<{ value: string }>) => this.setPauseBotDraft({ ...pauseDraft, details: { ...pauseDraft.details, pause: { ...pauseDraft.details.pause, reason: e.detail.value } } })}><Label>${this.msg.pauseReason}</Label></groupentertext--ml-multiline-text>
            ${this.pauseBotStatus === 'error' ? this.renderError(this.pauseBotError, this.msg.genericError, this.msg.refusedGeneric) : html``}
            <grouptriggeraction--ml-button-standard size="lg" .disabled=${!pauseDraft.details.pause.reason?.trim()} .loading=${this.pauseBotStatus === 'loading'} @action=${() => this.pauseBot()}><Label>${this.msg.pauseSubmit}</Label></grouptriggeraction--ml-button-standard>
          </div>
        </details>` : html``}
        <details class="rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)] p-4">
          <summary class="min-h-11 cursor-pointer font-semibold focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]">${this.msg.keyChange}</summary>
          <div class="space-y-3"><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.keyHint}</p>
            <label for="new-key" class="block text-sm font-medium">${this.msg.newKey}</label>
            <div class="flex gap-2"><input id="new-key" type="password" autocomplete="new-password" required class="min-h-11 min-w-0 flex-1 rounded border border-[var(--border-default,currentColor)] bg-[var(--input-bg,transparent)] px-3 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" .value=${keyDraft.details.accessKey || ''} @input=${(e: Event) => this.setReplaceAccessKeyDraft({ ...keyDraft, details: { ...keyDraft.details, accessKey: (e.target as HTMLInputElement).value } })}>
              <button type="button" class="min-h-11 rounded border border-[var(--border-default,currentColor)] px-4 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-pressed="false" @click=${(e: Event) => toggleSecret(e, this.msg.show, this.msg.hide)}>${this.msg.show}</button></div>
            <label class="flex min-h-11 items-center gap-3"><input type="checkbox" class="h-5 w-5" .checked=${keyDraft.confirmed === true} @change=${(e: Event) => this.setReplaceAccessKeyDraft({ ...keyDraft, confirmed: (e.target as HTMLInputElement).checked })}><span>${this.msg.confirmKey}</span></label>
            ${this.replaceAccessKeyStatus === 'error' ? this.renderError(this.replaceAccessKeyError, this.msg.genericError, this.msg.refusedSlack) : html``}
            ${this.replaceAccessKeyStatus === 'success' ? html`<p aria-live="polite">${this.msg.keySaved}</p>` : html``}
            <grouptriggeraction--ml-button-standard size="lg" .disabled=${!keyDraft.details.accessKey?.trim() || keyDraft.confirmed !== true} .loading=${this.replaceAccessKeyStatus === 'loading'} @action=${() => this.replaceAccessKey()}><Label>${this.msg.saveKey}</Label></grouptriggeraction--ml-button-standard>
          </div>
        </details>` : html``}
    </section>`;
  }

  private renderSetup() {
    return html`<section data-organism-id="setupGuide">
      ${!this.bot ? html`<div class="rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)] p-4 space-y-3">
        <h2 class="font-semibold">${this.msg.setup}</h2><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.setupIntro}</p>
        <groupnavigatesteps--ml-vertical-stepper .disabled=${true}>
          <Step title=${this.msg.step1} description=${this.msg.step1Detail}></Step>
          <Step title=${this.msg.step2} description=${this.msg.step2Detail}></Step>
          <Step title=${this.msg.step3} description=${this.msg.step3Detail}></Step>
          <Step title=${this.msg.step4} description=${this.msg.step4Detail}></Step>
          <Step title=${this.msg.step5} description=${this.msg.step5Detail}></Step>
        </groupnavigatesteps--ml-vertical-stepper>
      </div>` : html``}
    </section>`;
  }

  private renderActivity() {
    return html`<section data-organism-id="botActivity" class="space-y-3">
      ${this.bot ? html`<h2 class="font-semibold">${this.msg.activity}</h2>
        <p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.activityIntro}</p>
        <label class="flex min-h-11 items-center gap-3"><input type="checkbox" class="h-5 w-5" .checked=${this.pauseRefusalsOnly === true} @change=${(e: Event) => this.listBotActivity(1, false, (e.target as HTMLInputElement).checked)}><span>${this.msg.filter}</span></label>
        ${this.listBotActivityStatus === 'error' ? html`${this.renderError(this.listBotActivityError, this.msg.activityError, this.msg.refusedGeneric)}
          ${this.listBotActivityError?.code !== 'refused' ? html`<grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" @action=${() => this.listBotActivity(1, false, this.pauseRefusalsOnly)}><Label>${this.msg.retry}</Label></grouptriggeraction--ml-button-standard>` : html``}` : html``}
        <groupviewdata--ml-vertical-record-list .loading=${this.listBotActivityStatus === 'loading' && !this.activity} .hoverable=${false}>
          <Columns><Column field="outcome" header=${this.msg.result}></Column></Columns>
          <Rows>${(this.activity?.items || []).map(row => html`<Row><Cell><div class="space-y-1 py-2 break-words">
            <div class="font-medium">${this.msg[DIRECTION[row.direction]]} · ${this.msg[RESULT[row.result]]}</div>
            <div class="text-sm text-[var(--text-muted,currentColor)]">${dateTime(row.writtenAt)}</div>
            ${row.details.author.displayName ? html`<p><span class="text-[var(--text-muted,currentColor)]">${this.msg.author}: </span>${row.details.author.displayName}</p>` : html``}
            ${row.details.text ? html`<p class="whitespace-pre-wrap">${row.details.text}</p>` : html``}
            ${row.details.reason ? html`<p class="whitespace-pre-wrap"><span class="text-[var(--text-muted,currentColor)]">${this.msg.reason}: </span>${row.details.reason}</p>` : html``}
          </div></Cell></Row>`)}</Rows>
          <Empty>${this.msg.activityEmpty}</Empty><Loading>${this.msg.activityLoading}</Loading>
        </groupviewdata--ml-vertical-record-list>
        ${this.activity?.hasMore ? html`<grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" .loading=${this.listBotActivityStatus === 'loading'} @action=${() => this.listBotActivity((this.activity?.page || 0) + 1, true)}><Label>${this.msg.more}</Label></grouptriggeraction--ml-button-standard>` : html``}
        <grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" @action=${() => this.openFullAudit()}><Label>${this.msg.fullAudit}</Label></grouptriggeraction--ml-button-standard>` : html``}
    </section>`;
  }

  render() {
    this.msg = pageMessages[this.getMessageKey(pageMessages)];
    const openingError = this.getBotPageError || this.navigationError;
    return html`<main class="min-h-screen bg-[var(--page-bg,transparent)] text-[var(--text-default,currentColor)]">
      <div class="mx-auto w-full max-w-xl px-4 pt-6 pb-36 space-y-5">
        <header class="space-y-1"><h1 class="text-2xl font-semibold text-[var(--text-strong,currentColor)]">${this.msg.page}</h1><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.intro}</p></header>
        ${this.pageStatus === 'loading' || this.getBotPageStatus === 'loading' ? html`<p aria-live="polite" aria-busy="true">${this.msg.loading}</p>` : this.pageStatus === 'error' || this.getBotPageStatus === 'error' || this.navigationError ? html`
          <section class="space-y-3" aria-live="polite">
            <h2 class="font-semibold">${openingError?.code === 'client.preconditionMissing' ? this.msg.missingTitle : openingError?.code === 'refused' ? this.msg.refusedTitle : this.msg.loadError}</h2>
            ${openingError?.code === 'client.preconditionMissing' ? html`<p>${this.msg.missingBody}</p><grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" @action=${() => this.openConversations()}><Label>${this.msg.back}</Label></grouptriggeraction--ml-button-standard>` : html`
              <p>${openingError?.code === 'refused' ? this.msg.refusedGeneric : openingError?.message || this.msg.genericError}</p>
              ${openingError?.code !== 'refused' ? html`<grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" @action=${() => this.getBotPage()}><Label>${this.msg.retry}</Label></grouptriggeraction--ml-button-standard>` : html``}`}
          </section>` : html`
          ${this.renderOverview()}
          ${this.renderActions()}
          ${this.renderDetails()}
          ${this.renderForm()}
          ${this.renderSetup()}
          ${this.renderActivity()}
        `}
      </div>
    </main>`;
  }
}
