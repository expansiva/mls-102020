/// <mls fileReference="_102020_/l2/agentMaterializeL2/steps/pages50/gate.ts" enhancement="_blank"/>

// Pure gate of a generated page .ts, run BEFORE the file is written and compiled. It checks what the
// compiler cannot: the page renders every section and organism of its page11, uses the molecules it was
// given (and only those), calls every intent, makes no backend call, keeps every visible word in the
// i18n catalogue and colors only through design tokens. Compilation in the Studio comes after, in run.ts.

import type { L2ContractDefinition } from '/_102020_/l2/agentMaterializeL2/helpers/defs/contract.js';
import type { L2Page11Definition, L2Page11Device } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { L2_PRIMARY_GENOME, moleculeGroupFolder } from '/_102020_/l2/agentMaterializeL2/helpers/defs/page11.js';
import { classifyL2StateSource, type L2SharedDefinition } from '/_102020_/l2/agentMaterializeL2/helpers/defs/shared.js';
import { m4RequestMethod } from '/_102020_/l2/agentMaterializeL2/helpers/requestMethod.js';
import { m4LocaleConst } from '/_102020_/l2/agentMaterializeL2/helpers/locale.js';
import type { M4Navigation } from '/_102020_/l2/agentMaterializeL2/steps/input20/gate.js';
import type { DefsHistoryEntry } from '/_102020_/l2/helpers/defsHistory/defsHistory.js';

/** A molecule tag as page11 writes one (`groupentertext--ml-enter-text`); a history swap must name one too. */
const TAG = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*--[a-z][a-z0-9-]*$/u;

export interface M4PageTarget {
  project: number;
  module: string;
  pageId: string;
  device: L2Page11Device;
  /** The page folder: page11 (absent) or a UX variant such as page21. */
  genome?: string;
  page11: L2Page11Definition;
  sharedClassName: string;
  /** Catalogue keys, the whole locale code, default first ('pt-br', 'en-us'). */
  locales: string[];
  /** Color token names of the project design system (base names, no -hover/-focus/-disabled). */
  tokens: string[];
  /** Intent names → the shared method that serves them (input20); absent → the intent id itself. */
  methods?: Record<string, string>;
  /**
   * Molecule tag → the events its .ts dispatches (m4MoleculeEvents). A tag absent here is not checked (its
   * source could not be read): the event check only refuses what it can prove.
   */
  moleculeEvents?: Record<string, string[]>;
  /** The requests only the page can start (m4PageOnlyRequests); each must be called by the page. */
  pageOnlyRequests?: M4PageOnlyRequest[];
  /** Shared .ts of this page. Absent skips the requiredMissing label check. */
  sharedSource?: string;
  /** Shared defs of this page (entry, requests, states). Absent skips the required-input check (with sharedSource). */
  sharedDefs?: L2SharedDefinition;
  /** The Studio edits to redo (m4PageHistory `kept`); absent = none. Its molecule swaps widen the allowed tags. */
  history?: DefsHistoryEntry[];
  /** Navigate intents (input20). Absent skips the navigation-id check. */
  navigations?: M4Navigation[];
  /**
   * `<connectionId>.<operationId>` of the calls this page makes whose catalogue description says they can
   * answer `refused`. Absent skips the check (d2_200).
   */
  refusingConnections?: string[];
  /** Page contract. The navigation-id check runs only for a param that is a required field of some projection. */
  contract?: L2ContractDefinition;
  /**
   * Molecule tag → the project whose copy the page imports, for the tags that do not come from the library
   * (M4_MOLECULE_LIBRARY). A project copy keeps the tag (Studio "Personalizar" for the whole project), and the
   * first definition of a tag wins in the window: importing the library one would hide the copy. Absent = every
   * molecule from the library.
   */
  moleculeProjects?: Record<string, number>;
}

export interface M4PageOnlyRequest { fn: string; steps: string[] }

/**
 * The requests that nothing but the page can start: every request of the shared except those the shared starts by
 * itself (an onLoad trigger, or a request its own code calls: this.<id>( in the shared .ts) and those a page11 intent
 * names (M4_PAGE_INTENT checks them). Each comes with the journey steps that show what it returns: the steps whose
 * organisms are fed by its states. agendaClinica/consultas (09/10/2026): the scheduling step needed
 * localizarProfissionaisParaAgendamento, and no control of the page called it. Since 13/10/2026 the defs have no
 * functions, so the request itself is the method (it was the journey's function list before).
 */
export function m4PageOnlyRequests(shared: Pick<L2SharedDefinition, 'requests' | 'states' | 'journeys'>, sharedSource: string, intentMethods: string[] = []): M4PageOnlyRequest[] {
  const found: M4PageOnlyRequest[] = [];
  for (const [id, request] of Object.entries(shared.requests)) {
    const method = m4RequestMethod(shared, id);
    if (request.trigger === 'onLoad' || intentMethods.includes(method)) continue;
    if (new RegExp(`\\bthis\\.${method}\\s*(?:<[^>\\n]*>)?\\s*\\(`, 'u').test(sharedSource)) continue;
    const organisms = new Set(Object.values(shared.states).filter(state => state.source.startsWith(`${id}.`)).flatMap(state => state.organisms));
    const steps = shared.journeys.filter(journey => journey.organisms.some(organism => organisms.has(organism))).map(journey => journey.step);
    found.push({ fn: method, steps: [...new Set(steps)] });
  }
  return found.sort((a, b) => a.fn.localeCompare(b.fn));
}

/**
 * DOM events that bubble out of any element inside a molecule (a click, a key), whether or not the molecule
 * dispatches them itself. The value events are NOT here: `change` is stopped by moleculeBase, and `input` is
 * stopped by molecules that only filter their own list (ml-select-one-autocomplete, 09/10/2026), so the page
 * hears a typed value only when the molecule dispatches it. `focus`/`blur` do not bubble at all.
 */
const NATIVE_EVENTS = new Set([
  'click', 'dblclick', 'auxclick', 'contextmenu', 'mousedown', 'mouseup', 'mouseover', 'mouseout', 'mousemove', 'mouseenter', 'mouseleave',
  'pointerdown', 'pointerup', 'pointerover', 'pointerout', 'pointermove', 'pointerenter', 'pointerleave', 'pointercancel',
  'touchstart', 'touchend', 'touchmove', 'touchcancel', 'wheel', 'scroll',
  'keydown', 'keyup', 'keypress', 'focusin', 'focusout', 'submit', 'reset',
  'dragstart', 'drag', 'dragend', 'dragenter', 'dragover', 'dragleave', 'drop', 'copy', 'cut', 'paste',
]);

/**
 * The events a molecule .ts dispatches: the literal names of `new CustomEvent('…')` / `new Event('…')`. When it
 * builds an event from a variable (`new CustomEvent(name, …)`), the literal first argument of its own emit/dispatch
 * helpers too (`this.emitRowEvent('save')`). Leaning to more names keeps the check from refusing a real event.
 */
export function m4MoleculeEvents(source: string): string[] {
  const names = new Set<string>();
  for (const match of source.matchAll(/\bnew\s+(?:Custom)?Event\s*(?:<[^>]*>)?\(\s*['"`]([A-Za-z][\w:.-]*)['"`]/gu)) names.add(match[1]);
  if (/\bnew\s+(?:Custom)?Event\s*(?:<[^>]*>)?\(\s*[A-Za-z_$]/u.test(source)) {
    for (const match of source.matchAll(/\bthis\.(?:emit|dispatch|fire|notify)\w*\s*\(\s*['"`]([A-Za-z][\w:.-]*)['"`]/gu)) names.add(match[1]);
  }
  return [...names].sort();
}

const FIELD_MODIFIERS = new Set(['public', 'private', 'protected', 'readonly', 'override', 'declare', 'static', 'abstract']);

function skipSpaceAndComments(source: string, index: number): number {
  let i = index;
  while (i < source.length) {
    if (/\s/u.test(source[i])) { i += 1; continue; }
    if (source[i] === '/' && source[i + 1] === '/') { i += 2; while (i < source.length && source[i] !== '\n') i += 1; continue; }
    if (source[i] === '/' && source[i + 1] === '*') { i += 2; while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1; i += 2; continue; }
    break;
  }
  return i;
}

function skipBalanced(source: string, openIndex: number): number {
  const open = source[openIndex];
  const close = open === '(' ? ')' : open === '{' ? '}' : open === '[' ? ']' : '';
  if (!close) return openIndex;
  let depth = 0;
  let quote = '';
  for (let i = openIndex; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === '\\') { i += 1; continue; }
      if (quote === '`' && ch === '$' && source[i + 1] === '{') { i += 1; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') { i += 2; while (i < source.length && source[i] !== '\n') i += 1; continue; }
    if (ch === '/' && source[i + 1] === '*') { i += 2; while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1; i += 1; continue; }
    if (ch === '\'' || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === open) depth += 1;
    else if (ch === close) { depth -= 1; if (depth === 0) return i + 1; }
  }
  return source.length;
}

/** Top-level keys of an object literal. `null` when a key is computed, spread, or not a literal. */
function objectLiteralKeys(source: string, openBrace: number): string[] | null {
  if (source[openBrace] !== '{') return null;
  const keys: string[] = [];
  let i = openBrace + 1;
  while (i < source.length) {
    i = skipSpaceAndComments(source, i);
    if (source[i] === '}') return keys;
    if (source.startsWith('...', i) || source[i] === '[') return null;
    const quoted = /^(['"])([A-Za-z_][\w-]*)\1/u.exec(source.slice(i));
    const ident = /^[A-Za-z_$][\w$]*/u.exec(source.slice(i));
    const key = quoted?.[2] ?? ident?.[0];
    if (!key) return null;
    i += (quoted ?? ident)![0].length;
    i = skipSpaceAndComments(source, i);
    if (source[i] === ':') {
      i = skipSpaceAndComments(source, i + 1);
      let depth = 0;
      let quote = '';
      for (; i < source.length; i += 1) {
        const ch = source[i];
        if (quote) { if (ch === '\\') { i += 1; continue; } if (ch === quote) quote = ''; continue; }
        if (ch === '/' && source[i + 1] === '/') { i += 2; while (i < source.length && source[i] !== '\n') i += 1; continue; }
        if (ch === '/' && source[i + 1] === '*') { i += 2; while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1; i += 1; continue; }
        if (ch === '\'' || ch === '"' || ch === '`') { quote = ch; continue; }
        if (ch === '{' || ch === '(' || ch === '[') { depth += 1; continue; }
        if (ch === '}' || ch === ')' || ch === ']') { if (depth === 0) break; depth -= 1; continue; }
        if (ch === ',' && depth === 0) break;
      }
      i = skipSpaceAndComments(source, i);
    }
    keys.push(key);
    if (source[i] === ',') { i += 1; continue; }
    if (source[i] === '}') return keys;
    return null;
  }
  return null;
}

/** Property and method names of `HTMLElement`, `Element` and `Node` in a `lib.dom.d.ts` source. */
export function m4DomProperties(source: string): string[] {
  const names = new Set<string>();
  for (const iface of ['HTMLElement', 'Element', 'Node']) {
    const match = new RegExp(`\\binterface\\s+${iface}\\b`, 'u').exec(source);
    if (!match) continue;
    let i = match.index + match[0].length;
    while (i < source.length && source[i] !== '{') i += 1;
    if (source[i] !== '{') continue;
    collectInterfaceMembers(source.slice(i + 1, skipBalanced(source, i) - 1), names);
  }
  return [...names].sort();
}

/** Names of the members declared directly on one interface body. */
function collectInterfaceMembers(body: string, into: Set<string>): void {
  let depth = 0;
  let quote = '';
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quote) { if (ch === '\\') i += 1; else if (ch === quote) quote = ''; continue; }
    if (ch === '/' && body[i + 1] === '/') { i += 2; while (i < body.length && body[i] !== '\n') i += 1; continue; }
    if (ch === '/' && body[i + 1] === '*') { i += 2; while (i < body.length && !(body[i] === '*' && body[i + 1] === '/')) i += 1; i += 1; continue; }
    if (ch === '\'' || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{' || ch === '(' || ch === '[') { depth += 1; continue; }
    if (ch === '}' || ch === ')' || ch === ']') { depth -= 1; continue; }
    if (depth !== 0 || !/[A-Za-z_$]/u.test(ch)) continue;
    const word = /^[A-Za-z_$][\w$]*/u.exec(body.slice(i))?.[0] ?? '';
    if (!word) continue;
    if (word === 'readonly' || word === 'get' || word === 'set' || word === 'static') { i += word.length - 1; continue; }
    const after = skipSpaceAndComments(body, i + word.length);
    if (body[after] === ':' || body[after] === '?' || body[after] === '(' || body[after] === '<') into.add(word);
    i += word.length - 1;
  }
}

/** Names of fields declared under `@property` or `@propertyDataSource`. */
export function m4MoleculeProperties(source: string): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const match of source.matchAll(/@(?:propertyDataSource|property)\b/gu)) {
    let i = skipSpaceAndComments(source, (match.index ?? 0) + match[0].length);
    if (source[i] === '(') i = skipSpaceAndComments(source, skipBalanced(source, i));
    let name = /^[A-Za-z_$][\w$]*/u.exec(source.slice(i))?.[0] ?? '';
    while (FIELD_MODIFIERS.has(name)) {
      const afterMod = skipSpaceAndComments(source, i + name.length);
      if (source[afterMod] === ':' || source[afterMod] === '=' || source[afterMod] === '?') break;
      i = afterMod;
      name = /^[A-Za-z_$][\w$]*/u.exec(source.slice(i))?.[0] ?? '';
    }
    if (!name || seen.has(name)) continue;
    const after = skipSpaceAndComments(source, i + name.length);
    if (source[after] !== ':' && source[after] !== '=' && source[after] !== '?') continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

/**
 * Top-level `detail` keys of each `new CustomEvent('<name>', { detail: { … } })`.
 * `keys` is null when a key of that event is not a literal (`keys not read`).
 * An event dispatched with no `detail` object has an empty key list.
 */
export function m4MoleculeDetailEvents(source: string): Array<{ name: string; keys: string[] | null }> {
  const found = new Map<string, { keys: string[] | null }>();
  const re = /\bnew\s+CustomEvent\s*(?:<[^>]*>)?\(\s*(['"`])([A-Za-z][\w:.-]*)\1/gu;
  for (const match of source.matchAll(re)) {
    const name = match[2];
    let i = skipSpaceAndComments(source, (match.index ?? 0) + match[0].length);
    let keys: string[] | null = [];
    if (source[i] === ',') {
      i = skipSpaceAndComments(source, i + 1);
      if (source[i] === '{') {
        const bodyEnd = skipBalanced(source, i);
        const body = source.slice(i, bodyEnd);
        const detail = /\bdetail\s*:/u.exec(body);
        if (detail) {
          let k = skipSpaceAndComments(body, detail.index + detail[0].length);
          keys = body[k] === '{' ? objectLiteralKeys(body, k) : null;
        } else if (/[{,]\s*(?:detail\s*[,}]|\.\.\.)/u.test(body)) keys = null; // shorthand `detail` or a spread
      } else keys = null;
    }
    const previous = found.get(name);
    if (!previous) found.set(name, { keys });
    else if (previous.keys === null || keys === null) previous.keys = null;
    else for (const key of keys) if (!previous.keys.includes(key)) previous.keys.push(key);
  }
  return [...found.entries()].map(([name, item]) => ({ name, keys: item.keys }));
}

/** One prompt line: `` `<tag>`: properties a, b; events change {field, value} ``.
 * Events are the union of names (`m4MoleculeEvents`) and detail keys (`m4MoleculeDetailEvents`).
 * A name with no keys read is `<name> {keys not read}`. */
export function m4MoleculeSurfaceLine(tag: string, source: string): string {
  const properties = m4MoleculeProperties(source).join(', ');
  const byName = new Map(m4MoleculeDetailEvents(source).map(item => [item.name, item.keys]));
  for (const name of m4MoleculeEvents(source)) if (!byName.has(name)) byName.set(name, null);
  const events = [...byName.entries()].map(([name, keys]) => `${name} {${keys === null ? 'keys not read' : keys.join(', ')}}`).join(', ');
  return `\`${tag}\`: properties ${properties}; events ${events}`;
}

/** Every `@event=` bound on the opening tag of a molecule element, outside the `${…}` expressions of that tag. */
export function m4BoundEvents(code: string, tag: string): string[] {
  const found: string[] = [];
  // Only `.` needs escaping: a tag is [a-z0-9-.], and `\-` outside a class is a SyntaxError under the u flag.
  const open = new RegExp(`<${tag.replace(/\./gu, '\\.')}(?![\\w-])`, 'gu');
  for (const match of code.matchAll(open)) {
    let i = (match.index ?? 0) + match[0].length;
    let depth = 0;
    let quote = '';
    for (; i < code.length; i += 1) {
      const ch = code[i];
      if (quote) { if (ch === '\\') i += 1; else if (ch === quote) quote = ''; continue; }
      if (depth > 0) {
        if (ch === '\'' || ch === '"' || ch === '`') quote = ch;
        else if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
        continue;
      }
      if (ch === '$' && code[i + 1] === '{') { depth = 1; i += 1; continue; }
      if (ch === '"' || ch === '\'') { quote = ch; continue; }
      if (ch === '>') break;
      if (ch === '@') {
        const name = /^@([A-Za-z][\w:.-]*)\s*=/u.exec(code.slice(i, i + 80))?.[1];
        if (name) found.push(name);
      }
    }
  }
  return found;
}

/**
 * The event handlers bound on a molecule that throw away the molecule's own event. A molecule dispatches its events on
 * itself, so in its handler `e.target === e.currentTarget` is always true. The bubbling guard belongs only to the scene
 * host (M4_PAGE_SCENARY_BUBBLE); on a field it is either useless or fatal. reembolsoDespesas/despesas_aprovadas page31
 * desktop (14/10/2026): `if (e.target === e.currentTarget) return;` on ml-date-picker, so the payment date never
 * reached the draft and "Confirmar" stayed off. Fatal forms only:
 * - `if (x.target === x.currentTarget) return` — drops its own event;
 * - `if (x.target !== x.currentTarget) <acts>` — acts only on events bubbling from inside it, never on its own.
 * Harmless forms pass: `if (x.target !== x.currentTarget) return;` and `if (x.target === x.currentTarget) <acts>`.
 */
export function m4OwnEventDrops(code: string): Array<{ tag: string; event: string; handler: string }> {
  return m4EventHandlers(code, /<(group[a-z]+--ml-[a-z0-9-]+)(?![\w-])/gu)
    .filter(item => dropsOwnEvent(item.expression))
    .map(({ tag, event, expression }) => ({ tag, event, handler: expression.replace(/\s+/gu, ' ').trim().slice(0, 160) }));
}

/** The whole `@event=${…}` expressions on the opening tags that `opening` matches (group 1 = the tag). */
function m4EventHandlers(code: string, opening: RegExp): Array<{ tag: string; event: string; expression: string }> {
  const found: Array<{ tag: string; event: string; expression: string }> = [];
  for (const match of code.matchAll(opening)) {
    let i = (match.index ?? 0) + match[0].length;
    let quote = '';
    for (; i < code.length; i += 1) {
      const ch = code[i];
      if (quote) { if (ch === '\\') i += 1; else if (ch === quote) quote = ''; continue; }
      if (ch === '"' || ch === '\'') { quote = ch; continue; }
      if (ch === '>') break;
      if (ch !== '$' && ch !== '@') continue;
      const binding = ch === '@' ? /^@([A-Za-z][\w:.-]*)\s*=\s*\$\{/u.exec(code.slice(i, i + 80)) : null;
      if (ch === '$' && code[i + 1] !== '{') continue;
      // Skip (or read, for an @event) one `${…}` expression with its nested braces and strings.
      const start = binding ? i + binding[0].length : i + 2;
      let depth = 1;
      let j = start;
      let inner = '';
      for (; j < code.length && depth > 0; j += 1) {
        const c = code[j];
        if (inner) { if (c === '\\') j += 1; else if (c === inner) inner = ''; continue; }
        if (c === '\'' || c === '"' || c === '`') inner = c;
        else if (c === '{') depth += 1;
        else if (c === '}') depth -= 1;
      }
      const expression = code.slice(start, j - 1);
      if (binding) found.push({ tag: match[1], event: binding[1], expression });
      i = j - 1;
    }
  }
  return found;
}

function dropsOwnEvent(handler: string): boolean {
  // A bare `return` only: `return this.setX(…)` still does the work (mobile page21, 14/10/2026).
  if (/if\s*\(\s*([A-Za-z_$][\w$]*)\.target\s*===\s*\1\.currentTarget\s*\)\s*\{?\s*return\s*(?:;|\}|$)/u.test(handler)) return true;
  const inverse = /if\s*\(\s*([A-Za-z_$][\w$]*)\.target\s*!==\s*\1\.currentTarget\s*\)\s*/u.exec(handler);
  if (!inverse) return false;
  const rest = handler.slice((inverse.index ?? 0) + inverse[0].length);
  const consequent = rest.startsWith('{') ? rest.slice(1, Math.max(1, rest.indexOf('}'))) : rest.slice(0, Math.max(0, rest.indexOf(';')) || rest.length);
  return !/^\s*return\b/u.test(consequent) && /\bthis\./u.test(consequent);
}

/**
 * True when the first `this.setScenario(` of the host's @change only runs for the host's own event: inside
 * `if (x.target === x.currentTarget)` (or `x.target === x.currentTarget && …`), or after
 * `if (x.target !== x.currentTarget) return`. Both sides name the same parameter; the distance does not matter.
 */
function m4GuardsBubbling(handler: string, at: number): boolean {
  if (/\b([A-Za-z_$][\w$]*)\.target\s*===\s*\1\.currentTarget\s*(?:&&|\?)\s*$/u.test(handler.slice(0, at))) return true;
  for (const match of handler.slice(0, at).matchAll(/\bif\s*\(/gu)) {
    const open = match.index + match[0].length - 1;
    const end = skipBalanced(handler, open);
    const condition = handler.slice(open + 1, end - 1);
    const start = skipSpaceAndComments(handler, end);
    if (!condition.includes('||') && /\b([A-Za-z_$][\w$]*)\.target\s*===\s*\1\.currentTarget\b/u.test(condition)) {
      if (handler[start] === '{' ? at < skipBalanced(handler, start) : !/[;}]/u.test(handler.slice(start, at))) return true;
    }
    if (!condition.includes('&&') && /\b([A-Za-z_$][\w$]*)\.target\s*!==\s*\1\.currentTarget\b/u.test(condition)
      && /^\{?\s*return\s*(?:;|\})/u.test(handler.slice(start))) return true;
  }
  return false;
}

/**
 * True when `this.scenary` decides a piece of the drawing: it is read inside a template `${…}` that is not the value of
 * an attribute or binding (`.x=`, `?x=`, `x=`, `@x=`). A read in a variable or a function is not one.
 */
function m4ScenaryDrawn(code: string): boolean {
  type Frame = { template: boolean; text: string; depth: number; drawn: boolean };
  const frame = (template: boolean, drawn: boolean): Frame => ({ template, text: '', depth: 0, drawn });
  const stack = [frame(false, false)];
  for (let i = 0; i < code.length; i += 1) {
    const top = stack[stack.length - 1];
    const ch = code[i];
    if (top.template) {
      if (ch === '\\') i += 1;
      else if (ch === '`') stack.pop();
      else if (ch === '$' && code[i + 1] === '{') {
        const bound = /<[A-Za-z](?:"[^"]*"|'[^']*'|[^<>"'])*?\s[.?@]?[\w:-]+\s*=\s*(?:"[^"]*|'[^']*)?$/u.test(top.text);
        stack.push(frame(false, !bound));
        i += 1;
      } else top.text += ch;
    } else if (ch === '\'' || ch === '"') {
      for (i += 1; i < code.length && code[i] !== ch && code[i] !== '\n'; i += 1) if (code[i] === '\\') i += 1;
    } else if (ch === '`') stack.push(frame(true, false));
    else if (ch === '{') top.depth += 1;
    else if (ch === '}') {
      if (top.depth) top.depth -= 1;
      else if (stack.length > 1) stack.pop();
    } else if (top.drawn && /^this\.scenary(?![\w$])/u.test(code.slice(i, i + 13))) return true;
  }
  return false;
}

/**
 * `error` breaks the contract (the app or the pipeline) and refuses the page. `advisory` is a design
 * observation: recorded in the receipt, never a refusal. Design belongs to the page LLM (Guilherme,
 * 01/10/2026: too many rules made every screen the same).
 */
export interface M4PageIssue {
  code: string;
  message: string;
  severity: 'error' | 'advisory';
  /** Refuses even while the gate is not enforced (M4_PAGE_GATE_ENFORCED = false). */
  always?: boolean;
}

export const M4_SCENARY_TAG = 'molecules--ml-scenary-102020';
export const M4_SCENARY_IMPORT = '/_102020_/l2/molecules/ml-scenary.js';
const PALETTE ='slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black';
const FALLBACKS = new Set(['transparent', 'currentColor', 'inherit']);
const TOKEN_VARIANTS = /-(?:hover|focus|disabled)$/u;

const pascal = (value: string) => `${value[0].toUpperCase()}${value.slice(1)}`;
const kebab = (value: string) => value.replace(/[A-Z]/gu, char => `-${char.toLowerCase()}`);

/** `genome` is the page folder (page11, or a UX variant such as page21); the shell swaps `--pageNN--` to change variant. */
export function m4PageClassName(module: string, device: L2Page11Device, pageId: string, genome: string = L2_PRIMARY_GENOME): string {
  return `${pascal(module)}${pascal(device)}${pascal(genome)}${pascal(pageId)}Page`;
}
/** `controleEstoque/web/desktop/page11/produtos.ts` in 102047 → `controle-estoque--web--desktop--page11--produtos-102047`. */
export function m4PageTag(project: number, module: string, device: L2Page11Device, pageId: string, genome: string = L2_PRIMARY_GENOME): string {
  return `${kebab(module)}--web--${device}--${genome}--${kebab(pageId)}-${project}`;
}
export function m4PagePath(target: Pick<M4PageTarget, 'project' | 'module' | 'device' | 'pageId' | 'genome'>): string {
  return `_${target.project}_/l2/${target.module}/web/${target.device}/${target.genome ?? L2_PRIMARY_GENOME}/${target.pageId}.ts`;
}
export function m4SharedImport(target: Pick<M4PageTarget, 'project' | 'module' | 'pageId'>): string {
  return `/_${target.project}_/l2/${target.module}/web/shared/${target.pageId}.js`;
}
/** The molecule library: where a tag comes from when no project in the search order has its own copy. */
export const M4_MOLECULE_LIBRARY = 102040;

/** `groupviewtable--ml-data-table` → `/_102040_/l2/molecules/groupviewtable/ml-data-table.js`; another project → its copy. */
export function m4MoleculeImport(tag: string, project: number = M4_MOLECULE_LIBRARY): string {
  return `/_${project}_/l2/molecules/${moleculeGroupFolder(tag)}/${tag.slice(tag.indexOf('--') + 2)}.js`;
}

/** The project a page takes `tag` from: its copy (moleculeProjects) or the library. */
export function m4MoleculeProject(target: Pick<M4PageTarget, 'moleculeProjects'>, tag: string): number {
  return target.moleculeProjects?.[tag] ?? M4_MOLECULE_LIBRARY;
}

/** The import a page of `target` must use for `tag`. */
export function m4TargetMoleculeImport(target: Pick<M4PageTarget, 'moleculeProjects'>, tag: string): string {
  return m4MoleculeImport(tag, m4MoleculeProject(target, tag));
}

/**
 * The first project of `searchOrder` that has the molecule's .ts, the order the runtime resolves a tag in
 * (utils.resolveNewTag: the current project, then its dependencies); the library closes the order. null = nowhere.
 */
export function m4ResolveMoleculeProject(tag: string, searchOrder: readonly number[], hasSource: (project: number) => boolean): number | null {
  for (const project of new Set([...searchOrder, M4_MOLECULE_LIBRARY])) {
    if (hasSource(project)) return project;
  }
  return null;
}

/** moleculeProjects for `tags`: only the tags that resolve to a project other than the library. */
export function m4MoleculeProjects(tags: readonly string[], resolve: (tag: string) => number | null): Record<string, number> {
  const projects: Record<string, number> = {};
  for (const tag of tags) {
    const project = resolve(tag);
    if (project !== null && project !== M4_MOLECULE_LIBRARY) projects[tag] = project;
  }
  return projects;
}
/** The page's molecules: the defs recommendations plus the molecules the user swapped to in the Studio. */
export function m4PageMoleculeTags(page11: L2Page11Definition, history: readonly DefsHistoryEntry[] = []): string[] {
  const recommended = Object.values(page11.molecules).flatMap(list => list.flatMap(item => [item.preferred, item.alternative].filter((tag): tag is string => Boolean(tag))));
  return [...new Set([...recommended, ...m4HistorySwaps(history).map(swap => swap.to)])].sort();
}

/** The molecule swaps of a Studio history: in `organism` (null = every organism), `<from>` is rendered as `<to>`. */
export function m4HistorySwaps(history: readonly DefsHistoryEntry[]): Array<{ organism: string | null; from: string; to: string }> {
  return history.flatMap(entry => entry.kind === 'molecule' ? [{ organism: entry.organism, from: entry.from, to: entry.to }] : []);
}

/**
 * Which Studio edits (the defs `history`, helpers/defsHistory) the page generation is given. An entry is dropped, with
 * its reason, when its organism is not in the page11 any more, or when it swaps to a molecule the catalog no longer
 * has. Entries outside every organism (null) are kept: they are hints about page-level markup.
 */
export function m4PageHistory(page11: L2Page11Definition, history: readonly DefsHistoryEntry[], moleculeExists: (tag: string) => boolean): { kept: DefsHistoryEntry[]; dropped: Array<{ entry: string; reason: string }> } {
  const kept: DefsHistoryEntry[] = [];
  const dropped: Array<{ entry: string; reason: string }> = [];
  for (const entry of history) {
    const name = `${entry.kind} ${entry.organism ?? '(page)'}/${entry.target}`;
    if (entry.organism !== null && !page11.organisms[entry.organism]) dropped.push({ entry: name, reason: `organism ${entry.organism} is not in the page11` });
    else if (entry.kind === 'molecule' && (!TAG.test(entry.to) || !moleculeExists(entry.to))) dropped.push({ entry: name, reason: `molecule ${entry.to} is not in the catalog` });
    else kept.push(entry);
  }
  return { kept, dropped };
}

/** A draft key the form can label: not an id, a version, a ref, or a selection. */
function isFormFieldKey(key: string): boolean {
  if (key.startsWith('selected')) return false;
  if (/\.(?:id|version)$/u.test(key) || /(?:Id|Ref)$/u.test(key)) return false;
  return true;
}

/**
 * Commands whose `missing` list publishes `client.requiredMissing` with two or more form fields.
 * A key counts when it names a draft (`…Draft.…`, or a leaf read as `draft.<leaf>` in the same method).
 */
function m4RequiredMissingFormFields(sharedSource: string): Array<{ command: string; keys: string[] }> {
  const found: Array<{ command: string; keys: string[] }> = [];
  for (const { command, body, keys: all } of m4RequiredMissingLists(sharedSource)) {
    const keys = all.filter(key => isFormFieldKey(key) && (key.includes('Draft') || new RegExp(`\\bdraft\\.${key.split('.').pop()}\\b`, 'u').test(body)));
    if (keys.length >= 2) found.push({ command, keys });
  }
  return found;
}

/**
 * Each command whose `missing` list publishes `client.requiredMissing`, with the method body that builds the list and
 * every key it pushes, unfiltered. One entry per (method, command); a block inside a method may repeat its command.
 */
function m4RequiredMissingLists(sharedSource: string): Array<{ command: string; body: string; keys: string[] }> {
  const code = stripComments(sharedSource);
  const methods: Array<{ name: string; body: string }> = [];
  const decl = /(?:^|\n)[ \t]*(?:(?:public|private|protected|async)\s+)*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::[^{]+)?\{/gu;
  for (const match of code.matchAll(decl)) {
    const open = match.index + match[0].length - 1;
    methods.push({ name: match[1], body: code.slice(open + 1, skipBalanced(code, open)) });
  }
  const helpers = new Set(methods.filter(method => /['"]client\.requiredMissing['"]/u.test(method.body) && /\bstateKeys\b/u.test(method.body)).map(method => method.name));
  const found: Array<{ command: string; body: string; keys: string[] }> = [];
  for (const method of methods) {
    const commands = new Set<string>();
    const note = (command: string) => {
      if (commands.has(command)) return;
      commands.add(command);
      found.push({ command, body: method.body, keys: [...method.body.matchAll(/\bmissing\.push\(\s*['"]([^'"]+)['"]\s*\)/gu)].map(item => item[1]) });
    };
    for (const match of method.body.matchAll(/this\.publish\(\s*['"]([A-Za-z_$][\w$]*)['"][\s\S]{0,500}?['"]client\.requiredMissing['"][\s\S]{0,240}?stateKeys:\s*missing\b/gu)) note(match[1].replace(/Error$/u, ''));
    for (const match of method.body.matchAll(/this\.publish\(\s*['"]([A-Za-z_$][\w$]*)['"]\s*,\s*this\.([A-Za-z_$][\w$]*)\(\s*missing\s*\)/gu)) {
      if (helpers.has(match[2])) note(match[1].replace(/Error$/u, ''));
    }
    for (const match of method.body.matchAll(/this\.([A-Za-z_$][\w$]*)\(\s*['"]([A-Za-z_$][\w$]*)['"]\s*,\s*missing\s*\)/gu)) {
      if (helpers.has(match[1])) note(match[2]);
    }
  }
  return found;
}

/**
 * The plain states a command requires that only the person fills, and the public shared methods that set each one (d2_291,
 * decision of the L2 planner, 06/12/2026). Read only from the `missing` lists of the shared .ts; a key counts when
 * (1) without the `ui.<module>.<page>.` prefix it is a state declared in the shared defs (draft fields and undeclared
 * keys are skipped), (2) its source is `entry.params.*` or `<command>.input` (a loaded record, `<request>.<return>`, is
 * context) and (3) it feeds a `kind: form` organism of this page11. A key with no public setter in the shared comes back
 * with `setters: []` (the page cannot fix it; the gate records an advisory, s2b). A setter publishes the state with
 * something other than null / empty*().
 */
export function m4PageRequiredInputs(target: Pick<M4PageTarget, 'module' | 'pageId' | 'page11' | 'sharedSource' | 'sharedDefs'>): Array<{ command: string; state: string; organisms: string[]; setters: string[] }> {
  if (!target.sharedSource || !target.sharedDefs) return [];
  const shared = target.sharedDefs;
  const code = stripComments(target.sharedSource);
  const prefix = `ui.${target.module}.${target.pageId}.`;
  const forms = new Set(Object.entries(target.page11.organisms).filter(([, organism]) => organism.kind === 'form').map(([id]) => id));
  const publics: Array<{ name: string; body: string }> = [];
  const decl = /(?:^|\n)[ \t]*((?:(?:public|private|protected|async|static)\s+)*)([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*(?::[^{;]+)?\{/gu;
  for (const match of code.matchAll(decl)) {
    if (/\b(?:private|protected)\b/u.test(match[1]) || /^(?:if|for|while|switch|catch|function|constructor)$/u.test(match[2])) continue;
    const open = match.index + match[0].length - 1;
    publics.push({ name: match[2], body: code.slice(open + 1, skipBalanced(code, open)) });
  }
  const found: Array<{ command: string; state: string; organisms: string[]; setters: string[] }> = [];
  const seen = new Set<string>();
  for (const { command, keys } of m4RequiredMissingLists(target.sharedSource)) {
    for (const key of keys) {
      const state = key.startsWith(prefix) ? key.slice(prefix.length) : key;
      const row = shared.states[state];
      if (!row || seen.has(`${command}|${state}`)) continue;
      const source = classifyL2StateSource(row.source, shared);
      if (source.kind !== 'entryParam' && source.kind !== 'requestInput') continue;
      const organisms = row.organisms.filter(organism => forms.has(organism));
      if (!organisms.length) continue;
      const sets = new RegExp(`\\bthis\\.publish\\(\\s*['"]${state}['"]\\s*,\\s*(?!null\\s*\\)|empty[A-Z]\\w*\\(\\s*\\)\\s*\\))`, 'u');
      const setters = [...new Set(publics.filter(method => method.name !== command && sets.test(method.body)).map(method => method.name))];
      seen.add(`${command}|${state}`);
      found.push({ command, state, organisms, setters });
    }
  }
  return found;
}

/** The page calls `this.<fn>(…)` with an argument that is not empty nor the literal null. */
function m4CallsWithValue(code: string, fn: string, firstArg?: string): boolean {
  for (const match of code.matchAll(new RegExp(`\\bthis\\.${fn}\\s*\\(`, 'gu'))) {
    const open = match.index + match[0].length - 1;
    let arg = code.slice(open + 1, skipBalanced(code, open) - 1).trim();
    if (firstArg !== undefined) {
      const head = new RegExp(`^['"]${firstArg}['"]\\s*,`, 'u').exec(arg);
      if (!head) continue;
      arg = arg.slice(head[0].length).trim();
    }
    if (arg && arg !== 'null') return true;
  }
  return false;
}

export function gateM4PageSource(source: string, target: M4PageTarget): M4PageIssue[] {
  const issues: M4PageIssue[] = [];
  const push = (code: string, message: string) => issues.push({ code, message, severity: 'error' });
  const advise = (code: string, message: string) => issues.push({ code, message, severity: 'advisory' });
  const text = source.replace(/\r\n/gu, '\n');
  const code = stripComments(text);
  const className = m4PageClassName(target.module, target.device, target.pageId, target.genome);
  const tag = m4PageTag(target.project, target.module, target.device, target.pageId, target.genome);

  const header = `/// <mls fileReference="${m4PagePath(target)}" enhancement="_102020_/l2/enhancementAura"/>`;
  if (text.split('\n')[0] !== header) push('M4_PAGE_HEADER', `The first line must be exactly: ${header}`);

  // Imports: lit, the given molecules and the shared module only.
  const moleculeTags = m4PageMoleculeTags(target.page11, target.history);
  const allowed = new Set(['lit', 'lit/decorators.js', m4SharedImport(target), M4_SCENARY_IMPORT, ...moleculeTags.map(tag => m4TargetMoleculeImport(target, tag))]);
  // The library path of a molecule the project has its own copy of: it would load the library module first and hide
  // the copy (the Studio then warns "this page uses the library version").
  const hiddenCopies = new Map(moleculeTags.filter(tag => m4MoleculeProject(target, tag) !== M4_MOLECULE_LIBRARY).map(tag => [m4MoleculeImport(tag), tag]));
  const imported = new Set<string>();
  for (const match of code.matchAll(/\bimport\s+(?:[^'";]*?\bfrom\s+)?['"]([^'"]+)['"]/gu)) {
    imported.add(match[1]);
    const copied = hiddenCopies.get(match[1]);
    if (copied) push('M4_PAGE_MOLECULE_LIBRARY_IMPORT', `Import ${match[1]} loads the library version of <${copied}>, but this project has its own copy: import ${m4TargetMoleculeImport(target, copied)} instead.`);
    else if (!allowed.has(match[1])) push('M4_PAGE_IMPORT', `Import ${match[1]} is not allowed. Use only lit, lit/decorators.js, ${m4SharedImport(target)} and the molecule paths of this page.`);
  }
  if (/\bimport\s*\(/u.test(code)) push('M4_PAGE_IMPORT', 'Dynamic import() is not allowed.');
  if (/\bexecBff\b|\bfetch\s*\(|XMLHttpRequest/u.test(code)) push('M4_PAGE_BACKEND', 'The page must not call the backend; call the shared functions.');

  // Class shape.
  if (!code.includes(`@customElement('${tag}')`) && !code.includes(`@customElement("${tag}")`)) push('M4_PAGE_TAG', `The class must be registered as @customElement('${tag}').`);
  if (!new RegExp(`\\bexport\\s+class\\s+${className}\\s+extends\\s+${target.sharedClassName}\\b`, 'u').test(code)) push('M4_PAGE_CLASS', `The file must declare export class ${className} extends ${target.sharedClassName}.`);
  for (const [pattern, what] of [
    [/@(?:property|state|query)\s*\(/u, 'a @property/@state/@query member (state belongs to the shared)'],
    [/\b(?:connectedCallback|disconnectedCallback|firstUpdated|updated|willUpdate)\s*\(/u, 'a lifecycle method'],
    [/\basync\s+[A-Za-z_$]/u, 'an async method or function'],
    [/\bstatic\s+styles\b/u, 'static styles'],
    [/\bconsole\.\w+\s*\(/u, 'console output'],
    [/\bTODO\b/u, 'a TODO'],
    [/\bthis\s*\[/u, 'this[...] access (read members by name)'],
  ] as const) {
    if (pattern.test(code)) push('M4_PAGE_FORBIDDEN', `The page must not contain ${what}.`);
  }

  // Sections present and organisms wrapped. The declared order binds a single view only: with scenes, the
  // code follows the scenes, not the page11 order (false refusal on movimentacoes/mobile, 01/10/2026).
  const usesScenes = code.includes(`<${M4_SCENARY_TAG}`);
  let last = -1;
  for (const section of target.page11.sections) {
    const at = code.search(new RegExp(`data-section-id=["']${section.id}["']`, 'u'));
    if (at < 0) advise('M4_PAGE_SECTION', `Section ${section.id} needs an element with data-section-id="${section.id}".`);
    else if (!usesScenes && at < last) advise('M4_PAGE_SECTION', `Section ${section.id} must come after the previous section, in the declared order.`);
    else last = at;
  }
  for (const organism of Object.keys(target.page11.organisms)) {
    if (!new RegExp(`data-organism-id=["']${organism}["']`, 'u').test(code)) push('M4_PAGE_ORGANISM', `Organism ${organism} needs a wrapper with data-organism-id="${organism}".`);
  }

  // Molecules: every entry rendered with one of its two tags (or the one the user swapped it to in the Studio); no tag
  // outside the list; every tag imported.
  const swaps = m4HistorySwaps(target.history ?? []);
  for (const [organism, list] of Object.entries(target.page11.molecules)) {
    for (const entry of list) {
      const recommended = [entry.preferred, entry.alternative].filter((item): item is string => Boolean(item));
      const swapped = swaps.filter(swap => (swap.organism === null || swap.organism === organism) && recommended.includes(swap.from)).map(swap => swap.to);
      const options = [...recommended, ...swapped];
      if (!options.some(option => code.includes(`<${option}`))) advise('M4_PAGE_MOLECULE_UNUSED', `Organism ${organism} (${entry.role}) renders neither <${options.join('> nor <')}>.`);
    }
  }
  const usedTags = new Set([...code.matchAll(/<([a-z][a-z0-9]*--ml-[a-z0-9-]+)\b/gu)].map(match => match[1]).filter(used => used !== M4_SCENARY_TAG));
  for (const used of usedTags) {
    if (!moleculeTags.includes(used)) push('M4_PAGE_MOLECULE', `Molecule <${used}> is not in this page's list.`);
    else if (!imported.has(m4TargetMoleculeImport(target, used))) push('M4_PAGE_MOLECULE_IMPORT', `Molecule <${used}> is used but ${m4TargetMoleculeImport(target, used)} is not imported.`);
  }
  // A listener for an event the molecule never dispatches compiles and does nothing (agendaClinica/consultas,
  // 08/10/2026: @search on ml-combobox, which emits input). Listening to only some of its events is fine.
  // Enforced even while the rest of the gate is off.
  for (const [tag, events] of Object.entries(target.moleculeEvents ?? {})) {
    const dispatched = new Set(events);
    for (const name of new Set(m4BoundEvents(code, tag))) {
      if (dispatched.has(name) || NATIVE_EVENTS.has(name)) continue;
      issues.push({ code: 'M4_PAGE_EVENT_UNKNOWN', severity: 'error', always: true, message: `<${tag}> never dispatches "${name}", so @${name} never runs. It dispatches ${events.length ? events.map(event => `"${event}"`).join(', ') : 'no event of its own'}${events.length ? '' : ' (only native DOM events such as click reach the page)'}; listen to the one that carries what the page needs, as its skill describes.` });
    }
  }
  // A field that throws its own event away compiles and silently does nothing (m4OwnEventDrops). Enforced even while
  // the rest of the gate is off.
  for (const drop of m4OwnEventDrops(code)) {
    issues.push({ code: 'M4_PAGE_OWN_EVENT_DROPPED', severity: 'error', always: true, message: `The @${drop.event} handler of <${drop.tag}> throws away the molecule's own event (${drop.handler}). A molecule dispatches its events on itself, so e.target === e.currentTarget is always true there: use e.detail directly, with no target check. The bubbling guard belongs only to the scene host.` });
  }

  // Scenes: optional, decided by the page (Guilherme, 01/10/2026); when used, the host is wired to the shared.
  const hosts = code.split(`<${M4_SCENARY_TAG}`).length - 1;
  // Views switch ONLY through the host (Guilherme, 02/10/2026: a page switched views by hand, without
  // ml-scenary). Enforced even while the rest of the gate is off.
  if (hosts === 0 ? /\bthis\.scenary\b/u.test(code) : m4ScenaryDrawn(code)) {
    issues.push({ code: 'M4_PAGE_SCENARY_CUSTOM', severity: 'error', always: true, message: `The page switches views by hand (this.scenary decides what is drawn, or is read with no scene host). Views switch only through <${M4_SCENARY_TAG}>: wrap each view in a <Scene value="…" title=…>, bind the default in the host's .value: .value=\${this.scenary || '<first>'}, or, when the page already chooses the default by its selection, keep that condition there: .value=\${this.scenary || (this.selected<X> !== null ? '<view of the record>' : '<first>')}, and @change → this.setScenario(e.detail.value), import '${M4_SCENARY_IMPORT}', and remove the conditional rendering.` });
  }
  if (hosts === 0 && /\bthis\.setScenario\s*\(/u.test(code)) {
    issues.push({ code: 'M4_PAGE_SCENARY_CUSTOM', severity: 'error', always: true, message: `The page calls this.setScenario(…) but has no <${M4_SCENARY_TAG}>: views switch only through the scene host. Put the views in <Scene> elements inside it.` });
  }
  // No `any` (Guilherme, 02/10/2026): produtos read `(produto: any) => produto?.name` while the rows are
  // ProdutoLoad (`details.identification.name`); it compiled and rendered "—" in every cell. The shared
  // types are the only guard of the row shape, so this one is enforced even while the gate is off.
  const anyUses = code.match(/:\s*any\b|\bas\s+any\b|<any>|\bany\[\]/gu)?.length ?? 0;
  if (anyUses > 0) {
    issues.push({ code: 'M4_PAGE_ANY', severity: 'error', always: true, message: `The page uses \`any\` (${anyUses}×), which hides the row shape and renders empty cells. Type every helper with the shared types (for example \`(item: ProdutoLoad) => item.details.identification.name\`, imported as a type from the shared module) and read the nested paths of the projection.` });
  }
  if (hosts > 0) {
    // Only what makes the host work (05/10/2026: the rest was design opinion and is gone).
    if (!imported.has(M4_SCENARY_IMPORT)) push('M4_PAGE_SCENARY', `The scene host needs import '${M4_SCENARY_IMPORT}';`);
    if (!/\.value=\$\{\s*this\.scenary\b/u.test(code)) push('M4_PAGE_SCENARY', "Bind the host value to the shared state: .value=${this.scenary || '<first scene id>'}.");
    const changes = m4EventHandlers(code, new RegExp(`<(${M4_SCENARY_TAG})(?![\\w-])`, 'gu'))
      .flatMap(item => item.event === 'change' ? [{ handler: item.expression, at: item.expression.search(/\bthis\.setScenario\s*\(/u) }] : [])
      .filter(item => item.at >= 0);
    if (!changes.length) push('M4_PAGE_SCENARY', 'The host @change must call this.setScenario(e.detail.value).');
    // `change` of a molecule inside a scene bubbles (composed) to the host: unguarded, a Tab out of
    // ml-number-input (change on blur) set the scene to the typed number and went back (produtos, 02/10/2026).
    else if (changes.some(item => !m4GuardsBubbling(item.handler, item.at))) {
      issues.push({ code: 'M4_PAGE_SCENARY_BUBBLE', severity: 'error', always: true, message: "The host @change must ignore the change events that bubble from the molecules inside its scenes: @change=${(e: CustomEvent<{ value: string }>) => { if (e.target === e.currentTarget) this.setScenario(e.detail.value); }} (any parameter name; keep the other statements of the handler inside the guard)." });
    }
  } else if (/<Scene\b/u.test(code)) {
    push('M4_PAGE_SCENARY', `<Scene> only exists inside <${M4_SCENARY_TAG}>.`);
  }
  // Design choices about scenes (one view or many, where a task form lives) belong to the page LLM and to
  // the review step; no check here (05/10/2026).

  // A request only the page can start, wired to nothing, leaves its list empty or its action dead
  // (agendaClinica/consultas, 09/10/2026). Enforced even while the rest of the gate is off.
  for (const item of target.pageOnlyRequests ?? []) {
    const method = target.methods?.[item.fn] ?? item.fn;
    if (new RegExp(`\\bthis\\.${method}\\s*\\(`, 'u').test(code)) continue;
    const named = item.steps.map(step => `"${step}"`).join(', ');
    const forSteps = item.steps.length ? ` The journey step${item.steps.length > 1 ? 's' : ''} ${named} need${item.steps.length > 1 ? '' : 's'} it.` : '';
    issues.push({ code: 'M4_PAGE_REQUEST_UNCALLED', severity: 'error', always: true, message: `Nothing calls ${method}: the shared does not start it and the page never calls this.${method}(…).${forSteps} Wire it to the control that does it (picking a record, the typed value of a search field, a load-more action, a button), as its JSDoc in the shared declaration describes.` });
  }

  // A plain state the command requires and only the person fills, which the page never sets: the command always answers
  // requiredMissing and the form has no control to fix it (d2_291, 06/12/2026). Enforced even while the rest of the gate is off.
  for (const item of m4PageRequiredInputs(target)) {
    // No public setter: the shared, not the page, is wrong; recorded, never a refusal (d2_291 s2b).
    if (!item.setters.length) {
      advise('M4_PAGE_REQUIRED_INPUT_NO_SETTER', `Command ${item.command} requires ${item.state}, but the shared gives the person no way to fill it: no public method of the shared sets ${item.state}, so the form ${item.organisms.join(', ')} cannot offer a control for it.`);
      continue;
    }
    if (item.setters.some(setter => m4CallsWithValue(code, setter)) || m4CallsWithValue(code, 'publish', item.state)) continue;
    // Hint only (it never decides the error): the molecules of those organisms that the page renders with none of their tags.
    const unrendered = item.organisms.flatMap(organism => (target.page11.molecules[organism] ?? [])
      .filter(entry => ![entry.preferred, entry.alternative].some(tag => tag && code.includes(`<${tag}`)))
      .map(entry => `<${entry.preferred}> (${entry.role})`));
    issues.push({ code: 'M4_PAGE_REQUIRED_INPUT_UNSET', severity: 'error', always: true, message: `Command ${item.command} requires ${item.state}, but the page never sets it: give the form ${item.organisms.join(', ')} a control that calls this.${item.setters[0]}(…)${item.setters.length > 1 ? ` (or this.${item.setters.slice(1).join('(…), this.')}(…))` : ''} with the value the person picks, as its JSDoc in the shared declaration describes.${unrendered.length ? ` The form has molecules the page does not render: ${unrendered.join(', ')}.` : ''}` });
  }

  // A command that publishes client.requiredMissing for two or more form fields, while the page never
  // reads error.details.stateKeys, cannot name the missing fields by their labels (18/11/2026).
  if (target.sharedSource && !/\bstateKeys\b/u.test(code)) {
    for (const item of m4RequiredMissingFormFields(target.sharedSource)) {
      advise('M4_PAGE_REQUIRED_KEYS_UNREAD', `Command ${item.command} asks for ${item.keys.length} fields; name the missing ones by the form labels, reading error.details.stateKeys (${item.keys.join(', ')}).`);
    }
  }

  // A `<select .value=${…}>` loses the value: Lit sets the property before the options exist (d2_299).
  // Enforced even while the rest of the gate is off, so an old receipt is repaired and a current one is not re-read.
  for (const line of m4SelectValueBindingLines(text)) {
    issues.push({ code: 'M4_PAGE_SELECT_VALUE_BINDING', severity: 'error', always: true, message: `Line ${line}: a <select> binds .value on itself. Mark the chosen option with ?selected=\${…} on each <option>; never bind .value on the <select>. Lit sets the property before it creates the options, so the value is lost.` });
  }

  for (const issue of m4PageNavIdIssues(code, target.navigations ?? [], target.contract)) issues.push(issue);
  for (const issue of m4PageConnectionRefusedIssues(code, target.refusingConnections)) issues.push(issue);

  // Intents.
  for (const [organism, row] of Object.entries(target.page11.organisms)) {
    for (const intent of row.intents) {
      const method = target.methods?.[intent.id] ?? intent.id;
      if (!new RegExp(`\\bthis\\.${method}\\s*\\(`, 'u').test(code)) push('M4_PAGE_INTENT', `Intent ${intent.id} of ${organism} must call this.${method}(…).`);
    }
  }

  // i18n.
  const start = text.indexOf('/// **collab_i18n_start**');
  const end = text.indexOf('/// **collab_i18n_end**');
  if (start < 0 || end < start) push('M4_PAGE_I18N', 'The catalogue must sit between /// **collab_i18n_start** and /// **collab_i18n_end**.');
  const classAt = /^(?:@customElement|export class)/mu.exec(text)?.index ?? -1;
  if (start >= 0 && classAt >= 0 && start > classAt) push('M4_PAGE_I18N', 'the catalogue block must come before the page class (@customElement)');
  // One catalogue per locale key, the whole code (14/10/2026: 'pt-br' → const pageMessage_pt_br, map key 'pt-br'),
  // as agentAddLanguage writes it; two letters made pt-BR and pt-PT the same catalogue.
  const suffixes = target.locales.map(m4LocaleConst);
  for (const locale of target.locales) {
    const suffix = m4LocaleConst(locale);
    if (!new RegExp(`\\bconst\\s+pageMessage_${suffix}\\b`, 'u').test(code)) push('M4_PAGE_I18N', `Locale ${locale} needs const pageMessage_${suffix}, keyed '${locale}' in pageMessages.`);
    else if (!new RegExp(`['"]?${[...locale].map(ch => (/[a-z0-9]/u.test(ch) ? ch : `\\x${ch.charCodeAt(0).toString(16).padStart(2, '0')}`)).join('')}['"]?\\s*:\\s*pageMessage_${suffix}\\b`, 'u').test(code)) push('M4_PAGE_I18N', `pageMessages must key pageMessage_${suffix} as '${locale}' (the code agentAddLanguage and the runtime look up).`);
  }
  const extra = [...code.matchAll(/\bconst\s+pageMessage_([a-z0-9_]+)\b/gu)].map(match => match[1]).filter(suffix => !suffixes.includes(suffix));
  if (extra.length) push('M4_PAGE_I18N', `Catalogues [${extra.map(suffix => `pageMessage_${suffix}`).join(', ')}] are not product languages; declare only ${suffixes.map(suffix => `pageMessage_${suffix}`).join(', ')}.`);
  // The NAMES are the contract (@@addLanguage and the Studio text editor look for them); the compiler checks
  // the types. Any declaration form is accepted (01/10/2026: the exact-text check refused valid variants).
  if (!/\btype\s+PageMessageType\b/u.test(code)) push('M4_PAGE_I18N', 'Declare the catalogue type: type PageMessageType = typeof pageMessage_<default locale>;');
  if (!/\b(?:const|let)\s+pageMessages\b/u.test(code)) push('M4_PAGE_I18N', "Declare the catalogue map: const pageMessages: { [key: string]: PageMessageType } = { '<lang>': pageMessage_<lang> };");
  if (!/^[ \t]*(?:(?:private|protected|public|readonly)\s+)*msg\s*[!?]?\s*[:=]/mu.test(code)) push('M4_PAGE_I18N', 'Declare the catalogue field in the class: private msg: PageMessageType = pageMessage_<default locale>;');
  if (!/\brender\s*\(\s*\)\s*(?::[^{]+)?\{\s*this\.msg\s*=\s*pageMessages\[\s*this\.getMessageKey\(\s*pageMessages\s*\)\s*\]\s*;/u.test(code)) push('M4_PAGE_I18N', 'The first statement of render() must be this.msg = pageMessages[this.getMessageKey(pageMessages)];');
  if (start >= 0 && end > start && /\bas\s+const\b/u.test(text.slice(start, end))) push('M4_PAGE_I18N', 'Never as const on a catalogue.');
  // agentAddLanguage/agentRemoveLanguage rewrite only what is between the markers (20/10/2026: 12 of 65 pages of 102047
  // declared the type and the map after the end marker, so a new locale never reached pageMessages).
  if (start >= 0 && end > start) {
    const block = text.slice(start, end);
    const outside = [
      /\btype\s+PageMessageType\b/u.test(code) && !/\btype\s+PageMessageType\b/u.test(block) ? 'type PageMessageType' : '',
      /\b(?:const|let)\s+pageMessages\b/u.test(code) && !/\b(?:const|let)\s+pageMessages\b/u.test(block) ? 'const pageMessages' : '',
    ].filter(Boolean);
    if (outside.length) push('M4_PAGE_I18N', `${outside.join(' and ')} must sit inside the catalogue block, before /// **collab_i18n_end** (agentAddLanguage rewrites only what is between the markers).`);
  }

  // Visible literal text outside the catalogue.
  const body = start >= 0 && end > start ? code.replace(stripComments(text.slice(start, end)), '') : code;
  for (const template of htmlTemplates(body)) {
    const outsideExpressions = withoutExpressions(template);
    for (const match of outsideExpressions.matchAll(/>([^<>]*\p{L}{2,}[^<>]*)</gu)) push('M4_PAGE_TEXT', `Literal text "${match[1].trim()}" in a template; use this.msg['…'].`);
    for (const match of outsideExpressions.matchAll(/\b(title|aria-label|placeholder|alt|header|label)=["']([^"']*\p{L}{2,}[^"']*)["']/gu)) push('M4_PAGE_TEXT', `Literal ${match[1]}="${match[2]}"; use \${this.msg['…']}.`);
  }

  // Style.
  if (new RegExp(`\\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|divide|placeholder|shadow|accent|caret|decoration)-(?:${PALETTE})(?:-\\d{2,3})?\\b`, 'u').test(code)) push('M4_PAGE_STYLE', 'Palette color classes are not allowed; use the design tokens.');
  if (/\bdark:/u.test(code)) push('M4_PAGE_STYLE', 'No dark: variants; dark mode lives in the tokens.');
  if (/-\[#|#[0-9a-fA-F]{3,8}\b/u.test(body.replace(/'#[^']*'|"#[^"]*"/gu, ''))) push('M4_PAGE_STYLE', 'No #hex colors; use var(--token, transparent|currentColor).');
  if (/\bstyle=["'][^"']*(?:color|background|border)/u.test(code)) push('M4_PAGE_STYLE', 'No inline style colors; use Tailwind classes with tokens.');
  if (/\.(?:less|css)['"]/u.test(code)) push('M4_PAGE_STYLE', 'No stylesheet import.');
  const tokens = new Set(target.tokens);
  for (const match of code.matchAll(/var\(--([a-z0-9-]+)(?:\s*,\s*([^)\]]+))?\)/gu)) {
    const name = match[1].replace(TOKEN_VARIANTS, '');
    if (!name.startsWith('ml-') && !tokens.has(name)) push('M4_PAGE_TOKEN', `Token --${match[1]} is not in the design system.`);
    if (match[2] !== undefined && !FALLBACKS.has(match[2].trim())) push('M4_PAGE_TOKEN', `Fallback "${match[2].trim()}" of --${match[1]} assumes a theme; use transparent for -bg and currentColor for text and borders.`);
  }
  return dedupe(issues);
}

const PAGE_DISPLAY_ARG = /^(?:[A-Za-z_$][\w$]*\.)?(name|title|label|displayName)$/u;

/** A projection of the page contract declares `name` as a required field. Absent contract: the check does not apply. */
export function contractRequiresField(contract: L2ContractDefinition | undefined, name: string): boolean {
  return Boolean(contract?.projections.some(projection => projection.fields.some(field => field.name === name && !field.optional)));
}

/**
 * A navigation whose destination requires an id from the url must be called with that field.
 * Refuses only `this.method(<expr>.name|title|label|displayName)` and a variable of those names.
 * `<expr>.<param>` and every other argument shape are accepted.
 * Skips the param when the contract has no required field of that name.
 */
export function m4PageNavIdIssues(code: string, navigations: readonly M4Navigation[], contract: L2ContractDefinition | undefined): M4PageIssue[] {
  const issues: M4PageIssue[] = [];
  for (const nav of navigations) {
    const params = (nav.requiredIdParams ?? []).filter(name => contractRequiresField(contract, name));
    if (!params.length) continue;
    for (const arg of callArgs(code, nav.method)) {
      if (params.some(name => arg.endsWith(`.${name}`))) continue;
      const display = PAGE_DISPLAY_ARG.exec(arg);
      if (!display) continue;
      const param = params[0];
      issues.push({
        code: 'M4_PAGE_NAV_ID',
        severity: 'error',
        always: true,
        message: `${nav.method} is called with ${arg}; carry ${param} (the contract field), not ${display[1]}.`,
      });
    }
  }
  return issues;
}

/** The error code, as a comparison with `code` or a `case`, not the same word in another union. */
const REFUSED_CODE = /\bcode\s*(?:!==|===|==|!=)\s*(['"])refused\1|(['"])refused\2\s*(?:!==|===|==|!=)\s*[\w?.]*\bcode\b|\bcase\s+(['"])refused\3\b/u;

/**
 * A call whose catalogue says it can answer `refused` must be a state of the screen.
 * Absent or empty list: no check. The page cites the code as the literal `'refused'` or `"refused"`.
 */
export function m4PageConnectionRefusedIssues(code: string, refusingConnections: readonly string[] | undefined): M4PageIssue[] {
  if (!refusingConnections?.length) return [];
  if (REFUSED_CODE.test(stripComments(code))) return [];
  return refusingConnections.map(operation => ({
    code: 'M4_PAGE_CONNECTION_REFUSED',
    severity: 'error' as const,
    always: true,
    message: `${operation} can answer refused; the page must handle code 'refused' as its own state`,
  }));
}

/** First argument of each `this.<method>(…)` call, or '' when the call has none. Nested calls stay inside the argument. */
function callArgs(code: string, method: string): string[] {
  const found: string[] = [];
  const re = new RegExp(`\\bthis\\.${method}\\s*\\(`, 'gu');
  for (const match of code.matchAll(re)) {
    let i = (match.index ?? 0) + match[0].length;
    let depth = 0;
    let arg = '';
    while (i < code.length) {
      const ch = code[i];
      if (ch === '(' || ch === '[' || ch === '{') depth += 1;
      else if (ch === ')' || ch === ']' || ch === '}') {
        if (depth === 0) break;
        depth -= 1;
      } else if (ch === ',' && depth === 0) break;
      arg += ch;
      i += 1;
    }
    found.push(arg.trim());
  }
  return found;
}

/** Contents of the html`…` templates of comment-free code (nested templates are separate entries). */
export function htmlTemplates(code: string): string[] {
  const found: string[] = [];
  const re = /\bhtml`/gu;
  let match: RegExpExecArray | null;
  while ((match = re.exec(code))) {
    let i = match.index + match[0].length;
    let depth = 0;
    let out = '';
    while (i < code.length) {
      const ch = code[i];
      if (ch === '\\') { out += ch + (code[i + 1] ?? ''); i += 2; continue; }
      if (depth === 0 && ch === '`') break;
      if (ch === '$' && code[i + 1] === '{') { depth += 1; out += '${'; i += 2; continue; }
      if (depth > 0 && ch === '{') depth += 1;
      if (depth > 0 && ch === '}') depth -= 1;
      out += ch;
      i += 1;
    }
    found.push(out);
  }
  return found;
}

/**
 * The Scenes of the host in order, each with the code reachable from it: its inline content plus the
 * bodies of the `this.render…()` methods it calls, transitively.
 */
export function sceneContents(code: string): Array<{ id: string; reachable: string }> {
  const out: Array<{ id: string; reachable: string }> = [];
  for (const match of code.matchAll(/<Scene\b[^>]*\bvalue=["']([A-Za-z0-9_-]+)["'][^>]*>([\s\S]*?)<\/Scene>/gu)) {
    const parts = [match[2]];
    const seen = new Set<string>();
    const queue = [...match[2].matchAll(/\bthis\.(render[A-Za-z0-9_]*)\s*\(/gu)].map(call => call[1]);
    while (queue.length) {
      const name = queue.shift()!;
      if (seen.has(name)) continue;
      seen.add(name);
      const body = renderMethodBody(code, name);
      if (body === null) continue;
      parts.push(body);
      for (const call of body.matchAll(/\bthis\.(render[A-Za-z0-9_]*)\s*\(/gu)) queue.push(call[1]);
    }
    out.push({ id: match[1], reachable: parts.join('\n') });
  }
  return out;
}

function renderMethodBody(code: string, name: string): string | null {
  const head = new RegExp(`^[ \\t]*(?:public\\s+|private\\s+|protected\\s+)?${name}\\s*\\([^)]*\\)\\s*(?::[^{\\n]+)?\\{`, 'mu').exec(code);
  if (!head) return null;
  let depth = 1;
  let i = head.index + head[0].length;
  const start = i;
  while (i < code.length && depth > 0) { if (code[i] === '{') depth += 1; else if (code[i] === '}') depth -= 1; i += 1; }
  return code.slice(start, i - 1);
}

/**
 * 1-based lines where a `<select` opening tag (it may span lines) binds `.value` outside a `${…}` expression.
 * `.value` on `<input>` / `<textarea>`, `@change` / `@input`, `?selected` and a static `value=` do not match.
 */
function m4SelectValueBindingLines(source: string): number[] {
  const lines: number[] = [];
  const re = /<select\b/gu;
  for (const match of source.matchAll(re)) {
    const start = match.index ?? 0;
    if (selectTagIsCommented(source, start)) continue;
    const end = selectOpenTagEnd(source, start);
    if (end < 0) continue;
    const at = dotValueBindingAt(source.slice(start, end + 1));
    if (at < 0) continue;
    lines.push(source.slice(0, start + at).split('\n').length);
  }
  return lines;
}

/** True when `<select` sits in a `//` or block comment. Template strings are not comments. */
function selectTagIsCommented(source: string, at: number): boolean {
  let quote = '';
  let block = false;
  for (let i = 0; i < at; i += 1) {
    const ch = source[i];
    if (block) {
      if (ch === '*' && source[i + 1] === '/') { block = false; i += 1; }
      continue;
    }
    if (quote) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === '\n' && quote !== '`') quote = '';
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '/' && source[i + 1] === '/') { while (i < at && source[i] !== '\n') i += 1; continue; }
    if (ch === '/' && source[i + 1] === '*') { block = true; i += 1; continue; }
    if (ch === '\'' || ch === '"' || ch === '`') quote = ch;
  }
  return block || quote === '\'' || quote === '"';
}

/** Index of `>` that closes the tag opened at `from`, or -1. `>` inside quotes or `${…}` does not close it. */
function selectOpenTagEnd(source: string, from: number): number {
  let quote = '';
  let expr = 0;
  for (let i = from; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (expr > 0) {
      if (ch === '{') expr += 1;
      else if (ch === '}') expr -= 1;
      else if (ch === '"' || ch === '\'' || ch === '`') quote = ch;
      continue;
    }
    if (ch === '"' || ch === '\'' || ch === '`') { quote = ch; continue; }
    if (ch === '$' && source[i + 1] === '{') { expr = 1; i += 1; continue; }
    if (ch === '>') return i;
  }
  return -1;
}

/** Index of `.value=` in an opening tag, ignoring the insides of `${…}`. -1 when the binding is not an attribute. */
function dotValueBindingAt(tag: string): number {
  let expr = 0;
  let quote = '';
  for (let i = 0; i < tag.length; i += 1) {
    const ch = tag[i];
    if (quote) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === quote) quote = '';
      continue;
    }
    if (expr > 0) {
      if (ch === '{') expr += 1;
      else if (ch === '}') expr -= 1;
      else if (ch === '"' || ch === '\'' || ch === '`') quote = ch;
      continue;
    }
    if (ch === '"' || ch === '\'' || ch === '`') { quote = ch; continue; }
    if (ch === '$' && tag[i + 1] === '{') { expr = 1; i += 1; continue; }
    if (ch === '.' && tag.startsWith('.value', i) && /^\.value\s*=/u.test(tag.slice(i))) return i;
  }
  return -1;
}

/** The static part of a template: every `${…}` (at any nesting depth) becomes one space. */
export function withoutExpressions(template: string): string {
  let out = '';
  let depth = 0;
  for (let i = 0; i < template.length; i += 1) {
    const ch = template[i];
    if (ch === '$' && template[i + 1] === '{') { if (depth === 0) out += ' '; depth += 1; i += 1; continue; }
    if (depth > 0) {
      if (ch === '{') depth += 1;
      else if (ch === '}') depth -= 1;
      continue;
    }
    out += ch;
  }
  return out;
}

function stripComments(code: string): string {
  let out = '';
  let i = 0;
  let quote = '';
  while (i < code.length) {
    const ch = code[i];
    if (quote) {
      out += ch;
      if (ch === '\\') { out += code[i + 1] ?? ''; i += 2; continue; }
      if (ch === quote) quote = '';
      i += 1;
      continue;
    }
    if (ch === '\'' || ch === '"' || ch === '`') { quote = ch; out += ch; i += 1; continue; }
    if (ch === '/' && code[i + 1] === '/') { while (i < code.length && code[i] !== '\n') i += 1; continue; }
    if (ch === '/' && code[i + 1] === '*') { const close = code.indexOf('*/', i + 2); i = close < 0 ? code.length : close + 2; continue; }
    out += ch;
    i += 1;
  }
  return out;
}

function dedupe(issues: M4PageIssue[]): M4PageIssue[] {
  const seen = new Set<string>();
  return issues.filter(item => { const key = `${item.code}|${item.message}`; if (seen.has(key)) return false; seen.add(key); return true; });
}
