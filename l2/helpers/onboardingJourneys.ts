/// <mls fileReference="_102020_/l2/helpers/onboardingJourneys.ts" enhancement="_blank"/>

/**
 * Onboarding is recognized by id and shape. A business journey that already uses one of these ids
 * keeps today's path. Digests of the raw files stay outside this helper.
 */

export interface OnboardingCreate {
  entityRef: string;
  actorRef: string;
}

/** Mark of the l5 item and page that finalize70 writes for `aboutModule`. They are not a screen of the module. */
export const ONBOARDING_ABOUT_MARK = 'about' as const;

export function isOnboardingAboutEntry(value: unknown): boolean {
  return record(value).onboarding === ONBOARDING_ABOUT_MARK;
}

export function journeyForPlanning(journey: unknown): { drop: boolean; value: unknown } {
  if (isOnboardingJourney(journey)) return { drop: true, value: journey };
  const root = record(journey);
  const business = record(root.business);
  if (!Array.isArray(business.steps)) return { drop: false, value: journey };
  const steps = business.steps.filter(step => text(record(step).kind) !== 'explain');
  if (steps.length === business.steps.length) return { drop: false, value: journey };
  if (steps.length === 0) return { drop: true, value: journey };
  return { drop: false, value: { ...root, business: { ...business, steps } } };
}

/** `gettingStarted…` that ends by creating its entity. First journey wins when two name the same entity. */
export function onboardingCreates(journeys: readonly unknown[]): OnboardingCreate[] {
  const seen = new Set<string>();
  const out: OnboardingCreate[] = [];
  for (const journey of journeys) {
    const create = gettingStartedCreate(journey);
    if (!create || seen.has(create.entityRef)) continue;
    seen.add(create.entityRef);
    out.push(create);
  }
  return out;
}

export function isOnboardingJourney(journey: unknown): boolean {
  return onboardingKind(journey) !== null;
}

/** Which of the two onboarding journeys this is; null for a business journey. */
export function onboardingKind(journey: unknown): 'about' | 'gettingStarted' | null {
  const id = text(record(journey).journeyId);
  const steps = list(record(record(journey).business).steps);
  if (steps.length === 0) return null;
  if (id === 'aboutModule') return steps.every(step => text(record(step).kind) === 'explain') ? 'about' : null;
  if (!id.startsWith('gettingStarted')) return null;
  return gettingStartedShape(steps) ? 'gettingStarted' : null;
}

function gettingStartedCreate(journey: unknown): OnboardingCreate | null {
  if (!isOnboardingJourney(journey)) return null;
  const steps = list(record(record(journey).business).steps);
  const last = record(steps[steps.length - 1]);
  if (text(last.kind) !== 'act' || text(last.effect) !== 'create') return null;
  const entityRef = text(last.entity);
  const actorRef = text(record(record(journey).business).actorRef);
  if (!entityRef || !actorRef) return null;
  return { entityRef, actorRef };
}

function gettingStartedShape(steps: readonly unknown[]): boolean {
  const entities = new Set(steps.map(step => text(record(step).entity)));
  if (entities.size !== 1 || entities.has('')) return false;
  let explains = 0;
  let createAt = -1;
  for (let index = 0; index < steps.length; index += 1) {
    const step = record(steps[index]);
    const kind = text(step.kind);
    if (kind === 'explain') {
      explains += 1;
      continue;
    }
    if (kind === 'act' && text(step.effect) === 'create') {
      if (createAt !== -1) return false;
      createAt = index;
      continue;
    }
    return false;
  }
  if (explains < 1) return false;
  return createAt === -1 || createAt === steps.length - 1;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
