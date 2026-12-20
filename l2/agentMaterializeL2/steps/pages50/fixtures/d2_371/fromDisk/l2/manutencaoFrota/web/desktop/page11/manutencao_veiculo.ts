/// <mls fileReference="_102047_/l2/manutencaoFrota/web/desktop/page11/manutencao_veiculo.ts" enhancement="_102020_/l2/enhancementAura"/>
import { html } from 'lit';
import { customElement } from 'lit/decorators.js';
import { ManutencaoFrotaManutencao_veiculoShared } from '/_102047_/l2/manutencaoFrota/web/shared/manutencao_veiculo.js';
import type { ErrorState, PlanoManutencaoItem } from '/_102047_/l2/manutencaoFrota/web/shared/manutencao_veiculo.js';
import '/_102020_/l2/molecules/ml-scenary.js';
import '/_102040_/l2/molecules/groupviewdata/ml-vertical-record-list.js';
import '/_102040_/l2/molecules/groupviewmetric/ml-metric-big-number.js';
import '/_102040_/l2/molecules/groupnotifyuser/ml-notify-banner.js';
import '/_102040_/l2/molecules/grouptriggeraction/ml-button-standard.js';
import '/_102040_/l2/molecules/groupenternumber/ml-number-input.js';
import '/_102040_/l2/molecules/groupselectone/ml-segmented-control.js';
import '/_102040_/l2/molecules/groupentertext/ml-enter-text.js';
import '/_102040_/l2/molecules/groupentertext/ml-multiline-text.js';
import '/_102040_/l2/molecules/groupentermoney/ml-enter-money-br.js';
import '/_102040_/l2/molecules/groupenterdateinterval/ml-date-range-dual-calendar.js';

/// **collab_i18n_start**
const pageMessage_pt_br = {
  title: 'Manutenção de veículos',
  intro: 'Consulte a ficha de manutenção e registre os serviços da frota.',
  vehicles: 'Veículos',
  vehicleName: 'Nome do veículo',
  loadingVehicles: 'Carregando veículos…',
  noVehicles: 'Nenhum veículo disponível.',
  listError: 'Não foi possível carregar os veículos.',
  retry: 'Tentar novamente',
  chooseVehicle: 'Selecione um veículo para consultar sua ficha de manutenção.',
  loadingRecord: 'Carregando ficha do veículo…',
  recordErrorTitle: 'Não foi possível carregar a ficha',
  recordError: 'Não foi possível consultar a manutenção deste veículo.',
  noRecord: 'Nenhuma ficha encontrada para este veículo.',
  dossier: 'Ficha do veículo',
  planScene: 'Novo plano preventivo',
  orderScene: 'Nova ordem de manutenção',
  back: 'Voltar à ficha',
  identification: 'Identificação',
  plate: 'Placa',
  model: 'Modelo',
  year: 'Ano',
  mileage: 'Quilometragem atual',
  km: 'km',
  missing: 'Não informado',
  warningTitle: 'Aviso de preventiva',
  warningBody: 'A quilometragem atual ultrapassou a prevista para uma preventiva. Confira os planos antes de abrir a ordem.',
  plans: 'Planos de manutenção preventiva',
  orders: 'Ordens de manutenção',
  noPlans: 'Nenhum plano cadastrado para este veículo.',
  noOrders: 'Nenhuma ordem cadastrada para este veículo.',
  planId: 'Id do plano',
  periodicity: 'Periodicidade',
  nextKm: 'Km da próxima preventiva',
  byKm: 'Quilometragem',
  byMonths: 'Meses',
  interval: 'Intervalo',
  months: 'meses',
  reason: 'Motivo',
  overdue: 'Preventiva vencida',
  defect: 'Defeito',
  entry: 'Data de entrada',
  exit: 'Data de saída',
  shop: 'Oficina',
  description: 'Descrição',
  cost: 'Custo',
  orderId: 'Id da ordem',
  associatedPlan: 'Plano de manutenção',
  noPlan: 'Sem plano associado',
  actions: 'Manutenção',
  createPlan: 'Cadastrar plano',
  openOrder: 'Abrir ordem',
  planHelp: 'Defina a periodicidade em quilômetros ou em meses.',
  orderHelp: 'Informe os dados do serviço. A saída e o custo podem ser preenchidos quando conhecidos.',
  requiredNote: 'Campos obrigatórios estão identificados.',
  periodicityType: 'Tipo de periodicidade',
  selectPlan: 'Selecione um plano',
  planHelpOrder: 'Para preventiva vencida, selecione o plano que originou a ordem. Para defeito, não associe um plano.',
  optional: 'Opcional',
  dates: 'Datas da manutenção',
  dateHelp: 'A data de saída, quando informada, deve ser posterior à entrada.',
  savePlan: 'Cadastrar plano preventivo',
  saveOrder: 'Abrir ordem de manutenção',
  planSaving: 'Cadastrando plano…',
  orderSaving: 'Abrindo ordem…',
  planSuccess: 'Plano cadastrado. Ele está disponível na ficha do veículo.',
  orderSuccess: 'Ordem aberta. Ela está disponível na ficha do veículo.',
  planError: 'Não foi possível cadastrar o plano.',
  orderError: 'Não foi possível abrir a ordem.',
  requiredError: 'Preencha os campos obrigatórios:',
  vehicle: 'Veículo',
  plan: 'Plano de manutenção',
  unknownRequired: 'campo obrigatório',
  refusedTitle: 'Acesso não autorizado',
  refused: 'O sistema recusou a solicitação para esta pessoa ou veículo.'
};
type PageMessageType = typeof pageMessage_pt_br;
const pageMessages: Record<string, PageMessageType> = { 'pt-br': pageMessage_pt_br };
/// **collab_i18n_end**

const requiredLabels: Record<string, keyof PageMessageType> = {
  veiculoId: 'vehicle', planoManutencaoId: 'plan', motivo: 'reason', dataEntrada: 'entry',
  dataSaida: 'exit', 'details.oficina': 'shop', oficina: 'shop', 'details.descricao': 'description',
  descricao: 'description', 'details.custo': 'cost', custo: 'cost',
  'details.periodicidade.tipo': 'periodicityType', 'periodicidade.tipo': 'periodicityType', tipo: 'periodicityType',
  'details.periodicidade.intervalo': 'interval', 'periodicidade.intervalo': 'interval', intervalo: 'interval',
  'details.kmProximaPreventiva': 'nextKm', kmProximaPreventiva: 'nextKm'
};
function requiredFields(error: ErrorState, msg: PageMessageType): string {
  if (!error || typeof error.details !== 'object' || error.details === null || !('stateKeys' in error.details)) return '';
  const keys = error.details.stateKeys;
  if (!Array.isArray(keys)) return '';
  return keys.map((key: unknown) => typeof key === 'string' ? msg[requiredLabels[key] || 'unknownRequired'] : msg.unknownRequired).join(', ');
}
function numberText(value: number | null | undefined, fallback: string): string {
  return value == null ? fallback : new Intl.NumberFormat(document.documentElement.lang || undefined).format(value);
}
function dateText(value: string | null | undefined, fallback: string): string {
  return value ? new Intl.DateTimeFormat(document.documentElement.lang || undefined).format(new Date(`${value}T00:00:00`)) : fallback;
}
function planText(plan: PlanoManutencaoItem, msg: PageMessageType): string {
  const unit = plan.details.periodicidade.tipo === 'km' ? msg.km : msg.months;
  const next = plan.details.kmProximaPreventiva == null ? '' : ` · ${msg.nextKm}: ${numberText(plan.details.kmProximaPreventiva, msg.missing)} ${msg.km}`;
  return `${numberText(plan.details.periodicidade.intervalo, msg.missing)} ${unit}${next} · ${msg.planId}: ${plan.id}`;
}
function moneyText(value: unknown, fallback: string): string {
  if (value == null) return fallback;
  if (typeof value === 'number') return new Intl.NumberFormat(document.documentElement.lang || undefined, { style: 'currency', currency: 'BRL' }).format(value);
  if (typeof value === 'string') return value;
  return JSON.stringify(value) || fallback;
}

@customElement('manutencao-frota--web--desktop--page11--manutencao_veiculo-102047')
export class ManutencaoFrotaDesktopPage11Manutencao_veiculoPage extends ManutencaoFrotaManutencao_veiculoShared {
  private msg: PageMessageType = pageMessage_pt_br;

  private renderError(error: ErrorState, fallback: string) {
    if (!error) return html``;
    if (error.code === 'refused') return html`<div role="alert"><strong>${this.msg.refusedTitle}</strong><p>${this.msg.refused}</p></div>`;
    const fields = error.code === 'client.requiredMissing' ? requiredFields(error, this.msg) : '';
    return html`<div role="alert" class="text-[var(--text-default,currentColor)]">${error.code === 'client.requiredMissing' ? html`${this.msg.requiredError} ${fields || this.msg.unknownRequired}` : (error.message || fallback)}</div>`;
  }

  private renderVehicleList() {
    return html`<aside class="rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)] overflow-hidden" aria-label=${this.msg.vehicles}>
      <div class="px-5 py-4 border-b border-[var(--border-subtle,currentColor)]"><h2 class="font-semibold text-lg">${this.msg.vehicles}</h2></div>
      <div class="p-4" aria-live="polite">
        ${this.listVeiculoError ? html`<div class="space-y-3 mb-4">${this.renderError(this.listVeiculoError, this.msg.listError)}${this.listVeiculoError.code !== 'refused' ? html`<button type="button" class="underline focus-visible:ring-2" @click=${() => this.listVeiculo()}>${this.msg.retry}</button>` : ''}</div>` : ''}
        <groupviewdata--ml-vertical-record-list .loading=${this.listVeiculoStatus === 'loading'} .hoverable=${true}
          @row-click=${(e: CustomEvent<{index: number}>) => { const row = this.options[e.detail.index]; if (row) { this.setScenario('ficha'); this.selectVeiculo(row.id); } }}>
          <Columns><Column field="name" header=${this.msg.vehicleName}></Column></Columns>
          <Rows>${this.options.map(row => html`<Row ?selected=${row.id === this.veiculoId}><Cell>${row.details.identification.name}</Cell></Row>`)}</Rows>
          <Loading><div class="py-6 text-[var(--text-muted,currentColor)]">${this.msg.loadingVehicles}</div></Loading>
          <Empty><div class="py-6 text-[var(--text-muted,currentColor)]">${this.msg.noVehicles}</div></Empty>
        </groupviewdata--ml-vertical-record-list>
      </div>
    </aside>`;
  }

  private renderDetails() {
    return html`<div data-organism-id="detalheVeiculo" class="space-y-6">
      <section class="space-y-4">
        <h3 class="font-semibold">${this.msg.identification}</h3>
        <dl class="grid grid-cols-3 gap-4">
          <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.plate}</dt><dd class="font-semibold">${this.plate ?? this.msg.missing}</dd></div>
          <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.model}</dt><dd class="font-semibold">${this.model ?? this.msg.missing}</dd></div>
          <div><dt class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.year}</dt><dd class="font-semibold">${numberText(this.year, this.msg.missing)}</dd></div>
        </dl>
        <div class="rounded-lg bg-[var(--surface-alt-bg,transparent)] p-4"><groupviewmetric--ml-metric-big-number><Label>${this.msg.mileage}</Label><Value>${numberText(this.quilometragemAtual, this.msg.missing)} ${this.quilometragemAtual == null ? '' : this.msg.km}</Value></groupviewmetric--ml-metric-big-number></div>
        ${this.avisoPreventiva ? html`<groupnotifyuser--ml-notify-banner type="warning" .visible=${true} .dismissible=${false}><Title>${this.msg.warningTitle}</Title><Message>${this.msg.warningBody}</Message></groupnotifyuser--ml-notify-banner>` : ''}
      </section>
      <section>
        <h3 class="font-semibold mb-3">${this.msg.plans}</h3>
        <groupviewdata--ml-vertical-record-list .hoverable=${false}>
          <Columns><Column field="id" header=${this.msg.planId}></Column><Column field="period" header=${this.msg.periodicity}></Column><Column field="next" header=${this.msg.nextKm}></Column></Columns>
          <Rows>${this.planos.map(p => html`<Row><Cell>${p.id}</Cell><Cell>${numberText(p.details.periodicidade.intervalo, this.msg.missing)} ${p.details.periodicidade.tipo === 'km' ? this.msg.km : this.msg.months}</Cell><Cell>${numberText(p.details.kmProximaPreventiva, this.msg.missing)}</Cell></Row>`)}</Rows>
          <Empty>${this.msg.noPlans}</Empty>
        </groupviewdata--ml-vertical-record-list>
      </section>
      <section>
        <h3 class="font-semibold mb-3">${this.msg.orders}</h3>
        <groupviewdata--ml-vertical-record-list .hoverable=${false}>
          <Columns><Column field="order" header=${this.msg.orderId}></Column><Column field="reason" header=${this.msg.reason}></Column><Column field="service" header=${this.msg.description}></Column><Column field="dates" header=${this.msg.dates}></Column><Column field="cost" header=${this.msg.cost}></Column></Columns>
          <Rows>${this.ordens.map(o => html`<Row>
            <Cell><div>${o.id}</div><div class="text-sm">${this.msg.associatedPlan}: ${o.planoManutencaoId ?? this.msg.noPlan}</div></Cell>
            <Cell>${o.motivo === 'defeito' ? this.msg.defect : this.msg.overdue}</Cell>
            <Cell><div>${o.details.oficina}</div><div>${o.details.descricao}</div></Cell>
            <Cell><div>${this.msg.entry}: ${dateText(o.dataEntrada, this.msg.missing)}</div><div>${this.msg.exit}: ${dateText(o.dataSaida, this.msg.missing)}</div></Cell>
            <Cell>${moneyText(o.details.custo, this.msg.missing)}</Cell>
          </Row>`)}</Rows><Empty>${this.msg.noOrders}</Empty>
        </groupviewdata--ml-vertical-record-list>
      </section>
    </div>`;
  }

  private renderActions() {
    return html`<div data-organism-id="acoesManutencao" class="border-t border-[var(--border-subtle,currentColor)] pt-5 flex items-center flex-wrap gap-3">
      <span class="font-semibold mr-auto">${this.msg.actions}</span>
      <grouptriggeraction--ml-button-standard data-variant="secondary" @action=${() => this.setScenario('plano')}><Label>${this.msg.createPlan}</Label></grouptriggeraction--ml-button-standard>
      <grouptriggeraction--ml-button-standard @action=${() => this.setScenario('ordem')}><Label>${this.msg.openOrder}</Label></grouptriggeraction--ml-button-standard>
    </div>`;
  }

  private renderPlanForm() {
    const d = this.cadastrarPlanoDraft;
    const busy = this.cadastrarPlanoStatus === 'loading';
    return html`<div class="space-y-5 max-w-2xl" aria-busy=${busy}>
      <p class="text-[var(--text-muted,currentColor)]">${this.msg.planHelp}</p><p class="text-sm">${this.msg.requiredNote}</p>
      <groupselectone--ml-segmented-control .value=${d.details.periodicidade.tipo} .required=${true} .disabled=${busy} @change=${(e: CustomEvent<{value: 'km' | 'months' | null}>) => this.setCadastrarPlanoDraft({ ...this.cadastrarPlanoDraft, details: { ...this.cadastrarPlanoDraft.details, periodicidade: { ...this.cadastrarPlanoDraft.details.periodicidade, tipo: e.detail.value } } })}>
        <Label>${this.msg.periodicityType}</Label><Item value="km">${this.msg.byKm}</Item><Item value="months">${this.msg.byMonths}</Item>
      </groupselectone--ml-segmented-control>
      <groupenternumber--ml-number-input .value=${d.details.periodicidade.intervalo} .required=${true} .disabled=${busy} locale="pt-BR" @input=${(e: CustomEvent<{value: number | null}>) => this.setCadastrarPlanoDraft({ ...this.cadastrarPlanoDraft, details: { ...this.cadastrarPlanoDraft.details, periodicidade: { ...this.cadastrarPlanoDraft.details.periodicidade, intervalo: e.detail.value } } })}><Label>${this.msg.interval}</Label><Helper>${this.msg.planHelp}</Helper></groupenternumber--ml-number-input>
      <groupenternumber--ml-number-input .value=${d.details.kmProximaPreventiva} .disabled=${busy} locale="pt-BR" @input=${(e: CustomEvent<{value: number | null}>) => this.setCadastrarPlanoDraft({ ...this.cadastrarPlanoDraft, details: { ...this.cadastrarPlanoDraft.details, kmProximaPreventiva: e.detail.value } })}><Label>${this.msg.nextKm}</Label><Helper>${this.msg.optional}</Helper></groupenternumber--ml-number-input>
      <div aria-live="polite">${this.cadastrarPlanoStatus === 'error' ? this.renderError(this.cadastrarPlanoError, this.msg.planError) : ''}${busy ? this.msg.planSaving : ''}${this.cadastrarPlanoStatus === 'success' ? this.msg.planSuccess : ''}</div>
      <grouptriggeraction--ml-button-standard .loading=${busy} @action=${() => this.cadastrarPlano()}><Label>${this.msg.savePlan}</Label></grouptriggeraction--ml-button-standard>
    </div>`;
  }

  private renderOrderForm() {
    const d = this.abrirOrdemDraft;
    const busy = this.abrirOrdemStatus === 'loading';
    return html`<div class="space-y-5 max-w-2xl" aria-busy=${busy}>
      <p class="text-[var(--text-muted,currentColor)]">${this.msg.orderHelp}</p><p class="text-sm">${this.msg.requiredNote}</p>
      <groupselectone--ml-segmented-control .value=${d.motivo} .required=${true} .disabled=${busy} @change=${(e: CustomEvent<{value: 'preventivaVencida' | 'defeito' | null}>) => this.setAbrirOrdemDraft({ ...this.abrirOrdemDraft, motivo: e.detail.value, planoManutencaoId: e.detail.value === 'defeito' ? null : this.abrirOrdemDraft.planoManutencaoId })}><Label>${this.msg.reason}</Label><Item value="preventivaVencida">${this.msg.overdue}</Item><Item value="defeito">${this.msg.defect}</Item></groupselectone--ml-segmented-control>
      ${d.motivo !== 'defeito' ? html`<div class="space-y-1"><label for="order-plan" class="block font-medium">${this.msg.associatedPlan}</label><select id="order-plan" class="w-full rounded-md border border-[var(--border-default,currentColor)] bg-[var(--input-bg,transparent)] px-3 py-2 focus-visible:ring-2" ?disabled=${busy} @change=${(e: Event) => this.setAbrirOrdemDraft({ ...this.abrirOrdemDraft, planoManutencaoId: (e.target as HTMLSelectElement).value || null })}><option value="" ?selected=${d.planoManutencaoId === null}>${this.msg.selectPlan}</option>${this.planos.map(p => html`<option value=${p.id} ?selected=${d.planoManutencaoId === p.id}>${planText(p, this.msg)}</option>`)}</select><p class="text-sm text-[var(--text-muted,currentColor)]">${this.msg.planHelpOrder}</p></div>` : ''}
      <groupentertext--ml-enter-text .value=${d.details.oficina ?? ''} .required=${true} .disabled=${busy} @input=${(e: CustomEvent<{value: string}>) => this.setAbrirOrdemDraft({ ...this.abrirOrdemDraft, details: { ...this.abrirOrdemDraft.details, oficina: e.detail.value || null } })}><Label>${this.msg.shop}</Label></groupentertext--ml-enter-text>
      <groupentertext--ml-multiline-text .value=${d.details.descricao ?? ''} .rows=${4} .required=${true} .disabled=${busy} @input=${(e: CustomEvent<{value: string}>) => this.setAbrirOrdemDraft({ ...this.abrirOrdemDraft, details: { ...this.abrirOrdemDraft.details, descricao: e.detail.value || null } })}><Label>${this.msg.description}</Label></groupentertext--ml-multiline-text>
      <groupentermoney--ml-enter-money-br .value=${d.details.custo === null || d.details.custo === '' ? null : Number(d.details.custo)} .disabled=${busy} locale="pt-BR" currency="BRL" @input=${(e: CustomEvent<{value: number | null}>) => this.setAbrirOrdemDraft({ ...this.abrirOrdemDraft, details: { ...this.abrirOrdemDraft.details, custo: e.detail.value == null ? null : String(e.detail.value) } })}><Label>${this.msg.cost}</Label><Helper>${this.msg.optional}</Helper></groupentermoney--ml-enter-money-br>
      <groupenterdateinterval--ml-date-range-dual-calendar .startDate=${d.dataEntrada} .endDate=${d.dataSaida} .allowSameDay=${false} .disabled=${busy} locale="pt-BR" @startChange=${(e: CustomEvent<{value: string | null}>) => this.setAbrirOrdemDraft({ ...this.abrirOrdemDraft, dataEntrada: e.detail.value })} @endChange=${(e: CustomEvent<{value: string | null}>) => this.setAbrirOrdemDraft({ ...this.abrirOrdemDraft, dataSaida: e.detail.value })} @change=${(e: CustomEvent<{startDate: string | null, endDate: string | null}>) => this.setAbrirOrdemDraft({ ...this.abrirOrdemDraft, dataEntrada: e.detail.startDate, dataSaida: e.detail.endDate })}><Label>${this.msg.dates}</Label><LabelStart>${this.msg.entry} *</LabelStart><LabelEnd>${this.msg.exit}</LabelEnd><Helper>${this.msg.dateHelp}</Helper></groupenterdateinterval--ml-date-range-dual-calendar>
      <div aria-live="polite">${this.abrirOrdemStatus === 'error' ? this.renderError(this.abrirOrdemError, this.msg.orderError) : ''}${busy ? this.msg.orderSaving : ''}${this.abrirOrdemStatus === 'success' ? this.msg.orderSuccess : ''}</div>
      <grouptriggeraction--ml-button-standard .loading=${busy} @action=${() => this.abrirOrdem()}><Label>${this.msg.saveOrder}</Label></grouptriggeraction--ml-button-standard>
    </div>`;
  }

  private renderPanel() {
    if (this.getManutencaoVeiculoStatus === 'loading') return html`<div class="p-8" role="status">${this.msg.loadingRecord}</div>`;
    if (this.getManutencaoVeiculoError && this.getManutencaoVeiculoError.code !== 'client.preconditionMissing') return html`<div class="p-8 space-y-3" aria-live="polite"><h2 class="font-semibold">${this.getManutencaoVeiculoError.code === 'refused' ? this.msg.refusedTitle : this.msg.recordErrorTitle}</h2>${this.getManutencaoVeiculoError.code === 'refused' ? html`<p>${this.msg.refused}</p>` : html`${this.renderError(this.getManutencaoVeiculoError, this.msg.recordError)}<button type="button" class="underline focus-visible:ring-2" @click=${() => this.getManutencaoVeiculo()}>${this.msg.retry}</button>`}</div>`;
    if (!this.veiculoId) return html`<div class="p-8 text-[var(--text-muted,currentColor)]">${this.msg.chooseVehicle}</div>`;
    if (!this.detalheVeiculo) return html`<div class="p-8">${this.msg.noRecord}</div>`;
    return html`<div class="p-6">
      <molecules--ml-scenary-102020 mode="scenary" .value=${this.scenary || (this.veiculoId !== null ? 'ficha' : 'ficha')} .backLabel=${this.msg.back} @change=${(e: CustomEvent<{value: string}>) => { if (e.target === e.currentTarget) this.setScenario(e.detail.value); }}>
        <Scene value="ficha" title=${this.msg.dossier}><div class="space-y-6">${this.renderDetails()}${this.renderActions()}</div></Scene>
        <Scene value="plano" title=${this.msg.planScene} nav="back" backTo="ficha"><div data-organism-id="formularioManutencao">${this.renderPlanForm()}</div></Scene>
        <Scene value="ordem" title=${this.msg.orderScene} nav="back" backTo="ficha"><div data-organism-id="formularioManutencao">${this.renderOrderForm()}</div></Scene>
      </molecules--ml-scenary-102020>
    </div>`;
  }

  render() {
    this.msg = pageMessages[this.getMessageKey(pageMessages)];
    return html`<main class="min-h-screen bg-[var(--page-bg,transparent)] text-[var(--text-default,currentColor)] p-8">
      <div class="max-w-screen-2xl mx-auto space-y-6">
        <header><h1 class="text-2xl font-bold text-[var(--text-strong,currentColor)]">${this.msg.title}</h1><p class="mt-1 text-[var(--text-muted,currentColor)]">${this.msg.intro}</p></header>
        <div class="grid grid-cols-[minmax(240px,320px)_minmax(0,1fr)] gap-6 items-start">
          ${this.renderVehicleList()}
          <section class="min-w-0 rounded-xl border border-[var(--border-subtle,currentColor)] bg-[var(--surface-bg,transparent)]" aria-live="polite">${this.renderPanel()}</section>
        </div>
      </div>
    </main>`;
  }
}
