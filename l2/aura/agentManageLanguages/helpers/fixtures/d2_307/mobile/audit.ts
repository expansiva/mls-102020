/// <mls fileReference="_102047_/l2/slack/web/mobile/page11/audit.ts" enhancement="_102020_/l2/enhancementAura"/>
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SlackAuditShared } from '/_102047_/l2/slack/web/shared/audit.js';
import type { AuditRecord, AuditFilters } from '/_102047_/l2/slack/web/shared/audit.js';
import '/_102020_/l2/molecules/ml-scenary.js';
import '/_102040_/l2/molecules/groupenterdateinterval/ml-date-interval-presets.js';
import '/_102040_/l2/molecules/groupselectone/ml-select-one-autocomplete.js';
import '/_102040_/l2/molecules/groupselectone/ml-select.js';
import '/_102040_/l2/molecules/groupselectmany/ml-popover-multi-select.js';
import '/_102040_/l2/molecules/groupviewdata/ml-vertical-record-list.js';
import '/_102040_/l2/molecules/groupexpandcontent/ml-readmore-expand.js';
import '/_102040_/l2/molecules/groupviewcard/ml-vertical-card.js';

/// **collab_i18n_start**
const pageMessage_en = {
pageTitle: 'Message audit',
streamTitle: 'Outcomes',
filterTitle: 'Filter outcomes',
eventTitle: 'Message outcome',
back: 'Back',
filters: 'Filters',
apply: 'Apply filters',
allFilters: 'All retained outcomes',
from: 'From',
to: 'To',
period: 'Message period',
conversation: 'Conversation',
conversationHint: 'Choose from conversations in the currently loaded outcomes.',
noConversations: 'No conversation names are available in the loaded outcomes.',
direction: 'Direction',
result: 'Result',
allDirections: 'All directions',
allResults: 'All results',
inbound: 'Incoming',
outbound: 'Outgoing',
delivered: 'Delivered',
refused: 'Refused',
failed: 'Failed',
removeFrom: 'Remove start date',
removeTo: 'Remove end date',
removeConversation: 'Remove conversation filter',
removeDirection: 'Remove direction filter',
removeResult: 'Remove result filter',
loading: 'Loading outcomes…',
empty: 'No outcomes match these filters.',
errorTitle: 'Outcomes unavailable',
errorFallback: 'The outcomes could not be loaded.',
missingTitle: 'Audit context missing',
missingContext: 'The context needed to open this audit is missing. Return to the previous page and open the audit again.',
goBack: 'Go back',
retry: 'Try again',
more: 'Load more outcomes',
retention: 'Records are erased 90 days after they are recorded.',
coverage: 'Ignored notices and duplicate deliveries do not create records. Attempts when a destination is unreachable are not recorded.',
unknownActor: 'Author not available',
messageTime: 'Message time',
author: 'Author name',
bot: 'Slack bot',
agent: 'Answering agent',
text: 'Message text',
reason: 'Reason',
noText: 'No message text was retained.',
unavailable: 'Not available',
openConversation: 'Open conversation',
openBot: 'Open company bot',
eventMissing: 'Select an outcome from the stream to read it.',
eventColumn: 'Outcome',
};
type PageMessageType = typeof pageMessage_en;
const pageMessage_pt_br: PageMessageType = {
pageTitle: 'Auditoria de mensagens',
streamTitle: 'Resultados',
filterTitle: 'Filtrar resultados',
eventTitle: 'Resultado da mensagem',
back: 'Voltar',
filters: 'Filtros',
apply: 'Aplicar filtros',
allFilters: 'Todos os resultados retidos',
from: 'De',
to: 'Até',
period: 'Período da mensagem',
conversation: 'Conversa',
conversationHint: 'Escolha entre as conversas nos resultados carregados atualmente.',
noConversations: 'Nenhum nome de conversa está disponível nos resultados carregados.',
direction: 'Direção',
result: 'Resultado',
allDirections: 'Todas as direções',
allResults: 'Todos os resultados',
inbound: 'Entrada',
outbound: 'Saída',
delivered: 'Entregue',
refused: 'Recusado',
failed: 'Falhou',
removeFrom: 'Remover data inicial',
removeTo: 'Remover data final',
removeConversation: 'Remover filtro de conversa',
removeDirection: 'Remover filtro de direção',
removeResult: 'Remover filtro de resultado',
loading: 'Carregando resultados…',
empty: 'Nenhum resultado corresponde a esses filtros.',
errorTitle: 'Resultados indisponíveis',
errorFallback: 'Os resultados não puderam ser carregados.',
missingTitle: 'Contexto da auditoria ausente',
missingContext: 'O contexto necessário para abrir esta auditoria está ausente. Retorne à página anterior e abra a auditoria novamente.',
goBack: 'Voltar',
retry: 'Tentar novamente',
more: 'Carregar mais resultados',
retention: 'Os registros são apagados 90 dias após serem gravados.',
coverage: 'Avisos ignorados e entregas duplicadas não criam registros. Tentativas quando um destino está inacessível não são registradas.',
unknownActor: 'Autor não disponível',
messageTime: 'Hora da mensagem',
author: 'Nome do autor',
bot: 'Bot do Slack',
agent: 'Agente de atendimento',
text: 'Texto da mensagem',
reason: 'Motivo',
noText: 'Nenhum texto da mensagem foi retido.',
unavailable: 'Indisponível',
openConversation: 'Abrir conversa',
openBot: 'Abrir bot da empresa',
eventMissing: 'Selecione um resultado do fluxo para lê-lo.',
eventColumn: 'Resultado',
};
const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en, 'pt-br': pageMessage_pt_br };
/// **collab_i18n_end**

const DIRECTION_KEY: Record<AuditRecord['direction'], keyof PageMessageType> = {
  inbound: 'inbound', outbound: 'outbound',
};
const RESULT_KEY: Record<AuditRecord['result'], keyof PageMessageType> = {
  delivered: 'delivered', refused: 'refused', failed: 'failed',
};
function formatDate(value: string): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  const options: Intl.DateTimeFormatOptions = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? { dateStyle: 'medium' }
    : { dateStyle: 'medium', timeStyle: 'short' };
  return new Intl.DateTimeFormat(document.documentElement.lang || undefined, options).format(date);
}
function directionValue(value: string | null | undefined): AuditFilters['direction'] {
  return value === 'inbound' || value === 'outbound' ? value : null;
}
function resultValue(value: string | null | undefined): AuditFilters['result'] {
  return value === 'delivered' || value === 'refused' || value === 'failed' ? value : null;
}
type DateControl = HTMLElement & { startDate: string | null; endDate: string | null };
type ChoiceControl = HTMLElement & { value: string | null };

@customElement('slack--web--mobile--page11--audit-102047')
export class SlackMobilePage11AuditPage extends SlackAuditShared {
  private msg: PageMessageType = pageMessage_en;

  private renderFilterSummary(removable: boolean) {
    const direction = directionValue(this.direction);
    const result = resultValue(this.result);
    const chip = (label: string, value: string, removeLabel: string, action: () => void) => html`
      <span class="inline-flex max-w-full items-center gap-1 rounded-full border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] pl-3 text-sm">
        <span class="min-w-0 break-words">${label}: ${value}</span>
        ${removable ? html`<button type="button" class="min-h-11 min-w-11 rounded-full focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-label=${removeLabel} @click=${action}>×</button>` : html`<span class="pr-3"></span>`}
      </span>`;
    if (!this.writtenFrom && !this.writtenTo && !this.slackDisplayName && !direction && !result) {
      return html`<span class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.allFilters}</span>`;
    }
    return html`<div class="flex flex-wrap gap-2">
      ${this.writtenFrom ? chip(this.msg.from, formatDate(this.writtenFrom), this.msg.removeFrom, () => { void this.listAuditRecords({ writtenFrom: null }); }) : ''}
      ${this.writtenTo ? chip(this.msg.to, formatDate(this.writtenTo), this.msg.removeTo, () => { void this.listAuditRecords({ writtenTo: null }); }) : ''}
      ${this.slackDisplayName ? chip(this.msg.conversation, this.slackDisplayName, this.msg.removeConversation, () => { void this.listAuditRecords({ slackDisplayName: null }); }) : ''}
      ${direction ? chip(this.msg.direction, this.msg[DIRECTION_KEY[direction]], this.msg.removeDirection, () => { void this.listAuditRecords({ direction: null }); }) : ''}
      ${result ? chip(this.msg.result, this.msg[RESULT_KEY[result]], this.msg.removeResult, () => { void this.listAuditRecords({ result: null }); }) : ''}
    </div>`;
  }

  private renderError() {
    const error = this.listAuditRecordsError;
    const missing = error?.code === 'client.preconditionMissing';
    return html`<div class="space-y-3 rounded-xl border border-[var(--border-default,currentColor)] bg-[var(--surface-bg,transparent)] p-4" role="status" aria-live="polite">
      <p class="font-semibold text-[var(--text-strong,currentColor)]">${missing ? this.msg.missingTitle : this.msg.errorTitle}</p>
      <p>${missing ? this.msg.missingContext : (error?.message || this.msg.errorFallback)}</p>
      ${missing
        ? html`<button type="button" class="min-h-11 rounded-lg px-3 font-medium text-[var(--link-text,currentColor)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => history.back()}>${this.msg.goBack}</button>`
        : html`<button type="button" class="min-h-11 rounded-lg border border-[var(--button-secondary-border,currentColor)] bg-[var(--button-secondary-bg,transparent)] px-4 text-[var(--button-secondary-text,currentColor)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => { void this.listAuditRecords(); }}>${this.msg.retry}</button>`}
    </div>`;
  }

  private renderStream() {
    const busy = this.pageStatus === 'loading' || this.listAuditRecordsStatus === 'loading';
    const failed = this.pageStatus === 'error' || this.listAuditRecordsStatus === 'error' || this.listAuditRecordsError !== null;
    return html`<section data-organism-id="auditRecords" class="space-y-5">
      <div class="space-y-3 rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-alt-bg,transparent)] p-4">
        <div class="flex items-center justify-between gap-3">
          <span class="text-sm font-semibold text-[var(--text-muted,currentColor)]">${this.msg.filters}</span>
          <button type="button" class="min-h-11 rounded-lg border border-[var(--button-secondary-border,currentColor)] bg-[var(--button-secondary-bg,transparent)] px-4 font-medium text-[var(--button-secondary-text,currentColor)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => { this.inspectRecord(null); this.selectRecordDetail(null); this.setScenario('filters'); }}>${this.msg.filterTitle}</button>
        </div>
        ${this.renderFilterSummary(true)}
      </div>
      <div data-organism-id="outcomeTimeline" aria-busy=${busy ? 'true' : 'false'} class="space-y-4">
        ${failed ? this.renderError() : html`
          <groupviewdata--ml-vertical-record-list .loading=${busy} .hoverable=${false}
            @row-click=${(e: CustomEvent<{ index: number }>) => {
              const record = this.records?.items[e.detail.index];
              if (record) { this.inspectRecord(record); this.setScenario('event'); }
            }}>
            <Columns><Column field="outcome" header=${this.msg.eventColumn}></Column></Columns>
            <Rows>${(this.records?.items ?? []).map((record) => html`
              <Row ?selected=${record === this.inspectedRecord}>
                <Cell>
                  <div class="min-w-0 space-y-1 py-2">
                    <div class="break-words font-semibold text-[var(--text-strong,currentColor)]">${record.details.author?.displayName || record.slackConversation?.slackDisplayName || this.msg.unknownActor} · ${this.msg[DIRECTION_KEY[record.direction]]} · ${this.msg[RESULT_KEY[record.result]]}</div>
                    <div class="text-sm text-[var(--text-muted,currentColor)]">${formatDate(record.writtenAt)}</div>
                    ${record.details.reason ? html`<div @click=${(e: Event) => e.stopPropagation()} @keydown=${(e: Event) => e.stopPropagation()}>
                      <groupexpandcontent--ml-readmore-expand><Section title=${this.msg.reason}>${record.details.reason}</Section></groupexpandcontent--ml-readmore-expand>
                    </div>` : ''}
                  </div>
                </Cell>
              </Row>`)}
            </Rows>
            <Loading><div class="space-y-3 py-4" role="status"><span class="text-sm">${this.msg.loading}</span><div class="h-16 animate-pulse rounded-lg bg-[var(--surface-alt-bg,transparent)]"></div><div class="h-16 animate-pulse rounded-lg bg-[var(--surface-alt-bg,transparent)]"></div><div class="h-16 animate-pulse rounded-lg bg-[var(--surface-alt-bg,transparent)]"></div></div></Loading>
            <Empty><div class="space-y-3 py-6 text-left"><p>${this.msg.empty}</p>${this.renderFilterSummary(false)}</div></Empty>
          </groupviewdata--ml-vertical-record-list>
          ${this.records?.hasMore ? html`<button type="button" ?disabled=${busy} class="min-h-11 w-full rounded-lg border border-[var(--button-secondary-border,currentColor)] bg-[var(--button-secondary-bg,transparent)] px-4 font-medium text-[var(--button-secondary-text,currentColor)] disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => { if (this.records) void this.listAuditRecords(undefined, this.records.page + 1, true); }}>${this.msg.more}</button>` : ''}
        `}
      </div>
      <div class="space-y-2 border-t border-[var(--border-subtle,currentColor)] pt-4 text-sm text-[var(--text-muted,currentColor)]"><p>${this.msg.retention}</p><p>${this.msg.coverage}</p></div>
    </section>`;
  }

  private renderFilters() {
    return html`<section data-organism-id="auditRecords" class="space-y-4">
      <form class="space-y-6" @submit=${(e: SubmitEvent) => {
        e.preventDefault();
        const form = e.currentTarget as HTMLFormElement;
        const period = form.querySelector<DateControl>('[data-filter="period"]');
        const conversation = form.querySelector<ChoiceControl>('[data-filter="conversation"]');
        const direction = form.querySelector<ChoiceControl>('[data-filter="direction"]');
        const result = form.querySelector<ChoiceControl>('[data-filter="result"]');
        void this.listAuditRecords({ writtenFrom: period?.startDate || null, writtenTo: period?.endDate || null, slackDisplayName: conversation?.value || null, direction: directionValue(direction?.value), result: resultValue(result?.value) });
        this.inspectRecord(null);
        this.selectRecordDetail(null);
        this.setScenario('stream');
      }}>
        <groupenterdateinterval--ml-date-interval-presets data-filter="period" .startDate=${this.writtenFrom} .endDate=${this.writtenTo}>
          <Label>${this.msg.period}</Label><LabelStart>${this.msg.from}</LabelStart><LabelEnd>${this.msg.to}</LabelEnd>
        </groupenterdateinterval--ml-date-interval-presets>
        <groupselectone--ml-select-one-autocomplete data-filter="conversation" .value=${this.slackDisplayName} .clearable=${true}>
          <Label>${this.msg.conversation}</Label><Helper>${this.msg.conversationHint}</Helper>
          ${this.slackDisplayName ? html`<Item value=${this.slackDisplayName}>${this.slackDisplayName}</Item>` : ''}
          ${(this.records?.items ?? []).map((record) => record.slackConversation ? html`<Item value=${record.slackConversation.slackDisplayName}>${record.slackConversation.slackDisplayName}</Item>` : '')}
          <Empty>${this.msg.noConversations}</Empty>
        </groupselectone--ml-select-one-autocomplete>
        <groupselectone--ml-select data-filter="direction" .value=${this.direction || ''}>
          <Label>${this.msg.direction}</Label>
          <Item value="">${this.msg.allDirections}</Item><Item value="inbound">${this.msg.inbound}</Item><Item value="outbound">${this.msg.outbound}</Item>
        </groupselectone--ml-select>
        <groupselectmany--ml-popover-multi-select data-filter="result" .value=${this.result || ''} .maxSelection=${1} .placeholder=${this.msg.allResults}>
          <Label>${this.msg.result}</Label><Item value="delivered">${this.msg.delivered}</Item><Item value="refused">${this.msg.refused}</Item><Item value="failed">${this.msg.failed}</Item>
        </groupselectmany--ml-popover-multi-select>
        <button type="submit" class="min-h-11 w-full rounded-lg bg-[var(--button-primary-bg,transparent)] px-4 font-semibold text-[var(--button-primary-text,currentColor)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]">${this.msg.apply}</button>
      </form>
    </section>`;
  }

  private renderEvent() {
    const record = this.recordDetail;
    return html`<section data-organism-id="recordDetail" class="space-y-4">
      ${record ? html`
        <groupviewcard--ml-vertical-card>
          <CardContent>
            <div class="space-y-5 break-words">
              <div class="flex flex-wrap gap-2 text-sm font-semibold">
                <span class="rounded-full bg-[var(--status-neutral-bg,transparent)] px-3 py-1 text-[var(--status-neutral-text,currentColor)]">${this.msg[DIRECTION_KEY[record.direction]]}</span>
                <span class="rounded-full bg-[var(--status-neutral-bg,transparent)] px-3 py-1 text-[var(--status-neutral-text,currentColor)]">${this.msg[RESULT_KEY[record.result]]}</span>
              </div>
              <dl class="space-y-4">
                <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.messageTime}</dt><dd>${formatDate(record.writtenAt)}</dd></div>
                <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.author}</dt><dd>${record.details.author?.displayName || this.msg.unavailable}</dd></div>
                <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.conversation}</dt><dd>${record.slackConversation?.slackDisplayName || this.msg.unavailable}</dd></div>
                <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.bot}</dt><dd>${record.slackBot?.details.name || this.msg.unavailable}</dd></div>
                <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.agent}</dt><dd>${record.agent?.name || this.msg.unavailable}</dd></div>
                <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.text}</dt><dd class="whitespace-pre-wrap">${record.details.text || this.msg.noText}</dd></div>
                ${record.details.reason ? html`<div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.reason}</dt><dd class="whitespace-pre-wrap">${record.details.reason}</dd></div>` : ''}
              </dl>
            </div>
          </CardContent>
        </groupviewcard--ml-vertical-card>
        <div class="flex flex-col gap-2">
          ${record.slackConversation ? html`<button type="button" class="min-h-11 rounded-lg border border-[var(--button-secondary-border,currentColor)] bg-[var(--button-secondary-bg,transparent)] px-4 text-left font-medium text-[var(--button-secondary-text,currentColor)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => this.openConversation()}>${this.msg.openConversation}</button>` : ''}
          <button type="button" class="min-h-11 rounded-lg border border-[var(--button-secondary-border,currentColor)] bg-[var(--button-secondary-bg,transparent)] px-4 text-left font-medium text-[var(--button-secondary-text,currentColor)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => this.openBot()}>${this.msg.openBot}</button>
        </div>
        ${this.listAuditRecordsError ? this.renderError() : ''}
      ` : html`<p class="text-[var(--text-muted,currentColor)]">${this.msg.eventMissing}</p>${this.listAuditRecordsError ? this.renderError() : ''}`}
    </section>`;
  }

  render() {
    this.msg = pageMessages[this.getMessageKey(pageMessages)];
    return html`<main class="min-h-screen overflow-x-hidden bg-[var(--page-bg,transparent)] text-[var(--text-default,currentColor)]">
      <div class="mx-auto max-w-lg space-y-5 px-4 pb-10 pt-6">
        <header><h1 class="text-2xl font-bold tracking-tight text-[var(--text-strong,currentColor)]">${this.msg.pageTitle}</h1></header>
        <molecules--ml-scenary-102020 mode="scenary" .value=${this.scenary || (this.inspectedRecord !== null || this.selectedMessageAuditRecord !== null ? 'event' : 'stream')} .backLabel=${this.msg.back}
          @change=${(e: CustomEvent<{ value: string }>) => {
            if (e.target === e.currentTarget) {
              this.setScenario(e.detail.value);
              if (e.detail.value !== 'event') { this.inspectRecord(null); this.selectRecordDetail(null); }
            }
          }}>
          <Scene value="stream" title=${this.msg.streamTitle}>${this.renderStream()}</Scene>
          <Scene value="filters" title=${this.msg.filterTitle} nav="back" backTo="stream">${this.renderFilters()}</Scene>
          <Scene value="event" title=${this.msg.eventTitle} nav="back" backTo="stream">${this.renderEvent()}</Scene>
        </molecules--ml-scenary-102020>
      </div>
    </main>`;
  }
}
