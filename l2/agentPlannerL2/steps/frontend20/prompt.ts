/// <mls fileReference="_102020_/l2/agentPlannerL2/steps/frontend20/prompt.ts" enhancement="_blank"/>

/**
 * The request of the frontend planner: `prompt.md` and `rules.md`, the whole L4 and the tool.
 * The types of the answer and its check live in `mls-102035`.
 */

import { IMPROVE_NOTES_SCHEMA_PROPERTY } from '/_102020_/l2/helpers/improveNotes.js';
import { p2AgentFile, readP2AgentText } from '/_102020_/l2/agentPlannerL2/helpers/p2Core.js';
import { loadWholeL4, wholeL4Text, type WholeL4 } from '/_102020_/l2/agentPlannerL2/steps/frontend20/wholeL4.js';
import { displayPath, readJson } from '/_102035_/l2/solution/fs.js';

const FOLDER = 'steps/frontend20';

export const FRONTEND_TOOL_NAME = 'submitP2Frontend';

export interface FrontendRequest {
  systemPrompt: string;
  humanPrompt: string;
  tool: mls.msg.LLMTool;
}

type SchemaNode = Record<string, unknown>;

interface FrontendSchema {
  [key: string]: unknown;
  required: string[];
  properties: Record<string, SchemaNode>;
  $defs: Record<string, SchemaNode>;
}

/** Actors and entities are closed lists taken from the L4; `notes` enters as in the other deciding tools. */
export function withFrontendEnums(schema: Record<string, unknown>, l4: WholeL4): Record<string, unknown> {
  const copy = structuredClone(schema) as FrontendSchema;
  const close = (def: string, values: readonly string[]): void => {
    const target = copy.$defs?.[def];
    if (!target) throw new Error(`frontend.schema.json has no $defs.${def}.`);
    if (!values.length) throw new Error(`frontend20 found no ${def} in the L4.`);
    target.enum = [...new Set(values)];
  };
  close('actorId', l4.access.content.actors.map(actor => actor.actorId));
  close('entityId', l4.ontologyIndex.content.entities.map(entity => entity.entityId));
  copy.properties.notes = IMPROVE_NOTES_SCHEMA_PROPERTY;
  copy.required = [...copy.required, 'notes'];
  return copy;
}

export function buildFrontendTool(schema: Record<string, unknown>): mls.msg.LLMTool {
  const { $defs, $id: _id, $schema: _schema, ...result } = schema;
  return {
    type: 'function',
    function: {
      name: FRONTEND_TOOL_NAME,
      description: 'Submit the screens of the module and what has no screen.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        required: ['type', 'result'],
        properties: { type: { type: 'string', const: 'flexible' }, result },
        ...($defs ? { $defs } : {}),
      },
    },
  } as mls.msg.LLMTool;
}

/** What plans screens reads its own text and then `rules.md`, how to decide. */
export function withRules(prompt: string, rules: string): string {
  return `${prompt.trimEnd()}\n\n${rules}`;
}

export async function buildFrontendRequest(moduleName: string): Promise<FrontendRequest> {
  const schemaInfo = p2AgentFile(FOLDER, 'frontend.schema', '.json');
  const [l4, prompt, rules, schema] = await Promise.all([
    loadWholeL4(moduleName),
    readP2AgentText(FOLDER, 'prompt', '.md'),
    readP2AgentText(FOLDER, 'rules', '.md'),
    readJson<Record<string, unknown>>(schemaInfo),
  ]);
  if (!schema) throw new Error(`frontend20 cannot read ${displayPath(schemaInfo)}.`);
  return {
    systemPrompt: withRules(prompt, rules),
    humanPrompt: wholeL4Text(l4),
    tool: buildFrontendTool(withFrontendEnums(schema, l4)),
  };
}
