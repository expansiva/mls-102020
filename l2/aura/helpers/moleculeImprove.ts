/// <mls fileReference="_102020_/l2/aura/helpers/moleculeImprove.ts" enhancement="_blank"/>

// "Alterar com IA" in the Studio's "Moléculas" panel — the text side of a run of
// `agentImproveMolecule2` on a molecule of the project: the prompt it is given, and what its trace
// says about the route it took.
//
// WHY THE ROUTE MATTERS TO THE PANEL
// The agent triages every request into a route. B, C and E change the molecule's files, and the
// panel then rebuilds the page on screen with the live update. D is a refusal that writes nothing:
// its rationale is the whole answer, already in the user's language. A is a change of the public
// definition, handed to agentNewMolecule2's checkpoint, which waits for a person in the task card.
// The route is in the `completed` trace of the triage step: `route B · ts, less — <rationale>`.
//
// PURE: the caller runs the agent and collects the traces.

export type ImproveRoute = 'A' | 'B' | 'C' | 'D' | 'E';

/** The request as the agent reads it: the molecule, then what to change (`group/name` finds it in one group). */
export function improvePrompt(folder: string, shortName: string, request: string): string {
    const group = folder.replace(/^\/+|\/+$/g, '').replace(/^molecules\//, '');
    const target = group && !group.includes('/') ? `${group}/${shortName}` : shortName;
    return `in ${target}, ${request.trim()}`;
}

/** The route and the rationale in a triage trace, or null when the trace is not the triage's. */
export function readTriageTrace(trace: string): { route: ImproveRoute; rationale: string } | null {
    const match = /^route ([A-E])\b[^\n]*?(?: — ([\s\S]*))?$/.exec(trace.trim());
    if (!match) return null;
    return { route: match[1] as ImproveRoute, rationale: (match[2] ?? '').trim() };
}

/** The route of a run, from every `completed` trace it produced: the first triage trace wins. */
export function routeOfRun(traces: readonly string[]): { route: ImproveRoute; rationale: string } | null {
    for (const trace of traces) {
        const found = readTriageTrace(trace);
        if (found) return found;
    }
    return null;
}

/** A route that changes the molecule's files, so the page on screen has something new to show. */
export function routeWrites(route: ImproveRoute): boolean {
    return route === 'B' || route === 'C' || route === 'E';
}
