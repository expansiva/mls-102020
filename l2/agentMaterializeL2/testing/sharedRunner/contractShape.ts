/// <mls fileReference="_102020_/l2/agentMaterializeL2/testing/sharedRunner/contractShape.ts" enhancement="_blank"/>

// Reads the contract `input` and the shared class from source. No import of the generated page.
import fs from 'node:fs';
import ts from 'typescript';

export interface ContractField {
  path: string;
  required: boolean;
  shape: string;
}

export interface RouteContract {
  route: string;
  kind: string;
  fields: ContractField[];
}

export interface ParamInfo {
  name: string;
  optional: boolean;
  fill: unknown;
  empty: unknown;
  deduced: boolean;
}

export interface MethodInfo {
  name: string;
  params: ParamInfo[];
  bodyText: string;
  navigates: boolean;
}

export interface DraftPick {
  field: string;
  value: unknown;
  reason: 'first literal of the union';
}

export interface PropInfo {
  name: string;
  fill: unknown;
  shape: string;
  deduced: boolean;
  gaps: string[];
  picked: DraftPick[];
}

export interface SharedSurface {
  className: string;
  props: PropInfo[];
  methods: MethodInfo[];
  shapeAt(member: string, relativePath: string): string | null;
}

interface Resolved {
  shape: string;
  fill: unknown;
  empty: unknown;
  deduced: boolean;
  literal: boolean;
  picked: { path: string; value: unknown }[];
  fields: { name: string; optional: boolean; resolved: Resolved }[];
}

function leaf(shape: string, fill: unknown, empty: unknown, deduced: boolean, literal = false): Resolved {
  return { shape, fill: deduced ? fill : undefined, empty, deduced, literal, picked: [], fields: [] };
}

const NULL_KINDS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.NullKeyword,
  ts.SyntaxKind.UndefinedKeyword,
  ts.SyntaxKind.VoidKeyword,
  ts.SyntaxKind.NeverKeyword,
]);

function sourceOf(file: string): ts.SourceFile {
  const text = fs.readFileSync(file, 'utf8');
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
}

function propName(name: ts.PropertyName): string | null {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  return null;
}

function isPublic(node: ts.Node): boolean {
  const mods = ts.canHaveModifiers(node) ? ts.getModifiers(node) ?? [] : [];
  return !mods.some((mod) =>
    mod.kind === ts.SyntaxKind.PrivateKeyword
    || mod.kind === ts.SyntaxKind.ProtectedKeyword
    || mod.kind === ts.SyntaxKind.StaticKeyword);
}

function findTypeName(sf: ts.SourceFile, name: string): ts.InterfaceDeclaration | ts.TypeAliasDeclaration | null {
  for (const statement of sf.statements) {
    if ((ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) && statement.name.text === name) {
      return statement;
    }
  }
  return null;
}

function literalValue(node: ts.LiteralTypeNode): unknown {
  const lit = node.literal;
  if (ts.isStringLiteral(lit) || ts.isNoSubstitutionTemplateLiteral(lit)) return lit.text;
  if (lit.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (lit.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (ts.isNumericLiteral(lit)) return Number(lit.text);
  if (lit.kind === ts.SyntaxKind.NullKeyword) return null;
  return null;
}

function resolveType(sf: ts.SourceFile, node: ts.TypeNode | undefined, depth: number, stack: string[]): Resolved {
  if (!node || depth > 16) return leaf('unknown', undefined, null, false);
  if (ts.isParenthesizedTypeNode(node)) return resolveType(sf, node.type, depth + 1, stack);
  if (node.kind === ts.SyntaxKind.StringKeyword) return leaf('string', 'v', '', true);
  if (node.kind === ts.SyntaxKind.NumberKeyword) return leaf('number', 1, 0, true);
  if (node.kind === ts.SyntaxKind.BooleanKeyword) return leaf('boolean', true, false, true);
  if (NULL_KINDS.has(node.kind)) return leaf('null', null, null, true);
  if (ts.isLiteralTypeNode(node)) {
    const value = literalValue(node);
    return leaf(JSON.stringify(value), value, value, true, true);
  }
  if (ts.isUnionTypeNode(node)) return resolveUnion(sf, node, depth, stack);
  if (ts.isArrayTypeNode(node)) return resolveArray(sf, node.elementType, depth, stack);
  if (ts.isTypeLiteralNode(node)) return resolveMembers(sf, node.members, depth, stack);
  if (ts.isTypeReferenceNode(node) && ts.isIdentifier(node.typeName)) {
    return resolveName(sf, node, depth, stack);
  }
  return leaf(node.getText(sf), undefined, null, false);
}

function resolveName(sf: ts.SourceFile, node: ts.TypeReferenceNode, depth: number, stack: string[]): Resolved {
  if (!ts.isIdentifier(node.typeName)) return leaf('unknown', undefined, null, false);
  const name = node.typeName.text;
  const arg = node.typeArguments?.[0];
  if ((name === 'Array' || name === 'ReadonlyArray') && arg) return resolveArray(sf, arg, depth, stack);
  if (stack.includes(name)) return leaf(name, undefined, null, false);
  const decl = findTypeName(sf, name);
  if (!decl) return leaf(name, undefined, null, false);
  if (ts.isTypeAliasDeclaration(decl)) return resolveType(sf, decl.type, depth + 1, [...stack, name]);
  return resolveMembers(sf, decl.members, depth + 1, [...stack, name]);
}

function resolveUnion(sf: ts.SourceFile, node: ts.UnionTypeNode, depth: number, stack: string[]): Resolved {
  const parts = node.types.map((part) => resolveType(sf, part, depth + 1, stack));
  const present = parts.filter((part) => part.shape !== 'null');
  const shape = parts.map((part) => part.shape).sort().join('|');
  if (present.length === 1) {
    const chosen = present[0];
    if (!chosen) return { shape, fill: undefined, empty: null, deduced: false, literal: false, picked: [], fields: [] };
    return { shape, fill: chosen.fill, empty: null, deduced: chosen.deduced, literal: false, picked: chosen.picked, fields: chosen.fields };
  }
  // Every remaining arm is a literal: the first one in source order is valid by construction.
  if (present.length > 1 && present.every((part) => part.literal)) {
    const first = present[0];
    if (!first) return { shape, fill: undefined, empty: null, deduced: false, literal: false, picked: [], fields: [] };
    return {
      shape,
      fill: first.fill,
      empty: null,
      deduced: true,
      literal: true,
      picked: [{ path: '', value: first.fill }],
      fields: [],
    };
  }
  return { shape, fill: undefined, empty: null, deduced: false, literal: false, picked: [], fields: [] };
}

function resolveArray(sf: ts.SourceFile, element: ts.TypeNode, depth: number, stack: string[]): Resolved {
  const item = resolveType(sf, element, depth + 1, stack);
  return {
    shape: `array<${item.shape}>`,
    fill: item.deduced ? [item.fill] : undefined,
    empty: [],
    deduced: item.deduced,
    literal: false,
    picked: item.picked,
    fields: item.fields,
  };
}

function resolveMembers(sf: ts.SourceFile, members: ts.NodeArray<ts.TypeElement> | ts.NodeArray<ts.ClassElement>, depth: number, stack: string[]): Resolved {
  const fields: Resolved['fields'] = [];
  for (const member of members) {
    if (!ts.isPropertySignature(member) || !member.name || !member.type) continue;
    const name = propName(member.name);
    if (!name) continue;
    fields.push({
      name,
      optional: Boolean(member.questionToken),
      resolved: resolveType(sf, member.type, depth + 1, stack),
    });
  }
  const ordered = [...fields].sort((a, b) => a.name.localeCompare(b.name));
  const shape = `{${ordered.map((field) => `${field.name}${field.optional ? '?' : ''}:${field.resolved.shape}`).join(',')}}`;
  const fill: Record<string, unknown> = {};
  const empty: Record<string, unknown> = {};
  const picked: Resolved['picked'] = [];
  let deduced = true;
  for (const field of fields) {
    empty[field.name] = field.resolved.empty;
    for (const pick of field.resolved.picked) {
      picked.push({ path: pick.path ? `${field.name}.${pick.path}` : field.name, value: pick.value });
    }
    if (!field.resolved.deduced) {
      if (!field.optional) deduced = false;
      continue;
    }
    fill[field.name] = field.resolved.fill;
  }
  return { shape, fill, empty, deduced, literal: false, picked, fields };
}

/** Paths whose value the draft type does not determine. Optional gaps are omitted, not guessed. */
export function undeducible(resolved: Resolved, prefix: string): string[] {
  if (resolved.deduced) return [];
  if (resolved.shape.startsWith('array<') || resolved.fields.length === 0) return [prefix || '(value)'];
  const out: string[] = [];
  for (const field of resolved.fields) {
    if (field.optional) continue;
    const path = prefix ? `${prefix}.${field.name}` : field.name;
    out.push(...undeducible(field.resolved, path));
  }
  return out.length > 0 ? out : [prefix || '(value)'];
}

function walkFields(resolved: Resolved, prefix: string, required: boolean, out: ContractField[]): void {
  if (resolved.fields.length === 0) {
    if (prefix) out.push({ path: prefix, required, shape: resolved.shape });
    return;
  }
  if (resolved.shape.startsWith('array<')) {
    out.push({ path: prefix, required, shape: resolved.shape });
    for (const field of resolved.fields) {
      walkFields(field.resolved, prefix ? `${prefix}.${field.name}` : field.name, false, out);
    }
    return;
  }
  for (const field of resolved.fields) {
    const path = prefix ? `${prefix}.${field.name}` : field.name;
    walkFields(field.resolved, path, required && !field.optional, out);
  }
}

function kindOf(sf: ts.SourceFile, members: readonly ts.TypeElement[]): string | null {
  for (const member of members) {
    if (!ts.isPropertySignature(member) || !member.name || propName(member.name) !== 'kind' || !member.type) continue;
    if (ts.isLiteralTypeNode(member.type) && ts.isStringLiteral(member.type.literal)) return member.type.literal.text;
  }
  return null;
}

function inputOf(sf: ts.SourceFile, members: readonly ts.TypeElement[]): ts.TypeNode | null {
  for (const member of members) {
    if (!ts.isPropertySignature(member) || !member.name || propName(member.name) !== 'input') continue;
    return member.type ?? null;
  }
  return null;
}

function membersOfRoute(sf: ts.SourceFile, type: ts.TypeNode | undefined, stack: string[]): readonly ts.TypeElement[] | null {
  if (!type) return null;
  if (ts.isParenthesizedTypeNode(type)) return membersOfRoute(sf, type.type, stack);
  if (ts.isTypeLiteralNode(type)) return type.members;
  if (ts.isTypeReferenceNode(type) && ts.isIdentifier(type.typeName)) {
    const name = type.typeName.text;
    if (stack.includes(name)) return null;
    const decl = findTypeName(sf, name);
    if (decl && ts.isInterfaceDeclaration(decl)) return decl.members;
    if (decl && ts.isTypeAliasDeclaration(decl)) return membersOfRoute(sf, decl.type, [...stack, name]);
  }
  return null;
}

export function readRoutes(file: string): RouteContract[] {
  const sf = sourceOf(file);
  const routes: RouteContract[] = [];
  for (const statement of sf.statements) {
    if (!ts.isInterfaceDeclaration(statement) || !statement.name.text.endsWith('Contracts')) continue;
    for (const member of statement.members) {
      if (!ts.isPropertySignature(member) || !member.name) continue;
      const route = propName(member.name);
      const members = membersOfRoute(sf, member.type, []);
      if (!route || !members) continue;
      const kind = kindOf(sf, members);
      const input = inputOf(sf, members);
      if (!kind || !input) continue;
      const resolved = resolveType(sf, input, 0, []);
      const fields: ContractField[] = [];
      walkFields(resolved, '', true, fields);
      routes.push({ route, kind, fields });
    }
  }
  return routes;
}

function fillForParam(name: string, resolved: Resolved, empty: boolean): unknown {
  if (empty) {
    if (name === 'page') return 1;
    if (name === 'pageSize') return 20;
    if (name === 'append') return false;
    return resolved.empty;
  }
  if (name === 'page') return 1;
  if (name === 'pageSize') return 20;
  if (name === 'append') return false;
  return resolved.fill;
}

const SKIP_PROP = /(Status|Error)$/;

export function readShared(file: string): SharedSurface {
  const sf = sourceOf(file);
  let found: ts.ClassDeclaration | null = null;
  for (const statement of sf.statements) {
    if (!ts.isClassDeclaration(statement) || !statement.name || !isPublic(statement)) continue;
    if (!found || statement.name.text.endsWith('Shared')) found = statement;
  }
  if (!found || !found.name) throw new Error(`no shared class in ${file}`);
  const className = found.name.text;
  const props: PropInfo[] = [];
  const methods: MethodInfo[] = [];
  const propTypes = new Map<string, ts.TypeNode>();
  for (const member of found.members) {
    if (ts.isPropertyDeclaration(member) && member.name && isPublic(member) && ts.isIdentifier(member.name)) {
      const name = member.name.text;
      if (SKIP_PROP.test(name) || name === 'scenary') continue;
      const resolved = resolveType(sf, member.type, 0, []);
      props.push({
        name,
        fill: resolved.fill,
        shape: resolved.shape,
        deduced: resolved.deduced,
        gaps: undeducible(resolved, ''),
        picked: resolved.picked.map((pick) => ({
          field: pick.path ? `${name}.${pick.path}` : name,
          value: pick.value,
          reason: 'first literal of the union' as const,
        })),
      });
      if (member.type) propTypes.set(name, member.type);
    }
    if (ts.isMethodDeclaration(member) && member.name && isPublic(member) && ts.isIdentifier(member.name)) {
      const name = member.name.text;
      if (name === 'connectedCallback' || name === 'disconnectedCallback' || name === 'handleIcaStateChange') continue;
      const params: ParamInfo[] = [];
      for (const param of member.parameters) {
        if (!ts.isIdentifier(param.name)) continue;
        const resolved = resolveType(sf, param.type, 0, []);
        params.push({
          name: param.name.text,
          optional: Boolean(param.questionToken || param.initializer),
          deduced: resolved.deduced,
          fill: resolved.deduced ? fillForParam(param.name.text, resolved, false) : undefined,
          empty: fillForParam(param.name.text, resolved, true),
        });
      }
      const bodyText = member.body?.getText(sf) ?? '';
      methods.push({ name, params, bodyText, navigates: bodyText.includes('auraNavigate(') });
    }
  }
  return {
    className,
    props,
    methods,
    shapeAt(member, relativePath) {
      const type = propTypes.get(member);
      if (!type) return null;
      const parts = relativePath ? relativePath.split('.') : [];
      let resolved = resolveType(sf, type, 0, []);
      for (const part of parts) {
        const field = resolved.fields.find((item) => item.name === part);
        if (!field) return resolved.shape;
        resolved = field.resolved;
      }
      return resolved.shape;
    },
  };
}

export function methodForRoute(route: string, methods: MethodInfo[]): MethodInfo | null {
  const quoted = methods.find((method) => method.bodyText.includes(`'${route}'`) || method.bodyText.includes(`"${route}"`));
  if (quoted) return quoted;
  const leaf = route.slice(route.lastIndexOf('.') + 1);
  return methods.find((method) => method.name === leaf) ?? null;
}

export interface RuleFinding {
  kind: 'a' | 'b' | 'c' | 'd';
  field: string;
  detail: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sentLeaves(value: unknown, prefix: string, out: string[]): void {
  if (Array.isArray(value)) {
    if (value.length === 0 && prefix) out.push(prefix);
    for (const item of value) sentLeaves(item, prefix, out);
    return;
  }
  if (isRecord(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0 && prefix) out.push(prefix);
    for (const [key, child] of entries) sentLeaves(child, prefix ? `${prefix}.${key}` : key, out);
    return;
  }
  if (prefix) out.push(prefix);
}

function formatOf(shape: string): string {
  return shape.replace(/\|null/g, '').replace(/null\|/g, '');
}

function memberFromKey(moduleName: string, page: string, key: string): { member: string; relative: string } | null {
  const prefix = `ui.${moduleName}.${page}.`;
  if (!key.startsWith(prefix)) return null;
  const rest = key.slice(prefix.length);
  const dot = rest.indexOf('.');
  if (dot === -1) return { member: rest, relative: '' };
  return { member: rest.slice(0, dot), relative: rest.slice(dot + 1) };
}

function isConvertedState(member: string, relative: string): boolean {
  if (relative) return false;
  return member.startsWith('selected') || member.endsWith('Draft');
}

export function commandFindings(route: RouteContract, surface: SharedSurface, moduleName: string, page: string, required: string[], sent: unknown, refused: boolean): RuleFinding[] {
  const findings: RuleFinding[] = [];
  const executed = sent !== null && sent !== undefined;
  const leaves: string[] = [];
  if (executed) sentLeaves(sent, '', leaves);
  const sentSet = new Set(leaves);
  if (executed) {
    for (const field of route.fields) {
      if (field.required && !sentSet.has(field.path)) {
        findings.push({ kind: 'a', field: field.path, detail: `required contract field ${field.path} was not sent` });
      }
    }
    const known = new Set(route.fields.map((field) => field.path));
    for (const leafPath of sentSet) {
      if (!known.has(leafPath)) findings.push({ kind: 'b', field: leafPath, detail: `sent field ${leafPath} is not in the contract` });
    }
  }
  for (const key of required) {
    const parsed = memberFromKey(moduleName, page, key);
    if (!parsed || isConvertedState(parsed.member, parsed.relative)) continue;
    const relative = parsed.relative || parsed.member;
    const field = matchField(relative, route.fields);
    const sharedShape = surface.shapeAt(parsed.member, parsed.relative) ?? 'unknown';
    if (!field) {
      findings.push({ kind: 'c', field: relative, detail: `shared requires ${relative}; the contract does not have it` });
      continue;
    }
    if (!field.required && formatOf(field.shape) !== formatOf(sharedShape)) {
      findings.push({
        kind: 'c',
        field: relative,
        detail: `shared requires ${relative} (${sharedShape}); contract ${field.path} is optional with a different shape (${field.shape})`,
      });
    }
  }
  if (executed && refused) findings.push({ kind: 'd', field: route.route, detail: 'command refused with the draft filled' });
  return findings;
}

/** Fill and literal picks for one type alias written in `source`. Used by the focal test. */
export function sampleAlias(source: string, name: string): { fill: unknown; deduced: boolean; picked: DraftPick[] } {
  const sf = ts.createSourceFile('sample.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const decl = findTypeName(sf, name);
  if (!decl || !ts.isTypeAliasDeclaration(decl)) throw new Error(`type ${name} missing`);
  const resolved = resolveType(sf, decl.type, 0, []);
  return {
    fill: resolved.fill,
    deduced: resolved.deduced,
    picked: resolved.picked.map((pick) => ({
      field: pick.path || name,
      value: pick.value,
      reason: 'first literal of the union' as const,
    })),
  };
}

export function matchField(relativePath: string, fields: ContractField[]): ContractField | null {
  const exact = fields.find((field) => field.path === relativePath);
  if (exact) return exact;
  const leaf = relativePath.slice(relativePath.lastIndexOf('.') + 1);
  const byLeaf = fields.filter((field) => field.path === leaf || field.path.endsWith(`.${leaf}`));
  return byLeaf.length === 1 ? byLeaf[0] : null;
}
