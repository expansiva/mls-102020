/// <mls fileReference="_102047_/l2/slack/web/desktop/page11/conversations.ts" enhancement="_102020_/l2/enhancementAura"/>
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SlackConversationsShared } from '/_102047_/l2/slack/web/shared/conversations.js';
import type { ErrorState, ConversationRow, AuditEntry } from '/_102047_/l2/slack/web/shared/conversations.js';
import '/_102040_/l2/molecules/groupsearchcontent/ml-search-bar.js';
import '/_102040_/l2/molecules/groupviewtable/ml-data-table.js';
import '/_102040_/l2/molecules/groupviewtable/ml-view-table.js';
import '/_102040_/l2/molecules/groupviewcard/ml-profile-card.js';
import '/_102040_/l2/molecules/groupnotifyuser/ml-contextual-feedback.js';
import '/_102040_/l2/molecules/groupentertext/ml-multiline-text.js';
import '/_102040_/l2/molecules/grouptriggeraction/ml-button-standard.js';

/// **collab_i18n_start**
const pageMessage_en = {
title: 'Slack conversations',
intro: 'Find a direct conversation and review its delivery status and recent activity.',
queue: 'Conversations',
search: 'Slack display name',
searchPlaceholder: 'Search by display name',
searchHelper: 'Conversations remain available after a bot is deactivated.',
participant: 'Slack display name',
status: 'Conversation status',
lastMessage: 'Last message date',
firstMessage: 'First message date',
open: 'Open',
blocked: 'Blocked',
noDate: 'Not available',
noConversations: 'No conversations found for this search.',
loadingConversations: 'Loading conversations…',
loadMore: 'Load more',
noSelection: 'Select a conversation to review its details and recent activity.',
loadingDetail: 'Loading conversation…',
detailError: 'The conversation could not be loaded.',
listError: 'The conversations could not be loaded.',
activityError: 'Recent activity could not be loaded.',
commandError: 'The conversation could not be updated.',
missingTitle: 'A required context is missing',
missingContext: 'This page needs its company context to load conversations. Go back to the previous page and open it again.',
back: 'Go back',
errorTitle: 'Something went wrong',
retry: 'Try again',
required: 'Complete the required fields:',
conversation: 'Conversation',
identification: 'Identification from Collab-messages',
identificationNote: 'For display and audit only; it does not determine access or delivery.',
anonymous: 'Anonymous',
employee: 'Employee',
externalCustomer: 'External customer',
employeeEmail: 'Employee email',
customerName: 'Customer display name',
blockedNotice: 'Current block',
blockSource: 'Blocked by',
companyAdmin: 'Company Admin',
cm: 'Collab-messages',
blocker: 'Name of blocker',
blockedAt: 'Blocked at',
blockReason: 'Block reason',
actions: 'Delivery controls',
reasonHint: 'A nonblank reason is required. Blocking refuses messages in both directions.',
block: 'Block conversation',
unblock: 'Unblock conversation',
unblockHint: 'Reopening clears the current block. Messages can be delivered when the bot is active.',
blockedSuccess: 'Conversation blocked.',
unblockedSuccess: 'Conversation unblocked.',
activity: 'Recent activity',
activityHint: 'Recent audited inbound messages and outbound requests.',
audit: 'Open full audit',
messageTime: 'Message time',
direction: 'Direction',
result: 'Result',
messageText: 'Message text',
inbound: 'Inbound',
outbound: 'Outbound',
delivered: 'Delivered',
refused: 'Refused',
failed: 'Failed',
noActivity: 'No recent audited activity.',
loadingActivity: 'Loading recent activity…',
entryDetails: 'Selected audit record',
author: 'Author name',
reason: 'Reason',
noText: 'Not available'
};
type PageMessageType = typeof pageMessage_en;
const pageMessage_pt_br: PageMessageType = {
title: 'Conversas do Slack',
intro: 'Encontre uma conversa direta e revise seu status de entrega e atividade recente.',
queue: 'Conversas',
search: 'Nome exibido no Slack',
searchPlaceholder: 'Pesquisar por nome exibido',
searchHelper: 'As conversas permanecem disponíveis após a desativação do bot.',
participant: 'Nome exibido no Slack',
status: 'Status da conversa',
lastMessage: 'Data da última mensagem',
firstMessage: 'Data da primeira mensagem',
open: 'Aberta',
blocked: 'Bloqueada',
noDate: 'Não disponível',
noConversations: 'Nenhuma conversa encontrada para esta pesquisa.',
loadingConversations: 'Carregando conversas…',
loadMore: 'Carregar mais',
noSelection: 'Selecione uma conversa para revisar seus detalhes e atividade recente.',
loadingDetail: 'Carregando conversa…',
detailError: 'Não foi possível carregar a conversa.',
listError: 'Não foi possível carregar as conversas.',
activityError: 'Não foi possível carregar a atividade recente.',
commandError: 'Não foi possível atualizar a conversa.',
missingTitle: 'Um contexto obrigatório está faltando',
missingContext: 'Esta página precisa do contexto da empresa para carregar as conversas. Volte para a página anterior e abra-a novamente.',
back: 'Voltar',
errorTitle: 'Algo deu errado',
retry: 'Tentar novamente',
required: 'Complete os campos obrigatórios:',
conversation: 'Conversa',
identification: 'Identificação do Collab-messages',
identificationNote: 'Apenas para exibição e auditoria; não determina acesso ou entrega.',
anonymous: 'Anônimo',
employee: 'Funcionário',
externalCustomer: 'Cliente externo',
employeeEmail: 'Email do funcionário',
customerName: 'Nome exibido do cliente',
blockedNotice: 'Bloqueio atual',
blockSource: 'Bloqueado por',
companyAdmin: 'Administrador da empresa',
cm: 'Collab-messages',
blocker: 'Nome do bloqueador',
blockedAt: 'Bloqueado em',
blockReason: 'Motivo do bloqueio',
actions: 'Controles de entrega',
reasonHint: 'Um motivo não vazio é obrigatório. Bloquear recusa mensagens em ambas as direções.',
block: 'Bloquear conversa',
unblock: 'Desbloquear conversa',
unblockHint: 'Reabrir limpa o bloqueio atual. Mensagens podem ser entregues quando o bot está ativo.',
blockedSuccess: 'Conversa bloqueada.',
unblockedSuccess: 'Conversa desbloqueada.',
activity: 'Atividade recente',
activityHint: 'Mensagens auditadas recentes recebidas e solicitações enviadas.',
audit: 'Abrir auditoria completa',
messageTime: 'Hora da mensagem',
direction: 'Direção',
result: 'Resultado',
messageText: 'Texto da mensagem',
inbound: 'Recebida',
outbound: 'Enviada',
delivered: 'Entregue',
refused: 'Recusada',
failed: 'Falhou',
noActivity: 'Nenhuma atividade auditada recente.',
loadingActivity: 'Carregando atividade recente…',
entryDetails: 'Registro de auditoria selecionado',
author: 'Nome do autor',
reason: 'Motivo',
noText: 'Não disponível'
};
const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en, 'pt-br': pageMessage_pt_br };
/// **collab_i18n_end**

const statusKey: Record<ConversationRow['status'], keyof PageMessageType> = { open: 'open', blocked: 'blocked' };
const directionKey: Record<AuditEntry['direction'], keyof PageMessageType> = { inbound: 'inbound', outbound: 'outbound' };
const resultKey: Record<AuditEntry['result'], keyof PageMessageType> = { delivered: 'delivered', refused: 'refused', failed: 'failed' };

function dateTime(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : new Intl.DateTimeFormat(document.documentElement.lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function requiredLabels(error: NonNullable<ErrorState>, messages: PageMessageType): string {
  const details = error.details;
  if (typeof details !== 'object' || details === null || !('stateKeys' in details) || !Array.isArray(details.stateKeys)) return messages.blockReason;
  const keys: Record<string, string> = {
    'blockConversationDraft.details.block.reason': messages.blockReason,
    'details.block.reason': messages.blockReason,
    'reason': messages.blockReason,
    'blockConversationDraft.id': messages.conversation,
    'blockConversationDraft.version': messages.conversation,
    'id': messages.conversation,
    'version': messages.conversation
  };
  const labels = details.stateKeys.map((key: unknown) => typeof key === 'string' ? keys[key] : undefined).filter((label: string | undefined): label is string => Boolean(label));
  return labels.length ? Array.from(new Set(labels)).join(', ') : messages.blockReason;
}

@customElement('slack--web--desktop--page11--conversations-102047')
export class SlackDesktopPage11ConversationsPage extends SlackConversationsShared {
  private msg: PageMessageType = pageMessage_en;

  private renderError(error: ErrorState, fallback: string, retry: () => void, opening = false) {
    if (!error) return html``;
    const missing = opening && error.code === 'client.preconditionMissing';
    const message = missing ? this.msg.missingContext : error.code === 'client.requiredMissing'
      ? `${this.msg.required} ${requiredLabels(error, this.msg)}`
      : error.message || fallback;
    return html`<div class="space-y-3" aria-live="polite">
      <groupnotifyuser--ml-contextual-feedback type="error" .visible=${true} .dismissible=${false}>
        <Title>${missing ? this.msg.missingTitle : this.msg.errorTitle}</Title>
        <Message>${message}</Message>
      </groupnotifyuser--ml-contextual-feedback>
      ${missing ? html`<button type="button" class="min-h-11 rounded border px-3 focus-visible:ring-2 border-[var(--button-secondary-border,currentColor)] text-[var(--link-text,currentColor)]" @click=${() => window.history.back()}>${this.msg.back}</button>` : html`
        <grouptriggeraction--ml-button-standard data-variant="secondary" size="sm" @action=${retry}><Label>${this.msg.retry}</Label></grouptriggeraction--ml-button-standard>`}
    </div>`;
  }

  private renderQueue() {
    const rows = this.conversations?.items ?? [];
    const index = rows.findIndex(row => row.id === this.selectedSlackConversation);
    const loading = this.listConversationsStatus === 'loading' || this.pageStatus === 'loading';
    return html`<section data-organism-id="conversationList" class="min-w-0 rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-4 space-y-4">
      <h2 class="text-lg font-semibold text-[var(--text-strong,currentColor)]">${this.msg.queue}</h2>
      <groupsearchcontent--ml-search-bar .value=${this.slackDisplayName} .placeholder=${this.msg.searchPlaceholder} .loading=${loading}
        @search=${(e: CustomEvent<{ query: string }>) => this.listConversations(e.detail.query || null, 1)}
        @change=${(e: CustomEvent<{ value: string | null }>) => this.listConversations(e.detail.value, 1)}
        @clear=${() => this.listConversations(null, 1)}>
        <Label>${this.msg.search}</Label><Helper>${this.msg.searchHelper}</Helper>
      </groupsearchcontent--ml-search-bar>
      ${this.listConversationsStatus === 'error' || this.pageStatus === 'error' ? this.renderError(this.listConversationsError, this.msg.listError, () => { void this.listConversations(this.slackDisplayName, 1); }, true) : html``}
      <groupviewtable--ml-data-table .value=${index < 0 ? '' : String(index)} .loading=${loading} .selectable=${false}
        @rowClick=${(e: CustomEvent<{ index: number }>) => { const row = rows[e.detail.index]; if (row) void this.selectConversation(row.id); }}>
        <TableHeader><TableRow>
          <TableHead key="participant">${this.msg.participant}</TableHead>
          <TableHead key="status">${this.msg.status}</TableHead>
          <TableHead key="last">${this.msg.lastMessage}</TableHead>
        </TableRow></TableHeader>
        <TableBody>${rows.map(row => html`<TableRow key=${row.id}>
          <TableCell>${row.slackDisplayName}</TableCell>
          <TableCell>${this.msg[statusKey[row.status]]}</TableCell>
          <TableCell>${dateTime(row.lastMessageAt, this.msg.noDate)}</TableCell>
        </TableRow>`)}</TableBody>
        <Empty>${this.msg.noConversations}</Empty><Loading>${this.msg.loadingConversations}</Loading>
      </groupviewtable--ml-data-table>
      ${this.conversations?.hasMore ? html`<grouptriggeraction--ml-button-standard data-variant="secondary" .loading=${loading} @action=${() => this.listConversations(this.slackDisplayName, (this.conversations?.page ?? 1) + 1, true)}><Label>${this.msg.loadMore}</Label></grouptriggeraction--ml-button-standard>` : html``}
    </section>`;
  }

  private renderDetail() {
    const item = this.conversation;
    const identification = item?.details.identification;
    const block = item?.details.block;
    return html`<section data-organism-id="conversationDetail" class="min-w-0 space-y-4">
      ${this.getConversationStatus === 'loading' ? html`<p role="status">${this.msg.loadingDetail}</p>` : html``}
      ${this.getConversationStatus === 'error' ? this.renderError(this.getConversationError, this.msg.detailError, () => { void this.getConversation(); }) : html``}
      ${item && this.getConversationStatus !== 'loading' && this.getConversationStatus !== 'error' ? html`
        <groupviewcard--ml-profile-card>
          <CardHeader><CardTitle>${item.slackDisplayName}</CardTitle><CardDescription>${this.msg[statusKey[item.status]]}</CardDescription></CardHeader>
          <CardContent>
            <dl class="grid grid-cols-2 gap-4 text-sm">
              <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.firstMessage}</dt><dd>${dateTime(item.details.firstMessageAt, this.msg.noDate)}</dd></div>
              <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.lastMessage}</dt><dd>${dateTime(item.lastMessageAt, this.msg.noDate)}</dd></div>
              <div class="col-span-2"><dt class="text-[var(--text-muted,currentColor)]">${this.msg.identification}</dt>
                <dd>${identification ? this.msg[identification.kind === 'employee' ? 'employee' : 'externalCustomer'] : this.msg.anonymous}</dd>
                ${identification?.kind === 'employee' ? html`<dt class="mt-2 text-[var(--text-muted,currentColor)]">${this.msg.employeeEmail}</dt><dd>${identification.employeeEmail || this.msg.noDate}</dd>` : html``}
                ${identification?.kind === 'externalCustomer' ? html`<dt class="mt-2 text-[var(--text-muted,currentColor)]">${this.msg.customerName}</dt><dd>${identification.customerDisplayName || this.msg.noDate}</dd>` : html``}
              </div>
            </dl>
            <p class="mt-3 text-sm text-[var(--text-muted,currentColor)]">${this.msg.identificationNote}</p>
          </CardContent>
        </groupviewcard--ml-profile-card>
        ${item.status === 'blocked' && block ? html`<groupnotifyuser--ml-contextual-feedback type="info" .visible=${true} .dismissible=${false}>
          <Title>${this.msg.blockedNotice}</Title>
          <Message><dl class="space-y-2 text-sm">
            <div><dt>${this.msg.blockSource}</dt><dd>${this.msg[block.source === 'companyAdmin' ? 'companyAdmin' : 'cm']}</dd></div>
            <div><dt>${this.msg.blocker}</dt><dd>${block.blockedByName}</dd></div>
            <div><dt>${this.msg.blockedAt}</dt><dd>${dateTime(block.blockedAt, this.msg.noDate)}</dd></div>
            <div><dt>${this.msg.blockReason}</dt><dd class="whitespace-pre-wrap">${block.reason}</dd></div>
          </dl></Message>
        </groupnotifyuser--ml-contextual-feedback>` : html``}
      ` : html``}
    </section>`;
  }

  private renderActions() {
    const item = this.conversation;
    const busy = this.blockConversationStatus === 'loading' || this.unblockConversationStatus === 'loading';
    const reason = this.blockConversationDraft.details.block.reason ?? '';
    return html`<section data-organism-id="conversationActions" class="rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-4 space-y-4">
      <h2 class="font-semibold text-[var(--text-strong,currentColor)]">${this.msg.actions}</h2>
      ${item && this.getConversationStatus === 'success' ? html`
        ${item.status === 'open' ? html`
          <groupentertext--ml-multiline-text .value=${reason} .rows=${3} .required=${true} .disabled=${busy}
            @input=${(e: CustomEvent<{ value: string }>) => this.setBlockConversationDraft({ ...this.blockConversationDraft, details: { ...this.blockConversationDraft.details, block: { ...this.blockConversationDraft.details.block, reason: e.detail.value } } })}>
            <Label>${this.msg.blockReason}</Label><Helper>${this.msg.reasonHint}</Helper>
          </groupentertext--ml-multiline-text>
          <grouptriggeraction--ml-button-standard data-variant="secondary" .disabled=${busy || !reason.trim()} .loading=${this.blockConversationStatus === 'loading'} @action=${() => this.blockConversation()}><Label>${this.msg.block}</Label></grouptriggeraction--ml-button-standard>
        ` : html`
          <p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.unblockHint}</p>
          <grouptriggeraction--ml-button-standard .disabled=${busy} .loading=${this.unblockConversationStatus === 'loading'} @action=${() => this.unblockConversation()}><Label>${this.msg.unblock}</Label></grouptriggeraction--ml-button-standard>
        `}
        <div aria-live="polite" class="space-y-3">
          ${this.blockConversationStatus === 'error' ? this.renderError(this.blockConversationError, this.msg.commandError, () => { void this.blockConversation(); }) : html``}
          ${this.unblockConversationStatus === 'error' ? this.renderError(this.unblockConversationError, this.msg.commandError, () => { void this.unblockConversation(); }) : html``}
          ${this.blockConversationStatus === 'success' ? html`<groupnotifyuser--ml-contextual-feedback type="success" .visible=${true} .dismissible=${false}><Message>${this.msg.blockedSuccess}</Message></groupnotifyuser--ml-contextual-feedback>` : html``}
          ${this.unblockConversationStatus === 'success' ? html`<groupnotifyuser--ml-contextual-feedback type="success" .visible=${true} .dismissible=${false}><Message>${this.msg.unblockedSuccess}</Message></groupnotifyuser--ml-contextual-feedback>` : html``}
        </div>
      ` : html``}
    </section>`;
  }

  private renderActivity() {
    const entries = this.entries?.items ?? [];
    const selected = this.selectedAuditEntry;
    const index = entries.findIndex(entry => entry.id === this.messageAuditRecordId);
    const loading = this.listConversationActivityStatus === 'loading';
    return html`<section data-organism-id="conversationActivity" class="min-w-0 rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-4 space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div><h2 class="font-semibold text-[var(--text-strong,currentColor)]">${this.msg.activity}</h2><p class="mt-1 text-sm text-[var(--text-muted,currentColor)]">${this.msg.activityHint}</p></div>
        <grouptriggeraction--ml-button-standard data-variant="secondary" size="sm" .disabled=${!this.selectedSlackConversation} @action=${() => this.openConversationAudit()}><Label>${this.msg.audit}</Label></grouptriggeraction--ml-button-standard>
      </div>
      ${this.listConversationActivityStatus === 'error' ? this.renderError(this.listConversationActivityError, this.msg.activityError, () => { void this.listConversationActivity(); }) : html``}
      <groupviewtable--ml-view-table .value=${index < 0 ? '' : String(index)} .loading=${loading} .selectable=${false}
        @rowClick=${(e: CustomEvent<{ index: number }>) => { const entry = entries[e.detail.index]; if (entry) this.selectAuditEntry(entry.id); }}>
        <TableHeader><TableRow><TableHead key="time">${this.msg.messageTime}</TableHead><TableHead key="direction">${this.msg.direction}</TableHead><TableHead key="result">${this.msg.result}</TableHead><TableHead key="text">${this.msg.messageText}</TableHead></TableRow></TableHeader>
        <TableBody>${entries.map(entry => html`<TableRow key=${entry.id}>
          <TableCell>${dateTime(entry.writtenAt, this.msg.noDate)}</TableCell><TableCell>${this.msg[directionKey[entry.direction]]}</TableCell><TableCell>${this.msg[resultKey[entry.result]]}</TableCell><TableCell>${entry.details.text || this.msg.noText}</TableCell>
        </TableRow>`)}</TableBody>
        <Empty>${this.msg.noActivity}</Empty><Loading>${this.msg.loadingActivity}</Loading>
      </groupviewtable--ml-view-table>
      ${this.entries?.hasMore ? html`<grouptriggeraction--ml-button-standard data-variant="secondary" size="sm" .loading=${loading} @action=${() => this.listConversationActivity((this.entries?.page ?? 1) + 1, true)}><Label>${this.msg.loadMore}</Label></grouptriggeraction--ml-button-standard>` : html``}
      ${selected ? html`<div class="rounded-lg bg-[var(--surface-alt-bg,transparent)] p-4"><h3 class="font-semibold">${this.msg.entryDetails}</h3><dl class="mt-3 space-y-3 text-sm">
        <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.author}</dt><dd>${selected.details.author?.displayName || this.msg.noDate}</dd></div>
        <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.messageText}</dt><dd class="whitespace-pre-wrap break-words">${selected.details.text || this.msg.noText}</dd></div>
        ${selected.details.reason ? html`<div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.reason}</dt><dd class="whitespace-pre-wrap break-words">${selected.details.reason}</dd></div>` : html``}
      </dl></div>` : html``}
    </section>`;
  }

  render() {
    this.msg = pageMessages[this.getMessageKey(pageMessages)];
    return html`<main class="min-h-screen bg-[var(--page-bg,transparent)] text-[var(--text-default,currentColor)] p-6">
      <header class="mb-6"><h1 class="text-2xl font-semibold text-[var(--text-strong,currentColor)]">${this.msg.title}</h1><p class="mt-1 text-sm text-[var(--text-muted,currentColor)]">${this.msg.intro}</p></header>
      <div class="grid grid-cols-[minmax(340px,0.9fr)_minmax(0,2fr)] items-start gap-5">
        ${this.renderQueue()}
        <div class="min-w-0">
          ${this.selectedSlackConversation ? html`<div class="grid grid-cols-[minmax(250px,0.85fr)_minmax(0,1.15fr)] items-start gap-5">
            <div class="min-w-0 space-y-5">${this.renderDetail()}${this.renderActions()}</div>
            ${this.renderActivity()}
          </div>` : html`<div class="rounded-xl border border-dashed border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-8 text-sm text-[var(--text-muted,currentColor)]">${this.msg.noSelection}</div>`}
        </div>
      </div>
    </main>`;
  }
}
