/// <mls fileReference="_102020_/l2/aura/molecules/skills/groupPlayMedia/configuration.ts" enhancement="_blank"/>

import type { IMoleculeConfigProp, IMoleculeSlotOrder } from '/_102020_/l2/aura/molecules/shared/configuration.js';

export const group = 'groupPlayMedia';

// Decisions on ambiguous cases:
// - `src` (media URL) and `currentTime` are page data — out.
// - `disabled`, `loading` are page state — out.
// - `poster`: written at design time (the video thumbnail URL is fixed for a given embed) — in.
// - `autoplay`: design-time decision — in.
// - `loop`: design-time decision — in.
// - `muted`: design-time decision (important for autoplay) — in.
// - `preload`: design-time performance choice — in as enum.
export const configuration: readonly IMoleculeConfigProp[] = [
  // ml-image-gallery shows a series of images, not a video — poster does not apply.
  {
    property: 'poster',
    type: 'text',
    default: '',
    examples: ['/images/video-poster.jpg'],
  },
  // ml-image-gallery renders static images; autoplay/loop/muted/preload are media controls only.
  { property: 'autoplay', type: 'boolean', default: false },
  { property: 'loop', type: 'boolean', default: false },
  { property: 'muted', type: 'boolean', default: false },
  {
    property: 'preload',
    type: 'enum',
    values: ['none', 'metadata', 'auto'],
    default: 'metadata',
  },
] as const;

// Slot order:
// - `Source` is opt-in. A gallery shows its images in the order of the `Source`s (thumbnails, the
//   arrows, the first image), and the caption of image i is the `label` of `Track` i, so the `Track`
//   at the same position moves with it. The players use the first `Source` they can play — several
//   `Source`s are alternative formats of one media, and their order is nothing the user sees.
export const slotOrder: readonly IMoleculeSlotOrder[] = [
  { slot: 'Source', pairs: [{ slot: 'Track' }], scope: 'optIn' },
] as const;
