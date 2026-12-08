/// <mls fileReference="_102047_/l2/slack/web/desktop/page11/audit.ts" enhancement="_102020_/l2/enhancementAura"/>
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { SlackAuditShared } from '/_102047_/l2/slack/web/shared/audit.js';
import type { AuditRecord } from '/_102047_/l2/slack/web/shared/audit.js';
import '/_102040_/l2/molecules/groupenterdateinterval/ml-date-interval-presets.js';
import '/_102040_/l2/molecules/groupselectone/ml-combobox.js';
import '/_102040_/l2/molecules/groupselectone/ml-segmented-control.js';
import '/_102040_/l2/molecules/groupselectmany/ml-multi-select-dropdown.js';
import '/_102040_/l2/molecules/groupviewdata/ml-vertical-record-list.js';
import '/_102040_/l2/molecules/groupexpandcontent/ml-readmore-expand.js';
import '/_102040_/l2/molecules/groupviewcard/ml-vertical-card.js';
import '/_102020_/l2/molecules/ml-scenary.js';

/// **collab_i18n_start**
const pageMessage_en = {
title: 'Message audit',
intro: 'Find retained Slack messages and delivery attempts. This audit is read-only.',
retention: 'Records are erased 90 days after they are recorded, regardless of message time.',
filters: 'Filter outcomes',
period: 'Message time',
from: 'From',
to: 'To',
conversation: 'Slack display name',
conversationPlaceholder: 'Enter a conversation name',
conversationHelp: 'Search by the name reported by Slack.',
direction: 'Direction',
allDirections: 'All directions',
inbound: 'Inbound',
outbound: 'Outbound',
result: 'Result',
allResults: 'All results',
delivered: 'Delivered',
refused: 'Refused',
failed: 'Failed',
currentQuestion: 'Current filters',
anyTime: 'Any message time',
anyConversation: 'All conversations',
removeFrom: 'Remove start date',
removeTo: 'Remove end date',
removeConversation: 'Remove conversation filter',
removeDirection: 'Remove direction filter',
removeResult: 'Remove result filter',
stream: 'Outcomes',
timeColumn: 'Message time',
eventColumn: 'Message outcome',
unknownAuthor: 'Author not available',
loading: 'Loading outcomes…',
empty: 'No outcomes match the current filters.',
coverage: 'Ignored Slack notices and duplicate deliveries do not add records. An unreachable delivery service also leaves no audit record.',
more: 'Load more outcomes',
loadingMore: 'Loading outcomes…',
inspect: 'Inspection',
inspectHint: 'Select an outcome to read the message and its recorded context.',
detail: 'Message outcome',
back: 'Back',
close: 'Close inspection',
messageTime: 'Message time',
author: 'Author name',
bot: 'Slack bot',
agent: 'Answering agent',
message: 'Message text',
reason: 'Reason',
unavailable: 'Not available',
openBot: 'Open Slack bot',
openConversation: 'Open conversation',
errorTitle: 'Unable to load outcomes',
errorFallback: 'The audit could not be loaded. Try again.',
missingTitle: 'Information needed to open the audit',
missingBody: 'The information needed to open this audit is missing. Return to the Slack bot page.',
refusedTitle: 'Audit access unavailable',
refusedBody: 'The audit request was refused for this person or record.',
retry: 'Try again'
};
type PageMessageType = typeof pageMessage_en;
const pageMessage_pt_br: PageMessageType = {
title: 'Auditoria de mensagens',
intro: 'Encontre mensagens retidas do Slack e tentativas de entrega. Esta auditoria é somente leitura.',
retention: 'Os registros são apagados 90 dias após serem gravados, independentemente do horário da mensagem.',
filters: 'Filtrar resultados',
period: 'Horário da mensagem',
from: 'De',
to: 'Até',
conversation: 'Nome exibido no Slack',
conversationPlaceholder: 'Digite o nome da conversa',
conversationHelp: 'Pesquise pelo nome informado pelo Slack.',
direction: 'Direção',
allDirections: 'Todas as direções',
inbound: 'Entrada',
outbound: 'Saída',
result: 'Resultado',
allResults: 'Todos os resultados',
delivered: 'Entregue',
refused: 'Recusado',
failed: 'Falhou',
currentQuestion: 'Filtros atuais',
anyTime: 'Qualquer horário da mensagem',
anyConversation: 'Todas as conversas',
removeFrom: 'Remover data inicial',
removeTo: 'Remover data final',
removeConversation: 'Remover filtro de conversa',
removeDirection: 'Remover filtro de direção',
removeResult: 'Remover filtro de resultado',
stream: 'Resultados',
timeColumn: 'Horário da mensagem',
eventColumn: 'Resultado da mensagem',
unknownAuthor: 'Autor não disponível',
loading: 'Carregando resultados…',
empty: 'Nenhum resultado corresponde aos filtros atuais.',
coverage: 'Avisos ignorados do Slack e entregas duplicadas não adicionam registros. Um serviço de entrega inacessível também não gera registro na auditoria.',
more: 'Carregar mais resultados',
loadingMore: 'Carregando resultados…',
inspect: 'Inspeção',
inspectHint: 'Selecione um resultado para ler a mensagem e seu contexto registrado.',
detail: 'Resultado da mensagem',
back: 'Voltar',
close: 'Fechar inspeção',
messageTime: 'Horário da mensagem',
author: 'Nome do autor',
bot: 'Bot do Slack',
agent: 'Agente de resposta',
message: 'Texto da mensagem',
reason: 'Motivo',
unavailable: 'Não disponível',
openBot: 'Abrir bot do Slack',
openConversation: 'Abrir conversa',
errorTitle: 'Não foi possível carregar os resultados',
errorFallback: 'A auditoria não pôde ser carregada. Tente novamente.',
missingTitle: 'Informações necessárias para abrir a auditoria',
missingBody: 'As informações necessárias para abrir esta auditoria estão ausentes. Retorne à página do bot do Slack.',
refusedTitle: 'Acesso à auditoria indisponível',
refusedBody: 'O pedido de auditoria foi recusado para esta pessoa ou registro.',
retry: 'Tentar novamente'
};
const pageMessages: Record<string, PageMessageType> = { 'en': pageMessage_en, 'pt-br': pageMessage_pt_br };
/// **collab_i18n_end**

const directionKeys: Record<AuditRecord['direction'], keyof PageMessageType> = {
  inbound: 'inbound', outbound: 'outbound'
};
const resultKeys: Record<AuditRecord['result'], keyof PageMessageType> = {
  delivered: 'delivered', refused: 'refused', failed: 'failed'
};

function formatDate(value: string): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(document.documentElement.lang || undefined, {
    dateStyle: 'medium',
    ...(/^\d{4}-\d{2}-\d{2}$/.test(value) ? {} : { timeStyle: 'short' as const })
  }).format(date);
}

@customElement('slack--web--desktop--page11--audit-102047')
export class SlackDesktopPage11AuditPage extends SlackAuditShared {
  private msg: PageMessageType = pageMessage_en;

  private renderFilters() {
    return html`
      <section class="rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)] p-5" aria-label=${this.msg.filters}>
        <div class="grid grid-cols-12 items-start gap-4">
          <div class="col-span-4">
            <groupenterdateinterval--ml-date-interval-presets
              .startDate=${this.writtenFrom} .endDate=${this.writtenTo}
              @change=${(e: CustomEvent<{ startDate: string | null; endDate: string | null }>) => this.listAuditRecords({ writtenFrom: e.detail.startDate, writtenTo: e.detail.endDate })}>
              <Label>${this.msg.period}</Label><LabelStart>${this.msg.from}</LabelStart><LabelEnd>${this.msg.to}</LabelEnd>
            </groupenterdateinterval--ml-date-interval-presets>
          </div>
          <div class="col-span-3">
            <groupselectone--ml-combobox .value=${this.slackDisplayName} .freeText=${true} .clearable=${true}
              .placeholder=${this.msg.conversationPlaceholder}
              @change=${(e: CustomEvent<{ value: string | null }>) => this.listAuditRecords({ slackDisplayName: e.detail.value })}>
              <Label>${this.msg.conversation}</Label><Helper>${this.msg.conversationHelp}</Helper>
            </groupselectone--ml-combobox>
          </div>
          <div class="col-span-3">
            <groupselectone--ml-segmented-control .value=${this.direction || ''}
              @change=${(e: CustomEvent<{ value: string | null }>) => this.listAuditRecords({ direction: e.detail.value === 'inbound' || e.detail.value === 'outbound' ? e.detail.value : null })}>
              <Label>${this.msg.direction}</Label>
              <Item value="">${this.msg.allDirections}</Item><Item value="inbound">${this.msg.inbound}</Item><Item value="outbound">${this.msg.outbound}</Item>
            </groupselectone--ml-segmented-control>
          </div>
          <div class="col-span-2">
            <groupselectmany--ml-multi-select-dropdown .value=${this.result || ''} .maxSelection=${1} .placeholder=${this.msg.allResults}
              @change=${(e: CustomEvent<{ value: string }>) => this.listAuditRecords({ result: e.detail.value === 'delivered' || e.detail.value === 'refused' || e.detail.value === 'failed' ? e.detail.value : null })}>
              <Label>${this.msg.result}</Label>
              <Item value="delivered">${this.msg.delivered}</Item><Item value="refused">${this.msg.refused}</Item><Item value="failed">${this.msg.failed}</Item>
            </groupselectmany--ml-multi-select-dropdown>
          </div>
        </div>
        <div class="mt-5 flex flex-wrap items-center gap-2 text-sm text-[var(--text-muted,currentColor)]" aria-label=${this.msg.currentQuestion}>
          <span class="font-medium">${this.msg.currentQuestion}:</span>
          ${this.writtenFrom ? html`<button type="button" class="rounded-full border border-[var(--border-default,currentColor)] px-3 py-1 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-label=${this.msg.removeFrom} @click=${() => this.listAuditRecords({ writtenFrom: null })}>${this.msg.from}: ${formatDate(this.writtenFrom)} ×</button>` : ''}
          ${this.writtenTo ? html`<button type="button" class="rounded-full border border-[var(--border-default,currentColor)] px-3 py-1 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-label=${this.msg.removeTo} @click=${() => this.listAuditRecords({ writtenTo: null })}>${this.msg.to}: ${formatDate(this.writtenTo)} ×</button>` : ''}
          ${!this.writtenFrom && !this.writtenTo ? html`<span>${this.msg.anyTime}</span>` : ''}
          ${this.slackDisplayName ? html`<button type="button" class="rounded-full border border-[var(--border-default,currentColor)] px-3 py-1 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-label=${this.msg.removeConversation} @click=${() => this.listAuditRecords({ slackDisplayName: null })}>${this.msg.conversation}: ${this.slackDisplayName} ×</button>` : html`<span>· ${this.msg.anyConversation}</span>`}
          ${this.direction === 'inbound' || this.direction === 'outbound' ? html`<button type="button" class="rounded-full border border-[var(--border-default,currentColor)] px-3 py-1 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-label=${this.msg.removeDirection} @click=${() => this.listAuditRecords({ direction: null })}>${this.msg[directionKeys[this.direction]]} ×</button>` : html`<span>· ${this.msg.allDirections}</span>`}
          ${this.result === 'delivered' || this.result === 'refused' || this.result === 'failed' ? html`<button type="button" class="rounded-full border border-[var(--border-default,currentColor)] px-3 py-1 focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" aria-label=${this.msg.removeResult} @click=${() => this.listAuditRecords({ result: null })}>${this.msg[resultKeys[this.result]]} ×</button>` : html`<span>· ${this.msg.allResults}</span>`}
        </div>
      </section>`;
  }

  private renderError() {
    const error = this.listAuditRecordsError;
    if (!error) return html``;
    if (error.code === 'client.preconditionMissing') return html`
      <div class="p-5" role="alert"><h3 class="font-semibold">${this.msg.missingTitle}</h3><p class="mt-2">${this.msg.missingBody}</p>
        <button type="button" class="mt-3 underline text-[var(--link-text,currentColor)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => this.openBot()}>${this.msg.openBot}</button></div>`;
    if (error.code === 'refused') return html`
      <div class="p-5" role="alert"><h3 class="font-semibold">${this.msg.refusedTitle}</h3><p class="mt-2">${this.msg.refusedBody}</p></div>`;
    return html`<div class="p-5" role="alert"><h3 class="font-semibold">${this.msg.errorTitle}</h3>
      <p class="mt-2">${error.message || this.msg.errorFallback}</p>
      <button type="button" class="mt-3 underline text-[var(--link-text,currentColor)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => this.listAuditRecords()}>${this.msg.retry}</button></div>`;
  }

  private renderStream() {
    const rows = this.records?.items ?? [];
    const loading = this.listAuditRecordsStatus === 'loading' || this.pageStatus === 'loading';
    return html`
      <section data-organism-id="outcomeTimeline" class="min-w-0 rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)]">
        <div class="border-b border-[var(--border-subtle,currentColor)] px-5 py-4"><h2 class="font-semibold text-[var(--text-strong,currentColor)]">${this.msg.stream}</h2></div>
        <div aria-live="polite">${this.renderError()}</div>
        ${!this.listAuditRecordsError ? html`
          <groupviewdata--ml-vertical-record-list .loading=${loading} .hoverable=${true}
            @row-click=${(e: CustomEvent<{ index: number }>) => {
              const record = this.records?.items[e.detail.index];
              if (record) { this.inspectRecord(record); this.setScenario('detail'); }
            }}>
            <Columns><Column field="time" header=${this.msg.timeColumn}></Column><Column field="outcome" header=${this.msg.eventColumn}></Column></Columns>
            <Rows>${rows.map(record => html`
              <Row ?selected=${record === this.inspectedRecord}>
                <Cell><span class="text-sm text-[var(--text-muted,currentColor)]">${formatDate(record.writtenAt)}</span></Cell>
                <Cell><span class="font-medium">${record.details.author?.displayName || this.msg.unknownAuthor}</span>
                  <span> · ${this.msg[directionKeys[record.direction]]} · ${this.msg[resultKeys[record.result]]}</span>
                  ${record.slackConversation ? html`<span class="text-[var(--text-muted,currentColor)]"> · ${record.slackConversation.slackDisplayName}</span>` : ''}
                </Cell>
              </Row>`)}</Rows>
            <Empty><div class="px-5 py-10 text-center text-[var(--text-muted,currentColor)]">${this.msg.empty}</div></Empty>
            <Loading><div class="space-y-4 px-5 py-6" aria-live="polite"><p>${this.msg.loading}</p><div class="h-10 animate-pulse rounded bg-[var(--surface-alt-bg,transparent)]"></div><div class="h-10 animate-pulse rounded bg-[var(--surface-alt-bg,transparent)]"></div><div class="h-10 animate-pulse rounded bg-[var(--surface-alt-bg,transparent)]"></div></div></Loading>
          </groupviewdata--ml-vertical-record-list>
          ${this.records?.hasMore ? html`<div class="border-t border-[var(--border-subtle,currentColor)] px-5 py-4"><button type="button" class="rounded-md border border-[var(--button-secondary-border,currentColor)] bg-[var(--button-secondary-bg,transparent)] px-4 py-2 text-[var(--button-secondary-text,currentColor)] focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)] disabled:opacity-50" ?disabled=${loading} @click=${() => this.listAuditRecords(undefined, (this.records?.page ?? 0) + 1, true)}>${loading ? this.msg.loadingMore : this.msg.more}</button></div>` : ''}
        ` : ''}
        <p class="border-t border-[var(--border-subtle,currentColor)] px-5 py-4 text-sm text-[var(--text-muted,currentColor)]">${this.msg.coverage}</p>
      </section>`;
  }

  private renderDetail(record: AuditRecord) {
    return html`
      <groupviewcard--ml-vertical-card>
        <CardHeader><CardDescription>${formatDate(record.writtenAt)} · ${this.msg[directionKeys[record.direction]]} · ${this.msg[resultKeys[record.result]]}</CardDescription></CardHeader>
        <CardContent>
          <dl class="space-y-4 text-sm">
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.messageTime}</dt><dd class="mt-1">${formatDate(record.writtenAt)}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.direction}</dt><dd class="mt-1">${this.msg[directionKeys[record.direction]]}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.result}</dt><dd class="mt-1 font-medium">${this.msg[resultKeys[record.result]]}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.author}</dt><dd class="mt-1">${record.details.author?.displayName || this.msg.unavailable}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.conversation}</dt><dd class="mt-1">${record.slackConversation?.slackDisplayName || this.msg.unavailable}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.bot}</dt><dd class="mt-1">${record.slackBot?.details.name || this.msg.unavailable}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.agent}</dt><dd class="mt-1">${record.agent?.name || this.msg.unavailable}</dd></div>
            <div><dt class="text-[var(--text-muted,currentColor)]">${this.msg.message}</dt><dd class="mt-1 whitespace-pre-wrap break-words">${record.details.text || this.msg.unavailable}</dd></div>
          </dl>
          ${record.details.reason ? html`<div class="mt-4"><groupexpandcontent--ml-readmore-expand><Section title=${this.msg.reason} expanded><p class="whitespace-pre-wrap break-words">${record.details.reason}</p></Section></groupexpandcontent--ml-readmore-expand></div>` : ''}
        </CardContent>
        <CardAction><div class="flex flex-wrap gap-4 text-sm">
          ${record.slackConversation ? html`<button type="button" class="text-[var(--link-text,currentColor)] underline focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => this.openConversation()}>${this.msg.openConversation}</button>` : ''}
          ${record.slackBot ? html`<button type="button" class="text-[var(--link-text,currentColor)] underline focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => this.openBot()}>${this.msg.openBot}</button>` : ''}
          <button type="button" class="text-[var(--link-text,currentColor)] underline focus-visible:ring-2 focus-visible:ring-[var(--focus-ring,currentColor)]" @click=${() => { this.inspectRecord(null); this.selectRecordDetail(null); this.setScenario('empty'); }}>${this.msg.close}</button>
        </div></CardAction>
      </groupviewcard--ml-vertical-card>`;
  }

  render() {
    this.msg = pageMessages[this.getMessageKey(pageMessages)];
    return html`
      <main class="min-h-screen bg-[var(--page-bg,transparent)] px-8 py-8 text-[var(--text-default,currentColor)]">
        <div class="mx-auto max-w-screen-2xl space-y-6">
          <header><h1 class="text-3xl font-semibold tracking-tight text-[var(--text-strong,currentColor)]">${this.msg.title}</h1>
            <p class="mt-2 text-[var(--text-muted,currentColor)]">${this.msg.intro}</p>
            <p class="mt-1 text-sm text-[var(--text-muted,currentColor)]">${this.msg.retention}</p></header>
          <div data-organism-id="auditRecords">${this.renderFilters()}
            <div class="mt-6 grid grid-cols-[minmax(0,1.5fr)_minmax(20rem,1fr)] items-start gap-6">
              ${this.renderStream()}
              <aside data-organism-id="recordDetail" class="min-w-0 rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)] p-5">
                <molecules--ml-scenary-102020 mode="scenary" .value=${this.scenary || (this.inspectedRecord !== null ? 'detail' : 'empty')} .backLabel=${this.msg.back}
                  @change=${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) { this.setScenario(e.detail.value); if (e.detail.value === 'empty') { this.inspectRecord(null); this.selectRecordDetail(null); } } }}>
                  <Scene value="empty" title=${this.msg.inspect}><p class="mt-3 text-sm text-[var(--text-muted,currentColor)]">${this.msg.inspectHint}</p></Scene>
                  <Scene value="detail" title=${this.msg.detail} nav="back" backTo="empty">${this.inspectedRecord ? this.renderDetail(this.inspectedRecord) : ''}</Scene>
                </molecules--ml-scenary-102020>
              </aside>
            </div>
          </div>
        </div>
      </main>`;
  }
}
