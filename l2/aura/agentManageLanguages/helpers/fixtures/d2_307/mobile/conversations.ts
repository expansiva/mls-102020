/// <mls fileReference="_102047_/l2/slack/web/mobile/page11/conversations.ts" enhancement="_102020_/l2/enhancementAura"/>
import { html, nothing } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SlackConversationsShared } from '/_102047_/l2/slack/web/shared/conversations.js';
import type { ErrorState, ConversationRow, AuditEntry } from '/_102047_/l2/slack/web/shared/conversations.js';
import '/_102020_/l2/molecules/ml-scenary.js';
import '/_102040_/l2/molecules/groupsearchcontent/ml-search-bar.js';
import '/_102040_/l2/molecules/groupviewcard/ml-vertical-card.js';
import '/_102040_/l2/molecules/groupnotifyuser/ml-contextual-feedback.js';
import '/_102040_/l2/molecules/groupentertext/ml-multiline-text.js';
import '/_102040_/l2/molecules/grouptriggeraction/ml-button-standard.js';
import '/_102040_/l2/molecules/groupviewtable/ml-responsive-table.js';

/// **collab_i18n_start**
const pageMessage_en = {
pageTitle: 'Slack conversations',
queueTitle: 'Find a conversation',
caseTitle: 'Conversation workspace',
back: 'Back to conversations',
searchLabel: 'Slack display name',
searchPlaceholder: 'Search by display name',
searchHelp: 'Conversations remain available after a bot is deactivated.',
loadingList: 'Loading conversations…',
emptyList: 'No conversations found. Try another display name.',
listError: 'Could not load conversations.',
missingTitle: 'Information needed to open conversations',
missingList: 'The information needed to open the conversation list is missing. Return to the previous page and try again.',
returnBack: 'Go back',
errorTitle: 'Something went wrong',
retry: 'Try again',
loadMore: 'Load more conversations',
lastMessage: 'Last message date',
noLastMessage: 'Not available',
open: 'Open',
blocked: 'Blocked',
loadingConversation: 'Loading conversation…',
detailError: 'Could not load this conversation.',
missingConversation: 'A conversation is needed to open this workspace. Return to the list and select one.',
recordTab: 'Record',
activityTab: 'Activity',
status: 'Conversation status',
firstMessage: 'First message date',
identification: 'Identification from Collab Messages',
anonymous: 'Anonymous',
employee: 'Employee',
employeeEmail: 'Employee email',
customer: 'External customer',
customerName: 'Customer display name',
blockDetails: 'Current block',
blockedBy: 'Name of blocker',
blockedAt: 'Blocked at',
blockReason: 'Block reason',
blockSource: 'Blocked by',
companyAdmin: 'Company admin',
collabMessages: 'Collab Messages',
reasonHelp: 'A reason is required. Blocking refuses messages in both directions.',
blockAction: 'Block conversation',
unblockAction: 'Unblock conversation',
unblockHelp: 'Reopening allows eligible messages when the bot is active.',
blocking: 'Blocking conversation…',
unblocking: 'Unblocking conversation…',
blockSuccess: 'Conversation blocked.',
unblockSuccess: 'Conversation reopened.',
commandError: 'The conversation could not be updated.',
requiredPrefix: 'Required fields:',
requiredFallback: 'Complete the required fields.',
next: 'Next conversation',
loadingActivity: 'Loading recent activity…',
emptyActivity: 'No recent activity found.',
activityError: 'Could not load recent activity.',
messageTime: 'Message time',
direction: 'Direction',
result: 'Result',
messageDetails: 'Message details',
author: 'Author name',
messageText: 'Message text',
reason: 'Reason',
inbound: 'Inbound',
outbound: 'Outbound',
delivered: 'Delivered',
refused: 'Refused',
failed: 'Failed',
audit: 'Open filtered audit',
moreActivity: 'Load more activity'
};
type PageMessageType = typeof pageMessage_en;
const pageMessage_pt_br: PageMessageType = {
pageTitle: 'Conversas do Slack',
queueTitle: 'Encontrar uma conversa',
caseTitle: 'Área de trabalho da conversa',
back: 'Voltar para conversas',
searchLabel: 'Nome exibido no Slack',
searchPlaceholder: 'Pesquisar por nome exibido',
searchHelp: 'As conversas permanecem disponíveis após a desativação do bot.',
loadingList: 'Carregando conversas…',
emptyList: 'Nenhuma conversa encontrada. Tente outro nome exibido.',
listError: 'Não foi possível carregar as conversas.',
missingTitle: 'Informações necessárias para abrir conversas',
missingList: 'Faltam as informações necessárias para abrir a lista de conversas. Volte para a página anterior e tente novamente.',
returnBack: 'Voltar',
errorTitle: 'Algo deu errado',
retry: 'Tentar novamente',
loadMore: 'Carregar mais conversas',
lastMessage: 'Data da última mensagem',
noLastMessage: 'Não disponível',
open: 'Abrir',
blocked: 'Bloqueado',
loadingConversation: 'Carregando conversa…',
detailError: 'Não foi possível carregar esta conversa.',
missingConversation: 'É necessária uma conversa para abrir esta área de trabalho. Volte para a lista e selecione uma.',
recordTab: 'Registro',
activityTab: 'Atividade',
status: 'Status da conversa',
firstMessage: 'Data da primeira mensagem',
identification: 'Identificação das Mensagens Collab',
anonymous: 'Anônimo',
employee: 'Funcionário',
employeeEmail: 'Email do funcionário',
customer: 'Cliente externo',
customerName: 'Nome exibido do cliente',
blockDetails: 'Bloqueio atual',
blockedBy: 'Nome do bloqueador',
blockedAt: 'Bloqueado em',
blockReason: 'Motivo do bloqueio',
blockSource: 'Bloqueado por',
companyAdmin: 'Administrador da empresa',
collabMessages: 'Mensagens Collab',
reasonHelp: 'Um motivo é obrigatório. O bloqueio recusa mensagens em ambas as direções.',
blockAction: 'Bloquear conversa',
unblockAction: 'Desbloquear conversa',
unblockHelp: 'Reabrir permite mensagens elegíveis quando o bot está ativo.',
blocking: 'Bloqueando conversa…',
unblocking: 'Desbloqueando conversa…',
blockSuccess: 'Conversa bloqueada.',
unblockSuccess: 'Conversa reaberta.',
commandError: 'Não foi possível atualizar a conversa.',
requiredPrefix: 'Campos obrigatórios:',
requiredFallback: 'Preencha os campos obrigatórios.',
next: 'Próxima conversa',
loadingActivity: 'Carregando atividade recente…',
emptyActivity: 'Nenhuma atividade recente encontrada.',
activityError: 'Não foi possível carregar a atividade recente.',
messageTime: 'Hora da mensagem',
direction: 'Direção',
result: 'Resultado',
messageDetails: 'Detalhes da mensagem',
author: 'Nome do autor',
messageText: 'Texto da mensagem',
reason: 'Motivo',
inbound: 'Entrada',
outbound: 'Saída',
delivered: 'Entregue',
refused: 'Recusado',
failed: 'Falhou',
audit: 'Abrir auditoria filtrada',
moreActivity: 'Carregar mais atividade'
};
const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en, 'pt-br': pageMessage_pt_br };
/// **collab_i18n_end**

const statusKeys: Record<ConversationRow['status'], keyof PageMessageType> = { open: 'open', blocked: 'blocked' };
const directionKeys: Record<AuditEntry['direction'], keyof PageMessageType> = { inbound: 'inbound', outbound: 'outbound' };
const resultKeys: Record<AuditEntry['result'], keyof PageMessageType> = { delivered: 'delivered', refused: 'refused', failed: 'failed' };

function formatDate(value: string): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(document.documentElement.lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function errorText(error: ErrorState, fallback: string, msg: PageMessageType): string {
  if (error?.code === 'client.requiredMissing') {
    const details = error.details;
    const keys = details && typeof details === 'object' && 'stateKeys' in details ? (details as { stateKeys?: unknown }).stateKeys : undefined;
    if (Array.isArray(keys)) {
      const labels = keys.map((key: unknown) => {
        if (key === 'blockConversationDraft.details.block.reason' || key === 'details.block.reason' || key === 'reason') return msg.blockReason;
        return null;
      }).filter((label): label is string => label !== null);
      if (labels.length) return `${msg.requiredPrefix} ${labels.join(', ')}`;
    }
    return msg.requiredFallback;
  }
  return error?.message || fallback;
}

@customElement('slack--web--mobile--page11--conversations-102047')
export class SlackMobilePage11ConversationsPage extends SlackConversationsShared {
  private msg: PageMessageType = pageMessage_en;

  private renderQueue() {
    const busy = this.listConversationsStatus === 'loading' || this.pageStatus === 'loading';
    const error = this.listConversationsError;
    return html`
      <section data-organism-id="conversationList" class="space-y-4" aria-busy=${busy}>
        <groupsearchcontent--ml-search-bar
          .value=${this.slackDisplayName} .placeholder=${this.msg.searchPlaceholder} .loading=${busy}
          @search=${(e: CustomEvent<{ query: string }>) => this.listConversations(e.detail.query, 1)}
          @change=${(e: CustomEvent<{ value: string | null }>) => this.listConversations(e.detail.value, 1)}
          @clear=${() => this.listConversations(null, 1)}>
          <Label>${this.msg.searchLabel}</Label><Helper>${this.msg.searchHelp}</Helper>
        </groupsearchcontent--ml-search-bar>
        ${busy && !this.conversations ? html`<div role="status" class="space-y-3"><p>${this.msg.loadingList}</p><div aria-hidden="true" class="h-16 rounded-xl bg-[var(--surface-alt-bg,transparent)] animate-pulse"></div><div aria-hidden="true" class="h-16 rounded-xl bg-[var(--surface-alt-bg,transparent)] animate-pulse"></div></div>` : nothing}
        ${error ? html`<div aria-live="polite" class="rounded-xl border border-[var(--border-default,currentColor)] p-4 space-y-2">
          <p class="font-semibold">${error.code === 'client.preconditionMissing' ? this.msg.missingTitle : this.msg.errorTitle}</p>
          <p>${error.code === 'client.preconditionMissing' ? this.msg.missingList : errorText(error, this.msg.listError, this.msg)}</p>
          ${error.code === 'client.preconditionMissing' ? html`<button type="button" class="min-h-11 underline focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => history.back()}>${this.msg.returnBack}</button>` : html`<button type="button" class="min-h-11 underline focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => this.listConversations(this.slackDisplayName, 1)}>${this.msg.retry}</button>`}
        </div>` : nothing}
        ${!busy && !error && (this.pageStatus === 'empty' || (this.conversations && this.conversations.items.length === 0)) ? html`<p class="rounded-xl bg-[var(--surface-alt-bg,transparent)] p-4 text-[var(--text-muted,currentColor)]">${this.msg.emptyList}</p>` : nothing}
        ${this.conversations ? html`<ul class="divide-y divide-[var(--border-subtle,currentColor)] rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] overflow-hidden">
          ${this.conversations.items.map(row => html`<li>
            <button type="button" class="w-full min-h-16 p-4 text-left focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--focus-ring,currentColor)] ${row.id === this.selectedSlackConversation ? 'bg-[var(--selected-bg,transparent)] text-[var(--selected-text,currentColor)]' : ''}"
              @click=${() => { this.selectConversation(row.id); this.setScenario('case'); }}>
              <span class="flex items-start justify-between gap-3"><span class="min-w-0 break-words font-semibold text-[var(--text-strong,currentColor)]">${row.slackDisplayName}</span><span class="shrink-0 rounded-full bg-[var(--status-neutral-bg,transparent)] px-2 py-1 text-xs text-[var(--status-neutral-text,currentColor)]">${this.msg[statusKeys[row.status]]}</span></span>
              <span class="mt-1 block text-sm text-[var(--text-muted,currentColor)]">${this.msg.lastMessage}: ${row.lastMessageAt ? formatDate(row.lastMessageAt) : this.msg.noLastMessage}</span>
            </button></li>`)}
        </ul>
        ${this.conversations.hasMore ? html`<grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" .loading=${busy} @action=${() => this.listConversations(this.slackDisplayName, (this.conversations?.page ?? 0) + 1, true)}><Label>${this.msg.loadMore}</Label></grouptriggeraction--ml-button-standard>` : nothing}` : nothing}
      </section>`;
  }

  private renderActions() {
    const c = this.conversation;
    if (!c) return nothing;
    const busy = this.blockConversationStatus === 'loading' || this.unblockConversationStatus === 'loading';
    const draft = this.blockConversationDraft;
    const error = this.blockConversationError || this.unblockConversationError;
    return html`<section data-organism-id="conversationActions" class="space-y-3" aria-busy=${busy}>
      ${c.status === 'open' ? html`
        <groupentertext--ml-multiline-text .value=${draft.details.block.reason ?? ''} .rows=${3} .required=${true} .disabled=${busy}
          @input=${(e: CustomEvent<{ value: string }>) => this.setBlockConversationDraft({ ...draft, details: { ...draft.details, block: { ...draft.details.block, reason: e.detail.value } } })}>
          <Label>${this.msg.blockReason}</Label><Helper>${this.msg.reasonHelp}</Helper>
        </groupentertext--ml-multiline-text>
        <grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" .disabled=${busy || !(draft.details.block.reason ?? '').trim()} .loading=${this.blockConversationStatus === 'loading'} @action=${() => this.blockConversation()}><Label>${this.msg.blockAction}</Label></grouptriggeraction--ml-button-standard>
      ` : html`<p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.unblockHelp}</p>
        <grouptriggeraction--ml-button-standard size="lg" .disabled=${busy} .loading=${this.unblockConversationStatus === 'loading'} @action=${() => this.unblockConversation()}><Label>${this.msg.unblockAction}</Label></grouptriggeraction--ml-button-standard>`}
      <div aria-live="polite">
        ${busy ? html`<p>${this.blockConversationStatus === 'loading' ? this.msg.blocking : this.msg.unblocking}</p>` : nothing}
        ${error ? html`<groupnotifyuser--ml-contextual-feedback type="error" .visible=${true} .dismissible=${false}><Message>${errorText(error, this.msg.commandError, this.msg)}</Message></groupnotifyuser--ml-contextual-feedback>` : nothing}
        ${this.blockConversationStatus === 'success' ? html`<p class="text-[var(--status-success-text,currentColor)]">${this.msg.blockSuccess}</p>` : nothing}
        ${this.unblockConversationStatus === 'success' ? html`<p class="text-[var(--status-success-text,currentColor)]">${this.msg.unblockSuccess}</p>` : nothing}
      </div>
    </section>`;
  }

  private renderRecord() {
    const c = this.conversation;
    if (!c) return nothing;
    const identification = c.details.identification;
    const block = c.details.block;
    return html`<div class="space-y-4 pt-4">
      <dl class="space-y-4 break-words">
        <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.firstMessage}</dt><dd>${formatDate(c.details.firstMessageAt)}</dd></div>
        <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.lastMessage}</dt><dd>${c.lastMessageAt ? formatDate(c.lastMessageAt) : this.msg.noLastMessage}</dd></div>
        <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.identification}</dt><dd>${identification ? (identification.kind === 'employee' ? this.msg.employee : this.msg.customer) : this.msg.anonymous}</dd></div>
        ${identification?.kind === 'employee' && identification.employeeEmail ? html`<div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.employeeEmail}</dt><dd>${identification.employeeEmail}</dd></div>` : nothing}
        ${identification?.kind === 'externalCustomer' && identification.customerDisplayName ? html`<div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.customerName}</dt><dd>${identification.customerDisplayName}</dd></div>` : nothing}
      </dl>
      ${block ? html`<groupnotifyuser--ml-contextual-feedback type="warning" .visible=${true} .dismissible=${false}>
        <Title>${this.msg.blockDetails}</Title><Message><dl class="space-y-2 break-words">
          <div><dt>${this.msg.blockSource}</dt><dd>${block.source === 'companyAdmin' ? this.msg.companyAdmin : this.msg.collabMessages}</dd></div>
          <div><dt>${this.msg.blockedBy}</dt><dd>${block.blockedByName}</dd></div>
          <div><dt>${this.msg.blockedAt}</dt><dd>${formatDate(block.blockedAt)}</dd></div>
          <div><dt>${this.msg.blockReason}</dt><dd>${block.reason}</dd></div>
        </dl></Message></groupnotifyuser--ml-contextual-feedback>` : nothing}
    </div>`;
  }

  private renderActivity() {
    const busy = this.listConversationActivityStatus === 'loading';
    const error = this.listConversationActivityError;
    return html`<section data-organism-id="conversationActivity" class="space-y-4 pt-4" aria-busy=${busy}>
      <grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" @action=${() => this.openConversationAudit()}><Label>${this.msg.audit}</Label></grouptriggeraction--ml-button-standard>
      ${error ? html`<div aria-live="polite" class="space-y-2"><p>${errorText(error, this.msg.activityError, this.msg)}</p><button type="button" class="min-h-11 underline focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => this.listConversationActivity(1)}>${this.msg.retry}</button></div>` : nothing}
      ${busy && !this.entries ? html`<p role="status">${this.msg.loadingActivity}</p>` : nothing}
      ${this.entries ? html`<groupviewtable--ml-responsive-table .loading=${busy}>
        <TableHeader><TableRow><TableHead key="time">${this.msg.messageTime}</TableHead><TableHead key="direction">${this.msg.direction}</TableHead><TableHead key="result">${this.msg.result}</TableHead><TableHead key="details">${this.msg.messageDetails}</TableHead></TableRow></TableHeader>
        <TableBody>${this.entries.items.map(entry => html`<TableRow key=${entry.id}>
          <TableCell>${formatDate(entry.writtenAt)}</TableCell><TableCell>${this.msg[directionKeys[entry.direction]]}</TableCell><TableCell>${this.msg[resultKeys[entry.result]]}</TableCell>
          <TableCell><dl class="space-y-2 break-words">${entry.details.author?.displayName ? html`<div><dt>${this.msg.author}</dt><dd>${entry.details.author.displayName}</dd></div>` : nothing}${entry.details.text ? html`<div><dt>${this.msg.messageText}</dt><dd class="whitespace-pre-wrap">${entry.details.text}</dd></div>` : nothing}${entry.details.reason ? html`<div><dt>${this.msg.reason}</dt><dd class="whitespace-pre-wrap">${entry.details.reason}</dd></div>` : nothing}</dl></TableCell>
        </TableRow>`)}</TableBody><Empty>${this.msg.emptyActivity}</Empty><Loading>${this.msg.loadingActivity}</Loading>
      </groupviewtable--ml-responsive-table>
      ${this.entries.hasMore ? html`<grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" .loading=${busy} @action=${() => this.listConversationActivity((this.entries?.page ?? 0) + 1, true)}><Label>${this.msg.moreActivity}</Label></grouptriggeraction--ml-button-standard>` : nothing}` : nothing}
    </section>`;
  }

  private renderCase() {
    const c = this.conversation;
    const busy = this.getConversationStatus === 'loading';
    const error = this.getConversationError;
    const rows = this.conversations?.items ?? [];
    const index = rows.findIndex(row => row.id === this.selectedSlackConversation);
    const next = index >= 0 ? rows[index + 1] : undefined;
    return html`<section data-organism-id="conversationDetail" class="space-y-5" aria-busy=${busy}>
      ${busy ? html`<p role="status">${this.msg.loadingConversation}</p>` : nothing}
      ${error ? html`<div aria-live="polite" class="space-y-2"><p class="font-semibold">${error.code === 'client.preconditionMissing' ? this.msg.missingTitle : this.msg.errorTitle}</p><p>${error.code === 'client.preconditionMissing' ? this.msg.missingConversation : errorText(error, this.msg.detailError, this.msg)}</p>${error.code !== 'client.preconditionMissing' ? html`<button type="button" class="min-h-11 underline focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => this.getConversation()}>${this.msg.retry}</button>` : nothing}</div>` : nothing}
      ${c && !busy && !error ? html`
        <groupviewcard--ml-vertical-card><CardHeader><CardTitle>${c.slackDisplayName}</CardTitle><CardDescription>${this.msg.status}: ${this.msg[statusKeys[c.status]]}</CardDescription></CardHeader></groupviewcard--ml-vertical-card>
        ${this.renderActions()}
        <molecules--ml-scenary-102020 mode="tabs">
          <Scene value="record" title=${this.msg.recordTab}>${this.renderRecord()}</Scene>
          <Scene value="activity" title=${this.msg.activityTab}>${this.renderActivity()}</Scene>
        </molecules--ml-scenary-102020>
        ${next ? html`<div class="border-t border-[var(--border-subtle,currentColor)] pt-4"><grouptriggeraction--ml-button-standard size="lg" data-variant="secondary" .disabled=${this.blockConversationStatus === 'loading' || this.unblockConversationStatus === 'loading'} @action=${() => this.selectConversation(next.id)}><Label>${this.msg.next}</Label></grouptriggeraction--ml-button-standard></div>` : nothing}
      ` : nothing}
    </section>`;
  }

  render() {
    this.msg = pageMessages[this.getMessageKey(pageMessages)];
    return html`<main class="min-h-screen bg-[var(--page-bg,transparent)] text-[var(--text-default,currentColor)]">
      <div class="mx-auto max-w-xl space-y-5 px-4 py-5">
        <header><h1 class="text-2xl font-bold tracking-tight text-[var(--text-strong,currentColor)]">${this.msg.pageTitle}</h1></header>
        <molecules--ml-scenary-102020 mode="scenary" .value=${this.scenary || (this.selectedSlackConversation !== null ? 'case' : 'queue')} .backLabel=${this.msg.back}
          @change=${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) { this.setScenario(e.detail.value); if (e.detail.value === 'queue') this.selectConversation(null); } }}>
          <Scene value="queue" title=${this.msg.queueTitle}>${this.renderQueue()}</Scene>
          <Scene value="case" title=${this.msg.caseTitle} nav="back" backTo="queue">${this.renderCase()}</Scene>
        </molecules--ml-scenary-102020>
      </div>
    </main>`;
  }
}
