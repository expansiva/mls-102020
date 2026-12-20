/// <mls fileReference="_102047_/l2/manutencaoFrota/web/shared/manutencao_veiculo.ts" enhancement="_102020_/l2/enhancementAura"/>
import { property } from 'lit/decorators.js';
import { StateLitElement } from '/_102029_/l2/stateLitElement.js';
import { execBff } from '/_102029_/l2/bffClient.js';
import { getState, setState, subscribe, unsubscribe } from '/_102029_/l2/collabState.js';
import { runBlockingUiAction } from '/_102029_/l2/interactionRuntime.js';
import type { Manutencao_veiculoContracts, PlanoManutencaoItem, OrdemManutencaoItem, VeiculoOption } from '/_102047_/l2/manutencaoFrota/web/contracts/manutencao_veiculo.defs.js';
import { wasRebuiltByStudio } from '/_102033_/l2/shared/elementSwapRegistry.js';
export type { Manutencao_veiculoContracts, Money, PlanoManutencaoItem, OrdemManutencaoItem, VeiculoOption } from '/_102047_/l2/manutencaoFrota/web/contracts/manutencao_veiculo.defs.js';
type Input<R extends keyof Manutencao_veiculoContracts> = Manutencao_veiculoContracts[R]['input'];
type Output<R extends keyof Manutencao_veiculoContracts> = Manutencao_veiculoContracts[R]['output'];
type Vehicle = Output<'manutencaoFrota.manutencao_veiculo.getManutencaoVeiculo'>;
type RequestStatus = 'idle' | 'loading' | 'success' | 'error';
export type ErrorState = { code: string; message: string; details?: unknown } | null;
export type CadastrarPlanoDraft = {
veiculoId: string | null;
details: { periodicidade: { tipo: 'km' | 'months' | null; intervalo: number | null }; kmProximaPreventiva: number | null };
};
export type AbrirOrdemDraft = {
veiculoId: string | null;
planoManutencaoId: string | null;
motivo: 'preventivaVencida' | 'defeito' | null;
dataEntrada: string | null;
dataSaida: string | null;
details: { oficina: string | null; descricao: string | null; custo: string | null };
};
function emptyPlano(veiculoId: string | null = null): CadastrarPlanoDraft {
return { veiculoId, details: { periodicidade: { tipo: null, intervalo: null }, kmProximaPreventiva: null } };
}
function emptyOrdem(veiculoId: string | null = null): AbrirOrdemDraft {
return { veiculoId, planoManutencaoId: null, motivo: null, dataEntrada: null, dataSaida: null, details: { oficina: null, descricao: null, custo: null } };
}
function unexpected(error: unknown): NonNullable<ErrorState> {
return { code: 'client.unexpected', message: '', details: { name: error instanceof Error ? error.name : 'unknown' } };
}
function aborted(): NonNullable<ErrorState> {
return { code: 'client.unexpected', message: '', details: { name: 'aborted' } };
}
type StateMember = 'plate' | 'model' | 'year' | 'quilometragemAtual' | 'planos' | 'ordens' | 'avisoPreventiva' | 'id' | 'options' | 'veiculoId' | 'detalheVeiculo' | 'cadastrarPlanoDraft' | 'abrirOrdemDraft' | 'pageStatus' | 'getManutencaoVeiculoStatus' | 'getManutencaoVeiculoError' | 'cadastrarPlanoStatus' | 'cadastrarPlanoError' | 'abrirOrdemStatus' | 'abrirOrdemError' | 'listVeiculoStatus' | 'listVeiculoError' | 'scenary';
const STATE_MEMBER_BY_KEY: Record<string, StateMember> = {
'ui.manutencaoFrota.manutencao_veiculo.plate': 'plate',
'ui.manutencaoFrota.manutencao_veiculo.model': 'model',
'ui.manutencaoFrota.manutencao_veiculo.year': 'year',
'ui.manutencaoFrota.manutencao_veiculo.quilometragemAtual': 'quilometragemAtual',
'ui.manutencaoFrota.manutencao_veiculo.planos': 'planos',
'ui.manutencaoFrota.manutencao_veiculo.ordens': 'ordens',
'ui.manutencaoFrota.manutencao_veiculo.avisoPreventiva': 'avisoPreventiva',
'ui.manutencaoFrota.manutencao_veiculo.id': 'id',
'ui.manutencaoFrota.manutencao_veiculo.options': 'options',
'ui.manutencaoFrota.manutencao_veiculo.veiculoId': 'veiculoId',
'ui.manutencaoFrota.manutencao_veiculo.detalheVeiculo': 'detalheVeiculo',
'ui.manutencaoFrota.manutencao_veiculo.cadastrarPlanoDraft': 'cadastrarPlanoDraft',
'ui.manutencaoFrota.manutencao_veiculo.abrirOrdemDraft': 'abrirOrdemDraft',
'ui.manutencaoFrota.manutencao_veiculo.pageStatus': 'pageStatus',
'ui.manutencaoFrota.manutencao_veiculo.getManutencaoVeiculoStatus': 'getManutencaoVeiculoStatus',
'ui.manutencaoFrota.manutencao_veiculo.getManutencaoVeiculoError': 'getManutencaoVeiculoError',
'ui.manutencaoFrota.manutencao_veiculo.cadastrarPlanoStatus': 'cadastrarPlanoStatus',
'ui.manutencaoFrota.manutencao_veiculo.cadastrarPlanoError': 'cadastrarPlanoError',
'ui.manutencaoFrota.manutencao_veiculo.abrirOrdemStatus': 'abrirOrdemStatus',
'ui.manutencaoFrota.manutencao_veiculo.abrirOrdemError': 'abrirOrdemError',
'ui.manutencaoFrota.manutencao_veiculo.listVeiculoStatus': 'listVeiculoStatus',
'ui.manutencaoFrota.manutencao_veiculo.listVeiculoError': 'listVeiculoError',
'ui.manutencaoFrota.manutencao_veiculo.scenary': 'scenary'
};
const STATE_KEYS = Object.keys(STATE_MEMBER_BY_KEY);
const DATA_MEMBERS: StateMember[] = ['plate', 'model', 'year', 'quilometragemAtual', 'planos', 'ordens', 'avisoPreventiva', 'id', 'options', 'detalheVeiculo'];
const PREFIX = 'ui.manutencaoFrota.manutencao_veiculo.';
export class ManutencaoFrotaManutencao_veiculoShared extends StateLitElement {
/** state plate — the plate returned for the vehicle; source getManutencaoVeiculo.plate; organism detalheVeiculo */
@property({ attribute: false }) plate: string | null = null;
/** state model — the model returned for the vehicle; source getManutencaoVeiculo.model; organism detalheVeiculo */
@property({ attribute: false }) model: string | null = null;
/** state year — the year returned for the vehicle; source getManutencaoVeiculo.year; organism detalheVeiculo */
@property({ attribute: false }) year: number | null = null;
/** state quilometragemAtual — the current mileage returned for the vehicle; source getManutencaoVeiculo.quilometragemAtual; organism detalheVeiculo */
@property({ attribute: false }) quilometragemAtual: number | null = null;
/** state planos — the vehicle's preventive maintenance plans; source getManutencaoVeiculo.planos; organism detalheVeiculo */
@property({ attribute: false }) planos: PlanoManutencaoItem[] = [];
/** state ordens — the vehicle's maintenance orders; source getManutencaoVeiculo.ordens; organism detalheVeiculo */
@property({ attribute: false }) ordens: OrdemManutencaoItem[] = [];
/** state avisoPreventiva — the returned preventive maintenance warning; source getManutencaoVeiculo.avisoPreventiva; organism detalheVeiculo */
@property({ attribute: false }) avisoPreventiva: boolean | null = null;
/** state id — the vehicle id returned for the maintenance form; source getManutencaoVeiculo.id; organism formularioManutencao */
@property({ attribute: false }) id: string = '';
/** state options — the visible vehicle options; source listVeiculo.options; organism detalheVeiculo */
@property({ attribute: false }) options: VeiculoOption[] = [];
/** state veiculoId — the id of the selected vehicle; source entry.params.veiculoId; organism detalheVeiculo; persisted */
@property({ attribute: false }) veiculoId: string | null = null;
/** state detalheVeiculo — the fetched selected vehicle record; source getManutencaoVeiculo; organism detalheVeiculo */
@property({ attribute: false }) detalheVeiculo: Vehicle | null = null;
/** draft — the preventive plan fields; the vehicle is supplied by the selection */
@property({ attribute: false }) cadastrarPlanoDraft: CadastrarPlanoDraft = emptyPlano();
/** draft — the maintenance order fields; the vehicle is supplied by the selection */
@property({ attribute: false }) abrirOrdemDraft: AbrirOrdemDraft = emptyOrdem();
/** state pageStatus — the status of the opening load */
@property({ attribute: false }) pageStatus: 'idle' | 'loading' | 'empty' | 'success' | 'error' = 'idle';
/** state getManutencaoVeiculoStatus — the vehicle query status */
@property({ attribute: false }) getManutencaoVeiculoStatus: RequestStatus = 'idle';
/** state getManutencaoVeiculoError — the vehicle query error */
@property({ attribute: false }) getManutencaoVeiculoError: ErrorState = null;
/** state cadastrarPlanoStatus — the plan creation status */
@property({ attribute: false }) cadastrarPlanoStatus: RequestStatus = 'idle';
/** state cadastrarPlanoError — the plan creation error */
@property({ attribute: false }) cadastrarPlanoError: ErrorState = null;
/** state abrirOrdemStatus — the order creation status */
@property({ attribute: false }) abrirOrdemStatus: RequestStatus = 'idle';
/** state abrirOrdemError — the order creation error */
@property({ attribute: false }) abrirOrdemError: ErrorState = null;
/** state listVeiculoStatus — the vehicle options query status */
@property({ attribute: false }) listVeiculoStatus: RequestStatus = 'idle';
/** state listVeiculoError — the vehicle options query error */
@property({ attribute: false }) listVeiculoError: ErrorState = null;
/** state scenary — the visible scene of the page; '' until the page shows its first scene */
@property({ attribute: false }) scenary = '';
private generation = 0;
private vehicleFlight: Promise<void> | null = null;
private optionsFlight: Promise<void> | null = null;
private readonly onPopState = (): void => {
if (!window.location.pathname.endsWith('/manutencaoFrota/manutencao_veiculo')) return;
this.resetVisit();
this.applyEntry();
void this.loadOpening();
};
private publish<M extends StateMember>(member: M, value: this[M]): void {
(this as unknown as Record<string, unknown>)[member] = value;
setState(`ui.manutencaoFrota.manutencao_veiculo.${member}`, value);
if (member === 'veiculoId') {
try {
if (value === null) localStorage.removeItem('manutencaoFrota.manutencao_veiculo.veiculoId');
else localStorage.setItem('manutencaoFrota.manutencao_veiculo.veiculoId', String(value));
} catch {
// Storage is optional.
}
}
}
private assignState(key: string, value: unknown): void {
const member = STATE_MEMBER_BY_KEY[key];
if (member) (this as unknown as Record<string, unknown>)[member] = value;
}
private resetCommandResults(): void {
this.publish('cadastrarPlanoStatus', 'idle');
this.publish('cadastrarPlanoError', null);
this.publish('abrirOrdemStatus', 'idle');
this.publish('abrirOrdemError', null);
}
private resetVisit(): void {
this.generation += 1;
this.publish('pageStatus', 'idle');
this.publish('getManutencaoVeiculoStatus', 'idle');
this.publish('getManutencaoVeiculoError', null);
this.publish('listVeiculoStatus', 'idle');
this.publish('listVeiculoError', null);
this.resetCommandResults();
this.publish('cadastrarPlanoDraft', emptyPlano());
this.publish('abrirOrdemDraft', emptyOrdem());
this.publish('scenary', '');
}
private applyEntry(): void {
let raw = new URLSearchParams(window.location.search).get('veiculoId');
if (raw === null) {
try {
raw = localStorage.getItem('manutencaoFrota.manutencao_veiculo.veiculoId');
} catch {
raw = null;
}
}
const value = raw === '' ? null : raw;
this.publish('veiculoId', value);
this.publish('cadastrarPlanoDraft', emptyPlano(value));
this.publish('abrirOrdemDraft', emptyOrdem(value));
if (this.detalheVeiculo?.id !== value) this.clearVehicle();
}
private clearVehicle(): void {
this.publish('detalheVeiculo', null);
this.publish('id', '');
this.publish('plate', null);
this.publish('model', null);
this.publish('year', null);
this.publish('quilometragemAtual', null);
this.publish('planos', []);
this.publish('ordens', []);
this.publish('avisoPreventiva', null);
}
private writeVehicle(value: Vehicle): void {
const record = { ...value, planos: [...value.planos], ordens: [...value.ordens] };
this.publish('detalheVeiculo', record);
this.publish('id', record.id);
this.publish('plate', record.plate);
this.publish('model', record.model);
this.publish('year', record.year);
this.publish('quilometragemAtual', record.quilometragemAtual ?? null);
this.publish('planos', [...record.planos]);
this.publish('ordens', [...record.ordens]);
this.publish('avisoPreventiva', record.avisoPreventiva);
}
private async loadOpening(): Promise<void> {
const generation = ++this.generation;
this.publish('pageStatus', 'loading');
const previous = [this.vehicleFlight, this.optionsFlight].filter((flight): flight is Promise<void> => flight !== null);
await Promise.all(previous);
if (generation !== this.generation) return;
if (!this.veiculoId) {
this.publish('getManutencaoVeiculoError', { code: 'client.preconditionMissing', message: '', details: { params: ['veiculoId'] } });
this.publish('getManutencaoVeiculoStatus', 'error');
await this.listVeiculo();
if (generation === this.generation) this.publish('pageStatus', 'error');
return;
}
await Promise.all([this.getManutencaoVeiculo(), this.listVeiculo()]);
if (generation !== this.generation) return;
if (this.getManutencaoVeiculoStatus === 'error' || this.listVeiculoStatus === 'error') {
this.publish('pageStatus', 'error');
} else {
this.publish('pageStatus', this.detalheVeiculo ? 'success' : 'empty');
}
}
public connectedCallback(): void {
super.connectedCallback();
for (const member of DATA_MEMBERS) {
const key = `${PREFIX}${member}`;
const value: unknown = getState(key);
if (value !== undefined) this.assignState(key, value);
}
if (!wasRebuiltByStudio(this)) this.resetVisit();
subscribe([...STATE_KEYS], this);
window.addEventListener('popstate', this.onPopState);
if (!wasRebuiltByStudio(this)) this.applyEntry();
void this.loadOpening();
}
public disconnectedCallback(): void {
this.generation += 1;
window.removeEventListener('popstate', this.onPopState);
unsubscribe([...STATE_KEYS], this);
super.disconnectedCallback();
}
public handleIcaStateChange(key: string, value: any): void {
if (!STATE_MEMBER_BY_KEY[key]) {
super.handleIcaStateChange(key, value);
return;
}
if (value === undefined) return;
this.assignState(key, value);
this.requestUpdate();
}
/** select — choose a vehicle by id, or clear the selection; fetches its maintenance record and persists the id */
public async selectVeiculo(value: string | null): Promise<void> {
this.resetCommandResults();
const selected = value === '' ? null : value;
this.publish('veiculoId', selected);
this.publish('cadastrarPlanoDraft', emptyPlano(selected));
this.publish('abrirOrdemDraft', emptyOrdem(selected));
this.clearVehicle();
await this.loadOpening();
}
/** draft — replace the plan fields; the selected vehicle is used on submission */
public setCadastrarPlanoDraft(value: CadastrarPlanoDraft): void {
this.resetCommandResults();
this.publish('cadastrarPlanoDraft', { ...value, details: { ...value.details, periodicidade: { ...value.details.periodicidade } } });
}
/** draft — replace the order fields; the selected vehicle is used on submission */
public setAbrirOrdemDraft(value: AbrirOrdemDraft): void {
this.resetCommandResults();
this.publish('abrirOrdemDraft', { ...value, details: { ...value.details } });
}
/** Set the visible scene and clear previous command results. */
public setScenario(value: string): void {
this.resetCommandResults();
this.publish('scenary', value);
}
/** request getManutencaoVeiculo — load the selected vehicle's maintenance record and computed warning; redraws the selected record and its fields by replacement; uses the current vehicle selection */
public async getManutencaoVeiculo(): Promise<void> {
if (this.vehicleFlight) return;
const vehicleId = this.veiculoId;
if (!vehicleId) {
this.publish('getManutencaoVeiculoError', { code: 'client.requiredMissing', message: '', details: { stateKeys: [`${PREFIX}veiculoId`] } });
this.publish('getManutencaoVeiculoStatus', 'error');
return;
}
const generation = this.generation;
this.publish('getManutencaoVeiculoError', null);
this.publish('getManutencaoVeiculoStatus', 'loading');
const input: Input<'manutencaoFrota.manutencao_veiculo.getManutencaoVeiculo'> = { veiculoId: vehicleId };
const flight = (async (): Promise<void> => {
try {
const response = await execBff<Output<'manutencaoFrota.manutencao_veiculo.getManutencaoVeiculo'>>('manutencaoFrota.manutencao_veiculo.getManutencaoVeiculo', input, { mode: 'silent' });
if (generation !== this.generation || this.veiculoId !== vehicleId) return;
if (!response.ok || !response.data) {
this.publish('getManutencaoVeiculoError', response.error ?? unexpected(null));
this.publish('getManutencaoVeiculoStatus', 'error');
return;
}
this.writeVehicle(response.data);
this.publish('getManutencaoVeiculoStatus', 'success');
} catch (error: unknown) {
if (generation !== this.generation) return;
this.publish('getManutencaoVeiculoError', unexpected(error));
this.publish('getManutencaoVeiculoStatus', 'error');
}
})();
this.vehicleFlight = flight;
await flight;
if (this.vehicleFlight === flight) this.vehicleFlight = null;
}
/** request listVeiculo — list visible vehicles for selection; redraws options by replacement; takes no arguments */
public async listVeiculo(): Promise<void> {
if (this.optionsFlight) return;
const generation = this.generation;
this.publish('listVeiculoError', null);
this.publish('listVeiculoStatus', 'loading');
const input: Input<'manutencaoFrota.manutencao_veiculo.listVeiculo'> = {};
const flight = (async (): Promise<void> => {
try {
const response = await execBff<Output<'manutencaoFrota.manutencao_veiculo.listVeiculo'>>('manutencaoFrota.manutencao_veiculo.listVeiculo', input, { mode: 'silent' });
if (generation !== this.generation) return;
if (!response.ok || !response.data) {
this.publish('listVeiculoError', response.error ?? unexpected(null));
this.publish('listVeiculoStatus', 'error');
return;
}
this.publish('options', [...response.data.options]);
this.publish('listVeiculoStatus', 'success');
} catch (error: unknown) {
if (generation !== this.generation) return;
this.publish('listVeiculoError', unexpected(error));
this.publish('listVeiculoStatus', 'error');
}
})();
this.optionsFlight = flight;
await flight;
if (this.optionsFlight === flight) this.optionsFlight = null;
}
/** request cadastrarPlano — create a preventive maintenance plan; upserts planos and refreshes the selected vehicle record; uses the current selection and plan draft */
public async cadastrarPlano(): Promise<void> {
if (this.cadastrarPlanoStatus === 'loading') return;
const draft = this.cadastrarPlanoDraft;
const vehicleId = this.veiculoId;
const tipo = draft.details.periodicidade.tipo;
const intervalo = draft.details.periodicidade.intervalo;
const missing: string[] = [];
if (!vehicleId) missing.push(`${PREFIX}cadastrarPlanoDraft.veiculoId`);
if (tipo === null) missing.push(`${PREFIX}cadastrarPlanoDraft.details.periodicidade.tipo`);
if (intervalo === null) missing.push(`${PREFIX}cadastrarPlanoDraft.details.periodicidade.intervalo`);
if (missing.length || !vehicleId || tipo === null || intervalo === null) {
this.publish('cadastrarPlanoError', { code: 'client.requiredMissing', message: '', details: { stateKeys: missing } });
this.publish('cadastrarPlanoStatus', 'error');
return;
}
if (this.id !== vehicleId || !this.detalheVeiculo) {
this.publish('cadastrarPlanoError', { code: 'client.snapshotMissing', message: '', details: { stateKeys: [`${PREFIX}detalheVeiculo`] } });
this.publish('cadastrarPlanoStatus', 'error');
return;
}
const km = draft.details.kmProximaPreventiva;
const input: Input<'manutencaoFrota.manutencao_veiculo.cadastrarPlano'> = { veiculoId: vehicleId, details: { periodicidade: { tipo, intervalo }, ...(km !== null ? { kmProximaPreventiva: km } : {}) } };
const generation = this.generation;
this.publish('cadastrarPlanoError', null);
this.publish('cadastrarPlanoStatus', 'loading');
try {
const response = await runBlockingUiAction(signal => execBff<Output<'manutencaoFrota.manutencao_veiculo.cadastrarPlano'>>('manutencaoFrota.manutencao_veiculo.cadastrarPlano', input, { mode: 'blocking', signal }));
if (generation !== this.generation || this.veiculoId !== vehicleId) return;
if (!response) {
this.publish('cadastrarPlanoError', aborted());
this.publish('cadastrarPlanoStatus', 'error');
return;
}
if (!response.ok || !response.data) {
this.publish('cadastrarPlanoError', response.error ?? unexpected(null));
this.publish('cadastrarPlanoStatus', 'error');
return;
}
const result = response.data;
const row: PlanoManutencaoItem = { id: result.id, veiculoId: result.veiculoId, details: { periodicidade: { tipo: result.tipo, intervalo: result.intervalo }, ...(result.kmProximaPreventiva !== undefined ? { kmProximaPreventiva: result.kmProximaPreventiva } : {}) } };
if (result.veiculoId === this.veiculoId && this.detalheVeiculo) {
const planos = [...this.planos.filter(item => item.id !== row.id), row];
this.publish('planos', planos);
this.publish('detalheVeiculo', { ...this.detalheVeiculo, planos: [...planos] });
}
this.publish('cadastrarPlanoDraft', emptyPlano(vehicleId));
if (this.vehicleFlight) await this.vehicleFlight;
if (generation !== this.generation || this.veiculoId !== vehicleId) return;
await this.getManutencaoVeiculo();
if (generation !== this.generation || this.veiculoId !== vehicleId) return;
this.publish('cadastrarPlanoStatus', 'success');
} catch (error: unknown) {
if (generation !== this.generation) return;
this.publish('cadastrarPlanoError', unexpected(error));
this.publish('cadastrarPlanoStatus', 'error');
}
}
/** request abrirOrdem — create a maintenance order for the selected vehicle; upserts ordens and the selected record; uses the current selection and order draft */
public async abrirOrdem(): Promise<void> {
if (this.abrirOrdemStatus === 'loading') return;
const draft = this.abrirOrdemDraft;
const vehicleId = this.veiculoId;
const motivo = draft.motivo;
const entrada = draft.dataEntrada;
const oficina = draft.details.oficina;
const descricao = draft.details.descricao;
const missing: string[] = [];
if (!vehicleId) missing.push(`${PREFIX}abrirOrdemDraft.veiculoId`);
if (!motivo) missing.push(`${PREFIX}abrirOrdemDraft.motivo`);
if (!entrada) missing.push(`${PREFIX}abrirOrdemDraft.dataEntrada`);
if (!oficina) missing.push(`${PREFIX}abrirOrdemDraft.details.oficina`);
if (!descricao) missing.push(`${PREFIX}abrirOrdemDraft.details.descricao`);
if (motivo === 'preventivaVencida' && !draft.planoManutencaoId) missing.push(`${PREFIX}abrirOrdemDraft.planoManutencaoId`);
if (missing.length || !vehicleId || !motivo || !entrada || !oficina || !descricao) {
this.publish('abrirOrdemError', { code: 'client.requiredMissing', message: '', details: { stateKeys: missing } });
this.publish('abrirOrdemStatus', 'error');
return;
}
if (this.id !== vehicleId || !this.detalheVeiculo) {
this.publish('abrirOrdemError', { code: 'client.snapshotMissing', message: '', details: { stateKeys: [`${PREFIX}detalheVeiculo`] } });
this.publish('abrirOrdemStatus', 'error');
return;
}
const input: Input<'manutencaoFrota.manutencao_veiculo.abrirOrdem'> = {
veiculoId: vehicleId,
...(draft.planoManutencaoId ? { planoManutencaoId: draft.planoManutencaoId } : {}),
motivo,
dataEntrada: entrada,
...(draft.dataSaida ? { dataSaida: draft.dataSaida } : {}),
details: { oficina, descricao, ...(draft.details.custo ? { custo: draft.details.custo } : {}) }
};
const generation = this.generation;
this.publish('abrirOrdemError', null);
this.publish('abrirOrdemStatus', 'loading');
try {
const response = await runBlockingUiAction(signal => execBff<Output<'manutencaoFrota.manutencao_veiculo.abrirOrdem'>>('manutencaoFrota.manutencao_veiculo.abrirOrdem', input, { mode: 'blocking', signal }));
if (generation !== this.generation || this.veiculoId !== vehicleId) return;
if (!response) {
this.publish('abrirOrdemError', aborted());
this.publish('abrirOrdemStatus', 'error');
return;
}
if (!response.ok || !response.data) {
this.publish('abrirOrdemError', response.error ?? unexpected(null));
this.publish('abrirOrdemStatus', 'error');
return;
}
const result = response.data;
const row: OrdemManutencaoItem = {
id: result.id,
veiculoId: result.veiculoId,
...(result.planoManutencaoId !== undefined ? { planoManutencaoId: result.planoManutencaoId } : {}),
motivo: result.motivo,
dataEntrada: result.dataEntrada,
...(result.dataSaida !== undefined ? { dataSaida: result.dataSaida } : {}),
details: { oficina: result.oficina, descricao: result.descricao, ...(result.custo !== undefined ? { custo: result.custo } : {}) }
};
if (result.veiculoId === this.veiculoId && this.detalheVeiculo) {
const ordens = [...this.ordens.filter(item => item.id !== row.id), row];
this.publish('ordens', ordens);
this.publish('detalheVeiculo', { ...this.detalheVeiculo, ordens: [...ordens] });
}
this.publish('abrirOrdemDraft', emptyOrdem(vehicleId));
this.publish('abrirOrdemStatus', 'success');
} catch (error: unknown) {
if (generation !== this.generation) return;
this.publish('abrirOrdemError', unexpected(error));
this.publish('abrirOrdemStatus', 'error');
}
}
}
