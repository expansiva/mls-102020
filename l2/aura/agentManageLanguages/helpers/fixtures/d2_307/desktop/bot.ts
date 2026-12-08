/// <mls fileReference="_102047_/l2/slack/web/desktop/page11/bot.ts" enhancement="_102020_/l2/enhancementAura"/>
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SlackBotShared } from '/_102047_/l2/slack/web/shared/bot.js';
import type { BotView, ActivityEntry, ErrorState } from '/_102047_/l2/slack/web/shared/bot.js';
import '/_102040_/l2/molecules/groupviewcard/ml-vertical-card.js';
import '/_102040_/l2/molecules/groupentertext/ml-enter-text.js';
import '/_102040_/l2/molecules/groupentertext/ml-multiline-text.js';
import '/_102040_/l2/molecules/groupselectone/ml-select-one-autocomplete.js';
import '/_102040_/l2/molecules/grouptriggeraction/ml-button-standard.js';
import '/_102040_/l2/molecules/groupviewdata/ml-vertical-record-list.js';

/// **collab_i18n_start**
const pageMessage_en = {
pageTitle: 'Slack bot',
intro: 'Manage your company’s direct-message bot and review its recent outcomes.',
loading: 'Loading bot…',
loadError: 'Bot information is unavailable',
missingTitle: 'More context is needed',
missingContext: 'This page needs company context to find the bot. Return to conversations and open the Slack module again.',
back: 'Go to conversations',
retry: 'Try again',
errorFallback: 'Something went wrong. Please try again.',
refusedTitle: 'Request not accepted',
refusedMessage: 'The connected system refused this request for this person or record.',
requiredPrefix: 'Complete the required fields:',
requiredFallback: 'Complete the required fields and try again.',
unavailable: 'Not available',
noBot: 'No bot registered',
noBotHint: 'Connect Slack direct messages to an answering agent by registering a bot.',
statusNotConfigured: 'Not configured',
statusActive: 'Active',
statusPaused: 'Paused',
statusDeactivated: 'Deactivated',
situation: 'Situation',
checkedAt: 'Checked at',
checkResult: 'Check result',
successful: 'Successful',
notChecked: 'Not yet verified',
pausedAt: 'Paused at',
pausedBy: 'Paused by',
companyAdmin: 'Company admin',
cm: 'Collab Messages',
pauseReason: 'Pause reason',
workspace: 'Slack workspace',
agent: 'Answering agent',
botName: 'Bot name',
key: 'Slack access key',
showKey: 'Show access key',
hideKey: 'Hide access key',
revealHint: 'The saved key is available only after an explicit reveal.',
revealLoading: 'Retrieving the access key…',
conversations: 'Open conversations',
audit: 'Open bot audit',
fullAudit: 'Open full audit',
setupTitle: 'Set up your Slack app',
setupIntro: 'Before registering, prepare the app and its delivery configuration.',
setup1: 'Create a Slack app for your workspace.',
setup2: 'Grant chat:write, im:history and users:read. Allow people to write to the app from the Messages tab on App Home.',
setup3: 'Copy the Slack signing secret into the platform’s External Systems settings before setting the delivery address in Slack.',
setup4: 'Copy the Slack delivery address from those settings into Slack’s event subscription settings, and subscribe to message.im.',
setup5: 'Install the app in your workspace and find the access key issued by Slack.',
registration: 'Registration',
requiredHint: 'All fields are required.',
selectAgent: 'Choose an answering agent',
noAgents: 'No eligible answering agents are available.',
agentsLoading: 'Loading answering agents…',
register: 'Register bot',
registered: 'Bot registered. Check and activate it when ready.',
agentHint: 'Selecting an agent does not change its permissions.',
changeAgent: 'Change answering agent',
saveAgent: 'Save answering agent',
agentSaved: 'Answering agent saved.',
changeKey: 'Replace access key',
newKey: 'New Slack access key',
keyWarning: 'A wrong key can stop the bot. Slack checks the replacement before it is saved; if the check fails, the current key stays in place.',
confirmKey: 'I confirm this access key replacement.',
saveKey: 'Validate and replace key',
keySaved: 'Access key replaced.',
pause: 'Pause delivery',
pauseHint: 'Delivery in both directions stops until an admin resumes the bot.',
confirmPause: 'Pause bot',
paused: 'Bot paused.',
activate: 'Check and activate',
activated: 'Slack verified and activated the bot.',
resume: 'Resume delivery',
resumed: 'Delivery resumed.',
deactivate: 'Deactivate bot',
deactivateConfirm: 'Deactivate this bot? Delivery will stop permanently. Its conversations and retained audit history remain available.',
deactivated: 'Bot deactivated. Its retained history remains available.',
historyHint: 'This bot is retired. Its conversations and retained audit remain available.',
activityTitle: 'Recent message activity',
activityHint: 'Inbound and outbound outcomes, including attempts refused while paused.',
pauseFilter: 'Show pause refusals only',
messageTime: 'Message time',
direction: 'Direction',
result: 'Result',
author: 'Author name',
message: 'Message text',
reason: 'Reason',
inbound: 'Inbound',
outbound: 'Outbound',
delivered: 'Delivered',
refused: 'Refused',
failed: 'Failed',
activityEmpty: 'No recent message outcomes.',
activityLoading: 'Loading activity…',
more: 'Load more activity'
};
type PageMessageType = typeof pageMessage_en;
const pageMessage_pt_br: PageMessageType = {
pageTitle: 'Bot do Slack',
intro: 'Gerencie o bot de mensagens diretas da sua empresa e revise seus resultados recentes.',
loading: 'Carregando bot…',
loadError: 'Informações do bot indisponíveis',
missingTitle: 'Mais contexto é necessário',
missingContext: 'Esta página precisa do contexto da empresa para encontrar o bot. Volte para as conversas e abra o módulo do Slack novamente.',
back: 'Voltar para conversas',
retry: 'Tentar novamente',
errorFallback: 'Algo deu errado. Por favor, tente novamente.',
refusedTitle: 'Solicitação não aceita',
refusedMessage: 'O sistema conectado recusou esta solicitação para esta pessoa ou registro.',
requiredPrefix: 'Complete os campos obrigatórios:',
requiredFallback: 'Complete os campos obrigatórios e tente novamente.',
unavailable: 'Indisponível',
noBot: 'Nenhum bot registrado',
noBotHint: 'Conecte mensagens diretas do Slack a um agente respondedor registrando um bot.',
statusNotConfigured: 'Não configurado',
statusActive: 'Ativo',
statusPaused: 'Pausado',
statusDeactivated: 'Desativado',
situation: 'Situação',
checkedAt: 'Verificado em',
checkResult: 'Resultado da verificação',
successful: 'Bem-sucedido',
notChecked: 'Ainda não verificado',
pausedAt: 'Pausado em',
pausedBy: 'Pausado por',
companyAdmin: 'Administrador da empresa',
cm: 'Mensagens Collab',
pauseReason: 'Motivo da pausa',
workspace: 'Workspace do Slack',
agent: 'Agente respondedor',
botName: 'Nome do bot',
key: 'Chave de acesso do Slack',
showKey: 'Mostrar chave de acesso',
hideKey: 'Ocultar chave de acesso',
revealHint: 'A chave salva está disponível somente após uma revelação explícita.',
revealLoading: 'Recuperando a chave de acesso…',
conversations: 'Abrir conversas',
audit: 'Abrir auditoria do bot',
fullAudit: 'Abrir auditoria completa',
setupTitle: 'Configure seu app do Slack',
setupIntro: 'Antes de registrar, prepare o app e sua configuração de entrega.',
setup1: 'Crie um app do Slack para seu workspace.',
setup2: 'Conceda chat:write, im:history e users:read. Permita que as pessoas escrevam para o app na aba Mensagens na Página Inicial do App.',
setup3: 'Copie o segredo de assinatura do Slack nas configurações de Sistemas Externos da plataforma antes de definir o endereço de entrega no Slack.',
setup4: 'Copie o endereço de entrega do Slack dessas configurações para as configurações de assinatura de eventos do Slack e inscreva-se em message.im.',
setup5: 'Instale o app no seu workspace e encontre a chave de acesso emitida pelo Slack.',
registration: 'Registro',
requiredHint: 'Todos os campos são obrigatórios.',
selectAgent: 'Escolha um agente respondedor',
noAgents: 'Nenhum agente respondedor elegível disponível.',
agentsLoading: 'Carregando agentes respondedores…',
register: 'Registrar bot',
registered: 'Bot registrado. Verifique e ative quando estiver pronto.',
agentHint: 'Selecionar um agente não altera suas permissões.',
changeAgent: 'Alterar agente respondedor',
saveAgent: 'Salvar agente respondedor',
agentSaved: 'Agente respondedor salvo.',
changeKey: 'Substituir chave de acesso',
newKey: 'Nova chave de acesso do Slack',
keyWarning: 'Uma chave errada pode parar o bot. O Slack verifica a substituição antes de salvar; se a verificação falhar, a chave atual permanece.',
confirmKey: 'Confirmo esta substituição da chave de acesso.',
saveKey: 'Validar e substituir chave',
keySaved: 'Chave de acesso substituída.',
pause: 'Pausar entrega',
pauseHint: 'A entrega em ambas as direções para até que um administrador retome o bot.',
confirmPause: 'Pausar bot',
paused: 'Bot pausado.',
activate: 'Verificar e ativar',
activated: 'Slack verificou e ativou o bot.',
resume: 'Retomar entrega',
resumed: 'Entrega retomada.',
deactivate: 'Desativar bot',
deactivateConfirm: 'Desativar este bot? A entrega será parada permanentemente. Suas conversas e histórico de auditoria retido permanecem disponíveis.',
deactivated: 'Bot desativado. Seu histórico retido permanece disponível.',
historyHint: 'Este bot está aposentado. Suas conversas e auditoria retida permanecem disponíveis.',
activityTitle: 'Atividade recente de mensagens',
activityHint: 'Resultados de mensagens recebidas e enviadas, incluindo tentativas recusadas enquanto pausado.',
pauseFilter: 'Mostrar apenas recusas por pausa',
messageTime: 'Hora da mensagem',
direction: 'Direção',
result: 'Resultado',
author: 'Nome do autor',
message: 'Texto da mensagem',
reason: 'Motivo',
inbound: 'Entrada',
outbound: 'Saída',
delivered: 'Entregue',
refused: 'Recusado',
failed: 'Falhou',
activityEmpty: 'Nenhum resultado recente de mensagem.',
activityLoading: 'Carregando atividade…',
more: 'Carregar mais atividade'
};
const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en, 'pt-br': pageMessage_pt_br };
/// **collab_i18n_end**

const statusKeys: Record<BotView['status'], keyof PageMessageType> = {
  notConfigured: 'statusNotConfigured', active: 'statusActive', paused: 'statusPaused', deactivated: 'statusDeactivated'
};
const directionKeys: Record<ActivityEntry['direction'], keyof PageMessageType> = { inbound: 'inbound', outbound: 'outbound' };
const resultKeys: Record<ActivityEntry['result'], keyof PageMessageType> = { delivered: 'delivered', refused: 'refused', failed: 'failed' };

function formatDate(value: string): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(document.documentElement.lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function missingLabels(error: ErrorState, msg: PageMessageType): string {
  if (!error || typeof error.details !== 'object' || error.details === null || !('stateKeys' in error.details)) return msg.requiredFallback;
  const keys = (error.details as { stateKeys?: unknown }).stateKeys;
  if (!Array.isArray(keys)) return msg.requiredFallback;
  const labels: string[] = [];
  for (const key of keys) {
    if (typeof key !== 'string') continue;
    let label = '';
    if (key.endsWith('details.name') || key === 'name') label = msg.botName;
    else if (key.endsWith('details.accessKey') || key === 'accessKey') label = msg.key;
    else if (key.endsWith('agent.agentId') || key === 'agentId') label = msg.agent;
    else if (key.endsWith('pause.reason') || key === 'reason') label = msg.pauseReason;
    else if (key.endsWith('confirmed')) label = msg.confirmKey;
    if (label && !labels.includes(label)) labels.push(label);
  }
  return labels.length ? `${msg.requiredPrefix} ${labels.join(', ')}` : msg.requiredFallback;
}

function togglePassword(event: Event, show: string, hide: string): void {
  const button = event.currentTarget as HTMLButtonElement;
  const input = button.parentElement?.querySelector('input');
  if (!input) return;
  const visible = input.type === 'password';
  input.type = visible ? 'text' : 'password';
  button.setAttribute('aria-pressed', String(visible));
  button.textContent = visible ? hide : show;
}

@customElement('slack--web--desktop--page11--bot-102047')
export class SlackDesktopPage11BotPage extends SlackBotShared {
  private msg: PageMessageType = pageMessage_en;

  private error(error: ErrorState) {
    if (!error) return html``;
    const refused = error.code === 'refused';
    const text = refused ? this.msg.refusedMessage : error.code === 'client.requiredMissing' ? missingLabels(error, this.msg) : error.message || this.msg.errorFallback;
    return html`<div class="my-3 rounded-lg border border-[var(--border-default,currentColor)] px-4 py-3 text-sm text-[var(--text-default,currentColor)]" role="alert">
      ${refused ? html`<p class="font-semibold">${this.msg.refusedTitle}</p>` : ''}<p>${text}</p>
    </div>`;
  }

  private agentPicker(value: string | null, change: (value: string | null) => void) {
    return html`
      <groupselectone--ml-select-one-autocomplete .value=${value} .required=${true}
        .loading=${this.listAnsweringAgentsStatus === 'loading'} .placeholder=${this.msg.selectAgent}
        @change=${(e: CustomEvent<{ value: string | null }>) => change(e.detail.value)}>
        <Label>${this.msg.agent}</Label>
        <Helper>${this.msg.agentHint}</Helper>
        ${this.agents.map(agent => html`<Item value=${agent.agentId}>${agent.name}</Item>`)}
        <Empty>${this.msg.noAgents}</Empty>
      </groupselectone--ml-select-one-autocomplete>
      ${this.listAnsweringAgentsStatus === 'loading' ? html`<p class="text-sm" role="status">${this.msg.agentsLoading}</p>` : ''}
      ${this.error(this.listAnsweringAgentsError)}
      ${this.listAnsweringAgentsStatus === 'error' && this.listAnsweringAgentsError?.code !== 'refused' ? html`<grouptriggeraction--ml-button-standard data-variant="secondary" @action=${() => this.listAnsweringAgents()}><Label>${this.msg.retry}</Label></grouptriggeraction--ml-button-standard>` : ''}`;
  }

  private secretInput(id: string, label: string, value: string | null, onInput: (value: string) => void, disabled: boolean) {
    return html`<div class="space-y-2">
      <label for=${id} class="block text-sm font-medium">${label} <span aria-hidden="true">*</span></label>
      <div class="flex gap-2">
        <input id=${id} class="min-w-0 flex-1 rounded-md border border-[var(--border-default,currentColor)] bg-[var(--input-bg,transparent)] px-3 py-2 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" type="password" autocomplete="new-password" required .value=${value || ''} ?disabled=${disabled} @input=${(e: Event) => onInput((e.target as HTMLInputElement).value)}>
        <button type="button" class="rounded-md border border-[var(--border-default,currentColor)] px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-pressed="false" @click=${(e: Event) => togglePassword(e, this.msg.showKey, this.msg.hideKey)}>${this.msg.showKey}</button>
      </div>
    </div>`;
  }

  private overview() {
    const bot = this.bot;
    return html`<section data-organism-id="botOverview">
      <groupviewcard--ml-vertical-card>
        <CardContent>
          ${bot ? html`<div class="flex flex-wrap items-start justify-between gap-5">
            <div><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.situation}</p><p class="mt-1 inline-flex rounded-full bg-[var(--status-neutral-bg,transparent)] px-3 py-1 text-sm font-semibold text-[var(--status-neutral-text,currentColor)]">${this.msg[statusKeys[bot.status]]}</p></div>
            <div><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.checkedAt}</p><p class="mt-1 font-medium">${bot.details.activationCheck ? formatDate(bot.details.activationCheck.checkedAt) : this.msg.notChecked}</p></div>
            ${bot.details.activationCheck ? html`<div><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.checkResult}</p><p class="mt-1 font-medium">${this.msg.successful}</p></div>` : ''}
            ${bot.status === 'paused' && bot.details.pause ? html`<div><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.pausedAt}</p><p class="mt-1 font-medium">${formatDate(bot.details.pause.pausedAt)}</p></div>` : ''}
          </div>` : html`<p class="font-semibold">${this.msg.noBot}</p><p class="mt-1 text-sm text-[var(--text-muted,currentColor)]">${this.msg.noBotHint}</p>`}
        </CardContent>
      </groupviewcard--ml-vertical-card>
    </section>`;
  }

  private details() {
    const bot = this.bot;
    if (!bot) return html`<section data-organism-id="botDetails"></section>`;
    return html`<section data-organism-id="botDetails" class="space-y-4">
      <groupviewcard--ml-vertical-card><CardContent>
        <dl class="grid gap-4 sm:grid-cols-2">
          <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.botName}</dt><dd class="mt-1 font-medium">${bot.details.name}</dd></div>
          <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.workspace}</dt><dd class="mt-1 font-medium">${bot.details.workspaceName || this.msg.unavailable}</dd></div>
          <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.agent}</dt><dd class="mt-1 font-medium">${bot.agent?.name || this.msg.unavailable}</dd></div>
          ${bot.status === 'paused' && bot.details.pause ? html`
            <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.pausedBy}</dt><dd class="mt-1 font-medium">${bot.details.pause.source === 'cm' ? this.msg.cm : this.msg.companyAdmin}</dd></div>
            <div class="sm:col-span-2"><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.pauseReason}</dt><dd class="mt-1 whitespace-pre-wrap">${bot.details.pause.reason}</dd></div>` : ''}
        </dl>
        ${bot.status === 'deactivated' ? html`<p class="mt-4 text-sm text-[var(--text-muted,currentColor)]">${this.msg.historyHint}</p>` : html`
          <div class="mt-5 border-t border-[var(--border-subtle,currentColor)] pt-4">
            <label for="saved-key" class="block text-sm font-medium">${this.msg.key}</label>
            <p class="mt-1 text-sm text-[var(--text-muted,currentColor)]">${this.msg.revealHint}</p>
            <div class="mt-2 flex gap-2">
              <input id="saved-key" class="min-w-0 flex-1 rounded-md border border-[var(--border-default,currentColor)] bg-[var(--input-bg,transparent)] px-3 py-2" type="password" autocomplete="new-password" readonly .value=${this.accessKey}>
              <button type="button" class="rounded-md border border-[var(--border-default,currentColor)] px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-pressed="false" ?disabled=${this.revealAccessKeyStatus === 'loading'} @click=${(e: Event) => { const button = e.currentTarget as HTMLButtonElement; const input = button.parentElement?.querySelector('input'); if (input?.type === 'password' && this.revealAccessKeyStatus !== 'success') this.revealAccessKey(); togglePassword(e, this.msg.showKey, this.msg.hideKey); }}>${this.msg.showKey}</button>
            </div>
            ${this.revealAccessKeyStatus === 'loading' ? html`<p role="status" class="mt-2 text-sm">${this.msg.revealLoading}</p>` : ''}
            ${this.error(this.revealAccessKeyError)}
          </div>`}
      </CardContent></groupviewcard--ml-vertical-card>
      <div class="flex flex-wrap gap-2">
        <grouptriggeraction--ml-button-standard data-variant="secondary" @action=${() => this.openConversations()}><Label>${this.msg.conversations}</Label></grouptriggeraction--ml-button-standard>
        <grouptriggeraction--ml-button-standard data-variant="secondary" @action=${() => this.openAudit()}><Label>${this.msg.audit}</Label></grouptriggeraction--ml-button-standard>
      </div>
    </section>`;
  }

  private actions() {
    const bot = this.bot;
    return html`<section data-organism-id="botActions" class="space-y-3" aria-live="polite">
      ${bot?.status === 'notConfigured' ? html`
        <grouptriggeraction--ml-button-standard data-variant="secondary" .loading=${this.activateBotStatus === 'loading'} @action=${() => this.activateBot()}><Label>${this.msg.activate}</Label></grouptriggeraction--ml-button-standard>
        ${this.error(this.activateBotError)}` : ''}
      ${bot?.status === 'paused' ? html`
        <grouptriggeraction--ml-button-standard data-variant="secondary" .loading=${this.resumeBotStatus === 'loading'} @action=${() => this.resumeBot()}><Label>${this.msg.resume}</Label></grouptriggeraction--ml-button-standard>
        ${this.error(this.resumeBotError)}` : ''}
      ${bot && bot.status !== 'deactivated' ? html`
        <grouptriggeraction--ml-button-standard data-variant="danger" .loading=${this.deactivateBotStatus === 'loading'} @action=${() => { if (window.confirm(`${bot.details.name}: ${this.msg.deactivateConfirm}`)) this.deactivateBot(); }}><Label>${this.msg.deactivate}</Label></grouptriggeraction--ml-button-standard>
        ${this.error(this.deactivateBotError)}` : ''}
      ${this.registerBotStatus === 'success' ? html`<p>${this.msg.registered}</p>` : ''}
      ${this.activateBotStatus === 'success' ? html`<p>${this.msg.activated}</p>` : ''}
      ${this.pauseBotStatus === 'success' ? html`<p>${this.msg.paused}</p>` : ''}
      ${this.resumeBotStatus === 'success' ? html`<p>${this.msg.resumed}</p>` : ''}
      ${this.deactivateBotStatus === 'success' ? html`<p>${this.msg.deactivated}</p>` : ''}
    </section>`;
  }

  private setup() {
    return html`<section data-organism-id="setupGuide" class="rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-alt-bg,transparent)] p-5">
      <h2 class="text-lg font-semibold">${this.msg.setupTitle}</h2>
      <p class="mt-1 text-sm text-[var(--text-muted,currentColor)]">${this.msg.setupIntro}</p>
      <ol class="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed">
        <li>${this.msg.setup1}</li><li>${this.msg.setup2}</li><li>${this.msg.setup3}</li><li>${this.msg.setup4}</li><li>${this.msg.setup5}</li>
      </ol>
    </section>`;
  }

  private forms() {
    const bot = this.bot;
    const register = this.registerBotDraft;
    const pause = this.pauseBotDraft;
    const agent = this.saveAnsweringAgentDraft;
    const key = this.replaceAccessKeyDraft;
    return html`<section data-organism-id="botForm" class="space-y-4">
      ${!bot || bot.status === 'deactivated' ? html`
        <div class="rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-6 space-y-5">
          <div><h2 class="text-lg font-semibold">${this.msg.registration}</h2><p class="mt-1 text-sm text-[var(--text-muted,currentColor)]">${this.msg.requiredHint}</p></div>
          <groupentertext--ml-enter-text .value=${register.details.name || ''} .required=${true} .disabled=${this.registerBotStatus === 'loading'} @input=${(e: CustomEvent<{ value: string }>) => this.setRegisterBotDraft({ ...register, details: { ...register.details, name: e.detail.value } })}><Label>${this.msg.botName}</Label></groupentertext--ml-enter-text>
          ${this.agentPicker(register.agent.agentId, value => this.setRegisterBotDraft({ ...register, agent: { ...register.agent, agentId: value } }))}
          ${this.secretInput('registration-key', this.msg.key, register.details.accessKey, value => this.setRegisterBotDraft({ ...register, details: { ...register.details, accessKey: value } }), this.registerBotStatus === 'loading')}
          ${this.error(this.registerBotError)}
          <grouptriggeraction--ml-button-standard .loading=${this.registerBotStatus === 'loading'} .disabled=${!register.details.name?.trim() || !register.details.accessKey?.trim() || !register.agent.agentId} @action=${() => this.registerBot()}><Label>${this.msg.register}</Label></grouptriggeraction--ml-button-standard>
        </div>` : html`
        ${bot.status === 'active' ? html`<details class="rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-5">
          <summary class="cursor-pointer font-semibold focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]">${this.msg.pause}</summary>
          <div class="mt-4 space-y-4"><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.pauseHint}</p>
            <groupentertext--ml-multiline-text .rows=${3} .required=${true} .value=${pause.details.pause.reason || ''} .disabled=${this.pauseBotStatus === 'loading'} @input=${(e: CustomEvent<{ value: string }>) => this.setPauseBotDraft({ ...pause, details: { ...pause.details, pause: { ...pause.details.pause, reason: e.detail.value } } })}><Label>${this.msg.pauseReason}</Label></groupentertext--ml-multiline-text>
            ${this.error(this.pauseBotError)}
            <grouptriggeraction--ml-button-standard .loading=${this.pauseBotStatus === 'loading'} .disabled=${!pause.details.pause.reason?.trim()} @action=${() => this.pauseBot()}><Label>${this.msg.confirmPause}</Label></grouptriggeraction--ml-button-standard>
          </div></details>` : ''}
        <details class="rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-5">
          <summary class="cursor-pointer font-semibold focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]">${this.msg.changeAgent}</summary>
          <div class="mt-4 space-y-4">${this.agentPicker(agent.agent.agentId, value => this.setSaveAnsweringAgentDraft({ ...agent, agent: { ...agent.agent, agentId: value } }))}
            ${this.error(this.saveAnsweringAgentError)}
            ${this.saveAnsweringAgentStatus === 'success' ? html`<p role="status">${this.msg.agentSaved}</p>` : ''}
            <grouptriggeraction--ml-button-standard .loading=${this.saveAnsweringAgentStatus === 'loading'} .disabled=${!agent.agent.agentId || agent.agent.agentId === bot.agent?.agentId} @action=${() => this.saveAnsweringAgent()}><Label>${this.msg.saveAgent}</Label></grouptriggeraction--ml-button-standard>
          </div></details>
        <details class="rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-5">
          <summary class="cursor-pointer font-semibold focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]">${this.msg.changeKey}</summary>
          <div class="mt-4 space-y-4"><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.keyWarning}</p>
            ${this.secretInput('replacement-key', this.msg.newKey, key.details.accessKey, value => this.setReplaceAccessKeyDraft({ ...key, details: { ...key.details, accessKey: value } }), this.replaceAccessKeyStatus === 'loading')}
            <label class="flex items-start gap-2 text-sm"><input type="checkbox" class="mt-1 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" .checked=${key.confirmed === true} ?disabled=${this.replaceAccessKeyStatus === 'loading'} @change=${(e: Event) => this.setReplaceAccessKeyDraft({ ...key, confirmed: (e.target as HTMLInputElement).checked })}>${this.msg.confirmKey}</label>
            ${this.error(this.replaceAccessKeyError)}
            ${this.replaceAccessKeyStatus === 'success' ? html`<p role="status">${this.msg.keySaved}</p>` : ''}
            <grouptriggeraction--ml-button-standard .loading=${this.replaceAccessKeyStatus === 'loading'} .disabled=${!key.details.accessKey?.trim() || key.confirmed !== true} @action=${() => this.replaceAccessKey()}><Label>${this.msg.saveKey}</Label></grouptriggeraction--ml-button-standard>
          </div></details>`}
    </section>`;
  }

  private activitySection() {
    return html`<section data-organism-id="botActivity" class="space-y-4 border-t border-[var(--border-subtle,currentColor)] pt-7">
      <div class="flex flex-wrap items-start justify-between gap-3"><div><h2 class="text-lg font-semibold">${this.msg.activityTitle}</h2><p class="mt-1 text-sm text-[var(--text-muted,currentColor)]">${this.msg.activityHint}</p></div>
        <grouptriggeraction--ml-button-standard data-variant="secondary" @action=${() => this.openFullAudit()}><Label>${this.msg.fullAudit}</Label></grouptriggeraction--ml-button-standard>
      </div>
      <label class="inline-flex items-center gap-2 text-sm"><input type="checkbox" .checked=${this.pauseRefusalsOnly === true} ?disabled=${this.listBotActivityStatus === 'loading'} class="focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @change=${(e: Event) => this.listBotActivity(1, false, (e.target as HTMLInputElement).checked)}>${this.msg.pauseFilter}</label>
      ${this.error(this.listBotActivityError)}
      ${this.listBotActivityStatus === 'error' && this.listBotActivityError?.code !== 'refused' ? html`<grouptriggeraction--ml-button-standard data-variant="secondary" @action=${() => this.listBotActivity(1, false, this.pauseRefusalsOnly)}><Label>${this.msg.retry}</Label></grouptriggeraction--ml-button-standard>` : ''}
      <groupviewdata--ml-vertical-record-list .loading=${this.listBotActivityStatus === 'loading'} .hoverable=${false}>
        <Columns><Column field="writtenAt" header=${this.msg.messageTime}></Column><Column field="outcome" header=${this.msg.result}></Column></Columns>
        <Rows>${(this.activity?.items || []).map(entry => html`<Row>
          <Cell><time datetime=${entry.writtenAt}>${formatDate(entry.writtenAt)}</time></Cell>
          <Cell><div class="space-y-1"><p class="font-semibold">${this.msg[directionKeys[entry.direction]]} · ${this.msg[resultKeys[entry.result]]}</p>
            ${entry.details.author.displayName ? html`<p class="text-sm">${this.msg.author}: ${entry.details.author.displayName}</p>` : ''}
            ${entry.details.text ? html`<p class="whitespace-pre-wrap text-sm">${entry.details.text}</p>` : ''}
            ${entry.details.reason ? html`<p class="whitespace-pre-wrap text-sm">${this.msg.reason}: ${entry.details.reason}</p>` : ''}
          </div></Cell>
        </Row>`)}</Rows>
        <Empty>${this.msg.activityEmpty}</Empty><Loading>${this.msg.activityLoading}</Loading>
      </groupviewdata--ml-vertical-record-list>
      ${this.activity?.hasMore ? html`<grouptriggeraction--ml-button-standard data-variant="secondary" .loading=${this.listBotActivityStatus === 'loading'} @action=${() => this.listBotActivity((this.activity?.page || 0) + 1, true)}><Label>${this.msg.more}</Label></grouptriggeraction--ml-button-standard>` : ''}
    </section>`;
  }

  render() {
    this.msg = pageMessages[this.getMessageKey(pageMessages)];
    const openingError = this.getBotPageError || this.navigationError;
    const missing = openingError?.code === 'client.preconditionMissing';
    return html`<main class="min-h-screen bg-[var(--page-bg,transparent)] px-8 py-10 text-[var(--text-default,currentColor)]">
      <div class="mx-auto max-w-3xl space-y-7">
        <header class="space-y-2"><p class="text-sm font-medium text-[var(--text-muted,currentColor)]">${this.msg.pageTitle}</p>
          <h1 class="text-3xl font-semibold tracking-tight text-[var(--text-strong,currentColor)]">${this.bot?.details.name || this.msg.noBot}</h1>
          <p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.intro}</p>
        </header>
        ${this.pageStatus === 'loading' || this.getBotPageStatus === 'loading' ? html`<p role="status" aria-busy="true">${this.msg.loading}</p>` : openingError && (this.pageStatus === 'error' || !this.bot) ? html`
          <section class="rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-6" aria-live="polite">
            <h2 class="text-lg font-semibold">${missing ? this.msg.missingTitle : openingError.code === 'refused' ? this.msg.refusedTitle : this.msg.loadError}</h2>
            ${missing ? html`<p class="mt-2">${this.msg.missingContext}</p><div class="mt-4"><grouptriggeraction--ml-button-standard data-variant="secondary" @action=${() => this.openConversations()}><Label>${this.msg.back}</Label></grouptriggeraction--ml-button-standard></div>` : html`${this.error(openingError)}${openingError.code !== 'refused' ? html`<grouptriggeraction--ml-button-standard data-variant="secondary" @action=${() => this.getBotPage()}><Label>${this.msg.retry}</Label></grouptriggeraction--ml-button-standard>` : ''}`}
          </section>` : html`
          ${this.overview()}
          ${this.actions()}
          ${this.details()}
          ${this.forms()}
          ${!this.bot || this.bot.status === 'deactivated' ? this.setup() : html`<section data-organism-id="setupGuide"></section>`}
          ${this.bot ? this.activitySection() : html`<section data-organism-id="botActivity"></section>`}
        `}
      </div>
    </main>`;
  }
}
