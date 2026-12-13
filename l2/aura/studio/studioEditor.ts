/// <mls fileReference="_102020_/l2/aura/studio/studioEditor.ts" enhancement="_blank" />
// In-place visual editor for the page the user is navigating. 102020 is not part of the app build
// (see studioTextEdit.ts), so this file stands on its own. Design rules:
//
//  1. HOST-BOUND, not a wrapper. The editor is not a custom element whose CHILDREN are the page; it
//     attaches to an existing host — `[data-region-host="content"]`. That is mandatory:
//     the shell's `mountRegion` reuses the mounted element by comparing
//     `host.firstElementChild.tagName` to the route's tag and runs on EVERY shell render, so a node
//     inserted between host and page would make the shell remount (and reset) the screen. Being
//     host-bound also means it needs no Lit and no custom element (direct DOM work only).
//  2. `off` IS THE DEFAULT and registers NO listeners. Stopping propagation in every mode would be
//     fatal in the client app, where the user has to navigate before editing.
//  3. The source comes from `studioEditTarget` (the DOM tag).
//  4. The language comes from the app runtime (`documentElement.lang`).
//  5. No postMessage: the owner gets a callback.
//
// TWO SEPARATE LAYERS, on purpose:
//  - the MARKING (hover/selection/box model) is a `position: fixed` layer on the body, using viewport
//    coordinates. It cannot sit inside the page subtree (rule 1), and on the body it never inherits a
//    clipping or transformed ancestor.
//  - the CHROME (the status toast and the class picker) sits on the BODY too, above the marking
//    (99991/99992 against 99990). It used to be a child of the service element, which is what made
//    it read as feedback from this panel instead of an app-wide notification — but nesting also
//    trapped it: `z-index` only compares inside a stacking context, so a transformed or layered
//    ancestor put the marking OVER the picker. Being where it is drawn is now `positionChrome`'s
//    job, not the parent's: it pins both to the visible part of the app's region (`chromeHost`),
//    which also fixed them hanging below the fold on a page with scroll.

import {
  applyTextEdit,
  extractI18nKeyFromExpression,
  findAllI18nMatches,
  findTextOriginByKey,
  findTextOriginByOccurrence,
  type ISourceSpan,
  pickLocale,
  pickSiblingLocales,
  readSharedKeyMap,
  type TextOrigin,
} from '/_102020_/l2/aura/studio/studioTextEdit.js';
import {
  CLASS_PICKER_TAG,
  type ClassPickerPanel,
  type IPickerAdopt,
  type IPickerApply,
  type IPickerMediaSet,
  type IPickerMediaWrite,
  type IPickerPreview,
  type IPickerPropEdit,
  type IPickerPaste,
  type IPickerProps,
  type IPickerTarget,
  type IPickerSlotMove,
  type IPickerTextEdit,
} from '/_102020_/l2/aura/studio/classPickerPanel.js';
import {
  declaredAttributes,
  findPropAttribute,
  moleculePropsSchema,
  planPropWrite,
  PROPS_NO_GROUP,
  propAttribute,
  reconcileWithRuntime,
  splicePropAttribute,
  writeOfCurrent,
  type IMoleculePropRow,
  type PropWrite,
} from '/_102020_/l2/aura/studio/studioMoleculeProps.js';
import { projectedSlotText, slotHint, slotTagsOf } from '/_102020_/l2/aura/studio/studioSlotHint.js';
import {
  dataAttributesOf,
  loadGroupConfiguration,
  loadGroupSlotLabels,
  loadGroupSlotOrder,
  reorderableSlotsOf,
  slotLabelsFor,
  slotOrderFor,
  withMoleculeDefaults,
  type IMoleculeConfigProp,
  type IMoleculeSlotOrder,
} from '/_102020_/l2/aura/molecules/shared/configuration.js';
import { getClassPickerMode, onDockedClassPickerChange, type IClassPickerSink } from '/_102020_/l2/aura/studio/classPickerDock.js';
import {
  buildPageTree,
  cutText,
  findNode,
  moleculeShortName,
  treeDropRefusal,
  type IPageTree,
  type IPageTreeAccess,
} from '/_102020_/l2/aura/studio/pageTreeCore.js';
import {
  activeLines,
  getAdvancedPrefs,
  onAdvancedPrefsChange,
  toggleAllLines,
  updateAdvancedPrefs,
  type IAdvancedPrefs,
} from '/_102020_/l2/aura/studio/studioAdvancedMode.js';
import { LayoutLines } from '/_102020_/l2/aura/studio/studioLayoutLines.js';
import { StudioAnnotate } from '/_102020_/l2/aura/studio/studioAnnotate.js';
import { setAnnotHandler, type IAnnotElement } from '/_102020_/l2/aura/studio/studioAnnotateStore.js';
import {
  onPageTreeDockChange,
  TREE_HOVER,
  TREE_MOVE,
  TREE_SELECT,
  type IPageTreeSink,
  type ITreeMoveDetail,
} from '/_102020_/l2/aura/studio/pageTreeDock.js';
import {
  ADOPT_NO_TARGET,
  composeAdopt,
  planAdopt,
  planUnadopt,
  shapeCache,
  type IAdoptTarget,
  type IElementShape,
} from '/_102020_/l2/aura/studio/studioAdoptEdit.js';
import { adoptOffer, moleculeGroupOf, type IAdoptOffer, type IAdoptOption } from '/_102020_/l2/aura/studio/studioAdoptCatalog.js';
import { resolveRulesForPage } from '/_102020_/l2/aura/helpers/dsMatch/resolveRulesForPage.js';
import type { ResolvedLayoutRules } from '/_102020_/l2/aura/helpers/dsMatch/types.js';
import {
  addEditDirty,
  setEditHistory,
  setEditSelection,
  type IAuraEditSelection,
} from '/_102020_/l2/aura/helpers/auraState.js';
import { EditHistory } from '/_102020_/l2/aura/studio/studioEditHistory.js';
import { t, tr, type IMessageRef } from '/_102020_/l2/aura/studio/studioMessages.js';
import {
  activeAnimations,
  applyAnimationOption,
  NOT_LOCATED,
  classChannelOf,
  deepestAt,
  readDataClass,
  spliceChannel,
  editScope,
  describeMissingLiteral,
  findClassAttrs,
  ownerChain,
  parseClassAttr,
  readAnimationState,
  readAttribute,
  readAttributes,
  readDesignSystemRoles,
  repeatedRenderWarning,
  resolveAnchor,
  resolveStructuralAnchor,
  scanTemplateTree,
  selectableChain,
  splitUtilities,
  type ClassChannel,
  type IDomPathStep,
  pickRestored,
  type IRestorePosition,
  type IOwnerChain,
  type IOwnerTree,
  type ITemplateElement,
  type ITemplateTree,
  type IUtilityToken,
} from '/_102020_/l2/aura/studio/studioClassEdit.js';
import { builtCssClassNames, isStudioTailwindLive } from '/_102033_/l2/cbe/studioTailwind.js';
import {
  ASSET_STASH_PREFIX, MEDIA_POSTER_ATTRIBUTE, MEDIA_SOURCE_SLOT, MEDIA_SRC_ATTRIBUTE, MEDIA_TYPE_ATTRIBUTE, hasPoster, liveMediaSrc,
  mediaFileLabel, mediaKindOf, moleculeMediaKind, readMediaSrc, sourceChanges, spliceMediaAttributes,
  type IMediaAttrChange, type MediaKind,
} from '/_102020_/l2/aura/studio/studioMediaSrc.js';
import { compileAndApplyLiveUpdate, onLiveUpdateApplied } from '/_102020_/l2/aura/studio/studioLiveUpdate.js';
import {
  CONTEXT_CHARS,
  MOVE_NO_TARGET,
  SLICE_NO_TARGET,
  applyInsert,
  applyMove,
  applyMoves,
  applyRemove,
  duplicatedIds,
  planDuplicate,
  planMove,
  planPartsReverse,
  planRemove,
  planRemoveSlice,
  planRestore,
  planReverse,
  planSlotMove,
  type IMovedPart,
  type IMovePlan,
} from '/_102020_/l2/aura/studio/studioMoveEdit.js';
import {
  currentLanguage,
  describePageFolder,
  findPageElement,
  persistLocalEdit,
  resolveEditTarget,
  resolveOrganismTargets,
  resolveSharedTarget,
  tagToFileInfo,
  type IStudioEditTarget,
} from '/_102020_/l2/aura/studio/studioEditTarget.js';
import { ensurePageVersion, notePageEdit, versionedPage } from '/_102020_/l2/aura/studio/pageVersions.js';
import { isPageInReview, onPageReviewChange } from '/_102020_/l2/aura/studio/studioPageReview.js';
import { overlayClipPath, visibleArea } from '/_102020_/l2/aura/studio/studioOverlayClip.js';
import {
  organismOf,
  pathWithinOrganism,
  recordEditInDefs,
  redoEditInDefs,
  undoEditInDefs,
  type IDefsHistoryMark,
} from '/_102020_/l2/aura/studio/studioDefsHistory.js';

export type StudioEditMode = 'off' | 'select' | 'text' | 'inspect';

// What the editor tells the rest of the Studio is published on `aura.edit` (auraState), not through
// callbacks. There used to be three hooks here — onTarget, onEdited, onSelect — and in the whole
// lifetime of this editor nobody ever implemented one: the only owner constructs it with no events at
// all. A projection anyone can subscribe to is what that was reaching for.

const STYLE_ID = 'se-editor-styles';

/** How long a transient toast stays up. Long enough to read the key that was edited. */
const STATUS_TIMEOUT_MS = 5000;

/**
 * How far the pointer must travel before a press becomes a drag.
 *
 * Not polish: with no threshold every click is a one-pixel drag and the element can never simply be
 * SELECTED. Four pixels is under the hand tremor of a deliberate click and well under any intended
 * movement.
 */
const DRAG_THRESHOLD_PX = 4;

/** Elements the editor itself puts on the page — never selectable, never counted. */
const CONTROL_CLASS = 'se-control';

/** How many frames to wait for the rebuilt page to render before giving the selection up. */
const RESELECT_ATTEMPTS = 5;

/**
 * How long the page must be quiet before the tree is rebuilt.
 *
 * A remount, a data load or a preview arrives as a burst of mutations; one rebuild per burst is
 * enough, and the tree lagging a fifth of a second behind the page is not something a person sees.
 */
const TREE_DEBOUNCE_MS = 200;

/** Where an element goes next to another one on screen. */
interface IDomPlace {
  pivot: HTMLElement;
  side: 'before' | 'after';
}

/**
 * Attributes that hold TEXT THE USER READS.
 *
 * A closed list, and that is the whole safety of the feature: `id`, `for`, `href`, `value` and
 * `data-*` also carry strings, but editing one of those is changing a LINK, not content. Measured on
 * the real pages, these four carry 47 (102047) and 52 (102046) sentences that had no way in at all —
 * the placeholder of every search field, the tooltip of every icon button.
 */
const TEXT_ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt'] as const;

/**
 * What the current selection resolved to for the class picker.
 *
 * Resolved AT SELECTION TIME, not on the chip click: the user has to know which file changes, and
 * whether the edit is refused, before choosing (the lesson of the `pt` vs `pt-br` round).
 */
/** How to find the literal again in the file: by DOM position, or by counting occurrences. */
type ClassAnchor =
  | { kind: 'structural'; path: IDomPathStep[] }
  | { kind: 'occurrence'; occurrence: number }
  /**
   * The element has NO class attribute: the edit writes one.
   *
   * Only structural — there is no literal to count, and the position in the template is the only
   * thing that identifies the element. The very first write turns it into a `structural` anchor like
   * any other, because by then the element has a literal.
   */
  | { kind: 'insert'; path: IDomPathStep[] };

/**
 * The anchor as a POSITION for whoever acts on the selection from outside, or nothing.
 *
 * `structural` and `insert` both address an ELEMENT of the template. `occurrence` addresses a class
 * LITERAL by counting, which is a different question and cannot name an element — a consumer that
 * writes gets a path or gets null, never a count dressed up as a position.
 *
 * Copied, not passed through: the projection keeps every value it is handed, and the anchor here is
 * still the live one this editor will use for its own next write.
 */
/**
 * Sets the channel's attribute on a live element — or removes it, for null.
 *
 * The one DOM writer of the picker's classes, so `class` and a molecule's `data-class` can never be
 * written two different ways.
 */
function setChannel(el: HTMLElement, attribute: ClassChannel, value: string | null): void {
  if (value === null) el.removeAttribute(attribute);
  else el.setAttribute(attribute, value);
}

/**
 * A configuration attribute on the LIVE molecule.
 *
 * Setting the attribute is enough for a Lit property — `attributeChangedCallback` runs the setter. Two
 * cases need more. A REMOVAL hands the setter `null`, which is not the default the molecule declares,
 * so the default is assigned back to the property. A `data-*` is not observed at all (the molecule
 * reads it with `getAttribute` while rendering), so the molecule is asked to render again.
 */
function setLiveProp(el: HTMLElement, prop: IMoleculeConfigProp, write: PropWrite): void {
  const attribute = propAttribute(prop);
  const live = el as HTMLElement & Record<string, unknown> & { requestUpdate?: () => void };
  if (write.kind === 'remove') {
    el.removeAttribute(attribute);
    if (!prop.property.startsWith('data-') && prop.default !== null) live[prop.property] = prop.default;
  } else {
    el.setAttribute(attribute, write.kind === 'bare' ? '' : write.text);
  }
  live.requestUpdate?.();
}

/** Two writes that leave the same attribute in the source. */
function samePropWrite(a: PropWrite, b: PropWrite): boolean {
  if (a.kind !== b.kind) return false;
  return a.kind !== 'set' || a.text === (b as { text: string }).text;
}

/** The status line of a write: `size="sm"`, `required`, or the attribute going back to its default. */
function describePropWrite(prop: IMoleculeConfigProp, write: PropWrite): string {
  const attribute = propAttribute(prop);
  if (write.kind === 'remove') return t('status.propDefault', { attribute });
  return write.kind === 'bare' ? attribute : `${attribute}="${write.text}"`;
}

/**
 * The side of the selection a write names: the element itself for `class`, the inner box for
 * `data-class` — or, with `slot`, one of the molecule's slots (always through its `data-class`).
 */
function sideOf(state: IClassPanelState, attribute: ClassChannel, slot?: number): IChannelSide | null {
  if (slot !== undefined) return attribute === 'data-class' ? state.slots[slot] ?? null : null;
  return attribute === 'class' ? state : state.inner;
}

/** The element a write lands on: a slot's own hidden element, or the selection. */
function elementOf(state: IClassPanelState, slot?: number): HTMLElement | null {
  return slot === undefined ? state.el : state.slots[slot]?.el ?? null;
}

/** The box the user SEES — where the animations and the copy/paste act: a molecule's inner one. */
function mainChannel(state: IClassPanelState): ClassChannel {
  return state.inner ? 'data-class' : 'class';
}

/**
 * The slot tags a molecule declares (`slotTags` of moleculeBase), upper-cased like `tagName`; null for
 * anything that declares none. Read from the instance: it is runtime data, protected only in TS.
 */
/** The slot a media molecule reads its files from, as `tagName` spells it. */
const MEDIA_SOURCE_TAG = MEDIA_SOURCE_SLOT.toUpperCase();

/** Long enough for a molecule's debounced slot re-render to land before its player reloads. */
const MEDIA_RELOAD_DELAY_MS = 120;

function anchorPathOf(anchor: ClassAnchor | null): IDomPathStep[] | null {
  if (!anchor || anchor.kind === 'occurrence') return null;
  return [...anchor.path];
}

/** A property write as the defs history spells it: the value, `""` for a bare attribute, null when it is removed. */
function propWriteValue(write: PropWrite): string | null {
  if (write.kind === 'set') return write.text;
  return write.kind === 'bare' ? '' : null;
}

/** What a text write reports: the status line's `what`, and on success what the defs history needs. */
interface ITextWrite {
  ok: boolean;
  what?: string;
  /** The catalog key written; null for literal text in the markup. */
  key?: string | null;
  lang?: string | null;
  /** True when the text belongs to this page (its catalog or an organism file), not to the shared one. */
  pageLocal?: boolean;
}

/**
 * One undoable edit.
 *
 * It carries BOTH directions on purpose. `anchorBefore` finds the text the edit replaced (that is how
 * it is redone) and `anchorAfter` finds what it wrote (that is how it is undone) — and they are not
 * the same anchor: an edit that CREATED the class attribute is undone by removing it (`insert` one
 * way, `structural` the other), and a literal located by counting can be the 3rd `p-2` before and the
 * 1st `p-4` after.
 *
 * The element is a `WeakRef`: a step can outlive the node (a re-render, a navigation), and holding
 * dead DOM for the whole session to show a status line would be a leak. What the file needs to be
 * undone is all text.
 */
type EditStep =
  | {
    kind: 'class';
    file: IStudioEditTarget;
    /** Which attribute the edit wrote — undo and redo write the same one (a molecule's `data-class`). */
    attribute: ClassChannel;
    anchorBefore: ClassAnchor;
    anchorAfter: ClassAnchor;
    before: string;
    after: string;
    what: string;
    el: WeakRef<HTMLElement>;
    /** What the edit wrote in the page defs history; null when it wrote nothing there (studioDefsHistory). */
    defs: IDefsHistoryMark | null;
  }
  | {
    kind: 'text';
    /** Where the text is, as the text editor resolves it: by i18n key, or by occurrence. */
    i18nKey: string | null;
    occurrence: number;
    before: string;
    after: string;
    what: string;
    node: WeakRef<Text>;
    el: WeakRef<HTMLElement>;
    defs: IDefsHistoryMark | null;
  }
  | {
    /**
     * Text that lives in an ATTRIBUTE (`placeholder`, `title`, `aria-label`, `alt`).
     *
     * No text node, so no `node` — the screen is put back by setting the attribute again. Everything
     * else is the text step: the address is the catalog KEY, and the write is the same one.
     */
    kind: 'attr';
    attribute: string;
    i18nKey: string;
    before: string;
    after: string;
    what: string;
    el: WeakRef<HTMLElement>;
    defs: IDefsHistoryMark | null;
  }
  | {
    /**
     * A whole element went IN (a duplication) or OUT (a removal).
     *
     * One kind for both because the undo of one is the other: the direction is a flip of `op`, and
     * the two revalidations travel together (the text for taking a slice out, the neighbourhood for
     * putting one back — see studioMoveEdit).
     */
    kind: 'slice';
    /** Which way the FORWARD edit went. */
    op: 'insert' | 'remove';
    file: IStudioEditTarget;
    /** Where the markup is (insert) or was (remove). */
    at: number;
    /** The markup itself: the payload in both directions. */
    text: string;
    /** The text on each side of the hole — the address a re-insertion is revalidated on. */
    before: string;
    after: string;
    what: string;
    /**
     * The node itself, held STRONGLY, and where on screen it belongs.
     *
     * The exception to the WeakRef rule above, and the reason is the operation: a removed subtree is
     * referenced by nobody else, so a weak reference would let it be collected and the undo would put
     * the source right with an empty screen. It is the payload, like `slice` is for a move — and
     * putting the SAME node back is what keeps its listeners and its Lit parts alive.
     */
    node: HTMLElement;
    parent: WeakRef<HTMLElement>;
    next: WeakRef<ChildNode> | null;
    el: WeakRef<HTMLElement>;
  }
  | {
    /**
     * A raw control became a molecule.
     *
     * Two splices in ONE step — the markup and the side-effect import — because they were one write:
     * an undo that put the element back and left the import behind would leave a page importing a
     * module it does not use, and the other way round is worse.
     */
    kind: 'adopt';
    file: IStudioEditTarget;
    /** Where the molecule's markup is now, and what it says: the address AND the revalidation. */
    landed: { start: number; end: number };
    markup: string;
    /** The control that was there, verbatim — what makes the undo byte for byte. */
    original: string;
    /** Where the import line went in, or null when the file already had it. */
    importSpan: { start: number; end: number } | null;
    importText: string;
    what: string;
    el: WeakRef<HTMLElement>;
  }
  | {
    /**
     * A molecule's configuration attribute.
     *
     * Both directions are WRITES (`size="sm"`, bare, removed) and each is also the revalidation of the
     * other: the undo only runs when the open tag still says what the forward write left.
     */
    kind: 'prop';
    file: IStudioEditTarget;
    path: IDomPathStep[];
    tag: string;
    prop: IMoleculeConfigProp;
    before: PropWrite;
    after: PropWrite;
    what: string;
    el: WeakRef<HTMLElement>;
    defs: IDefsHistoryMark | null;
  }
  | {
    /**
     * The file a media element shows: `src` of an `<img>` / `<video>` / `<audio>`, `src` + `type` of a
     * molecule's `<Source>`, or a molecule's `poster` — attributes of ONE open tag. `null` = the
     * attribute was absent (the forward write inserted it). Same revalidation as a property: the undo
     * only runs when the open tag still says what the forward write left.
     */
    kind: 'media';
    file: IStudioEditTarget;
    path: IDomPathStep[];
    tag: string;
    attrs: Array<{ name: string; before: string | null; after: string | null }>;
    what: string;
    el: WeakRef<HTMLElement>;
  }
  | {
    kind: 'move';
    file: IStudioEditTarget;
    /**
     * The element's text, verbatim — and it is also the revalidation.
     *
     * Offsets go stale the moment anything else writes to the file; the TEXT does not. Before
     * replaying, the source has to hold exactly this slice at exactly the recorded position, or the
     * step is refused and the branch goes with it (see EditHistory).
     */
    slice: string;
    /** Where the slice was before the move, and where it ended up. */
    from: number;
    to: { start: number; end: number };
    what: string;
    el: WeakRef<HTMLElement>;
    /**
     * Where the element sat ON SCREEN before the move, and where it went: the neighbour it is put
     * back next to. One neighbour over is not enough once a move can cross several siblings (the
     * page tree); without a pivot the undo falls back to the one-place step.
     */
    back?: { pivot: WeakRef<HTMLElement>; side: 'before' | 'after' };
    forth?: { pivot: WeakRef<HTMLElement>; side: 'before' | 'after' };
  }
  | {
    /**
     * One gesture that wrote several times — a paste of classes AND properties, or a paste into every
     * slot of a name. The children are the steps the writers recorded, in order; undo replays them
     * backwards, redo forwards, and each one still revalidates on its own text.
     */
    kind: 'group';
    steps: EditStep[];
    what: string;
    el: WeakRef<HTMLElement>;
  }
  | {
    /**
     * A molecule's slot moved among its same-name siblings, with the slots paired to it by position
     * (the cells of a column). Several splices in ONE step: undoing the header and leaving the cells
     * would be the misaligned table the move refused to write.
     */
    kind: 'slotMove';
    file: IStudioEditTarget;
    /** Every part, each with its text — the revalidation, as for a single move. */
    parts: IMovedPart[];
    /** The way the forward move went, and the slot's pairs — to replay the screen. */
    direction: 'up' | 'down';
    order: IMoleculeSlotOrder;
    what: string;
    el: WeakRef<HTMLElement>;
  };

/**
 * A text attribute of the selection, and the catalog keys its value could be.
 *
 * Resolved AT SELECTION TIME, like everything else the panel offers: the user has to see that the
 * text is editable — and, when it is ambiguous, WHICH keys it could be — before typing into it.
 */
interface IAttrText {
  attribute: string;
  value: string;
  /**
   * Keys whose catalog value IS this text, in declaration order. Empty when the text is not in any
   * catalog of this screen (written straight into the markup, or coming from a molecule's own file).
   *
   * A list and not a key: the same sentence can be the value of several keys, and when the source
   * itself cannot name the one this attribute uses, the panel ASKS instead of choosing.
   */
  keys: string[];
  /** Why there are no keys — the line is read-only and says this. */
  reason?: IMessageRef;
}

/**
 * What the Molecules tab knows about the selection.
 *
 * Computed only when the tab ASKS: the molecule catalog is ~155 `.defs.ts` through collabImport, and
 * paying that on every selection would make the whole editor feel slow for a gesture most selections
 * never reach for.
 *
 * Everything here is recomputed from the file before the write — the offsets in it are for SHOWING,
 * never for writing.
 */
interface IAdoptState {
  el: HTMLElement;
  file: IStudioEditTarget;
  /** The element that would be REPLACED: the selection, or its wrapper when the group lifts. */
  index: number;
  /** True when what is replaced is not what was clicked — the panel says so before the gesture. */
  lifted: boolean;
  /** Tag of the replaced element, for the sentence. */
  replacedTag: string;
  offer: IAdoptOffer;
  option: IAdoptOption;
  markup?: string;
  imports: string[];
  refusal?: IMessageRef;
}

/**
 * What the Properties tab knows about the selection.
 *
 * `file` and `path` are where the molecule's open tag is; the rows are re-read from that file after
 * every write, and the write itself re-resolves the path — nothing here is an offset.
 */
interface IPropsState {
  el: HTMLElement;
  loading: boolean;
  group: string | null;
  configuration: readonly IMoleculeConfigProp[];
  rows: IMoleculePropRow[];
  file: IStudioEditTarget | null;
  path: IDomPathStep[];
  why?: IMessageRef;
  refusal?: IMessageRef;
}

/** The answer of a resolution: the state, or the reason there is none. */
type AdoptResolution = { ok: true; state: IAdoptState } | { ok: false; reason: IMessageRef };

/**
 * One attribute of the selection the picker can write: its literal and where it is in the source.
 *
 * IClassPanelState IS one (the `class` side); a molecule adds the `data-class` side as `inner`.
 */
interface IChannelSide {
  literal: string;
  /** File that receives the edit, or null when nothing was resolved. */
  file: IStudioEditTarget | null;
  /** Null while the attribute could not be located. */
  anchor: ClassAnchor | null;
  warning?: IMessageRef;
  /** Why this side cannot be edited — it is read-only while this is set. */
  refusal?: IMessageRef;
}

/**
 * One slot element of a molecule (`<Label>`, `<Column>`), edited through its `data-class`.
 * The element is the HIDDEN one the page wrote — the molecule
 * reads its `data-class` and applies it to what it renders for that slot.
 */
interface ISlotSide extends IChannelSide {
  el: HTMLElement;
  /** The slot tag as the molecule declares it (`Label`, `TableRow`). */
  name: string;
  /** 1-based position among this molecule's slots of the same name. */
  index: number;
  /** How many slots it is nested in — the indent of the panel's slot tree. */
  depth: number;
  /** The slot's own text, cut short — what tells two slots of the same name apart in the tree. */
  hint: string;
  /** Its entry in the group's `slotOrder` — null when the group does not let it be reordered. */
  order: IMoleculeSlotOrder | null;
}

/** The media row of the picker (see resolveMediaSrc). */
interface IMediaSrcState {
  kind: MediaKind;
  /** The final url on screen (never the studio's `blob:`). */
  value: string;
  file: IStudioEditTarget | null;
  path: IDomPathStep[];
  reason?: IMessageRef;
}

/** One `<Source>` slot of a media molecule (see resolveMediaSet). */
interface IMediaItemState {
  el: HTMLElement;
  /** The final url on screen (never the studio's `blob:`). */
  value: string;
  type: string | null;
  path: IDomPathStep[];
  reason?: IMessageRef;
}

/** The files of a media molecule: its `<Source>` slots in the page and, for a video, the poster. */
interface IMediaSetState {
  molecule: HTMLElement;
  kind: MediaKind;
  tag: string;
  /** The page file the molecule is written in, and where; null while it could not be located. */
  file: IStudioEditTarget | null;
  path: IDomPathStep[];
  items: IMediaItemState[];
  poster: { value: string; reason?: IMessageRef } | null;
  reason?: IMessageRef;
}

interface IClassPanelState {
  el: HTMLElement;
  /**
   * The chain the breadcrumb offers, root-first, ending at `el`.
   *
   * Lives HERE and not in a field of its own so it cannot drift from the selection it describes: the
   * panel is handed the index of a level, and this is what resolves it back — one panel, one chain.
   */
  levels: HTMLElement[];
  /** The element's class attribute, exactly as authored — what has to be found in the source. */
  literal: string;
  /**
   * The molecule's INNER box, through its `data-class` — null for anything that is not a molecule.
   *
   * A second side and not a replacement: the tag's own `class` (the fields above) is the box the
   * PARENT lays out — the flex or grid item, the `block` that lets a width apply — and `data-class` is
   * the box the user sees. Both are legitimate, and the panel edits them as two sections. The fields
   * above stay the ELEMENT's identity for everything else (text attributes, moves, the published
   * selection).
   */
  inner: IChannelSide | null;
  /** A molecule's slots present in the page; empty for anything else. */
  slots: ISlotSide[];
  /** Text attributes of the selection, resolved against this screen's catalogs. */
  texts: IAttrText[];
  /** The media row (`<img>` / `<video>` / `<audio>`); null for any other element. */
  media: IMediaSrcState | null;
  /** The files of the media molecule the selection is, or is inside of; null otherwise. */
  mediaSet: IMediaSetState | null;
  tokens: IUtilityToken[];
  /** File that receives the edit, or null when nothing was resolved. */
  file: IStudioEditTarget | null;
  /** Null while the element could not be located. */
  anchor: ClassAnchor | null;
  /** What the user must know before choosing: the M = 1 / N > 1 warning. */
  warning?: IMessageRef;
  /** Why the edit cannot happen. The panel is read-only while this is set. */
  refusal?: IMessageRef;
}

export class StudioEditor {

  private host: HTMLElement | null = null;
  private mode: StudioEditMode = 'off';
  private overlayEl: HTMLDivElement | null = null;
  private selectedEl: HTMLElement | null = null;

  /**
   * WHERE the selected element is, kept so the selection can survive the page being rebuilt.
   *
   * A live update REMOUNTS: `replaceWith` on the page element, so the selected node dies with
   * everything else inside it. The node itself can never be found again — it no longer exists —
   * but the position can, and the position is what the user still means.
   */
  private selectedPath: IRestorePosition | null = null;

  /** Unsubscribes this editor from the remount announcement. */
  private stopListeningToRemount: (() => void) | null = null;
  private lastHoveredEl: HTMLElement | null = null;
  private target: IStudioEditTarget | null = null;
  /** Why the page's file could not be resolved — the panel says this instead of guessing. */
  private targetFailure: IMessageRef | null = null;
  /**
   * Every edit of this session, newest last.
   *
   * Not the Monaco stack: that one undoes the TEXT and leaves the screen, the compile, the live
   * update and the local copy behind (see studioEditHistory).
   */
  private readonly history = new EditHistory<EditStep>();
  /**
   * A press on the already-selected element, waiting to become a drag.
   *
   * Only the SELECTED element starts one: dragging whatever is under the pointer would make every
   * press on the page a potential rewrite, and the first gesture on an element has to be able to be
   * just a click.
   */
  private dragPress: { el: HTMLElement; x: number; y: number } | null = null;
  private dragging: HTMLElement | null = null;
  /**
   * Files that can hold this page's text, resolved lazily: page, organism files, shared base class.
   * Null until the first edit needs it.
   */
  private candidates: IStudioEditTarget[] | null = null;
  private statusText = '';
  private statusTimer: number | null = null;


  private editSpan: HTMLSpanElement | null = null;
  private moleculeUnlockTimer: number | null = null;
  private hostObserver: MutationObserver | null = null;
  private hostResizeObserver: ResizeObserver | null = null;
  private overlayHidden = false;
  private lastPageTag = '';
  /**
   * Where the editor's own chrome (the toast and the class picker) lives — the SERVICE element, not
   * the body. It is only the PARENT: both are `fixed`, so nothing here has to become a containing
   * block, and the client's own styling is left exactly as it was.
   */
  private chromeHost: HTMLElement | null = null;
  private statusEl: HTMLDivElement | null = null;

  /** The class picker: panel element + what the current selection resolved to. */
  private classPanelEl: ClassPickerPanel | null = null;
  /**
   * The picker DOCKED in the Pages plugin (pageClassPickerPanel), when one is on screen.
   *
   * Only one picker is active at a time: this one while it is on screen and the mode is 'docked', the
   * floating one otherwise (the dock has a button that switches — see classPickerDock). Both answer to
   * the same `picker-*` listeners.
   */
  private dockedPanelEl: IClassPickerSink | null = null;
  private unsubDock: (() => void) | null = null;
  /** The page tree panel (pageTreeDock), when one is on screen. */
  private treePanelEl: IPageTreeSink | null = null;
  private unsubTreeDock: (() => void) | null = null;
  /** The tree last published, and the element behind each of its ids (`handles[id]`). */
  private tree: IPageTree | null = null;
  private treeHandles: HTMLElement[] = [];
  private treeTimer: number | null = null;
  /** Watches the page for anything that changes its structure, while a tree is being shown. */
  private treeObserver: MutationObserver | null = null;
  /** A slot picked in the tree: the picker opens on it once the molecule's slots are resolved. */
  private pendingSlotFocus: HTMLElement | null = null;
  /**
   * The slot the tree shows as selected while its molecule is the selection. `next` is set by the
   * tree right before it selects the molecule; `selectElement` keeps it only for that molecule, so any
   * other way in (a click, the breadcrumb) drops it.
   */
  private treeSlot: { el: HTMLElement; owner: HTMLElement } | null = null;
  private nextTreeSlot: { el: HTMLElement; owner: HTMLElement } | null = null;
  /** The layout lines (advanced mode): exists only while armed AND some line is on. */
  private layoutLines: LayoutLines | null = null;
  private unsubAdvanced: (() => void) | null = null;
  /** A page entering or leaving AI review re-resolves the target (in review = no target, with the reason). */
  private unsubReview: (() => void) | null = null;
  /** Annotating the page (AI tab): exists while armed; the marks it holds go to agentEditPage. */
  private annotate: StudioAnnotate | null = null;
  private classPanel: IClassPanelState | null = null;
  /** The Molecules tab's answer; null once it was asked and nothing candidates. */
  private adopt: IAdoptState | null = null;
  /**
   * Where the tab's question is.
   *
   * Three states and not a boolean, because `adopt === null` means two opposite things: "nobody
   * asked yet" (the panel has to ask) and "asked, and nothing candidates" (the panel must NOT ask
   * again — it would ask on every render, forever).
   */
  private adoptPhase: 'idle' | 'loading' | 'done' = 'idle';
  /** The molecule the user picked by hand, held across re-resolutions of the same selection. */
  private adoptChoice: string | null = null;
  /** Why there is no offer — the four causes are four sentences (see studioAdoptCatalog). */
  private adoptReason: IMessageRef | null = null;
  /** The molecule MOUNTED for the preview — a real element, built by importing the real module. */
  private adoptPreviewEl: HTMLElement | null = null;
  /**
   * The Properties tab's answer, for ONE element.
   *
   * Null means nobody asked — the panel asks when the tab opens, like the Molecules tab. The element
   * is part of the answer so a stale one is never shown for another selection.
   */
  private props: IPropsState | null = null;
  /** Classes with a rule in the BUILT css, read once per selection (the sheet does not change mid-session). */
  private builtClasses: Set<string> | null = null;
  /** Design system roles, read from the injected `#ds-tokens` css — the vocabulary for arbitrary values. */
  private dsRoles: string[] | null = null;
  /**
   * Live preview of an animation: the element, the class attribute to put back, and the timer.
   *
   * The ELEMENT is held here and not read from the panel state at restore time: a preview has to be
   * undoable after the selection moved or the panel closed, and a preview left applied looks exactly
   * like a class that is not in the source.
   */
  private previewEl: HTMLElement | null = null;
  /** The attribute the preview changed — put back on the same channel it was taken from. */
  private previewAttribute: ClassChannel = 'class';
  private previewRestore: string | null = null;
  private previewTimer: number | null = null;
  /** True while an edit is being written: the DOM must not be touched by anything else meanwhile. */
  private applying = false;


  // --- Public API ---

  /**
   * Binds to a region host. Idempotent; rebinding to a new host detaches from the old one.
   *
   * @param host - the region host the editor watches and captures events on.
   * @param chromeHost - where the editor's own UI (the status toast) is mounted. Pass the SERVICE
   *        element: a toast on the body reads as an app-wide notification and escapes the panel. It
   *        must NOT be the region host — nothing may sit between it and the page element.
   */
  /** Whether the editor is bound to `host` (a nav3 tab change publishes another one). */
  public isAttachedTo(host: HTMLElement): boolean {
    return this.host === host;
  }

  public attach(host: HTMLElement, chromeHost?: HTMLElement): void {
    if (this.host === host) return;
    this.detach();
    this.host = host;
    this.chromeHost = chromeHost ?? null;
    this.injectStyles();
    this.createOverlay();
    this.createStatusEl();
    this.createClassPanel();
    this.unsubDock = onDockedClassPickerChange((panel) => this.setDockedPanel(panel));
    this.unsubTreeDock = onPageTreeDockChange((panel) => this.setTreePanel(panel));
    // The target is resolved when the editor is armed (setMode), not here: attaching while `off`
    // must not build a Monaco model nobody asked for.
    this.watchHost(host);
  }

  /**
   * Re-resolves the target when the mounted page changes.
   *
   * Without this, navigating with the editor armed would write into the PREVIOUS page's source —
   * the one thing this flow must never do. The shell swaps the host's child on navigation and on a
   * variation swap, so watching childList covers both.
   */
  private watchHost(host: HTMLElement): void {
    this.lastPageTag = this.pageTag() ?? '';
    this.hostObserver = new MutationObserver(() => {
      const tag = this.pageTag() ?? '';
      if (tag === this.lastPageTag) return;
      this.lastPageTag = tag;
      this.selectedEl = null;
      this.selectedPath = null;
      this.lastHoveredEl = null;
      this.hideClassPanel();
      this.publishSelection(null);
      void this.refreshTarget();
      // Another page: the old tree's handles point at elements that are gone, and the marks belong to the old one.
      this.scheduleTree();
      this.annotate?.pageChanged();
    });
    this.hostObserver.observe(host, { childList: true });

    // The overlay is a FIXED layer on the body, so it survives the app panel going away — switching
    // nav3 service left the selection box floating over the other service's content. A hidden panel
    // collapses to a 0-sized box, which this catches for every cause at once (service switch, level
    // change, splitter collapse), independently of the service framework.
    this.hostResizeObserver = new ResizeObserver(() => {
      this.setOverlayVisible(this.isHostVisible());
      // The nav3 splitter changes the region's width without a window resize: the chrome is pinned to
      // that region, so it has to be re-pinned here too.
      this.positionChrome();
    });
    this.hostResizeObserver.observe(host);
  }

  private isHostVisible(): boolean {
    return !!this.host && this.host.getClientRects().length > 0;
  }

  /**
   * Shows/hides the overlay without changing the armed state.
   *
   * Hiding CLEARS the selection: coming back to a panel whose page may have been replaced, a kept
   * selection would point at a stale element — and a marking that survives what it marks is exactly
   * the bug this guards against.
   */
  public setOverlayVisible(visible: boolean): void {
    // Visible means the panel says so AND the region is on screen. The two arrive from different places (the
    // edit slot sends the panel's state on every publish, the resize observer the region's): taking either alone,
    // a publish while another tab hides the page "showed" the overlay over nothing, and coming back changed
    // nothing, so the selection was never put back.
    const hidden = !visible || !this.isHostVisible();
    if (hidden === this.overlayHidden) return;
    this.overlayHidden = hidden;
    this.layoutLines?.setVisible(!hidden);
    if (hidden) {
      this.selectedEl = null;
      this.lastHoveredEl = null;
      this.clearOverlay();
      this.hideClassPanel();
    } else if (this.selectedPath && this.mode !== 'off') {
      // Back from another tab (the Detail tab, a service switch): select again whatever is at the position
      // the selection had — the same restore a remount uses. Gone for real, it lets the selection go.
      // Disarmed (another level), the re-arm in setMode restores it instead: never select while off.
      this.restoreSelection(this.selectedPath, 0);
    } else {
      this.drawSelection();
    }
  }

  /** Unbinds completely: listeners, overlay and injected CSS all go. */
  public detach(): void {
    this.setMode('off');
    this.hostObserver?.disconnect();
    this.hostObserver = null;
    this.hostResizeObserver?.disconnect();
    this.hostResizeObserver = null;
    this.overlayHidden = false;
    this.host = null;
    this.selectedEl = null;
    // The position belongs to this host's page: kept, a re-arm on another host (another app tab) would select
    // whatever sits at the same position there.
    this.selectedPath = null;
    this.lastHoveredEl = null;
    this.target = null;
    this.overlayEl?.remove();
    this.overlayEl = null;
    if (this.statusTimer !== null) {
      clearTimeout(this.statusTimer);
      this.statusTimer = null;
    }
    this.statusEl?.remove();
    this.statusEl = null;
    this.unsubDock?.();
    this.unsubDock = null;
    if (this.dockedPanelEl) {
      // The dock outlives the editor (it belongs to the side panel): it is emptied, not removed.
      this.wirePanel(this.dockedPanelEl, false);
      this.dockedPanelEl.target = undefined;
      this.dockedPanelEl = null;
    }
    this.unsubTreeDock?.();
    this.unsubTreeDock = null;
    // Like the docked picker, the tree panel belongs to the side panel: emptied, not removed.
    this.setTreePanel(null);
    this.classPanelEl?.remove();
    this.classPanelEl = null;
    this.classPanel = null;
    this.builtClasses = null;
    this.dsRoles = null;
    // The stack is the session's: the models it points at are being dropped right here.
    this.history.clear();
    this.chromeHost = null;
    // The head belongs to the CLIENT app: leaving editor CSS behind after disarming is a leak.
    document.getElementById(STYLE_ID)?.remove();
  }

  public getMode(): StudioEditMode {
    return this.mode;
  }

  public getTarget(): IStudioEditTarget | null {
    return this.target;
  }

  /** Shows a message on the editor's own status strip. */
  public showStatus(text: string, sticky = false): void {
    this.setStatus(text, sticky);
  }

  /**
   * Arms or disarms the editor.
   *
   * `off` REMOVES the listeners — while armed the page cannot be used normally (every pointer event
   * is captured), so this is the switch between "navigating" and "editing".
   */
  public setMode(mode: StudioEditMode): void {
    if (this.mode === mode) return;

    const wasOff = this.mode === 'off';
    this.mode = mode;

    if (mode === 'off') {
      // Disarming mid-edit must not leave an orphan contenteditable span in the CLIENT app: blur
      // commits (or reverts) it through the normal onBlur path first.
      this.editSpan?.blur();
      this.removeListeners();
      this.clearOverlay();
      this.hideClassPanel();
      this.selectedEl = null;
      this.lastHoveredEl = null;
      // Off means no page to show: the tree empties and stops watching.
      this.syncTreeWatch();
      // And the layout lines give the page back (attribute, stylesheet, layer, listeners).
      this.unsubAdvanced?.();
      this.unsubAdvanced = null;
      this.unsubReview?.();
      this.unsubReview = null;
      this.layoutLines?.destroy();
      this.layoutLines = null;
      // The marks die with the editor: the panel hears an empty, unavailable state.
      setAnnotHandler(null);
      this.annotate?.destroy();
      this.annotate = null;
      return;
    }

    if (wasOff) {
      this.armAnnotate();
      this.addListeners();
      void this.refreshTarget();
      this.syncTreeWatch();
      this.unsubAdvanced = onAdvancedPrefsChange((prefs) => this.applyAdvancedPrefs(prefs));
      this.unsubReview = onPageReviewChange(() => { void this.refreshTarget(); });
      // Back on the edit level: disarming kept the selection's position (only the element went), so the same
      // element is selected again — by the path a click takes, so the picker and the tree follow. A page swapped
      // meanwhile already dropped the position (watchHost); an element gone for real lets the selection go.
      if (this.selectedPath && !this.overlayHidden) this.restoreSelection(this.selectedPath, 0);
    }
    this.applyCursor();
  }

  /** Re-resolves the page source — call after the app navigates or swaps variation. */
  public async refreshTarget(): Promise<void> {
    if (!this.host) return;

    const result = await resolveEditTarget(this.host);
    // A new page means a new chain of candidate files.
    this.candidates = null;
    if (result.ok && isPageInReview(result.target)) {
      // The AI change of this page is on screen waiting for Apply / Discard: no edit lands on top of it. Every
      // write of this editor refuses on a missing target, with this reason; selecting and inspecting go on.
      this.target = null;
      this.targetFailure = { id: 'reason.pageInReview' };
      this.statusText = tr(this.targetFailure);
      this.publishSelection(this.classPanel?.el ?? null);
    } else if (result.ok) {
      this.target = result.target;
      // The page timeline starts (or catches up) with the page as it is when it comes on screen.
      void ensurePageVersion(versionedPage(result.target));
      this.targetFailure = null;
      this.statusText = '';
      this.publishSelection(this.classPanel?.el ?? null);
    } else {
      this.target = null;
      this.targetFailure = result.reason;
      // Translated here: the owner gets a sentence it can show, not an id it would have to resolve.
      this.statusText = tr(result.reason);
      this.publishSelection(null);
    }
    this.drawStatusOnly();
  }

  // --- Listeners ---

  private addListeners(): void {
    const host = this.host;
    if (!host) return;
    host.addEventListener('click', this.onHostClick, true);
    host.addEventListener('pointerdown', this.onHostPointerDown, true);
    host.addEventListener('mousedown', this.onHostPointerDown, true);
    host.addEventListener('mousemove', this.onHostMouseMove);
    host.addEventListener('mousemove', this.onHostPointerMove);
    // On the WINDOW: a drag that ends outside the shell still has to end, or the next click would
    // arrive with a drag still armed.
    window.addEventListener('mouseup', this.onHostPointerUp, true);
    host.addEventListener('mouseleave', this.onHostMouseLeave);
    // Capture phase, unlike the original: in the app the page scrolls inside the nav3 panel, and a
    // scroll on an inner element never bubbles to window — it only passes through on capture. The
    // fixed-position highlights would drift away from the element otherwise.
    window.addEventListener('scroll', this.onScrollResize, true);
    window.addEventListener('resize', this.onScrollResize);
    // CAPTURE, and it stops there: the page underneath and the shell's own Ctrl+Z (the code editor)
    // must never see the editor's undo. Capture also means this runs before anything deeper, which
    // is the only way to be sure of that.
    window.addEventListener('keydown', this.onEditorKey, true);
    // The page can be rebuilt under us by an edit that is not ours (the genome's molecule knob,
    // the watcher). This is the only way to hear about it.
    this.stopListeningToRemount = onLiveUpdateApplied(this.onRemounted);
  }

  private removeListeners(): void {
    const host = this.host;
    if (host) {
      host.removeEventListener('click', this.onHostClick, true);
      host.removeEventListener('pointerdown', this.onHostPointerDown, true);
      host.removeEventListener('mousedown', this.onHostPointerDown, true);
      host.removeEventListener('mousemove', this.onHostMouseMove);
      host.removeEventListener('mousemove', this.onHostPointerMove);
      host.removeEventListener('mouseleave', this.onHostMouseLeave);
      host.style.cursor = '';
    }
    window.removeEventListener('scroll', this.onScrollResize, true);
    window.removeEventListener('resize', this.onScrollResize);
    window.removeEventListener('mouseup', this.onHostPointerUp, true);
    window.removeEventListener('keydown', this.onEditorKey, true);
    this.stopListeningToRemount?.();
    this.stopListeningToRemount = null;
  }

  /**
   * The mode, self-healed.
   *
   * `text` is only real while the edit span is alive. It can die without a blur — a Lit re-render of
   * the page drops the span, and element removal does not reliably fire blur — and every handler
   * short-circuits in `text` mode, so a stale `text` froze the editor: no hover, no selection, and
   * no way back short of disarming. Recovering here keeps that unreachable.
   */
  private currentMode(): StudioEditMode {
    if (this.mode === 'text' && (!this.editSpan || !this.editSpan.isConnected)) {
      this.editSpan = null;
      this.mode = 'select';
      this.applyCursor();
    }
    return this.mode;
  }

  private onHostPointerDown = (e: Event): void => {
    // While armed the page must not react to the pointer — otherwise clicking a button to edit its
    // label would submit the form. In `off` mode this handler is not even registered.
    e.stopPropagation();

    // A press on the element that is already selected is a candidate drag; the threshold in
    // `onHostPointerMove` decides whether it becomes one. Below it, this was a click and the normal
    // selection path runs untouched.
    if (this.mode === 'select' && e instanceof MouseEvent && !this.editSpan) {
      const target = e.target as HTMLElement | null;
      if (target && !this.isControl(target)) {
        const over = this.resolveSelectableElement(this.resolvePointerTarget(e, target));
        if (over === this.selectedEl && over !== this.host) {
          this.dragPress = { el: over, x: e.clientX, y: e.clientY };
        }
      }
    }

    if (this.currentMode() !== 'text' || !(e instanceof MouseEvent) || !this.editSpan) return;

    // Text mode: reposition the caret, or end the edit when clicking away.
    const range = document.caretRangeFromPoint?.(e.clientX, e.clientY);
    if (range && this.editSpan.contains(range.startContainer)) {
      this.editSpan.focus();
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    } else {
      this.editSpan.blur();
    }
  };

  private onHostClick = (e: MouseEvent): void => {
    e.stopPropagation();
    e.preventDefault(); // no link navigation, no default browser action

    if (this.currentMode() === 'text') return;

    const target = e.target as HTMLElement | null;
    if (!target || this.isControl(target)) return;

    // What the pointer is really on, which is not always what got the event: a disabled control
    // never dispatches, so the click arrives on an ancestor (see resolvePointerTarget).
    //
    // The host itself is checked AFTER resolving, not before: when everything between the host and
    // the element is transparent to hit-testing (a disabled `fieldset` around the page), the event
    // lands on the host, and refusing it there would leave that whole subtree unreachable. Still the
    // host after the descent means the pointer really is on empty region, and that selects nothing.
    const pointerTarget = this.resolvePointerTarget(e, target);
    if (pointerTarget === this.host) return;

    const selectableEl = this.resolveSelectableElement(pointerTarget);
    this.selectElement(selectableEl);

    const textResult = this.findClickedTextNode(e, pointerTarget);
    if (!textResult) return;

    // Preferred path: the i18n key emitted by the t() helper (data-i18n-key) — deterministic, no
    // occurrence counting. Fallback: occurrence heuristics over the intact DOM.
    const i18nKey = this.resolveI18nKey(textResult.textNode);
    let occurrenceIndex = 0;
    if (!i18nKey) {
      const clickedText = (textResult.textNode.textContent || '').trim();
      occurrenceIndex = this.getTextOccurrenceIndex(textResult.textNode, clickedText);
    }

    // Only enter text mode once the span really exists: enableTextEdit can bail out, and a `text`
    // mode with no span freezes every handler (see currentMode).
    if (this.enableTextEdit(textResult.textNode, textResult.offset, occurrenceIndex, i18nKey)) {
      this.mode = 'text';
      this.applyCursor();
    }
  };

  private onHostMouseMove = (e: MouseEvent): void => {
    // Hover stays alive in EVERY armed mode, `text` included. The original bailed out while editing
    // (it was written for a preview iframe), which read as "the hover broke after I selected
    // something" — clicking a text enters text mode immediately, so the outline vanished until the
    // span lost focus.
    if (this.currentMode() === 'off') return;

    const target = e.target as HTMLElement | null;
    if (!target || this.isControl(target)) return;
    // While dragging, the hover box chasing the pointer fights the drop line for attention and says
    // nothing the drop line does not already say.
    if (this.dragging) return;

    // Resolved FIRST, and the cache compares the resolved element: the pointer can move across a
    // disabled button without `e.target` ever changing, and comparing the raw target would keep the
    // outline on the ancestor. It also has to be the same resolution the click uses — BOTH halves of
    // it — or the outline points at one element and the click selects another. Inside a molecule
    // that was exactly what happened: the outline followed the internal div while the click jumped
    // to the molecule, which reads as a rendering defect rather than as the scope rule it is.
    const hovered = this.resolveSelectableElement(this.resolvePointerTarget(e, target));
    if (hovered === this.host || hovered === this.lastHoveredEl) return;
    // The span being edited already has its own outline; a hover box on top just fights it.
    if (this.editSpan && (hovered === this.editSpan || this.editSpan.contains(hovered))) return;

    this.lastHoveredEl = hovered;
    // The spacing values follow the same element the hover box marks.
    this.layoutLines?.setHovered(hovered);
    if (this.mode === 'inspect') this.drawBoxModel(hovered);
    else this.drawHover(hovered);
  };

  /**
   * The element the pointer is really over, disabled controls included.
   *
   * `e.target` is what the browser could dispatch to, and that is not always what the user is
   * pointing at: a disabled form control has its click PREVENTED (the event never exists, not even
   * for the ancestors), so the armed stylesheet makes those transparent to hit-testing and the event
   * lands on an ancestor. Walking down by geometry is what turns that ancestor back into the button
   * the user actually clicked — `document.elementFromPoint` cannot, because it respects the very
   * `pointer-events: none` we put there.
   */
  private resolvePointerTarget(e: MouseEvent, target: HTMLElement): HTMLElement {
    return deepestAt(target, { x: e.clientX, y: e.clientY }, {
      children: (el) => Array.from(el.children) as HTMLElement[],
      rect: (el) => el.getBoundingClientRect(),
      // Our own chrome, and the span of a text edit in flight (it replaces the node being edited).
      skip: (el) => el.classList.contains(CONTROL_CLASS) || el === this.editSpan,
    });
  }

  /**
   * The drag itself: past the threshold, the pointer picks a sibling and a side.
   *
   * It shares `mousemove` with the hover so there is exactly one pointer path through this editor —
   * two would eventually disagree about what is under the cursor, which is the failure mode this
   * whole file keeps guarding against.
   */
  private onHostPointerMove = (e: MouseEvent): void => {
    if (!this.dragPress) return;
    if (!this.dragging) {
      const travelled = Math.abs(e.clientX - this.dragPress.x) + Math.abs(e.clientY - this.dragPress.y);
      if (travelled < DRAG_THRESHOLD_PX) return;
      this.dragging = this.dragPress.el;
      this.setStatus(t('status.dragging', { tag: this.dragging.tagName.toLowerCase() }));
    }

    const drop = this.dropTargetAt(e);
    if (drop) this.drawDropLine(drop.sibling, drop.side);
    else this.clearDropLine();
  };

  /** The pointer released: one write, or nothing at all. */
  private onHostPointerUp = (e: MouseEvent): void => {
    const dragged = this.dragging;
    this.dragPress = null;
    this.dragging = null;
    if (!dragged) return;
    this.clearDropLine();

    const drop = this.dropTargetAt(e);
    // Released over nothing that can receive it: the honest outcome is to write nothing. A drag that
    // silently lands somewhere plausible is worse than one that does not land.
    if (!drop) {
      this.setStatus(t('status.dropCancelled'));
      return;
    }
    void this.moveSelected(drop.side === 'before' ? 'up' : 'down');
  };

  /**
   * Which sibling the pointer is over, and which side of it.
   *
   * The pointer is walked DOWN by geometry (`deepestAt`, same as everything else here) and then back
   * UP to the level of the dragged element — dropping is between siblings, so a pointer deep inside a
   * neighbour's subtree still means "that neighbour". Only the two immediate neighbours are offered,
   * which is exactly what the source rule can write.
   */
  private dropTargetAt(e: MouseEvent): { sibling: HTMLElement; side: 'before' | 'after' } | null {
    const dragged = this.dragging;
    const target = e.target as HTMLElement | null;
    if (!dragged?.isConnected || !target) return null;

    const under = this.resolvePointerTarget(e, target);
    let node: HTMLElement | null = under;
    while (node && node.parentElement !== dragged.parentElement) node = node.parentElement;
    if (!node || node === dragged) return null;

    const previous = this.domSibling(dragged, 'up');
    const next = this.domSibling(dragged, 'down');
    if (node !== previous && node !== next) return null;

    // The side follows from WHICH neighbour it is, not from the half of the box the pointer is in.
    // With only the two immediate neighbours able to receive, "the near half of the previous sibling"
    // is the seat the element already occupies — half the drop area would do nothing, which reads as
    // the gesture being broken. One neighbour, one meaning.
    return { sibling: node, side: node === previous ? 'before' : 'after' };
  }

  /** A line in the overlay showing where the element would land. */
  private drawDropLine(sibling: HTMLElement, side: 'before' | 'after'): void {
    if (!this.overlayEl) return;
    this.clipOverlay();
    let line = this.overlayEl.querySelector<HTMLDivElement>('.se-drop-line');
    if (!line) {
      line = document.createElement('div');
      line.className = 'se-drop-line';
      this.overlayEl.appendChild(line);
    }
    const box = sibling.getBoundingClientRect();
    line.style.left = `${box.left}px`;
    line.style.width = `${box.width}px`;
    line.style.top = `${side === 'before' ? box.top : box.bottom}px`;
  }

  private clearDropLine(): void {
    this.overlayEl?.querySelector('.se-drop-line')?.remove();
  }

  private onHostMouseLeave = (): void => {
    if (this.currentMode() === 'off') return;
    this.layoutLines?.setHovered(null);
    this.lastHoveredEl = null;
    this.drawSelection();
  };

  /**
   * The editor's own keys while it is armed: Ctrl+Z / Ctrl+Shift+Z (and Ctrl+Y), Ctrl+Alt+Arrow, Esc.
   *
   * Two things it must NOT do: fire while the user is typing — a field has its own undo, and taking
   * it over would be the worst kind of surprise — and leak. The typing check reads
   * `composedPath()[0]` rather than `target`, because a field inside the panel's shadow root is
   * retargeted to the panel element by the time the event reaches the window.
   */
  private onEditorKey = (e: KeyboardEvent): void => {
    if (this.currentMode() === 'off') return;

    // While annotating, Esc and Ctrl+Z are the annotation's (leave / undo the last mark), before anything else.
    if (this.annotate?.handleKey(e)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // Esc has THREE possible owners and the order is the whole guarantee (see the task's risk 1):
    //
    //  1. the text being edited. This listener is on the window in CAPTURE, so it runs BEFORE the
    //     span's own handler — returning here is what leaves the cancel to it. Losing what was typed
    //     while reaching for "one level up" is the one outcome that must be impossible;
    //  2. a field of the panel (the typed value, the custom ms), which cancels itself;
    //  3. the selection: up one level, and only at the page's own root does it close the panel.
    if (e.key === 'Escape') {
      if (this.editSpan || this.isTypingTarget(e)) return;
      // Something inside the panel that closes on its own Esc (the media viewer): leave the key to it.
      if (this.isEscOwnedInside(e)) return;
      // Nothing of ours is open: the key belongs to whatever else is listening.
      if (!this.classPanel) return;
      e.preventDefault();
      e.stopPropagation();
      if (!this.selectParentLevel()) this.hideClassPanel();
      return;
    }

    // Ctrl+Alt+G turns the layout lines off, or the last set back on — only with the advanced mode on:
    // with it off the key is not ours.
    if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'g') {
      if (this.editSpan || this.isTypingTarget(e) || !getAdvancedPrefs().advanced) return;
      e.preventDefault();
      e.stopPropagation();
      updateAdvancedPrefs(toggleAllLines);
      return;
    }

    // Ctrl+Alt+Arrow moves the selection among its siblings. It shares this handler because it shares
    // the guards: not while typing, not while a write is in flight, and only when armed.
    if ((e.ctrlKey || e.metaKey) && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      if (this.editSpan || this.isTypingTarget(e)) return;
      e.preventDefault();
      e.stopPropagation();
      void this.moveSelected(e.key === 'ArrowUp' ? 'up' : 'down');
      return;
    }

    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    if (this.editSpan || this.isTypingTarget(e)) return;

    e.preventDefault();
    e.stopPropagation();
    void (key === 'y' || e.shiftKey ? this.redo() : this.undo());
  };

  /** Whether the keystroke comes from inside an element marked `data-esc-owner`, which handles Esc itself. */
  private isEscOwnedInside(e: KeyboardEvent): boolean {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    return path.some((node) => (node as Element).hasAttribute?.('data-esc-owner'));
  }

  /** Whether the keystroke belongs to something the user is typing into. */
  private isTypingTarget(e: KeyboardEvent): boolean {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    const el = (path[0] ?? e.target) as HTMLElement | null;
    if (!el) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName?.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
  }

  private onScrollResize = (): void => {
    if (this.currentMode() === 'off') return;
    this.drawSelection();
    this.positionChrome();
  };

  // --- Element resolution ---

  private isControl(el: HTMLElement): boolean {
    return el.closest(`.${CONTROL_CLASS}`) !== null;
  }

  /**
   * Makes an element THE selection — the one path, for the pointer and for the breadcrumb.
   *
   * Two ways to select would eventually disagree about what the panel is showing, which is the same
   * failure `resolveSelectableElement` guards against for hover and click. The element arrives here
   * already resolved: the pointer collapses it by ownership, the breadcrumb reads it off a chain that
   * was built the same way.
   */
  private selectElement(el: HTMLElement): void {
    // A new selection means the user moved on from whatever the last message said.
    this.statusText = '';
    // Only the tree, selecting a slot's molecule, hands a slot over; every other way in drops it.
    this.treeSlot = this.nextTreeSlot?.owner === el ? this.nextTreeSlot : null;
    this.nextTreeSlot = null;
    if (!this.treeSlot) this.pendingSlotFocus = null;
    this.selectedEl = el;
    // Forget the hover cache: the mousemove handler skips redraws while the pointer stays on the
    // same element, so without this the hover outline would not come back over the element just
    // clicked.
    this.lastHoveredEl = null;
    // Captured with the same function that will look for it again after a remount.
    this.selectedPath = this.positionOf(el);
    this.drawSelection();
    this.publishSelection(el);

    // The picker resolves the source anchor for the SELECTION — the file that would change, and any
    // refusal, are on screen BEFORE a chip is clicked. Async (it may have to open organism models);
    // the caller does not wait for it.
    void this.showClassPanel(el);
  }

  /**
   * The page was rebuilt under us: put the selection back where it was, or let it go.
   *
   * An arrow property because it is handed to `onLiveUpdateApplied` as a callback and has to keep
   * its `this`. Nothing selected, or a node that survived (a mode that did not replace the page):
   * there is nothing to restore, and re-selecting would fight the user for no reason.
   */
  private readonly onRemounted = (): void => {
    const path = this.selectedPath;
    if (!path || !this.selectedEl || this.selectedEl.isConnected) return;
    this.restoreSelection(path, 0);
  };

  /**
   * Selects whatever is now at `path`.
   *
   * RETRIED ACROSS FRAMES: the remount replaces the page element and Lit fills the new one on its
   * own schedule, so the first look can land on a shell that is still empty. A bounded retry is the
   * honest way to wait for a render nobody here owns.
   */
  private restoreSelection(target: IRestorePosition, attempt: number): void {
    const found = this.elementAtPath(target);
    if (found) {
      this.selectElement(found);
      return;
    }
    if (attempt < RESELECT_ATTEMPTS) {
      requestAnimationFrame(() => this.restoreSelection(target, attempt + 1));
      return;
    }
    // Gone for real — removed, or moved somewhere this path no longer describes. An outline over
    // nothing is worse than no selection at all.
    this.selectedEl = null;
    this.selectedPath = null;
    this.lastHoveredEl = null;
    this.hideClassPanel();
    this.clearOverlay();
    this.publishSelection(null);
  }

  /**
   * The element that occupies `path` now, or nothing.
   *
   * Every candidate is measured with `domPathOf` — the SAME function that produced the path being
   * looked for — so the two sides agree by construction instead of by two walkers written to match.
   * It is linear in the page and runs once per remount; a descending walker would have to mirror the
   * live-slot re-routing of `ownerChain`, which is exactly the code this avoids duplicating.
   */
  private elementAtPath(target: IRestorePosition): HTMLElement | null {
    const host = this.host;
    if (!host || !target.path.length) return null;
    const elements = Array.from(host.querySelectorAll<HTMLElement>('*'))
      .filter((candidate) => !candidate.closest(`.${CONTROL_CLASS}`))
      // ONLY WHAT A CLICK COULD HAVE PRODUCED. `selectElement` states its precondition: the element
      // arrives already collapsed by ownership. Hover and click both go through
      // `resolveSelectableElement`; this was a third way in and it skipped that, so a candidate could
      // be markup INSIDE the molecule that had just been swapped in. The panel then refused the
      // selection as "it comes from a molecule", naming that molecule's project — and only
      // sometimes, because it depended on whether the new molecule had rendered its internals by the
      // frame this ran. Filtering instead of collapsing afterwards also keeps the sibling ranks
      // clean: an internal node must not be counted as somebody the user could have pointed at.
      .filter((candidate) => this.resolveSelectableElement(candidate) === candidate);
    const at = pickRestored(elements.map((candidate) => this.positionOf(candidate)), target);
    return at >= 0 ? elements[at] : null;
  }

  /** Where an element is, in the shape the restore compares. */
  private positionOf(el: HTMLElement): IRestorePosition {
    const parent = el.parentElement;
    return {
      path: this.domPathOf(el),
      siblingIndex: parent ? Array.from(parent.children).indexOf(el) : -1,
    };
  }

  /**
   * Selects the n-th level of the breadcrumb.
   *
   * The handle is the INDEX and not the element: the panel is chrome and never holds a live node (the
   * same discipline `publishSelection` follows). Resolving it here also means a chain that aged out
   * of the DOM — a re-render between the paint and the click — lands on the `gone` status instead of
   * writing the source for something no longer on screen.
   *
   * @returns false when there is no such level, which is what lets `Esc` fall through to closing.
   */
  private selectLevel(index: number): boolean {
    const el = this.classPanel?.levels[index];
    if (!el) return false;
    if (!el.isConnected) {
      this.setStatus(t('status.gone'));
      return true;
    }
    this.selectElement(el);
    return true;
  }

  /** One step up the chain: the level right above the selection, or nothing at the page's own root. */
  private selectParentLevel(): boolean {
    const levels = this.classPanel?.levels.length ?? 0;
    // The selection always ends the chain, so its parent is the one before last.
    return levels >= 2 && this.selectLevel(levels - 2);
  }

  /**
   * The chain the breadcrumb offers for a selection, root-first.
   *
   * From the HOST, so the first level is the page's own element: the host is the shell's and is in no
   * source. The cut at the ownership break, and why the selection always ends it, are in
   * `selectableChain`.
   */
  private selectionLevels(el: HTMLElement): HTMLElement[] {
    return selectableChain(this.ownerChainOf(el), el);
  }

  /**
   * Collapses to the nearest custom element that owns the markup under the pointer, so selecting
   * inside a molecule selects the molecule and not its internal markup.
   *
   * What it no longer does is collapse content the PAGE passed into a live slot. That markup is in
   * the page's own file and is legitimate to edit; it only looks like the molecule's because
   * projection MOVED it in there (see `ownerChain`). Before this, the whole 102047 was unselectable
   * — every one of its pages is a single `<ml-scenary>` with the page inside a `<Scene>`.
   */
  private resolveSelectableElement(target: HTMLElement): HTMLElement {
    const { chain, ownerBreak } = this.ownerChainOf(target);
    return ownerBreak < 0 ? target : (chain[ownerBreak] ?? target);
  }

  /**
   * `ownerChain` over the real DOM, from the region host.
   *
   * ONE accessor set for every layer that asks the ownership question — selection, scope, the
   * structural path and the breadcrumb. They used to walk `parentElement` on their own, and the
   * moment they disagree the tool lies: the outline follows one element while the click selects another (a
   * failure worse than the bug it would fix), or the panel
   * names a file the write will not land in.
   */
  private ownerChainOf(el: HTMLElement, root?: HTMLElement | null): IOwnerChain<HTMLElement> {
    const from = root ?? this.host;
    if (!from) return { chain: [], crossed: false, ownerBreak: -1 };
    return ownerChain(el, from, this.ownerTree());
  }

  private ownerTree(): IOwnerTree<HTMLElement> {
    const pageTag = this.pageTag();
    return {
      parent: (el) => el.parentElement,
      // `mlLiveHeld` and NOT the key declared on the anchor: `_fillAnchor` reuses anchors by
      // position, so while a table is being sorted an anchor still carries the tag/id it was
      // rendered with while already holding another row's nodes. Held is what is in there NOW.
      slotAnchor: (el) => el.dataset.mlLiveHeld ?? null,
      slotSource: (el, key) => this.liveSlotSource(el, key),
      component: (el) => {
        const tag = el.tagName.toLowerCase();
        // Nothing is a molecule while we do not know which tag the page itself is: comparing against
        // `null` would make the page's own element a foreign component and collapse every click.
        return tag.includes('-') && pageTag !== null && tag !== pageTag ? tag : null;
      },
      slotElement: (el) => this.isSlotSource(el),
    };
  }

  /**
   * Whether `el` is a slot element the PAGE wrote inside a molecule.
   *
   * The walk goes up through slot tags only (`<Columns>` → `<Column>`) to the molecule that declares
   * them, and the top one must be a direct child the molecule HID (`_hideSlotTags`). The hiding is what
   * tells `<Label>` from the `<label>` 9 molecules render at their root: same `tagName`, and only the
   * slot is `display: none`.
   */
  private isSlotSource(el: Element): boolean {
    const path: Element[] = [];
    let node: Element = el;
    for (let guard = 0; guard < 64; guard += 1) {
      const parent = node.parentElement;
      if (!parent || node === this.host) return false;
      path.push(node);
      const tags = slotTagsOf(parent);
      if (tags) {
        return (node as HTMLElement).style.display === 'none' && path.every((step) => tags.has(step.tagName));
      }
      // Another component in between owns what is below it.
      if (parent.tagName.includes('-')) return false;
      node = parent;
    }
    return false;
  }

  /** How many slot elements sit between `el` and its molecule. */
  private slotDepth(el: HTMLElement, molecule: HTMLElement): number {
    let depth = 0;
    for (let node = el.parentElement; node && node !== molecule; node = node.parentElement) depth += 1;
    return depth;
  }

  /**
   * The slot elements of a molecule that exist in the page, in document order.
   *
   * Direct hidden children first, then the slots nested in them (`TableBody > TableRow > TableCell`),
   * never entering anything that is not a slot tag — a nested molecule inside slot content owns its
   * own slots.
   */
  private slotElementsOf(molecule: HTMLElement): HTMLElement[] {
    const tags = slotTagsOf(molecule);
    if (!tags) return [];
    const found: HTMLElement[] = [];
    const visit = (parent: Element): void => {
      for (const child of Array.from(parent.children)) {
        if (!tags.has(child.tagName)) continue;
        if (parent === molecule && (child as HTMLElement).style.display !== 'none') continue;
        found.push(child as HTMLElement);
        visit(child);
      }
    };
    visit(molecule);
    return found;
  }

  /**
   * The element whose children a projection anchor is holding.
   *
   * Scoped to the molecule that RENDERED the anchor: the keys (`Scene`, `ref3`) are per molecule, so
   * a document-wide lookup would happily return another molecule's source. A source can sit deeper
   * than a direct child — a transforming molecule addresses `TableCell` inside `TableRow` — so the
   * scope is checked per candidate instead of by depth.
   */
  private liveSlotSource(anchor: HTMLElement, key: string): HTMLElement | null {
    const molecule = this.owningComponent(anchor);
    if (!molecule) return null;
    // The key is matched in JS, not interpolated into the selector: a slot tag is whatever the
    // consumer wrote, and a quote in it would either throw or, worse, widen the selector.
    return Array.from(molecule.querySelectorAll<HTMLElement>('[data-ml-live-source]'))
      .find((candidate) => candidate.dataset.mlLiveSource === key
        && this.owningComponent(candidate) === molecule) ?? null;
  }

  /** Nearest STRICT ancestor that is a custom element — the molecule a node was rendered by. */
  private owningComponent(el: HTMLElement): HTMLElement | null {
    let current = el.parentElement;
    while (current && current !== this.host) {
      if (current.tagName.includes('-')) return current;
      current = current.parentElement;
    }
    return null;
  }

  private pageTag(): string | null {
    if (!this.host) return null;
    return findPageElement(this.host)?.tagName.toLowerCase() ?? null;
  }

  // --- Text nodes ---

  private findClickedTextNode(e: MouseEvent, el: HTMLElement): { textNode: Text; offset: number } | null {
    const range = document.caretRangeFromPoint?.(e.clientX, e.clientY);
    if (range && range.startContainer.nodeType === Node.TEXT_NODE) {
      const text = (range.startContainer.textContent || '').trim();
      if (text) return { textNode: range.startContainer as Text, offset: range.startOffset };
    }

    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE && (child.textContent || '').trim()) {
        return { textNode: child as Text, offset: 0 };
      }
    }
    return null;
  }

  /** The i18n key of the nearest ancestor carrying data-i18n-key (emitted by the t() helper). */
  private resolveI18nKey(textNode: Text): string | null {
    let el: HTMLElement | null = textNode.parentElement;
    while (el && el !== this.host) {
      const key = el.getAttribute('data-i18n-key');
      if (key) return key;
      el = el.parentElement;
    }
    return null;
  }

  /**
   * Index of this text node among the nodes with the same value, in document order.
   *
   * When at least one match is Lit-bound, the universe narrows to the bound ones so incidental
   * static text does not inflate the index — but the target itself always enters, by identity.
   */
  private getTextOccurrenceIndex(targetTextNode: Text, text: string): number {
    const pageEl = this.host ? findPageElement(this.host) : null;
    if (!pageEl) return 0;

    const normalizedText = text.trim();
    const matches: { node: Text; litBound: boolean }[] = [];
    const walker = document.createTreeWalker(pageEl, NodeFilter.SHOW_TEXT, null);
    let node: Node | null = walker.nextNode();
    while (node) {
      if ((node.textContent || '').trim() === normalizedText) {
        matches.push({ node: node as Text, litBound: this.isLitBoundTextNode(node as Text) });
      }
      node = walker.nextNode();
    }

    const anyBound = matches.some((m) => m.litBound);
    const universe = anyBound
      ? matches.filter((m) => m.litBound || m.node === targetTextNode)
      : matches;

    const idx = universe.findIndex((m) => m.node === targetTextNode);
    return idx >= 0 ? idx : 0;
  }

  private isLitBoundTextNode(node: Text): boolean {
    const prev = node.previousSibling;
    return !!prev
      && prev.nodeType === Node.COMMENT_NODE
      && (prev as Comment).data.startsWith('?lit$');
  }

  // --- Inline text edit ---

  /**
   * Isolates the clicked text node in a temporary contenteditable span.
   *
   * The span (rather than making the parent editable) is what stops a native button from treating
   * Space as a click: focus goes to the span, not the button.
   *
   * @returns true when the span was created — the caller only switches to `text` mode then.
   */
  private enableTextEdit(
    textNode: Text,
    caretOffset: number,
    occurrenceIndex: number,
    i18nKey: string | null,
  ): boolean {
    const oldText = (textNode.textContent || '').trim();
    if (!oldText) return false;

    const editParent = textNode.parentElement;
    if (!editParent) return false;

    if (this.moleculeUnlockTimer !== null) {
      clearTimeout(this.moleculeUnlockTimer);
      this.moleculeUnlockTimer = null;
    }

    const moleculeHost = this.findMoleculeHost(editParent);
    if (moleculeHost) moleculeHost._mutationLock = true;

    const span = document.createElement('span');
    span.className = 'se-edit-span';
    span.contentEditable = 'true';
    span.textContent = oldText;
    editParent.replaceChild(span, textNode);
    this.editSpan = span;

    span.focus();

    const innerTextNode = span.firstChild;
    if (innerTextNode && document.createRange) {
      const range = document.createRange();
      const clampedOffset = Math.min(caretOffset, (innerTextNode.textContent || '').length);
      range.setStart(innerTextNode, clampedOffset);
      range.collapse(true);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }

    const onBlur = () => {
      const newText = (span.textContent || '').trim();

      // Optimistic: show the new text immediately. On a dynamic origin the source edit fails and
      // restoredNode is reverted below.
      const restoredNode = document.createTextNode(newText !== oldText ? newText : oldText);
      span.parentElement?.replaceChild(restoredNode, span);
      this.editSpan = null;

      this.mode = 'select';
      this.applyCursor();

      if (newText !== oldText) {
        void this.applyTextEditToSource({
          oldText,
          newText,
          occurrence: occurrenceIndex,
          i18nKey,
          el: editParent,
          revert: () => { restoredNode.textContent = oldText; },
        })
          .then(async (result) => {
            // Only a write that landed goes on the stack: an edit refused as dynamic text changed
            // nothing, and offering to undo it would undo the previous one instead.
            if (!result.ok) return;
            const defs = await this.recordTextInDefs(result, editParent, null, oldText, newText);
            this.history.push({
              kind: 'text',
              i18nKey,
              occurrence: occurrenceIndex,
              before: oldText,
              after: newText,
              what: result.what ?? t('status.textLabel'),
              node: new WeakRef(restoredNode),
              el: new WeakRef(editParent),
              defs,
            });
          });
      }

      span.removeEventListener('blur', onBlur);
      span.removeEventListener('keydown', onKeydown);

      this.moleculeUnlockTimer = window.setTimeout(() => {
        this.moleculeUnlockTimer = null;
        if (moleculeHost) moleculeHost._mutationLock = false;
      }, 50);
    };

    const onKeydown = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        span.blur();
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        span.textContent = oldText; // blur() below persists whatever is in the span
        span.blur();
      }
    };

    span.addEventListener('blur', onBlur);
    span.addEventListener('keydown', onKeydown);
    return true;
  }

  /** Nearest ancestor that is a molecule (they expose `_mutationLock`), or null. */
  private findMoleculeHost(el: HTMLElement): { _mutationLock: boolean } | null {
    let current: HTMLElement | null = el.parentElement;
    while (current && current !== this.host) {
      if (typeof (current as unknown as { _mutationLock?: boolean })._mutationLock === 'boolean') {
        return current as unknown as { _mutationLock: boolean };
      }
      current = current.parentElement;
    }
    return null;
  }

  /**
   * Writes the edit into the page source.
   *
   * With a data-i18n-key present the origin is resolved deterministically by key; otherwise by
   * occurrence. A `dynamic` origin means the text is DATA, not code — very common in the app (the
   * preview runs with empty data, the app with real data), so it is reported as information, not as
   * a failure.
   */
  /**
   * Writes a text change into whichever file really owns that text.
   *
   * The DOM arguments are optional because this is also the UNDO path: a step can outlive its node
   * (a re-render, a navigation), and the file still has to be put right. When they are there, they
   * are the rollback — the screen already shows the new text, and a failure has to take it back.
   */
  private async applyTextEditToSource(edit: {
    oldText: string;
    newText: string;
    occurrence: number;
    /** The catalog key when the DOM knows it (data-i18n-key, or an attribute's resolved key). */
    i18nKey: string | null;
    /** Element to flash when the write is refused; null when it is no longer on screen. */
    el: HTMLElement | null;
    /**
     * Puts the SCREEN back.
     *
     * The optimistic change is the caller's — a text node's content, an attribute's value — so undoing
     * it is too. It is a callback and not the node itself because the text a user reads is not always
     * a text node: `placeholder`, `title` and `aria-label` carry a third of the sentences on a
     * generated page, and the write below is the same for all of them.
     */
    revert: (() => void) | null;
  }): Promise<ITextWrite> {
    const { oldText, newText, i18nKey } = edit;
    const occurrenceIndex = edit.occurrence;
    const rollback = (message: string): { ok: false } => {
      edit.revert?.();
      if (edit.el) this.flashError(edit.el);
      this.setStatus(message);
      return { ok: false };
    };

    if (!this.target) {
      return rollback(this.statusText || t('reason.noTargetFile'));
    }

    const pageSource = this.target.model.model.getValue();
    const documentLang = currentLanguage();

    const resolve = (src: string): TextOrigin => (i18nKey
      ? findTextOriginByKey(i18nKey, src, documentLang)
      // Messages come from `src`, but the ORDER of the matches comes from the page template — on
      // generated pages those are two different files.
      : findTextOriginByOccurrence(
        oldText, src, occurrenceIndex, documentLang, pageSource, this.selectedElementSpan(src),
      ));

    // The text can live in THREE places, and the order is what makes the right one win:
    //  1. the page file — the current generator gives it its own catalog with short keys, part of them
    //     literals of its own;
    //  2. an organism file (`<name>_O<k>.ts`) — same structure, its own catalog;
    //  3. the shared base class — the long dotted keys, where the mapped text really lives.
    // The page comes first because its catalog is what the template reads: when the same value exists
    // both there and in the shared, the page is the one on screen.
    let origin: TextOrigin = { type: 'dynamic', reason: 'not resolved' };
    let editTargetFile = this.target;
    let activeSource = pageSource;

    for (const candidate of await this.resolveCandidates()) {
      const src = candidate.model.model.getValue();
      const found = resolve(src);
      if (found.type === 'dynamic') continue;
      origin = found;
      editTargetFile = candidate;
      activeSource = src;
      break;
    }

    if (origin.type === 'dynamic') {
      return rollback(t('status.textIsData'));
    }

    // Against the locales the catalog DECLARES, not the document language reduced to its primary
    // subtag: the current generator declares `pt` and `pt-br` separately, and editing the wrong one
    // changes the file while the screen keeps the old text.
    const lang = origin.type === 'i18n'
      ? pickLocale(origin.languages.map((l) => l.lang), documentLang)
      : documentLang;

    // Reaches same-language siblings that hold the SAME text: the app can offer `pt` AND `pt-br` in the
    // language cycle, and editing only the displayed one made the change look like it vanished when the
    // user cycled back into the sibling. A sibling with DIFFERENT text is a real translation and is left
    // alone.
    const locales = origin.type === 'i18n' && lang ? pickSiblingLocales(origin, lang) : lang;

    const result = applyTextEdit(origin, newText, activeSource, locales);
    if (!result.success || !result.newSource) {
      return rollback(result.error || t('status.textEditFailed'));
    }

    const model = editTargetFile.model.model;
    void ensurePageVersion(versionedPage(editTargetFile), model.getValue());
    model.pushEditOperations(
      [],
      [{ range: model.getFullModelRange(), text: result.newSource }],
      () => null,
    );

    // Straight to the local store: the lib's own listener would do it, but 400ms later, and the save
    // below reads the local copy — that race is what failed with "Object not found in IndexedDB".
    await persistLocalEdit(editTargetFile, result.newSource);

    // The locale is part of the identity of what was edited: without it, an edit that lands on a
    // sibling locale looks like it did nothing when the language cycles.
    const localeNote = origin.type === 'i18n' && Array.isArray(locales) && locales.length > 0
      ? ` (${locales.join(', ')})`
      : '';
    const what = origin.type === 'i18n' ? `i18n "${origin.key}"${localeNote}` : t('status.textLabel');
    notePageEdit(versionedPage(editTargetFile), 'me', what);
    const where = editTargetFile === this.target
      ? t('status.onThisPage')
      : t('status.onFile', { file: editTargetFile.shortName, folder: editTargetFile.folder });
    // A shared key reached through the page's `fromShared` mapping is used by every page that maps
    // it — the edit is NOT local to this screen, and the user has no other way to know that.
    const scope = origin.type === 'i18n' && this.isSharedKey(pageSource, origin.key)
      ? ` — ${t('status.sharedKey')}`
      : '';
    // Sticky: it is a progress message, always superseded below. Letting it time out would make the
    // toast blink out and back in whenever the save takes longer than the timeout.
    this.setStatus(`${what} ${where} — ${t('status.applying')}`, true);

    // Compiles and reaches the RUNNING app, in that order — the compile fills `compilerResults.prodJS`
    // (what the live update evaluates) and puts the fresh JS in the SW cache (what a reload would
    // serve). The DOM already shows the new text, but the registered class still holds the old code:
    // without this, navigating away and back brings the old text back. Which strategy does it is a
    // swappable mode (see studioLiveUpdate), and the pair lives behind one name so every trigger —
    // this one, the watcher, a studio service — takes the same two steps in the same order.
    const live = await compileAndApplyLiveUpdate({
      edited: editTargetFile,
      page: this.target,
      pageTag: this.pageTag() ?? '',
    });

    // STOPS AT THE LOCAL STORE, on purpose. An edit here writes the model and the local copy
    // (IndexedDB) and nothing else: reaching the project's files is the SAVE's job, not the editor's.
    // An earlier version called `saveTarget` right here, which wrote straight through to the VM — the
    // opposite of what the editing flow wants, and it also made the local copy disappear (the lib's
    // `setContents` clears it after a successful write), so a change never showed up in IndexedDB.
    this.setStatus(`${what} ${where} — ${live.message}${scope} ${t('status.localOnly')}`);
    this.publishEdited(editTargetFile);
    return {
      ok: true,
      what,
      key: origin.type === 'i18n' ? origin.key : null,
      lang: origin.type === 'i18n' && typeof lang === 'string' && lang ? lang : null,
      // The page's own catalog or one of its organism files; never the shared catalog every page reads.
      pageLocal: editTargetFile.project === this.target.project && editTargetFile.folder === this.target.folder && !scope,
    };
  }

  /** Records a text edit that landed in the page defs history; null when it is not the page's (studioDefsHistory). */
  private async recordTextInDefs(
    written: ITextWrite,
    el: HTMLElement | null,
    attribute: string | null,
    from: string,
    to: string,
  ): Promise<IDefsHistoryMark | null> {
    if (!written.ok || !written.pageLocal || !el || !this.target) return null;
    return recordEditInDefs(this.target, {
      kind: 'text',
      organism: organismOf(el),
      target: written.key ?? pathWithinOrganism(el),
      from,
      to,
      at: new Date().toISOString(),
      attribute,
      lang: written.lang ?? null,
    });
  }

  /** The shared base class of the current page, resolved once per page. */
  /**
   * Files that can hold the text of the mounted page, in resolution order: page, organisms, shared.
   *
   * Resolved once per page and cached — each entry costs a Monaco model.
   */
  private async resolveCandidates(): Promise<IStudioEditTarget[]> {
    if (!this.target) return [];
    if (this.candidates) return this.candidates;

    const chain: IStudioEditTarget[] = [this.target];
    chain.push(...await resolveOrganismTargets(this.target));
    const shared = await resolveSharedTarget(this.target);
    if (shared) chain.push(shared);

    this.candidates = chain;
    return chain;
  }

  /** True when the key is one the page maps out of the shared catalog (`fromShared`). */
  private isSharedKey(pageSource: string, key: string): boolean {
    try {
      const mapped = readSharedKeyMap(pageSource);
      // Either the SHORT key the page declares, or the LONG key it points at.
      if (mapped.has(key)) return true;
      for (const long of mapped.values()) if (long === key) return true;
      // No mapping at all means the previous generator's shape: the catalog lives only in the shared
      // base, so any i18n key there is shared by construction.
      return mapped.size === 0 && key.includes('.');
    } catch {
      return false;
    }
  }

  // --- Class picker ---

  /**
   * The picker panel, next to the status toast, on the BODY.
   *
   * Not in the app's own region: that is the adopted subtree, where nothing may be inserted or the
   * shell remounts the screen on its next render. Not in the marking overlay either — that layer is
   * `pointer-events: none` by design, so it can never carry controls. It is a sibling of the marking
   * instead, one z-index above it, and `positionChrome` puts it over the app's region.
   *
   * It is a WEB COMPONENT (classPickerPanel): the editor feeds it the selection and listens to what the
   * user asked for. Everything about words, chips and screens lives there.
   */
  private createClassPanel(): void {
    if (this.classPanelEl) return;
    this.classPanelEl = document.createElement(CLASS_PICKER_TAG) as ClassPickerPanel;
    this.classPanelEl.hidden = true;
    this.wirePanel(this.classPanelEl, true);
    // Same layer as the marking and the toast — see createStatusEl.
    document.body.appendChild(this.classPanelEl);
  }

  /** The same listeners on either panel — the floating one and the docked one speak the same events. */
  private wirePanel(panel: HTMLElement, on: boolean): void {
    const method = (on ? panel.addEventListener : panel.removeEventListener).bind(panel) as
      (type: string, listener: EventListener) => void;
    method('picker-apply', this.onPickerApply as EventListener);
    method('picker-preview', this.onPickerPreview as EventListener);
    method('picker-status', this.onPickerStatus as EventListener);
    method('picker-close', this.onPickerClose);
    method('picker-undo', this.onPickerUndo);
    method('picker-redo', this.onPickerRedo);
    method('picker-move-up', this.onPickerMoveUp);
    method('picker-move-down', this.onPickerMoveDown);
    method('picker-slot-move', this.onPickerSlotMove as EventListener);
    method('picker-duplicate', this.onPickerDuplicate);
    method('picker-remove', this.onPickerRemove);
    method('picker-text', this.onPickerText as EventListener);
    method('picker-level', this.onPickerLevel as EventListener);
    method('picker-level-hover', this.onPickerLevelHover as EventListener);
    method('picker-adopt-open', this.onPickerAdoptOpen);
    method('picker-adopt-select', this.onPickerAdoptSelect as EventListener);
    method('picker-adopt-preview', this.onPickerAdoptPreview);
    method('picker-adopt', this.onPickerAdopt);
    method('picker-props-open', this.onPickerPropsOpen);
    method('picker-prop', this.onPickerProp as EventListener);
    method('picker-media', this.onPickerMedia as EventListener);
    method('picker-media-add', this.onPickerMediaAdd as EventListener);
    method('picker-media-remove', this.onPickerMediaRemove as EventListener);
    method('picker-paste', this.onPickerPaste as EventListener);
  }

  /**
   * A docked picker arrived or left, or the mode switched (see classPickerDock).
   *
   * The current selection is re-rendered right away into whichever picker is now the active one, so
   * switching mid-selection loses nothing.
   */
  private setDockedPanel(panel: IClassPickerSink | null): void {
    if (panel !== this.dockedPanelEl) {
      if (this.dockedPanelEl) {
        this.wirePanel(this.dockedPanelEl, false);
        this.dockedPanelEl.target = undefined;
      }
      this.dockedPanelEl = panel;
      if (panel) this.wirePanel(panel, true);
    }
    this.renderClassPanel();
  }

  private hideClassPanel(): void {
    // Before dropping the state: a preview left on the element would read as a class that is not in
    // the source, and the next selection would say exactly that.
    this.previewAnimation(null);
    this.classPanel = null;
    this.props = null;
    // The docked one is never hidden — with no target it shows its own empty state.
    if (this.dockedPanelEl) this.dockedPanelEl.target = undefined;
    if (!this.classPanelEl) return;
    this.classPanelEl.hidden = true;
    this.classPanelEl.target = undefined;
  }

  private onPickerApply = (e: CustomEvent<IPickerApply>): void => {
    void this.applyLiteralChange(e.detail.literal, e.detail.what, e.detail.attribute ?? 'class', e.detail.slot);
  };

  private onPickerPreview = (e: CustomEvent<IPickerPreview | null>): void => {
    const detail = e.detail;
    if (!detail) {
      this.previewLiteral(null);
      return;
    }
    // A paste asks for a whole class attribute; an animation asks for one option, which the editor
    // still has to turn into a literal (and replay, when it is an entrance).
    if (detail.literal !== undefined) {
      this.previewLiteral(detail.literal, undefined, detail.attribute ?? 'class', detail.slot);
      return;
    }
    this.previewAnimation(detail.option ?? null, detail.attribute, detail.slot);
  };

  private onPickerStatus = (e: CustomEvent<string>): void => {
    this.setStatus(e.detail);
  };

  private onPickerClose = (): void => {
    this.hideClassPanel();
  };

  private onPickerMoveUp = (): void => {
    void this.moveSelected('up');
  };

  private onPickerMoveDown = (): void => {
    void this.moveSelected('down');
  };

  /** An arrow of the slot tree: one slot one place, with its pairs. */
  private onPickerSlotMove = (e: CustomEvent<IPickerSlotMove>): void => {
    void this.moveSlot(e.detail.slot, e.detail.direction);
  };

  /** A text attribute was edited in the panel: same writer as the text between tags. */
  private onPickerText = (e: CustomEvent<IPickerTextEdit>): void => {
    void this.applyAttributeEdit(e.detail.attribute, e.detail.key, e.detail.value);
  };

  /** A click on the breadcrumb: the level it names becomes the selection. */
  private onPickerLevel = (e: CustomEvent<number>): void => {
    this.selectLevel(e.detail);
  };

  /**
   * Hovering the breadcrumb marks the element on screen, with the SAME box the pointer draws.
   *
   * Not polish: `div › div › div` says nothing on its own, and without seeing which one is which the
   * only way to use the chain would be to select and look — trial and error over a tool that is
   * supposed to remove it.
   */
  private onPickerLevelHover = (e: CustomEvent<number | null>): void => {
    const el = e.detail === null ? null : this.classPanel?.levels[e.detail];
    if (!el?.isConnected) {
      this.lastHoveredEl = null;
      this.drawSelection();
      return;
    }
    this.lastHoveredEl = el;
    this.drawHover(el);
  };

  // --- Adopting a molecule ---

  /** The tab was opened, or the selection changed while it was open: this is what pays the catalog. */
  private onPickerAdoptOpen = (): void => {
    void this.loadAdopt();
  };

  /** The user picked another molecule of the same group — the choice survives the re-resolution. */
  private onPickerAdoptSelect = (e: CustomEvent<string>): void => {
    this.adoptChoice = e.detail;
    this.adoptPreviewEl = null;
    void this.loadAdopt();
  };

  private onPickerAdoptPreview = (): void => {
    void this.previewAdopt();
  };

  private onPickerAdopt = (): void => {
    void this.adoptSelected();
  };

  /** The Properties tab was opened, or the selection changed while it was open. */
  private onPickerPropsOpen = (): void => {
    void this.loadProps();
  };

  private onPickerProp = (e: CustomEvent<IPickerPropEdit>): void => {
    void this.applyProp(e.detail.attribute, e.detail.value);
  };

  private onPickerMedia = (e: CustomEvent<IPickerMediaWrite>): void => {
    const { url, item } = e.detail;
    if (item === undefined) void this.applyMediaSrc(url);
    else void this.applyMediaSetWrite(item, url);
  };

  private onPickerMediaAdd = (e: CustomEvent<{ url: string }>): void => {
    void this.addMediaSource(e.detail.url);
  };

  private onPickerMediaRemove = (e: CustomEvent<{ item: number }>): void => {
    void this.removeMediaSource(e.detail.item);
  };

  private onPickerPaste = (e: CustomEvent<IPickerPaste>): void => {
    void this.pasteComposite(e.detail);
  };

  private onPickerDuplicate = (): void => {
    void this.duplicateSelected();
  };

  /** The panel asked twice (see removeElementButton); this writes. */
  private onPickerRemove = (): void => {
    void this.removeSelected();
  };

  private onPickerUndo = (): void => {
    void this.undo();
  };

  private onPickerRedo = (): void => {
    void this.redo();
  };

  /**
   * Resolves the selection's class anchor and shows the panel.
   *
   * Everything the user needs BEFORE choosing is decided here: which file would change, whether the
   * literal is ambiguous, whether the element belongs to a shared molecule. A chip that appears is a
   * chip that will work.
   */
  private async showClassPanel(el: HTMLElement): Promise<void> {
    if (!this.classPanelEl || this.overlayHidden) return;

    // The anchor is resolved from the element's class attribute, so any preview has to be undone
    // FIRST. Reading it mid-preview was the "classes are not in the source" that appeared right after
    // an edit and went away on the next click: the pointer stays over the chips while the edit is
    // written, a hover starts a preview, and the panel then looked for the previewed classes.
    this.previewAnimation(null);

    // The Molecules tab answers about ONE element; a stale answer would offer to convert the
    // previous one. The panel re-asks by itself when it is open (see its willUpdate).
    if (this.adoptPhase !== 'idle' && this.adopt?.el !== el) {
      this.adopt = null;
      this.adoptReason = null;
      this.adoptPhase = 'idle';
      this.adoptChoice = null;
      this.adoptPreviewEl = null;
    }
    // Same rule for the Properties tab: its rows are about one molecule.
    if (this.props && this.props.el !== el) this.props = null;

    const literal = el.getAttribute('class') ?? '';
    // A molecule has a second box to edit: the inner one, through `data-class`.
    const inner: IChannelSide | null = this.classChannelOf(el) === 'data-class'
      ? { literal: el.getAttribute('data-class') ?? '', file: null, anchor: null }
      : null;
    const state: IClassPanelState = {
      el,
      // Recomputed for every selection, deliberately: a re-render (the scenario panel writing a
      // state, a live update) can replace the nodes, and a chain kept from the previous selection
      // would offer elements that are no longer in the document.
      levels: this.selectionLevels(el),
      literal,
      inner,
      slots: [],
      texts: [],
      media: null,
      mediaSet: null,
      tokens: splitUtilities(literal),
      file: null,
      anchor: null,
      warning: undefined,
      refusal: undefined,
    };

    const show = (): void => {
      // The selection can move while the models above are being opened; a panel for the previous
      // element would offer chips that edit something the user is no longer looking at.
      if (this.selectedEl !== el) return;
      this.classPanel = state;
      this.renderClassPanel();
      // AND PUBLISHED AGAIN, because only now is there anything to publish. `selectElement` calls
      // `publishSelection` synchronously and kicks this off without waiting, so that first
      // projection is always built from a `classPanel` that belongs to the PREVIOUS element (or to
      // none): `editable` false, `refusal` empty and `anchorPath` null, for every selection. It went
      // unnoticed while the fields were only displayed; the molecule swap is the first consumer
      // that ACTS on them, and it read "I do not know where this element is" for an element the
      // panel had located perfectly.
      this.publishSelection(el);
    };

    // FIRST, because everything below is judged against this page's own file: without it there is no
    // way to tell a molecule from the page's own element, and the panel would blame the wrong thing.
    // The reason the resolution failed is kept from refreshTarget and shown as it is.
    if (!this.target) {
      state.refusal = this.targetFailure ?? { id: 'reason.noTargetFile' };
      if (inner) inner.refusal = state.refusal;
      show();
      return;
    }

    // The files of a media molecule live in the PAGE's `<Source>` slots, so they are resolved before
    // the refusal below: the picture on screen is the molecule's own markup, the file it shows is not.
    state.mediaSet = await this.resolveMediaSet(el);

    // A molecule ANCESTOR means this markup lives in the molecule's own file — shared by every
    // project that renders it, and with no undo anywhere in the chain.
    const ancestorProject = this.foreignProjectOfAncestor(el);
    if (ancestorProject !== null) {
      state.refusal = editScope(`${ancestorProject}`, ancestorProject).refusal;
      if (inner) inner.refusal = state.refusal;
      show();
      return;
    }

    // Which file, and where in it — structural first, counting as the fallback. An element with NO
    // class attribute goes through here too: it is editable now that the panel can ADD a property,
    // anchored by position alone, and the first write inserts the attribute. A molecule's inner box
    // is found by position only (resolveDataClassAnchor).
    await this.resolveClassAnchor(el, literal, state);
    if (inner) {
      await this.resolveDataClassAnchor(el, inner.literal, inner);
      state.slots = await this.resolveSlots(el);
    }
    // The text of an attribute is a different edit with the same address (the catalog key), so it is
    // resolved here too — and it does NOT depend on the class anchor: an element whose class literal
    // could not be located can still have a `title` that is perfectly editable.
    state.texts = await this.resolveTextAttributes(el, state);
    // `src` is addressed by position like a molecule property, so it does not depend on the class
    // anchor either.
    // Inside a media molecule the set already says it — a second row would only say "not found".
    state.media = state.mediaSet ? null : await this.resolveMediaSrc(el);
    this.traceAnchor(el, literal, state);
    show();
  }

  /**
   * The text attributes of an element, each with the catalog keys its value could be.
   *
   * TWO WAYS IN, and the order is what makes the gesture usable:
   *
   *  1. the SOURCE. `title=${msg['x']}` names the key at the element's own open tag, and the
   *     structural anchor already resolved which element that is (it is what the class edit writes
   *     through). One key, no question asked;
   *  2. the VALUE, when the anchor did not resolve or the binding is not a plain key — the same walk
   *     back the anchor tiebreak uses, over the same candidate chain as the write (page, organisms,
   *     shared), so a mapped key (`fromShared`) is not reported as missing.
   *
   * Why 1 exists at all: measured on the real pages, the value alone is AMBIGUOUS for 36 of the 47
   * attributes of the 102047 — the same sentence is the value of three to five keys — and an
   * attribute has no position in the DOM to break that tie with. The source has one.
   */
  private async resolveTextAttributes(el: HTMLElement, state: IClassPanelState): Promise<IAttrText[]> {
    const candidates = await this.resolveCandidates();
    if (!candidates.length) return [];

    const source = state.file?.model.model.getValue() ?? '';
    const written = source ? this.locateElementInSource(source, state.anchor) : null;
    const language = currentLanguage();

    const texts: IAttrText[] = [];
    for (const attribute of TEXT_ATTRIBUTES) {
      const value = el.getAttribute(attribute) ?? '';
      if (!value.trim()) continue;
      texts.push(this.resolveAttrText(attribute, value, {
        source, openStart: written?.openStart ?? -1, candidates, language,
      }));
    }
    return texts;
  }

  /**
   * The span of the SELECTED element inside `src`, when the anchor resolves there.
   *
   * It is what lets a static text be found INSIDE the element that was clicked instead of by
   * counting occurrences across the file — the mistake the molecule swap paid for twice: the order
   * of the text in the source is not the order of the elements on screen.
   *
   * `undefined` for a file the anchor does not resolve against (an organism, the shared base) and
   * for an `occurrence` anchor, which addresses a class literal and cannot name an element. The
   * lookup then behaves exactly as it did before this existed.
   */
  private selectedElementSpan(src: string): ISourceSpan | undefined {
    const anchor = this.classPanel?.anchor;
    if (!anchor || anchor.kind === 'occurrence') return undefined;
    const resolved = resolveStructuralAnchor(scanTemplateTree(src), anchor.path);
    return resolved.ok ? { start: resolved.element.openStart, end: resolved.element.end } : undefined;
  }

  /**
   * Whether this element has a molecule's inner box to edit.
   *
   * A molecule reads `data-class` and applies it to its inner root; its tag's own `class` stays on
   * the tag, the box its parent lays out. The runtime is asked only when the tag is defined: a custom
   * element with no `cssClass` does not read `data-class`.
   */
  private classChannelOf(el: HTMLElement): ClassChannel {
    const tag = el.tagName.toLowerCase();
    const defined = typeof customElements !== 'undefined' && Boolean(customElements.get(tag));
    return classChannelOf(tag, this.pageTag(), defined ? 'cssClass' in el : undefined);
  }

  /**
   * Where a molecule's `data-class` is in the source — by POSITION, and only by position.
   *
   * The structural anchor names the element; the attribute is then read off its open tag. Counting
   * (the `occurrence` fallback of `class`) is not offered: it addresses a `class="…"` literal, and
   * without a position there is no telling which tag a `data-class` belongs to — the panel stays
   * read-only instead.
   *
   * Three answers, like `class`: a literal (edit it), a binding (read-only, with the reason) and none
   * at all (the first write inserts ` data-class="…"`).
   */
  private async resolveDataClassAnchor(
    el: HTMLElement,
    literal: string,
    state: IChannelSide,
    treeOf: (candidate: IStudioEditTarget) => ITemplateTree = (candidate) => scanTemplateTree(candidate.model.model.getValue()),
  ): Promise<string> {
    const path = this.domPathOf(el);
    const candidates = await this.resolveCandidates();

    for (const candidate of path.length ? candidates : []) {
      const source = candidate.model.model.getValue();
      const resolved = resolveStructuralAnchor(treeOf(candidate), path);
      if (!resolved.ok) continue;
      const declared = readDataClass(source, resolved.element, literal);
      // Which source node this is — one node inside a `.map()` renders many times.
      const key = `${candidate.project}:${candidate.folder}/${candidate.shortName}@${resolved.element.openStart}`;

      // A binding is an expression of the page, and this module never rewrites an expression.
      if (declared.kind === 'computed') {
        state.file = candidate;
        state.refusal = declared.reason;
        return key;
      }
      // What the screen shows has to be what the file says, or the anchor found another element.
      if (declared.kind === 'mismatch') continue;

      state.file = candidate;
      state.anchor = declared.kind === 'literal' ? { kind: 'structural', path } : { kind: 'insert', path };
      state.warning = resolved.renders > 1 ? repeatedRenderWarning(resolved.renders) : undefined;
      return key;
    }
    state.refusal = NOT_LOCATED;
    return '';
  }

  /**
   * The molecule's slots that exist in the page, each with its `data-class` located in the source.
   *
   * One tree per candidate file for the whole molecule: a table has dozens of slot elements, and
   * scanning the file once per slot is what would make the selection slow. A source node rendered many
   * times (a `<TableRow>` inside `${rows.map(…)}`) is ONE slot to edit — its first rendering stands
   * for all of them, with the repeated-render warning.
   */
  private async resolveSlots(molecule: HTMLElement): Promise<ISlotSide[]> {
    const trees = new Map<IStudioEditTarget, ITemplateTree>();
    const treeOf = (candidate: IStudioEditTarget): ITemplateTree => {
      let tree = trees.get(candidate);
      if (!tree) {
        tree = scanTemplateTree(candidate.model.model.getValue());
        trees.set(candidate, tree);
      }
      return tree;
    };

    const declared = slotTagsOf(molecule);
    const names = (molecule as unknown as { slotTags?: string[] }).slotTags ?? [];
    // Which slots may be reordered is the group's decision, read from its `configuration.ts`.
    const tag = molecule.tagName.toLowerCase();
    const group = declared ? await moleculeGroupOf(tag) : null;
    // An opt-in pair holds only when the molecule's own class lists the slot (`static reorderableSlots`).
    const ctor = typeof customElements !== 'undefined' ? customElements.get(tag) : undefined;
    const order = group ? slotOrderFor(await loadGroupSlotOrder(group), reorderableSlotsOf(ctor)) : [];
    // Which attributes name an item of a slot, when the group says (its `slotLabels`).
    const labels = group ? await loadGroupSlotLabels(group) : {};
    const seen = new Set<string>();
    const counts = new Map<string, number>();
    const sides: ISlotSide[] = [];
    for (const el of this.slotElementsOf(molecule)) {
      if (!declared) break;
      const name = names.find((tag) => tag.toUpperCase() === el.tagName) ?? el.tagName.toLowerCase();
      const side: ISlotSide = {
        el, name, index: 0, depth: this.slotDepth(el, molecule), hint: slotHint(el, declared, () => projectedSlotText(molecule, el), slotLabelsFor(labels, name)),
        literal: el.getAttribute('data-class') ?? '', file: null, anchor: null,
        order: order.find((entry) => entry.slot.toUpperCase() === el.tagName) ?? null,
      };
      const key = await this.resolveDataClassAnchor(el, side.literal, side, treeOf);
      if (key) {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      const index = (counts.get(name) ?? 0) + 1;
      counts.set(name, index);
      side.index = index;
      sides.push(side);
    }
    return sides;
  }

  /** The element of the page's source the selection IS, when its position resolved it. */
  private locateElementInSource(source: string, anchor: ClassAnchor | null): ITemplateElement | null {
    // Only a position can name an element; an `occurrence` anchor knows where a class LITERAL is,
    // which is not the same thing and would point at the first element that happens to share it.
    if (!anchor || anchor.kind === 'occurrence') return null;
    const resolved = resolveStructuralAnchor(scanTemplateTree(source), anchor.path);
    return resolved.ok ? resolved.element : null;
  }

  /** One attribute: its keys, or the reason there are none. */
  private resolveAttrText(attribute: string, value: string, where: {
    source: string;
    openStart: number;
    candidates: IStudioEditTarget[];
    language: string;
  }): IAttrText {
    const declared = where.openStart >= 0
      ? readAttribute(where.source, where.openStart, attribute)
      : { kind: 'absent' as const };

    if (declared.kind === 'expression') {
      const key = extractI18nKeyFromExpression(declared.expression);
      if (key && this.keyInCatalog(key, where.candidates)) return { attribute, value, keys: [key] };
      // A binding that is not a catalog key is DATA — a formatted date, a record's own field. There
      // is nothing in any source to rewrite, and saying so is the honest answer.
      if (!key) return { attribute, value, keys: [], reason: { id: 'reason.attrIsData' } };
    }

    // Written into the markup: editable only at the source, because rewriting markup is another
    // operation (and the one the LLM owns).
    if (declared.kind === 'literal') {
      return { attribute, value, keys: [], reason: { id: 'reason.attrStaticText' } };
    }

    for (const candidate of where.candidates) {
      const keys = findAllI18nMatches(value, candidate.model.model.getValue(), where.language)
        .map((match) => match.key);
      if (keys.length) return { attribute, value, keys };
    }
    return { attribute, value, keys: [], reason: { id: 'reason.attrNotInCatalog' } };
  }

  /** True when some file of this screen declares the key — the write resolves it the same way. */
  private keyInCatalog(key: string, candidates: IStudioEditTarget[]): boolean {
    return candidates.some((candidate) => findTextOriginByKey(key, candidate.model.model.getValue()).type === 'i18n');
  }

  /**
   * The structural path from the page element down to `el`, as the page's own template has it.
   *
   * The chain comes from `ownerChain` and not from `parentElement`, and that is the whole reason a
   * click inside a live slot can resolve at all: the DOM route to that markup runs through the
   * molecule's wrappers (`div.ml-scenary > div.ml-scenary-panel > span[anchor]`), which appear
   * nowhere in the page's file. Re-routed, the path reads `<ml-scenary> > <Scene> > <div>` — what
   * the source actually says.
   *
   * Each STEP is still measured against the node's real DOM parent, deliberately: the anchor holds
   * exactly the source's children, so their order and count are the source's order and count.
   */
  /**
   * TEMPORARY diagnosis for the "não consegui identificar" reports.
   *
   * Opt-in with `window.auraAnchorTrace = true` in the console. It prints what the panel actually
   * decided with — the file it resolved, the path it built, and what each candidate answered — because
   * three rounds of reasoning about a simulated DOM produced three wrong conclusions.
   */
  private traceAnchor(el: HTMLElement, literal: string, state: IClassPanelState): void {
    if ((window as unknown as { auraAnchorTrace?: boolean }).auraAnchorTrace !== true) return;
    const path = this.domPathOf(el);
    /* eslint-disable no-console */
    console.group(`[anchor] <${el.tagName.toLowerCase()}> literal=${JSON.stringify(literal)}`);
    console.log('target', this.target && {
      project: this.target.project, shortName: this.target.shortName, folder: this.target.folder,
    });
    console.log('refusal', state.refusal?.id ?? null, 'file', state.file?.shortName ?? null,
      'anchor', state.anchor?.kind ?? null);
    console.log('own text', JSON.stringify(Array.from(el.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('').trim()));
    console.table(path.map((step) => ({
      tag: step.tag,
      index: step.index,
      count: step.count,
      literal: step.literal === null ? '(none)' : String(step.literal).slice(0, 30),
      litIdx: step.literalIndex,
      litCount: step.literalCount,
      keys: (step.i18nKeys ?? []).join(' | '),
    })));
    for (const candidate of this.candidates ?? []) {
      const resolved = resolveStructuralAnchor(scanTemplateTree(candidate.model.model.getValue()), path);
      console.log(`candidate ${candidate.shortName}:`, resolved.ok
        ? `resolved <${resolved.element.tag}> literal=${JSON.stringify(resolved.element.literal)} at ${resolved.element.openStart}`
        : `refused ${resolved.reason.id}`);
    }
    console.groupEnd();
    /* eslint-enable no-console */
  }

  private domPathOf(el: HTMLElement): IDomPathStep[] {
    const page = this.host ? findPageElement(this.host) : null;
    if (!page) return [];

    // `el` outside the mounted page (the tab bar, say) has no structural path into its template.
    const { chain } = this.ownerChainOf(el, page);
    if (!chain.length) return [];

    const path: IDomPathStep[] = [];
    for (const node of chain) {
      const parent = node.parentElement;
      if (!parent) return [];
      // Under a molecule the page's source holds only its slot elements; what the molecule rendered
      // shares the same children list (and, for 9 molecules, the same `LABEL` tagName), so it is left
      // out of the count.
      const slot = slotTagsOf(parent) ? this.isSlotSource(node) : null;
      const siblings = Array.from(parent.children).filter((sibling) => sibling.tagName === node.tagName
        && !sibling.classList.contains('se-edit-span')
        && !sibling.classList.contains(CONTROL_CLASS)
        && (slot === null || this.isSlotSource(sibling) === slot));
      const index = siblings.indexOf(node);
      if (index < 0) return [];

      // The literal narrows the same-tag siblings to the ones that also carry the same class, which
      // is what lets the walker tell the branches of a `${cond ? … : …}` apart (matchStep). Both
      // pairs travel: with no literal match on the source side the walker falls back to the tag pair,
      // which is exactly the resolution that existed before this.
      const literal = node.getAttribute('class');
      const sameLiteral = siblings.filter((sibling) => sibling.getAttribute('class') === literal);
      const i18nKeys = this.i18nKeysOf(node);
      path.push({
        tag: node.tagName.toLowerCase(),
        index,
        count: siblings.length,
        literal,
        literalIndex: sameLiteral.indexOf(node),
        literalCount: sameLiteral.length,
        ...(i18nKeys.length ? { i18nKeys } : {}),
      });
    }
    return path;
  }

  /**
   * The i18n keys whose value is this element's OWN text.
   *
   * The last thing that tells two arms of a ternary apart when they share a tag and a class — or have
   * no class at all, which is how the "Nenhum registro encontrado" paragraph of the 102047 stayed
   * unreachable. Measured on the real pages, the key separates 16 of 18 and 131 of 138 of those; the
   * wider text and the other attributes separate none.
   *
   * The generated pages interpolate `${msg['x']}` and emit NO `data-i18n-key` (0 of 114 files), so
   * the screen only has the translated sentence. `findAllI18nMatches` is the way back, and it
   * deliberately answers with SEVERAL keys: the same sentence is written under three of them in a
   * single real file.
   *
   * Own text only — a child's sentence belongs to the child, and inheriting it upwards would make
   * every ancestor look like every one of its descendants.
   *
   * NOT gated on the element having a rival ON SCREEN, which is the mistake this comment exists to
   * prevent: the rival of a ternary arm is in the SOURCE, and exactly one arm renders, so the DOM
   * never shows it. Skipping the lookup when the node looks unique is skipping it precisely in the
   * case the whole tiebreaker was built for — the "Nenhum registro encontrado" paragraph is the only
   * `<p>` among its siblings the moment it is on screen.
   */
  private i18nKeysOf(node: Element): string[] {
    const source = this.target?.model.model.getValue();
    if (!source) return [];

    const text = Array.from(node.childNodes)
      .filter((child) => child.nodeType === Node.TEXT_NODE)
      .map((child) => child.textContent ?? '')
      .join('')
      .trim();
    if (!text) return [];

    return findAllI18nMatches(text, source, currentLanguage()).map((match) => match.key);
  }

  /**
   * Where the literal sits in a file, by the anchor resolved at selection time.
   *
   * Re-resolved at APPLY time rather than trusting stored offsets: the model can have changed since
   * the panel was built (another edit, a save), and splicing stale offsets would corrupt the file.
   */
  private locateLiteral(
    file: IStudioEditTarget,
    literal: string,
    anchor: ClassAnchor,
    attribute: ClassChannel,
  ): { startOffset: number; endOffset: number; insert?: boolean } | null {
    const source = file.model.model.getValue();

    // A molecule's channel: the element by position, then the attribute off its open tag.
    if (attribute === 'data-class') {
      if (anchor.kind === 'occurrence') return null;
      const resolved = resolveStructuralAnchor(scanTemplateTree(source), anchor.path);
      if (!resolved.ok) return null;
      // `literal` is what the file must hold right now ('' for an insertion): one that appeared since
      // the panel opened — a second attribute would be `data-class` twice — or changed reads as a
      // mismatch, and the write is refused.
      const declared = readDataClass(source, resolved.element, literal);
      if (anchor.kind === 'insert') {
        if (declared.kind !== 'insert') return null;
        return { startOffset: declared.at, endOffset: declared.at, insert: true };
      }
      if (declared.kind !== 'literal') return null;
      return { startOffset: declared.start, endOffset: declared.end };
    }

    if (anchor.kind === 'insert') {
      const resolved = resolveStructuralAnchor(scanTemplateTree(source), anchor.path);
      // Still without a class of its own: if one appeared since the panel opened, writing a second
      // attribute would produce `<div class="a" class="b">`.
      if (!resolved.ok || resolved.element.literal !== null || resolved.element.classComputed) return null;
      const at = resolved.element.insertAt;
      return { startOffset: at, endOffset: at, insert: true };
    }

    if (anchor.kind === 'structural') {
      const resolved = resolveStructuralAnchor(scanTemplateTree(source), anchor.path);
      if (!resolved.ok) return null;
      if (resolved.element.literal !== literal) return null;
      return { startOffset: resolved.element.literalStart, endOffset: resolved.element.literalEnd };
    }

    const match = parseClassAttr(source, literal, anchor.occurrence);
    return match ? { startOffset: match.startOffset, endOffset: match.endOffset } : null;
  }

  /**
   * Which file, and where in it, the selected element's classes live.
   *
   * STRUCTURAL FIRST, counting as the fallback. Counting the literal cannot carry the common case:
   * measured over the 102 real pages of the 102046, 63% of `class` attributes belong to a string that
   * repeats in the same file (`p-2` 26 times in one page), and neither narrowing by tag (61% still
   * ambiguous) nor scoping by the nearest unique ancestor (9% resolved) helps. Position does: sibling
   * order in the DOM is sibling order in the template.
   *
   * Counting still earns its place as the fallback — a path that crosses into a helper method's
   * template (reached through a `${this.renderX()}`, invisible structurally) does not resolve, and
   * there the file-wide count is all there is.
   */
  private async resolveClassAnchor(el: HTMLElement, literal: string, state: IClassPanelState): Promise<void> {
    const path = this.domPathOf(el);
    const candidates = await this.resolveCandidates();

    // No class attribute at all: nothing to match on, so the position in the template is the whole
    // anchor. The element found there must have no class of its own — an element whose class is
    // COMPUTED (`class=${classMap(…)}`) already has the attribute and would end up with two.
    if (!literal) {
      for (const candidate of path.length ? candidates : []) {
        const resolved = resolveStructuralAnchor(scanTemplateTree(candidate.model.model.getValue()), path);
        if (!resolved.ok || resolved.element.literal !== null) continue;
        if (resolved.element.classComputed) {
          state.refusal = { id: 'reason.classComputed' };
          return;
        }
        state.file = candidate;
        state.anchor = { kind: 'insert', path };
        state.warning = resolved.renders > 1 ? repeatedRenderWarning(resolved.renders) : undefined;
        return;
      }
      state.refusal = NOT_LOCATED;
      return;
    }

    if (path.length) {
      for (const candidate of candidates) {
        const source = candidate.model.model.getValue();
        const resolved = resolveStructuralAnchor(scanTemplateTree(source), path);
        if (!resolved.ok || resolved.element.literal !== literal) continue;
        state.file = candidate;
        state.anchor = { kind: 'structural', path };
        state.warning = resolved.renders > 1 ? repeatedRenderWarning(resolved.renders) : undefined;
        return;
      }
    }

    const { domCount, domIndex } = this.countLiteralInDom(el, literal);
    for (const candidate of candidates) {
      const count = findClassAttrs(candidate.model.model.getValue(), literal).length;
      if (!count) continue;
      const anchor = resolveAnchor({ sourceCount: count, domCount, domIndex });
      if (!anchor.ok) {
        state.refusal = anchor.reason;
        return;
      }
      state.file = candidate;
      state.anchor = { kind: 'occurrence', occurrence: anchor.occurrence };
      state.warning = anchor.warning;
      return;
    }

    const selfProject = this.foreignProjectOfTag(el);
    state.refusal = selfProject !== null
      // The element IS a molecule and its classes are not in the page: they come from the molecule's
      // own template, so this is the shared-scope case, not a missing literal.
      ? editScope(`${selfProject}`, selfProject).refusal
      : describeMissingLiteral(this.target?.model.model.getValue() ?? '');
  }


  /**
   * Elements rendering this EXACT class literal, and where the selected one sits among them.
   *
   * Counted over the region host (so the page element itself is included — it can be the selection),
   * with the editor's own chrome excluded. This N is what turns "one literal in the source" into
   * either "the only one" or "one inside a `.map()`" (resolveAnchor).
   */
  /**
   * Which of the elements with this tag the selection is, in document order.
   *
   * The same walk `countLiteralInDom` makes, by TAG instead of by class literal — and for the same
   * reason: whoever acts on the selection from outside gets data only, so the position is the
   * address. Our own chrome is excluded the same way, or an overlay of ours would shift the count.
   */
  private countTagInDom(el: HTMLElement): number {
    const root = this.host;
    if (!root) return -1;
    const matches = Array.from(root.querySelectorAll(el.tagName.toLowerCase()))
      .filter((node) => !(node as HTMLElement).closest(`.${CONTROL_CLASS}`));
    return matches.indexOf(el);
  }

  private countLiteralInDom(el: HTMLElement, literal: string): { domCount: number; domIndex: number } {
    const root = this.host;
    if (!root) return { domCount: 1, domIndex: 0 };
    const matches = Array.from(root.querySelectorAll('[class]'))
      .filter((node) => node.getAttribute('class') === literal && !(node as HTMLElement).closest(`.${CONTROL_CLASS}`));
    return { domCount: matches.length, domIndex: matches.indexOf(el) };
  }

  /**
   * Project a custom-element tag resolves to, when it is NOT this page's project.
   *
   * Nothing is foreign while OUR OWN project is unknown. Without this guard, a page whose file could
   * not be resolved (`target === null`) compared every tag against `undefined` — so the page's own
   * element read as a molecule from another project, and almost every click on that page was refused
   * with "this element comes from a molecule (project 102046)", naming the client's own project.
   * The real problem there is the target, and that is what has to be said.
   */
  private foreignProjectOfTag(el: HTMLElement): number | null {
    const own = this.target?.project;
    if (!own) return null;
    const tag = el.tagName.toLowerCase();
    if (!tag.includes('-')) return null;
    const info = tagToFileInfo(tag);
    if (!info?.project || info.project === own) return null;
    return info.project;
  }

  /**
   * Nearest ANCESTOR from another project — a molecule this element is rendered inside.
   *
   * Any foreign project counts, not only the 102040: the reason to refuse is that the file is shared
   * with whoever imports it, which holds for every cross-project component. The element itself is
   * excluded on purpose — a molecule USED by the page (`<ml-x class="p-3">`) carries the PAGE's own
   * class attribute, and editing that is legitimate.
   */
  private foreignProjectOfAncestor(el: HTMLElement): number | null {
    const { chain, ownerBreak } = this.ownerChainOf(el);
    // Nothing above owns this node: either there is no component ancestor, or the only ones are
    // molecules the PAGE handed content to through a live slot. An ancestor above a projection
    // boundary did not write the node — it was given it — and refusing there is what made the whole
    // 102047 read as "this element comes from a molecule (102020)".
    if (ownerBreak < 0) return null;

    // Nearest first. Everything deeper than the break is plain markup (the break IS the deepest
    // component ancestor), so this walks exactly the component ancestors, innermost out.
    for (let i = ownerBreak; i >= 0; i -= 1) {
      const project = this.foreignProjectOfTag(chain[i]);
      if (project !== null) return project;
    }
    return null;
  }

  /** Feeds the component: what is selected, and what the vocabulary needs to be honest about. */
  private renderClassPanel(): void {
    const floating = this.classPanelEl;
    const docked = this.dockedPanelEl;
    // One picker at a time: the dock when it is on screen and chosen, the floating one otherwise.
    const useDock = docked !== null && getClassPickerMode() === 'docked';
    const panel: IClassPickerSink | null = useDock ? docked : floating;
    const idle: IClassPickerSink | null = useDock ? floating : docked;
    const state = this.classPanel;
    if (idle) {
      if (idle === floating) idle.hidden = true;
      idle.target = undefined;
      idle.adoptPreview = null;
    }
    if (!panel) return;
    if (!state || this.mode === 'off' || this.overlayHidden) {
      if (panel === floating) panel.hidden = true;
      panel.target = undefined;
      return;
    }

    // Resolved here and not on click: a button that is enabled has to be one that writes, so the
    // real planners answer before the user reaches for one.
    const moves = this.moveOptions(state.el);
    const slice = this.sliceOptions(state.el);
    const slotMoves = this.slotMoveOptions(state);

    // Read once per session: the built sheet is a static file and does not change while the app runs.
    if (!this.builtClasses) this.builtClasses = builtCssClassNames();
    // `#ds-tokens` is rewritten when the user cycles the design system (Ctrl+Alt+D), so it is read per
    // RENDER, not cached for the session: a stale role list would offer tokens that are gone.
    this.dsRoles = readDesignSystemRoles(document.getElementById('ds-tokens')?.textContent ?? '');

    const inner = state.inner;
    const target: IPickerTarget = {
      tag: state.el.tagName.toLowerCase(),
      // The molecule's inner box, as data — the second section of the classes tab.
      inner: inner
        ? {
          literal: inner.literal,
          editable: !inner.refusal && Boolean(inner.file) && inner.anchor !== null,
          refusal: inner.refusal,
          warning: inner.warning,
          canRemoveLast: inner.anchor?.kind !== 'occurrence',
        }
        : undefined,
      // The molecule's slots, as data: the "Slots" section. The position in this array is the handle
      // the panel sends back.
      slots: state.slots.map((slot, at) => ({
        name: slot.name,
        moves: slotMoves[at] ?? [],
        index: slot.index,
        repeated: state.slots.filter((other) => other.name === slot.name).length > 1,
        depth: slot.depth,
        hint: slot.hint,
        literal: slot.literal,
        editable: !slot.refusal && Boolean(slot.file) && slot.anchor !== null,
        refusal: slot.refusal,
        warning: slot.warning,
        canRemoveLast: slot.anchor?.kind !== 'occurrence',
      })),
      // DATA, never the nodes: the panel gets a tag, a literal and the index that points back into
      // `state.levels`, which is the only place the elements themselves live.
      levels: state.levels.map((node, index) => ({
        index,
        tag: node.tagName.toLowerCase(),
        literal: node.getAttribute('class') ?? '',
        current: node === state.el,
      })),
      // Plain data already — attribute, value and keys are strings.
      texts: state.texts.map((entry) => ({ ...entry, keys: [...entry.keys] })),
      media: state.media
        ? {
          kind: state.media.kind,
          value: state.media.value,
          editable: !state.media.reason && Boolean(state.media.file),
          reason: state.media.reason,
        }
        : undefined,
      mediaSet: state.mediaSet ? this.projectMediaSet(state.mediaSet) : undefined,
      fileLabel: state.file ? `${state.file.shortName} (${state.file.folder})` : '',
      file: state.file
        ? { project: state.file.project, shortName: state.file.shortName, folder: state.file.folder }
        : undefined,
      literal: state.literal,
      editable: !state.refusal && Boolean(state.file) && state.anchor !== null,
      refusal: state.refusal,
      warning: state.warning,
      childCount: this.elementChildCount(state.el),
      canRemoveLast: state.anchor?.kind !== 'occurrence',
      undo: this.history.peekUndo()?.what ?? '',
      redo: this.history.peekRedo()?.what ?? '',
      canMoveUp: moves.ready.has('up'),
      canMoveDown: moves.ready.has('down'),
      moveUpReason: moves.up,
      moveDownReason: moves.down,
      canDuplicate: slice.ready.has('duplicate'),
      canRemove: slice.ready.has('remove'),
      duplicateReason: slice.duplicate,
      removeReason: slice.remove,
      duplicateNotes: slice.notes,
    };
    // A slot picked in the tree, asked for ONCE: consumed as soon as the molecule's slots carry it
    // (they arrive after the first feed), so a later write does not drag the picker back to it.
    if (this.pendingSlotFocus && this.treeSlot?.owner === state.el) {
      const focus = state.slots.findIndex((slot) => slot.el === this.pendingSlotFocus);
      if (focus >= 0) {
        target.focusSlot = focus;
        this.pendingSlotFocus = null;
      }
    }
    panel.builtClasses = this.builtClasses;
    panel.dsRoles = this.dsRoles;
    panel.jitLive = isStudioTailwindLive();
    panel.resolveVar = (cssVar: string) => this.resolveCssVar(cssVar);
    panel.target = target;
    panel.adopt = this.adoptProjection();
    panel.adoptPreview = this.adoptPreviewEl;
    panel.props = this.propsProjection();
    if (panel === floating) panel.hidden = false;
    // Only measurable once it is showing — and its size depends on what the selection carries.
    this.positionChrome();
  }

  /**
   * The Molecules tab as DATA — the same discipline as the rest of the projection.
   *
   * Absent (not empty) while nobody asked: the tab renders its own "loading" until the catalog
   * answers, and a tab that was never opened costs nothing at all.
   */
  private adoptProjection(): IPickerAdopt | undefined {
    if (this.adoptPhase === 'idle') return undefined; // nobody asked: the panel is what asks
    if (this.adoptPhase === 'loading') return { loading: true, options: [], warnings: [] };
    const state = this.adopt;
    // Asked and answered with nothing — and WHY travels with it: the catalog, the conversion files,
    // this screen's file and the element itself are four different answers.
    if (!state) {
      return { loading: false, options: [], warnings: [], noneReason: this.adoptReason ?? undefined };
    }
    return {
      loading: false,
      group: state.offer.candidate.group,
      why: state.offer.candidate.why,
      replaces: { tag: state.replacedTag, lifted: state.lifted },
      options: state.offer.options.map((option) => ({
        tag: option.tag,
        variant: option.variant,
        objective: option.objective,
        chosen: option.chosen,
      })),
      current: state.option.tag,
      parts: state.offer.candidate.parts,
      warnings: state.offer.candidate.warnings,
      refusal: state.refusal,
      markup: state.markup,
    };
  }

  /** The Properties tab as DATA; absent while nobody asked. */
  private propsProjection(): IPickerProps | undefined {
    const props = this.props;
    if (!props || props.el !== this.classPanel?.el) return undefined;
    if (props.loading) return { loading: true, rows: [] };
    return {
      loading: false,
      group: props.group ?? undefined,
      rows: props.rows.map((row) => ({ ...row })),
      why: props.why,
      refusal: props.refusal,
    };
  }

  // --- A molecule's configuration attributes ---

  /**
   * Answers the Properties tab: the group of the selected molecule, its configuration, and what the
   * source writes for each entry.
   *
   * Interruptible like loadAdopt — the answer is dropped when it comes back for an element that is no
   * longer selected.
   */
  private async loadProps(): Promise<void> {
    const el = this.selectedEl;
    const state = this.classPanel;
    if (!el?.isConnected || state?.el !== el || !state.inner) return;
    if (this.props?.el === el && this.props.loading) return;

    const props: IPropsState = {
      el, loading: true, group: null, configuration: [], rows: [], file: null, path: [],
    };
    this.props = props;
    this.renderClassPanel();

    const tag = el.tagName.toLowerCase();
    props.group = await moleculeGroupOf(tag);
    // The group's configuration as the REGISTERED class of THIS tag reads it: what it does not declare
    // is dropped, an attribute it reads under another name is written under its name, and the default
    // is the one the class starts with. Resolved once here, so the write — and the default a removal
    // puts back on the live element — use the same entry the row shows.
    if (props.group) {
      props.configuration = reconcileWithRuntime(
        withMoleculeDefaults(await loadGroupConfiguration(props.group), this.initialValues(el)),
        this.declaredProperties(tag),
        dataAttributesOf(typeof customElements !== 'undefined' ? customElements.get(tag) : undefined),
      );
    }
    if (this.props !== props || this.selectedEl !== el) return;

    if (!props.group) props.why = PROPS_NO_GROUP;
    await this.locateProps(props);
    if (this.props !== props) return;
    this.readPropRows(props);
    props.loading = false;
    this.renderClassPanel();
  }

  /**
   * Which file holds the molecule's open tag, by POSITION — the same structural anchor every other
   * write of this editor uses. The two refusals that are not about the attribute come first: no page
   * file at all, and markup that lives in another project's molecule.
   */
  private async locateProps(props: IPropsState): Promise<void> {
    const el = props.el;
    if (!this.target) {
      props.refusal = this.targetFailure ?? { id: 'reason.noTargetFile' };
      return;
    }
    const ancestorProject = this.foreignProjectOfAncestor(el);
    if (ancestorProject !== null) {
      props.refusal = editScope(`${ancestorProject}`, ancestorProject).refusal;
      return;
    }
    const path = this.domPathOf(el);
    const tag = el.tagName.toLowerCase();
    for (const candidate of path.length ? await this.resolveCandidates() : []) {
      const resolved = resolveStructuralAnchor(scanTemplateTree(candidate.model.model.getValue()), path);
      if (!resolved.ok || resolved.element.tag.toLowerCase() !== tag) continue;
      props.file = candidate;
      props.path = path;
      return;
    }
    props.refusal = NOT_LOCATED;
  }

  /** The rows, from the file as it is NOW — after every write, the source is what the tab shows. */
  private readPropRows(props: IPropsState): void {
    const tag = props.el.tagName.toLowerCase();
    const element = props.file ? this.resolvePropElement(props.file, props.path, tag) : null;
    const source = props.file?.model.model.getValue() ?? '';
    props.rows = moleculePropsSchema({
      tag,
      configuration: props.configuration,
      attributes: element ? readAttributes(source, element.openStart) : [],
    });
    if (props.file && !element) props.refusal = NOT_LOCATED;
  }

  /**
   * What the registered class declares — the runtime's confirmation of the configuration.
   *
   * Null when the tag is not defined (not upgraded yet): then the configuration is trusted as it is.
   */
  private declaredProperties(tag: string): Map<string, string | false> | null {
    if (typeof customElements === 'undefined') return null;
    const ctor = customElements.get(tag) as (CustomElementConstructor & {
      elementProperties?: Map<PropertyKey, { attribute?: unknown } | undefined>;
    }) | undefined;
    return ctor?.elementProperties ? declaredAttributes(ctor.elementProperties) : null;
  }

  /**
   * The values the molecule's class starts its properties with, read from a FRESH instance of the
   * registered tag: created, never connected, so nothing renders and nothing subscribes — the class
   * fields run and that is all. The element on the page is not read: its values are what the page
   * wrote, not the molecule's defaults. A tag not defined yet answers nothing (the group's defaults
   * stand).
   */
  private initialValues(el: HTMLElement): (property: string) => unknown {
    const tag = el.tagName.toLowerCase();
    if (typeof customElements === 'undefined' || !customElements.get(tag)) return () => undefined;
    let probe: Record<string, unknown> | null = null;
    try {
      probe = el.ownerDocument.createElement(tag) as unknown as Record<string, unknown>;
    } catch {
      return () => undefined;
    }
    return (property) => probe?.[property];
  }

  /** The molecule's element in a file, by position, and only when the tag there is the same tag. */
  /**
   * The media row of an `<img>` / `<video>` / `<audio>`: the file it shows and whether the source lets
   * the picker change it. Located by position (`domPathOf`), exactly like a molecule's properties.
   */
  private async resolveMediaSrc(el: HTMLElement): Promise<IMediaSrcState | null> {
    const kind = mediaKindOf(el.tagName);
    if (!kind) return null;
    const base: IMediaSrcState = { kind, value: liveMediaSrc(el), file: null, path: [] };
    if (!this.target) return { ...base, reason: this.targetFailure ?? { id: 'reason.noTargetFile' } };
    const ancestorProject = this.foreignProjectOfAncestor(el);
    if (ancestorProject !== null) return { ...base, reason: editScope(`${ancestorProject}`, ancestorProject).refusal };
    const path = this.domPathOf(el);
    const tag = el.tagName.toLowerCase();
    for (const candidate of path.length ? await this.resolveCandidates() : []) {
      const source = candidate.model.model.getValue();
      const resolved = resolveStructuralAnchor(scanTemplateTree(source), path);
      if (!resolved.ok || resolved.element.tag.toLowerCase() !== tag) continue;
      const plan = readMediaSrc(source, resolved.element.openStart);
      return plan.ok ? { ...base, file: candidate, path } : { ...base, file: candidate, path, reason: { id: plan.reason } };
    }
    return { ...base, reason: NOT_LOCATED };
  }

  /** The picker chose a project file for the selected media element. */
  private async applyMediaSrc(url: string): Promise<void> {
    const state = this.classPanel;
    const media = state?.media;
    if (!state || !media || !media.file || media.reason || url === media.value) return;
    const el = state.el;
    if (!el.isConnected) {
      this.hideClassPanel();
      this.setStatus(t('status.gone'));
      return;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }
    const tag = el.tagName.toLowerCase();
    const what = t('status.mediaSrc', { file: mediaFileLabel(url) });
    this.applying = true;
    try {
      const result = await this.writeMediaAttrs({
        file: media.file, path: media.path, tag, el, changes: [{ name: MEDIA_SRC_ATTRIBUTE, to: url }], what,
      });
      if (result.ok) {
        this.history.push({
          kind: 'media', file: media.file, path: [...media.path], tag, attrs: result.attrs, what, el: new WeakRef(el),
        });
      }
    } finally {
      this.applying = false;
    }
    await this.showClassPanel(el);
  }

  /**
   * The ONE place a media attribute is written — for a gesture and for an undo: `src` of an `<img>`,
   * `src` + `type` of a `<Source>`, the `poster` of a molecule. Each change may carry `from`, what the
   * open tag must say right now (`null` = absent); the befores come back so the write can be undone.
   */
  private async writeMediaAttrs(write: {
    file: IStudioEditTarget;
    path: IDomPathStep[];
    tag: string;
    el: HTMLElement | null;
    changes: IMediaAttrChange[];
    what: string;
  }): Promise<
    { ok: true; attrs: Array<{ name: string; before: string | null; after: string | null }> } | { ok: false }
  > {
    const { file, path, tag, changes, what } = write;
    const el = write.el?.isConnected ? write.el : null;
    const source = file.model.model.getValue();
    const element = this.resolvePropElement(file, path, tag);
    const spliced = element ? spliceMediaAttributes(source, element.openStart, changes) : null;
    if (!spliced || (!spliced.ok && spliced.reason !== 'reason.mediaSrcBadUrl')) {
      if (el) this.flashError(el);
      this.setStatus(t('status.stale'));
      return { ok: false };
    }
    if (!spliced.ok) {
      this.setStatus(t(spliced.reason));
      return { ok: false };
    }
    if (el) {
      for (const change of changes) {
        // The studio's stash names the OLD file; the observer stashes the new one if it swaps it again.
        el.removeAttribute(`${ASSET_STASH_PREFIX}${change.name}`);
        if (change.to === null) el.removeAttribute(change.name);
        else el.setAttribute(change.name, change.to);
      }
      const molecule = this.mediaMoleculeOf(el);
      if (molecule) this.reloadMoleculeMedia(molecule);
    }
    await this.commitSource(file, spliced.source, what);
    return {
      ok: true,
      attrs: changes.map((change, at) => ({ name: change.name, before: spliced.before[at]?.value ?? null, after: change.to })),
    };
  }

  /** The media molecule `el` is, or is inside of: the host whose `<Source>` slots hold its files. */
  private mediaMoleculeOf(el: HTMLElement): HTMLElement | null {
    for (let node: HTMLElement | null = el; node && node !== this.host; node = node.parentElement) {
      if (slotTagsOf(node)?.has(MEDIA_SOURCE_TAG)) return node;
    }
    return null;
  }

  /**
   * A `<video>` / `<audio>` keeps playing the file it loaded when only its `<source>` changed. The
   * molecule re-renders on its own (its slot observer, debounced); the player is asked to load again
   * once that had time to land.
   */
  private reloadMoleculeMedia(molecule: HTMLElement): void {
    window.setTimeout(() => {
      for (const player of Array.from(molecule.querySelectorAll('video, audio'))) (player as HTMLMediaElement).load();
    }, MEDIA_RELOAD_DELAY_MS);
  }

  /**
   * The files of the media molecule `el` is, or is inside of — null for anything else.
   *
   * Located by position like a molecule's properties: the molecule's open tag for the poster, each
   * `<Source>` for its own file. A source written by a `.map()` is one line of code drawing several
   * files, so it is data, not markup to rewrite.
   */
  private async resolveMediaSet(el: HTMLElement): Promise<IMediaSetState | null> {
    const molecule = this.mediaMoleculeOf(el);
    if (!molecule) return null;
    const sources = this.slotElementsOf(molecule).filter((slot) => slot.tagName === MEDIA_SOURCE_TAG && slot.parentElement === molecule);
    const kind = moleculeMediaKind(molecule.tagName, sources.map((slot) => slot.getAttribute(MEDIA_TYPE_ATTRIBUTE) ?? ''));
    if (!kind) return null;
    const tag = molecule.tagName.toLowerCase();
    const state: IMediaSetState = {
      molecule, kind, tag, file: null, path: [], items: [],
      poster: hasPoster(kind) ? { value: liveMediaSrc(molecule, MEDIA_POSTER_ATTRIBUTE) } : null,
    };
    const items = (reason: IMessageRef): IMediaItemState[] => sources.map((slot) => ({
      el: slot, value: liveMediaSrc(slot), type: slot.getAttribute(MEDIA_TYPE_ATTRIBUTE), path: [], reason,
    }));

    if (!this.target) return { ...state, reason: this.targetFailure ?? { id: 'reason.noTargetFile' } };
    const ancestorProject = this.foreignProjectOfAncestor(molecule);
    if (ancestorProject !== null) return { ...state, reason: editScope(`${ancestorProject}`, ancestorProject).refusal };

    const path = this.domPathOf(molecule);
    for (const candidate of path.length ? await this.resolveCandidates() : []) {
      if (this.resolvePropElement(candidate, path, tag)) {
        state.file = candidate;
        state.path = path;
        break;
      }
    }
    if (!state.file) return { ...state, items: items(NOT_LOCATED), reason: NOT_LOCATED };

    const source = state.file.model.model.getValue();
    const tree = scanTemplateTree(source);
    for (const slot of sources) {
      const itemPath = this.domPathOf(slot);
      const item: IMediaItemState = {
        el: slot, value: liveMediaSrc(slot), type: slot.getAttribute(MEDIA_TYPE_ATTRIBUTE), path: itemPath,
      };
      const resolved = itemPath.length ? resolveStructuralAnchor(tree, itemPath) : null;
      if (!resolved?.ok || resolved.element.tag.toLowerCase() !== MEDIA_SOURCE_TAG.toLowerCase()) item.reason = NOT_LOCATED;
      else if (resolved.renders > 1) item.reason = { id: 'reason.mediaSourceRepeated' };
      else {
        const plan = readMediaSrc(source, resolved.element.openStart);
        if (!plan.ok) item.reason = { id: plan.reason };
      }
      state.items.push(item);
    }
    if (state.poster) {
      const element = this.resolvePropElement(state.file, path, tag);
      const plan = element ? readMediaSrc(source, element.openStart, MEDIA_POSTER_ATTRIBUTE) : null;
      if (!plan) state.poster.reason = NOT_LOCATED;
      else if (!plan.ok) state.poster.reason = { id: plan.reason };
    }
    return state;
  }

  /** The set, as data for the panel: never the nodes. */
  private projectMediaSet(set: IMediaSetState): IPickerMediaSet {
    const editable = set.items.filter((item) => !item.reason).length;
    return {
      kind: set.kind,
      project: set.file?.project ?? this.target?.project ?? null,
      items: set.items.map((item) => ({
        value: item.value,
        editable: !item.reason && Boolean(set.file),
        reason: item.reason,
        removable: editable > 1,
      })),
      poster: set.poster
        ? { kind: 'image', value: set.poster.value, editable: !set.poster.reason && Boolean(set.file), reason: set.poster.reason }
        : undefined,
      canAdd: Boolean(set.file) && !set.reason && set.items.length > 0 && !set.items[set.items.length - 1].reason,
      reason: set.reason,
    };
  }

  /** The current set, when the panel still describes a connected selection; reports why not. */
  private liveMediaSet(): IMediaSetState | null {
    const set = this.classPanel?.mediaSet ?? null;
    if (!set || !set.file || set.reason) return null;
    if (!set.molecule.isConnected) {
      this.hideClassPanel();
      this.setStatus(t('status.gone'));
      return null;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return null;
    }
    return set;
  }

  /** The picker chose a file for one source of the molecule, or for its poster. */
  private async applyMediaSetWrite(item: number | 'poster', url: string): Promise<void> {
    const set = this.liveMediaSet();
    const panelEl = this.classPanel?.el;
    if (!set || !set.file || !panelEl) return;
    const what = t('status.mediaSrc', { file: mediaFileLabel(url) });

    let target: { el: HTMLElement; path: IDomPathStep[]; tag: string; changes: IMediaAttrChange[] } | null = null;
    if (item === 'poster') {
      if (!set.poster || set.poster.reason || url === set.poster.value) return;
      target = { el: set.molecule, path: set.path, tag: set.tag, changes: [{ name: MEDIA_POSTER_ATTRIBUTE, to: url }] };
    } else {
      const source = set.items[item];
      if (!source || source.reason || url === source.value) return;
      target = { el: source.el, path: source.path, tag: MEDIA_SOURCE_TAG.toLowerCase(), changes: sourceChanges(url, source.type) };
    }

    this.applying = true;
    try {
      const result = await this.writeMediaAttrs({ file: set.file, ...target, what });
      if (result.ok) {
        this.history.push({
          kind: 'media', file: set.file, path: [...target.path], tag: target.tag, attrs: result.attrs, what,
          el: new WeakRef(target.el),
        });
      }
    } finally {
      this.applying = false;
    }
    await this.showClassPanel(panelEl);
  }

  /**
   * One more file: a copy of the last `<Source>` right after it, pointed at the chosen file — two
   * writes recorded as ONE step, so a single undo takes the whole addition back.
   */
  private async addMediaSource(url: string): Promise<void> {
    const set = this.liveMediaSet();
    const panelEl = this.classPanel?.el;
    const last = set?.items[set.items.length - 1];
    if (!set || !set.file || !panelEl || !last || last.reason) return;
    const what = t('status.mediaAdded', { file: mediaFileLabel(url) });

    this.history.beginCapture();
    try {
      const copy = await this.duplicateElement(last.el);
      if (copy) {
        const path = this.domPathOf(copy);
        const tag = MEDIA_SOURCE_TAG.toLowerCase();
        this.applying = true;
        try {
          const result = await this.writeMediaAttrs({
            file: set.file, path, tag, el: copy, changes: sourceChanges(url, last.type), what,
          });
          if (result.ok) {
            this.history.push({ kind: 'media', file: set.file, path, tag, attrs: result.attrs, what, el: new WeakRef(copy) });
          }
        } finally {
          this.applying = false;
        }
      }
    } finally {
      const steps = this.history.endCapture();
      if (steps.length === 1) this.history.push(steps[0]);
      else if (steps.length > 1) this.history.push({ kind: 'group', steps, what, el: new WeakRef(set.molecule) });
    }
    this.setStatus(what);
    await this.showClassPanel(panelEl);
  }

  /** Takes one `<Source>` out — never the last one: a player with no file has nothing to play. */
  private async removeMediaSource(item: number): Promise<void> {
    const set = this.liveMediaSet();
    const panelEl = this.classPanel?.el;
    const source = set?.items[item];
    if (!set || !panelEl || !source || source.reason) return;
    if (set.items.filter((entry) => !entry.reason).length < 2) return;
    if (await this.removeElement(source.el)) this.setStatus(t('status.mediaRemoved', { file: mediaFileLabel(source.value) }));
    // The selection may have been the removed source's picture: fall back to the molecule.
    await this.showClassPanel(panelEl.isConnected ? panelEl : set.molecule);
  }

  private resolvePropElement(file: IStudioEditTarget, path: IDomPathStep[], tag: string): ITemplateElement | null {
    const resolved = resolveStructuralAnchor(scanTemplateTree(file.model.model.getValue()), path);
    return resolved.ok && resolved.element.tag.toLowerCase() === tag ? resolved.element : null;
  }

  /**
   * Writes one configuration attribute: the live element first, then the source.
   *
   * The attribute must be one the tab OFFERED: the panel is chrome, and a name it was never given is
   * an attribute nobody chose.
   */
  /**
   * A paste that writes more than once — classes and properties, or every slot of a name — through the
   * SAME writers as a chip and a property field, recorded as ONE step: the writers push as usual into
   * a capture, and what they pushed becomes a group (a single write stays a plain step).
   */
  private async pasteComposite(paste: IPickerPaste): Promise<void> {
    const el = this.selectedEl;
    if (!el?.isConnected || !this.classPanel || this.classPanel.el !== el) return;
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }
    // The properties are written against the rows of THIS molecule; the panel only offers them once
    // it has them, but a reload in between would leave nothing to write against.
    if (paste.props.length && (!this.props || this.props.el !== el)) await this.loadProps();

    this.history.beginCapture();
    try {
      for (const write of paste.literals) {
        await this.applyLiteralChange(write.literal, paste.what, write.attribute, write.slot);
      }
      for (const prop of paste.props) await this.applyProp(prop.attribute, prop.value);
    } finally {
      const steps = this.history.endCapture();
      if (steps.length === 1) this.history.push(steps[0]);
      else if (steps.length > 1) this.history.push({ kind: 'group', steps, what: paste.what, el: new WeakRef(el) });
    }
    this.setStatus(paste.what);
    // The undo label of the panel names the step that just landed.
    if (this.selectedEl === el && el.isConnected) await this.showClassPanel(el);
  }

  private async applyProp(attribute: string, value: IPickerPropEdit['value']): Promise<void> {
    const props = this.props;
    const state = this.classPanel;
    if (!props || props.loading || !state || props.el !== state.el || !props.file || props.refusal) return;
    const row = props.rows.find((entry) => entry.attribute === attribute);
    const prop = props.configuration.find((entry) => propAttribute(entry) === attribute);
    if (!row || !prop || row.source === 'expression') return;

    const plan = planPropWrite(row, value);
    if (!plan.ok) {
      this.setStatus(tr(plan.reason));
      return;
    }
    const el = props.el;
    if (!el.isConnected) {
      this.hideClassPanel();
      this.setStatus(t('status.gone'));
      return;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }

    const what = describePropWrite(prop, plan.write);
    this.applying = true;
    try {
      const result = await this.writeProp({
        file: props.file, path: props.path, tag: el.tagName.toLowerCase(), prop, el, to: plan.write, what,
      });
      if (result.ok) {
        // The page's own markup (the page file or one of its organism files) is what the defs history speaks for.
        const page = this.target;
        const defs = page && props.file.project === page.project && props.file.folder === page.folder
          ? await recordEditInDefs(page, {
            kind: 'prop',
            organism: organismOf(el),
            target: pathWithinOrganism(el),
            at: new Date().toISOString(),
            from: propWriteValue(result.before),
            to: propWriteValue(plan.write),
            attribute,
          })
          : null;
        this.history.push({
          kind: 'prop',
          file: props.file,
          path: [...props.path],
          tag: el.tagName.toLowerCase(),
          prop,
          before: result.before,
          after: plan.write,
          what,
          el: new WeakRef(el),
          defs,
        });
      }
    } finally {
      this.applying = false;
    }

    // The file changed: the rows are read from it again, and the panel re-anchored like after any edit.
    if (this.props === props) this.readPropRows(props);
    await this.showClassPanel(el);
  }

  /**
   * The ONE place a configuration attribute is written — for a gesture and for an undo.
   *
   * `from`, when given, is what the open tag must say right now (an undo checks that the forward write
   * is still there); `before` comes back so the forward write can be undone.
   */
  private async writeProp(write: {
    file: IStudioEditTarget;
    path: IDomPathStep[];
    tag: string;
    prop: IMoleculeConfigProp;
    el: HTMLElement | null;
    from?: PropWrite;
    to: PropWrite;
    what: string;
  }): Promise<{ ok: true; before: PropWrite } | { ok: false }> {
    const { file, path, tag, prop, to, what } = write;
    const el = write.el?.isConnected ? write.el : null;
    const source = file.model.model.getValue();
    const element = this.resolvePropElement(file, path, tag);
    const before = element ? writeOfCurrent(findPropAttribute(readAttributes(source, element.openStart), prop)) : null;
    if (!element || !before || (write.from && !samePropWrite(before, write.from))) {
      if (el) this.flashError(el);
      this.setStatus(t('status.stale'));
      return { ok: false };
    }

    const spliced = splicePropAttribute(source, element, prop, to);
    if (!spliced.ok) {
      this.setStatus(tr(spliced.reason));
      return { ok: false };
    }

    if (el) setLiveProp(el, prop, to);
    await this.commitSource(file, spliced.source, what);
    return { ok: true, before };
  }

  /**
   * Publishes what is selected, for whoever wants to act on it (`aura.edit.selection`).
   *
   * DATA only — the element itself never leaves this class. The state manager keeps every value it is
   * handed in a 10.000-entry log, so an HTMLElement parked there would outlive the page it belongs to.
   *
   * It is called from the same places the old `onSelect`/`onTarget` hooks were, plus after every
   * write: the literal is part of the projection, and an edit changes it.
   */
  private publishSelection(el: HTMLElement | null): void {
    // The tree follows the selection whichever way it came (click, breadcrumb, Esc, the tree itself).
    this.syncTreeSelection();
    if (!el) {
      setEditSelection(null);
      this.publishHistory();
      return;
    }

    const state = this.classPanel?.el === el ? this.classPanel : null;
    const file = state?.file;
    const selection: IAuraEditSelection = {
      tag: el.tagName.toLowerCase(),
      file: file ? { project: file.project, shortName: file.shortName, folder: file.folder } : null,
      literal: el.getAttribute('class') ?? '',
      editable: Boolean(state && !state.refusal && file && state.anchor !== null),
      refusal: state?.refusal ? tr(state.refusal) : undefined,
      occurrence: this.countTagInDom(el),
      anchorPath: anchorPathOf(state?.anchor ?? null),
      organism: organismOf(el),
      organismPath: pathWithinOrganism(el),
    };
    setEditSelection(selection);
    this.publishHistory();
  }

  /** How deep the stack is and what the next step would be — the three answers others ask for. */
  private publishHistory(): void {
    setEditHistory({
      ...this.history.depth,
      nextUndo: this.history.peekUndo()?.what ?? '',
      nextRedo: this.history.peekRedo()?.what ?? '',
    });
  }

  /** A file now has a local edit: "there is something to save", never "it is saved". */
  private publishEdited(file: IStudioEditTarget): void {
    addEditDirty(`${file.project}:${file.folder}/${file.shortName}`);
    // A write can change the structure (move, duplicate, remove, adopt); the observer would catch the
    // DOM side, but a write the screen does not show yet still changes what the tree must say.
    this.scheduleTree();
    this.publishSelection(this.selectedEl);
  }

  /** Current value of a design-system role, for the swatch and the `var(--role, FALLBACK)` written. */
  private resolveCssVar(cssVar: string): string {
    try {
      return getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
    } catch {
      return '';
    }
  }

  /** Element children, ignoring the editor's own nodes (a text edit leaves a span behind). */
  private elementChildCount(el: HTMLElement): number {
    return Array.from(el.children)
      .filter((child) => !child.classList.contains('se-edit-span') && !child.classList.contains(CONTROL_CLASS))
      .length;
  }

  /**
   * Replays an entrance on the element, without touching anything else.
   *
   * `@starting-style` only applies the FIRST time an element is rendered, so applying "on appear" to
   * something already on screen shows nothing at all — the user would click and conclude it is broken.
   * Leaving and re-entering `display: none` counts as a first render, so the entrance runs again.
   */
  private replayEntrance(el: HTMLElement): void {
    const previous = el.style.display;
    el.style.display = 'none';
    void el.offsetHeight; // forces the reflow: without it the two writes collapse into no change
    el.style.display = previous;
  }

  /** True when the literal carries an entrance (its own or its children's). */
  private hasEntrance(literal: string): boolean {
    return literal.includes('starting:');
  }

  /**
   * Shows an animation option on the selected element for a moment, WITHOUT writing anything.
   *
   * An animation is the one thing in this panel that cannot be judged by its label — and it undoes
   * itself after a moment, because what it shows is motion, not a state.
   *
   * `previewAnimation(null)` is how the rest of the editor CANCELS any preview, whatever kind.
   */
  private previewAnimation(optionId: string | null, attribute?: ClassChannel, slot?: number): void {
    const state = this.classPanel;
    if (!optionId || !state) {
      this.previewLiteral(null);
      return;
    }
    // On the part the panel named (the Animations tab follows the part selector); with none, the box the
    // user SEES — a molecule's inner one.
    const channel = attribute ?? mainChannel(state);
    const literal = sideOf(state, channel, slot)?.literal ?? '';
    // Already on the element: there is nothing to show that is not already showing.
    if (activeAnimations(literal).includes(optionId)) {
      this.previewLiteral(null);
      return;
    }
    this.previewLiteral(applyAnimationOption(literal, optionId, readAnimationState(literal)), 1500, channel, slot);
  }

  /**
   * Puts a whole class attribute on the selected element for as long as it is being shown.
   *
   * Pure DOM: the previous attribute is put back on cancel (or after the timer, when one is given),
   * and no source, model or file is touched. Without a timer the preview is HELD — which is what a
   * paste needs: the result stays on screen while the pointer is on the button and the eyes are on
   * the summary, instead of vanishing mid-read.
   */
  private previewLiteral(literal: string | null, timeout?: number, attribute: ClassChannel = 'class', slot?: number): void {
    // Cancel first, ALWAYS — even with no panel state left. This is the undo of the previous preview.
    if (this.previewTimer !== null) {
      clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }
    // Put back exactly what was there — an attribute that was ABSENT is removed again, never left as
    // `=""`: an empty attribute changes how the element is anchored (and, on a molecule, what
    // `cssClass` reads).
    if (this.previewEl) setChannel(this.previewEl, this.previewAttribute, this.previewRestore);
    this.previewEl = null;
    this.previewRestore = null;

    const state = this.classPanel;
    if (!literal || !state || this.applying) return;
    const el = elementOf(state, slot);
    if (!el) return;

    // On a molecule's inner box this is `data-class`: an attribute the molecule observes (`cssClass`),
    // so setting it re-renders the inner root — the box that actually shows the change. A slot's
    // `data-class` is watched too (moleculeBase observes attribute changes on its slot elements).
    this.previewEl = el;
    this.previewAttribute = attribute;
    this.previewRestore = el.getAttribute(attribute);
    el.setAttribute(attribute, literal);
    // An entrance has to be REPLAYED to be seen: the element is already rendered, and
    // `@starting-style` only applies on a first render. A slot is hidden: its molecule replays.
    if (this.hasEntrance(literal)) this.replayEntrance(slot === undefined ? el : state.el);
    if (timeout) this.previewTimer = window.setTimeout(() => this.previewLiteral(null), timeout);
  }

  /**
   * Writes a new text into an ATTRIBUTE of the selection.
   *
   * The screen first and then the source, like the class write — and the source part is the very
   * writer the text between tags uses: an attribute's sentence is a catalog entry, so what changes is
   * the entry, in every locale that declares it. Nothing here rewrites markup, and the shared-key
   * warning comes along for free because it lives in that writer.
   *
   * The key comes from the panel and is checked against what was OFFERED: the panel is chrome, and a
   * key it was never given is a key nobody chose.
   */
  private async applyAttributeEdit(attribute: string, key: string, newValue: string): Promise<void> {
    const state = this.classPanel;
    if (!state) return;
    if (!TEXT_ATTRIBUTES.includes(attribute as typeof TEXT_ATTRIBUTES[number])) return;

    const text = state.texts.find((entry) => entry.attribute === attribute);
    if (!text || !text.keys.includes(key)) return;
    const before = text.value;
    if (!newValue.trim() || newValue === before) return;

    const el = state.el;
    if (!el.isConnected) {
      this.hideClassPanel();
      this.setStatus(t('status.gone'));
      return;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }

    this.applying = true;
    try {
      el.setAttribute(attribute, newValue);
      const result = await this.applyTextEditToSource({
        oldText: before,
        newText: newValue,
        occurrence: 0,
        i18nKey: key,
        el,
        revert: () => el.setAttribute(attribute, before),
      });
      if (result.ok) {
        const defs = await this.recordTextInDefs(result, el, attribute, before, newValue);
        this.history.push({
          kind: 'attr',
          attribute,
          i18nKey: key,
          before,
          after: newValue,
          what: result.what ?? t('status.textLabel'),
          el: new WeakRef(el),
          defs,
        });
      }
    } finally {
      this.applying = false;
    }

    // The value — and which keys hold it — just changed in the source: re-resolve, exactly as after
    // a class edit.
    await this.showClassPanel(el);
  }

  /**
   * Writes a new class attribute: the live element first, then the source.
   *
   * The order is the point of this whole task — setting the attribute on the live instance shows the
   * result immediately, with no compile and no module re-evaluation. Everything after it is
   * bookkeeping, and any failure puts the old attribute back, so the screen never claims an edit that
   * did not land.
   */
  private async applyLiteralChange(newLiteral: string, what: string, attribute: ClassChannel, slot?: number): Promise<void> {
    const state = this.classPanel;
    // The side the panel named: the tag's `class`, a molecule's inner `data-class`, or a slot's.
    const side = state ? sideOf(state, attribute, slot) : null;
    if (!state || !side?.file || !side.anchor) return;
    const { el } = state;
    if (newLiteral === side.literal) return;

    // One edit at a time. A second click during the write would compute its change from the SAME
    // starting literal and overwrite the first one — silently reverting a change the user just made.
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }
    this.applying = true;
    try {
      await this.writeLiteral(state, attribute, newLiteral, what, slot);
    } finally {
      this.applying = false;
    }
    // Re-anchor: the literal, and how often it occurs, just changed in the DOM and in the source.
    await this.showClassPanel(el);
  }

  /** The write itself. Split out so `applying` covers all of it, including the failure paths. */
  private async writeLiteral(
    state: IClassPanelState,
    attribute: ClassChannel,
    newLiteral: string,
    what: string,
    slot?: number,
  ): Promise<void> {
    const side = sideOf(state, attribute, slot);
    const el = elementOf(state, slot);
    if (!side || !el) return;
    const { literal, file, anchor } = side;
    if (!file || !anchor) return;

    // A re-render (or a navigation) can drop the element after the panel was built. Writing the
    // source for something no longer on screen would be an invisible edit — refuse and re-anchor.
    if (!el.isConnected) {
      this.hideClassPanel();
      this.setStatus(t('status.gone'));
      return;
    }

    const result = await this.writeClassLiteral({
      file, attribute, anchor, el, from: literal, to: newLiteral, what, warning: side.warning,
    });
    if (!result.ok) return;

    // The page's own markup (the page file or one of its organism files) is what the defs history speaks for.
    const page = this.target;
    const defs = page && file.project === page.project && file.folder === page.folder
      ? await recordEditInDefs(page, {
        kind: 'class',
        organism: organismOf(el),
        target: pathWithinOrganism(el),
        from: literal,
        to: newLiteral,
        at: new Date().toISOString(),
        attribute,
      })
      : null;

    this.history.push({
      kind: 'class',
      file,
      attribute,
      anchorBefore: anchor,
      anchorAfter: this.reverseAnchor(anchor, newLiteral, result.occurrence),
      before: literal,
      after: newLiteral,
      what,
      el: new WeakRef(el),
      defs,
    });
  }

  /**
   * The ONE place a class literal is written — for a chip, for a paste, and for an undo.
   *
   * Undo taking a shortcut is how the file and the screen drift apart, so it comes through here like
   * everything else: live element first, then the source, the local copy, the compile and the live
   * update. The element is optional because an undo can outlive it (a re-render, a navigation): the
   * file is still put right, and the status says the screen only catches up on a reload.
   */
  private async writeClassLiteral(write: {
    file: IStudioEditTarget;
    /** `class`, or a molecule's `data-class` — the DOM, the source and the removal all follow it. */
    attribute: ClassChannel;
    anchor: ClassAnchor;
    el: HTMLElement | null;
    /** What the source must hold right now — revalidated, never assumed. */
    from: string;
    to: string;
    what: string;
    warning?: IMessageRef;
  }): Promise<{ ok: boolean; occurrence: number }> {
    const { file, attribute, anchor, from, to, what } = write;
    const el = write.el?.isConnected ? write.el : null;
    const failed = { ok: false, occurrence: -1 };

    // A preview in flight would put the OLD attribute back on top of the real change.
    this.previewAnimation(null);

    if (el) {
      // Nothing left means no attribute at all, in the DOM as in the source (see classAttrSpan).
      setChannel(el, attribute, to || null);
      if (this.hasEntrance(to)) this.replayEntrance(el);
      this.drawSelection();
    }

    const source = file.model.model.getValue();
    const match = this.locateLiteral(file, from, anchor, attribute);
    if (!match) {
      if (el) {
        setChannel(el, attribute, from || null);
        this.flashError(el);
      }
      this.setStatus(t('status.stale'));
      return failed;
    }

    // An insertion carries the attribute's own syntax; a replacement is just the literal; and an
    // empty result takes the whole attribute out instead of leaving `class=""` behind (spliceChannel).
    const { source: newSource, literalOffset } = spliceChannel(source, match, attribute, to);
    await this.commitSource(file, newSource, what, write.warning);

    // Where the new literal ended up, so the reverse step can find it by counting as well.
    // Only `class` is ever found by counting; a `data-class` is found by position alone.
    const occurrence = to && attribute === 'class'
      ? findClassAttrs(newSource, to).findIndex((attr) => attr.startOffset === literalOffset)
      : -1;
    return { ok: true, occurrence };
  }

  /**
   * The tail every source write shares: the model, the local copy, the compile, the live update.
   *
   * One place because the ORDER matters and is not obvious — the model first (it is the source of
   * truth everything else reads), the local copy ahead of libModel's own debounced listener, and only
   * then the compile that feeds the service worker and the live update. A second copy of this
   * sequence would drift, and drift here means the file and the screen disagree, which is the one
   * state this editor exists to prevent.
   */
  private async commitSource(
    file: IStudioEditTarget,
    newSource: string,
    what: string,
    warning?: IMessageRef,
  ): Promise<void> {
    const model = file.model.model;
    const page = versionedPage(file);
    void ensurePageVersion(page, model.getValue());
    model.pushEditOperations(
      [],
      [{ range: model.getFullModelRange(), text: newSource }],
      () => null,
    );

    // Straight to the local store, ahead of libModel's own debounced listener (see persistLocalEdit).
    await persistLocalEdit(file, newSource);
    notePageEdit(page, 'me', what);

    const where = file === this.target
      ? t('status.onThisPage')
      : t('status.onFile', { file: file.shortName, folder: file.folder });
    const note = warning ? ` — ${tr(warning)}` : '';
    this.setStatus(`${what} ${where} — ${t('status.applying')}`, true);

    const live = await compileAndApplyLiveUpdate({
      edited: file,
      page: this.target ?? file,
      pageTag: this.pageTag() ?? '',
    });

    // STOPS AT THE LOCAL STORE, on purpose: the model and the local copy, never the project's files.
    // Reaching those is the SAVE's job (see saveTarget, which the editor does not call).
    this.setStatus(`${what} ${where} — ${live.message}${note} ${t('status.localOnly')}`);
    this.publishEdited(file);
  }

  // --- Annotating the page (AI tab) ---

  /**
   * Creates the annotation and takes the AI tab's commands. Every element it marks is described exactly as the
   * selection describes one for agentEditPage (tag, organism, path in the organism, anchor path, class), so a mark
   * and a selected element are the same thing to the agent.
   */
  private armAnnotate(): void {
    const host = this.host;
    if (!host || this.annotate) return;
    let tree: { source: string; tree: ITemplateTree } | null = null;
    const templateTree = (): ITemplateTree | null => {
      const source = this.target?.model.model.getValue() ?? '';
      if (!source) return null;
      if (tree?.source !== source) tree = { source, tree: scanTemplateTree(source) };
      return tree.tree;
    };
    this.annotate = new StudioAnnotate({
      host,
      controlClass: CONTROL_CLASS,
      candidates: () => {
        const page = this.host ? findPageElement(this.host) : null;
        if (!this.host) return [];
        return Array.from(this.host.querySelectorAll<HTMLElement>('*')).filter((el) => el !== page
          && !this.isControl(el) && el !== this.editSpan && !this.isSlotSource(el)
          && el.getClientRects().length > 0 && this.resolveSelectableElement(el) === el);
      },
      describe: (el) => {
        const path = this.domPathOf(el);
        const templ = path.length ? templateTree() : null;
        const resolved = templ ? resolveStructuralAnchor(templ, path) : null;
        const element: IAnnotElement = {
          tag: el.tagName.toLowerCase(),
          organism: organismOf(el),
          organismPath: pathWithinOrganism(el),
          anchorPath: path.length ? [...path] : null,
          literal: el.getAttribute('class') ?? '',
          label: this.annotLabel(el),
        };
        return { ...element, repeated: Boolean(resolved?.ok && resolved.renders > 1) };
      },
      parentOf: (el) => {
        const levels = this.selectionLevels(el);
        const parent = levels.length >= 2 ? levels[levels.length - 2] : null;
        const page = this.host ? findPageElement(this.host) : null;
        return parent && parent !== page ? parent : null;
      },
      pageKey: () => this.pageTag() ?? '',
      page: () => (this.host ? findPageElement(this.host) as HTMLElement | null : null),
      pageFile: () => (this.target ? { project: this.target.project, folder: this.target.folder, shortName: this.target.shortName } : null),
    });
    setAnnotHandler((command) => this.annotate?.command(command));
  }

  /** What the AI tab shows for a marked element: organism id, molecule or tag, with a bit of its text. */
  private annotLabel(el: HTMLElement): string {
    const organism = el.getAttribute('data-organism-id');
    if (organism) return organism;
    const tag = el.tagName.toLowerCase();
    const name = tag.includes('--') ? moleculeShortName(tag) : tag;
    const text = cutText(el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '', 32);
    return text ? `${name} “${text}”` : name;
  }

  // --- The layout lines (advanced mode) ---

  /**
   * The advanced mode's preferences changed (or the editor just armed): the lines follow. The layer
   * exists only while some line is ACTIVE — the gate open and a chip on — so a person who never turned
   * the advanced mode on gets no layer, no stylesheet and no listener.
   */
  private applyAdvancedPrefs(prefs: IAdvancedPrefs): void {
    const host = this.host;
    if (this.mode === 'off' || !host || !activeLines(prefs).length) {
      this.layoutLines?.destroy();
      this.layoutLines = null;
      return;
    }
    if (!this.layoutLines) {
      this.layoutLines = new LayoutLines({
        host,
        page: () => (this.host ? findPageElement(this.host) as HTMLElement | null : null),
        isControl: (el) => el.closest(`.${CONTROL_CLASS}`) !== null || el === this.editSpan,
        controlClass: CONTROL_CLASS,
      });
      this.layoutLines.setVisible(!this.overlayHidden);
    }
    this.layoutLines.setPrefs(prefs);
  }

  // --- The page tree (pageTreePanel, the Structure section of the Visual tab) ---
  //
  // The tree is built from the SAME ownership question the pointer asks (pageTreeCore), and every
  // selection it makes goes through `selectElement` — the one path. What it adds is a way in that the
  // pointer does not have: elements too small, covered or hidden to click, and a drop next to any
  // sibling instead of only the neighbour.

  /** A tree panel arrived or left (see pageTreeDock). */
  private setTreePanel(panel: IPageTreeSink | null): void {
    if (panel === this.treePanelEl) return;
    if (this.treePanelEl) {
      this.wireTreePanel(this.treePanelEl, false);
      this.treePanelEl.tree = null;
      this.treePanelEl.selectedId = null;
    }
    this.treePanelEl = panel;
    if (panel) this.wireTreePanel(panel, true);
    this.syncTreeWatch();
  }

  private wireTreePanel(panel: HTMLElement, on: boolean): void {
    const method = (on ? panel.addEventListener : panel.removeEventListener).bind(panel) as
      (type: string, listener: EventListener) => void;
    method(TREE_SELECT, this.onTreeSelect as EventListener);
    method(TREE_HOVER, this.onTreeHover as EventListener);
    method(TREE_MOVE, this.onTreeMove as EventListener);
  }

  /**
   * Watches the page only while it is worth it: armed AND a tree on screen. Nothing else pays for
   * the observer or the rebuilds.
   */
  private syncTreeWatch(): void {
    const want = this.mode !== 'off' && this.treePanelEl !== null && this.host !== null;
    if (want && !this.treeObserver && this.host) {
      // The structure changes on a remount, a data load, a scene switch (style/hidden) and a write.
      this.treeObserver = new MutationObserver(() => this.scheduleTree());
      this.treeObserver.observe(this.host, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'hidden', 'style', 'data-organism-id'],
      });
    }
    if (!want) {
      this.treeObserver?.disconnect();
      this.treeObserver = null;
      if (this.treeTimer !== null) {
        clearTimeout(this.treeTimer);
        this.treeTimer = null;
      }
      this.tree = null;
      this.treeHandles = [];
      if (this.treePanelEl) {
        this.treePanelEl.tree = null;
        this.treePanelEl.selectedId = null;
      }
      return;
    }
    this.scheduleTree();
  }

  private scheduleTree(): void {
    if (!this.treePanelEl || this.mode === 'off') return;
    if (this.treeTimer !== null) clearTimeout(this.treeTimer);
    this.treeTimer = window.setTimeout(() => {
      this.treeTimer = null;
      this.publishTree();
    }, TREE_DEBOUNCE_MS);
  }

  /** Rebuilds the tree of the page on screen and hands it to the panel, as data. */
  private publishTree(): void {
    const panel = this.treePanelEl;
    if (!panel) return;
    const host = this.host;
    const page = host ? findPageElement(host) : null;
    if (!host || !page || this.mode === 'off') {
      this.tree = null;
      this.treeHandles = [];
      panel.tree = null;
      panel.selectedId = null;
      return;
    }
    // Our own chrome and a text edit in flight are in the DOM and in no source.
    const nodes = Array.from(host.querySelectorAll<HTMLElement>('*'))
      .filter((el) => !el.closest(`.${CONTROL_CLASS}`) && el !== this.editSpan);
    const { tree, handles } = buildPageTree<HTMLElement>(page as HTMLElement, nodes, this.treeAccess(host));
    this.tree = tree;
    this.treeHandles = handles;
    panel.tree = tree;
    this.syncTreeSelection();
  }

  /** The DOM side of pageTreeCore — the same ownership accessors as the pointer (`ownerTree`). */
  private treeAccess(host: HTMLElement): IPageTreeAccess<HTMLElement> {
    const owner = this.ownerTree();
    return {
      chain: (el) => ownerChain(el, host, owner),
      tag: (el) => el.tagName.toLowerCase(),
      slotName: (el) => this.slotNameOf(el),
      isMolecule: (el) => owner.component(el) !== null,
      attr: (el, name) => el.getAttribute(name),
      attributeNames: (el) => el.getAttributeNames(),
      ownText: (el) => Array.from(el.childNodes)
        .filter((child) => child.nodeType === Node.TEXT_NODE)
        .map((child) => child.textContent ?? '')
        .join(' '),
      // No box, and not because it is inside a slot's own hidden source (that is the molecule design).
      hidden: (el) => el.getClientRects().length === 0 && !this.insideSlotSource(el),
    };
  }

  /** The slot name as the molecule declares it (`Label`), or null when `el` is not a slot element. */
  private slotNameOf(el: HTMLElement): string | null {
    if (!this.isSlotSource(el)) return null;
    for (let node = el.parentElement; node && node !== this.host; node = node.parentElement) {
      const names = (node as unknown as { slotTags?: string[] }).slotTags;
      if (Array.isArray(names) && names.length) {
        return names.find((tag) => String(tag).toUpperCase() === el.tagName) ?? el.tagName.toLowerCase();
      }
    }
    return el.tagName.toLowerCase();
  }

  private insideSlotSource(el: HTMLElement): boolean {
    for (let node = el.parentElement; node && node !== this.host; node = node.parentElement) {
      if (this.isSlotSource(node)) return true;
    }
    return false;
  }

  /** The tree id of an element: the item and not its group, when it is one (items come after). */
  private treeIdOf(el: HTMLElement | null): number | null {
    if (!el || !this.tree) return null;
    const id = this.treeHandles.lastIndexOf(el);
    return id >= 0 ? id : null;
  }

  /** Tells the panel which node is selected: the slot picked in the tree, or the element itself. */
  private syncTreeSelection(): void {
    const panel = this.treePanelEl;
    if (!panel) return;
    const slot = this.treeSlot && this.treeSlot.owner === this.selectedEl ? this.treeSlot.el : null;
    panel.selectedId = this.treeIdOf(slot ?? this.selectedEl);
  }

  /** The molecule a slot node belongs to: the nearest molecule above it in the tree. */
  private treeMoleculeOf(id: number): HTMLElement | null {
    const tree = this.tree;
    if (!tree) return null;
    for (let at = tree.parentOf[id]; at >= 0; at = tree.parentOf[at]) {
      if (findNode(tree, at)?.kind === 'molecule') return this.treeHandles[at] ?? null;
    }
    return null;
  }

  /** A click in the tree: the node it names becomes the selection, by the same path as a click. */
  private onTreeSelect = (e: CustomEvent<number>): void => {
    if (this.mode === 'off' || !this.tree) return;
    const id = e.detail;
    const el = this.treeHandles[id];
    if (!el) return;
    if (!el.isConnected) {
      this.setStatus(t('status.gone'));
      this.scheduleTree();
      return;
    }
    // A slot has no box to select: the molecule is selected, and the picker opens on the slot.
    if (findNode(this.tree, id)?.kind === 'slot') {
      const molecule = this.treeMoleculeOf(id);
      if (!molecule?.isConnected) return;
      this.nextTreeSlot = { el, owner: molecule };
      this.pendingSlotFocus = el;
      this.selectElement(molecule);
      return;
    }
    this.selectElement(el);
    // Picked by name, maybe far from the viewport: bring it into view (only if it has a box).
    if (el.getClientRects().length > 0) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  /** Hovering a node marks it on screen; a group marks the area of all its items. */
  private onTreeHover = (e: CustomEvent<number | null>): void => {
    if (this.mode === 'off') return;
    const id = e.detail;
    const node = id === null || !this.tree ? null : findNode(this.tree, id);
    let els: (HTMLElement | null)[] = [];
    if (node && id !== null) {
      if (node.repeated) els = node.children.map((item) => this.treeHandles[item.id] ?? null);
      else if (node.kind === 'slot') els = [this.treeMoleculeOf(id)];
      else els = [this.treeHandles[id] ?? null];
    }
    const boxes = els
      .filter((el): el is HTMLElement => Boolean(el?.isConnected))
      .map((el) => el.getBoundingClientRect())
      .filter((box) => box.width > 0 || box.height > 0);
    // The pointer's own hover must redraw on its next move, whatever this drew.
    this.lastHoveredEl = null;
    if (!boxes.length) {
      this.drawSelection();
      return;
    }
    const top = Math.min(...boxes.map((box) => box.top));
    const left = Math.min(...boxes.map((box) => box.left));
    const bottom = Math.max(...boxes.map((box) => box.bottom));
    const right = Math.max(...boxes.map((box) => box.right));
    this.drawHoverRect({ top, left, width: right - left, height: bottom - top });
  };

  private onTreeMove = (e: CustomEvent<ITreeMoveDetail>): void => {
    void this.moveInTree(e.detail);
  };

  /**
   * A drop in the tree: the element goes before or after another sibling, at any distance.
   *
   * One write and one undo step, through `writeMove` like the arrows. The tree's own rule
   * (`treeDropRefusal`) answers first, while dragging; the source planner has the last word.
   */
  public async moveInTree(detail: ITreeMoveDetail): Promise<void> {
    if (this.mode === 'off' || !this.tree) return;
    const tree = this.tree;
    const refusal = treeDropRefusal(tree, detail.moved, detail.target);
    if (refusal) {
      this.setStatus(t(`tree.drop.${refusal}`));
      return;
    }
    const el = this.treeHandles[detail.moved];
    const pivot = this.treeHandles[detail.target];
    if (!el?.isConnected || !pivot?.isConnected) {
      this.setStatus(t('status.gone'));
      this.scheduleTree();
      return;
    }

    // How many places, among the tree siblings. Zero is a drop where it already is.
    const siblings = findNode(tree, tree.parentOf[detail.moved])?.children.map((kid) => kid.id) ?? [];
    const from = siblings.indexOf(detail.moved);
    let to = siblings.indexOf(detail.target) + (detail.side === 'after' ? 1 : 0);
    if (to > from) to -= 1;
    const count = Math.abs(to - from);
    if (!count) {
      this.setStatus(t('tree.drop.self'));
      return;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }

    const resolved = this.resolveMoveTo(el, pivot, detail.side);
    if (!resolved.ok) {
      this.setStatus(tr(resolved.reason));
      return;
    }

    this.applying = true;
    try {
      await this.writeMove({
        file: resolved.file,
        plan: resolved.plan,
        el,
        what: t('status.treeMoved', { tag: el.tagName.toLowerCase(), count }),
        warning: resolved.renders > 1 ? repeatedRenderWarning(resolved.renders) : undefined,
        record: true,
        place: { pivot, side: detail.side },
      });
    } finally {
      this.applying = false;
    }
    this.selectElement(el);
  }

  // --- Moving an element among its siblings ---

  /**
   * Where the selected element could go, and why it could not.
   *
   * Answered BEFORE the gesture, for both directions, so a button that is enabled is a button that
   * writes — the same discipline the chips follow. It resolves the real anchors and runs the real
   * planner, because a cheaper "looks movable" answer is how a disabled state starts lying.
   */
  private moveOptions(el: HTMLElement | null): { up?: IMessageRef; down?: IMessageRef; ready: Set<'up' | 'down'> } {
    const ready = new Set<'up' | 'down'>();
    if (!el) return { up: MOVE_NO_TARGET, down: MOVE_NO_TARGET, ready };

    const answer: { up?: IMessageRef; down?: IMessageRef; ready: Set<'up' | 'down'> } = { ready };
    for (const direction of ['up', 'down'] as const) {
      const resolved = this.resolveMove(el, direction);
      if (resolved.ok) ready.add(direction);
      else answer[direction] = resolved.reason;
    }
    return answer;
  }

  /**
   * The move, fully resolved: which file, which two nodes of its tree, and the splice.
   *
   * The DOM sibling is what makes this honest. Two source nodes sharing one `${...}` are ambiguous on
   * paper — the two cells of a row, or the two arms of a ternary — and the user pointing at an
   * element that HAS a neighbour on screen is the proof that they coexist.
   */
  private resolveMove(el: HTMLElement, direction: 'up' | 'down'): (
    { ok: true; file: IStudioEditTarget; plan: IMovePlan; renders: number }
    | { ok: false; reason: IMessageRef }
  ) {
    const neighbour = this.domSibling(el, direction);
    if (!neighbour) return { ok: false, reason: MOVE_NO_TARGET };
    return this.resolveMoveTo(el, neighbour, direction === 'up' ? 'before' : 'after');
  }

  /**
   * The move next to ANY sibling, at any distance — the arrows ask for the neighbour, the page tree
   * for whichever sibling the drop named. The same planner answers both, so the tree cannot write a
   * move the source rule would refuse.
   */
  private resolveMoveTo(el: HTMLElement, sibling: HTMLElement, side: 'before' | 'after'): (
    { ok: true; file: IStudioEditTarget; plan: IMovePlan; renders: number }
    | { ok: false; reason: IMessageRef }
  ) {
    const movedPath = this.domPathOf(el);
    const targetPath = this.domPathOf(sibling);
    if (!movedPath.length || !targetPath.length) return { ok: false, reason: NOT_LOCATED };

    for (const candidate of this.candidates ?? (this.target ? [this.target] : [])) {
      const source = candidate.model.model.getValue();
      const tree = scanTemplateTree(source);
      const moved = resolveStructuralAnchor(tree, movedPath);
      const target = resolveStructuralAnchor(tree, targetPath);
      if (!moved.ok || !target.ok) continue;

      const plan = planMove(
        source, tree,
        tree.elements.indexOf(moved.element),
        tree.elements.indexOf(target.element),
        side,
      );
      if (!plan.ok) return { ok: false, reason: plan.reason };
      return { ok: true, file: candidate, plan, renders: Math.max(moved.renders, target.renders) };
    }
    return { ok: false, reason: NOT_LOCATED };
  }

  /**
   * The element next to this one ON SCREEN, our own chrome skipped.
   *
   * The overlay, the panel and the span of a text edit in flight are siblings of the app's markup in
   * the DOM but not in the source; treating one as a destination would resolve nothing and report the
   * wrong reason.
   */
  private domSibling(el: HTMLElement, direction: 'up' | 'down'): HTMLElement | null {
    let node = direction === 'up' ? el.previousElementSibling : el.nextElementSibling;
    while (node) {
      const candidate = node as HTMLElement;
      const ours = candidate.classList.contains(CONTROL_CLASS) || candidate === this.editSpan;
      if (!ours) return candidate;
      node = direction === 'up' ? candidate.previousElementSibling : candidate.nextElementSibling;
    }
    return null;
  }

  /** Moves the selection one place up or down among its siblings. */
  public async moveSelected(direction: 'up' | 'down'): Promise<void> {
    if (this.mode === 'off') return;
    const el = this.selectedEl;
    if (!el?.isConnected) {
      this.setStatus(t('status.gone'));
      return;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }

    const resolved = this.resolveMove(el, direction);
    if (!resolved.ok) {
      this.setStatus(tr(resolved.reason));
      return;
    }

    this.applying = true;
    try {
      const what = t(direction === 'up' ? 'status.movedUp' : 'status.movedDown', { tag: el.tagName.toLowerCase() });
      await this.writeMove({
        file: resolved.file,
        plan: resolved.plan,
        el,
        what,
        warning: resolved.renders > 1 ? repeatedRenderWarning(resolved.renders) : undefined,
        record: true,
      });
    } finally {
      this.applying = false;
    }

    await this.showClassPanel(el);
  }

  /**
   * The ONE place a move is written — for a button, for a drag, and for an undo.
   *
   * The DOM is moved too, and that is what makes the gesture feel direct. It is honest for static
   * siblings, which Lit cloned once and never revisits; next to a `${...}` the node crosses a
   * ChildPart boundary and the next re-render can put it back, so the status says the SOURCE already
   * changed and the screen may lag until a reload. What it must never do is the opposite: claim a
   * write that did not land.
   */
  private async writeMove(write: {
    file: IStudioEditTarget;
    plan: IMovePlan;
    el: HTMLElement | null;
    what: string;
    warning?: IMessageRef;
    record: boolean;
    /** Where the element lands on screen; absent = one neighbour over, the way the slice went. */
    place?: IDomPlace | null;
  }): Promise<boolean> {
    const { file, plan, what } = write;
    const source = file.model.model.getValue();
    const result = applyMove(source, plan);
    if (!result.ok) {
      this.setStatus(tr(result.reason));
      return false;
    }

    const el = write.el?.isConnected ? write.el : null;
    // Where it was, captured before it moves: the undo puts it back next to this.
    const back = el ? this.domPlaceOf(el) : null;
    let forth: IDomPlace | null = null;
    if (el) {
      // The screen follows the source. The pivot comes from the gesture (a sibling named in the tree,
      // or the one an undo recorded) or from `domSibling` — never from `previousElementSibling`, so
      // the overlay and the panel, which are siblings in the DOM and in no source, are never used.
      const parent = el.parentElement;
      const named = write.place;
      forth = named && named.pivot.isConnected && named.pivot !== el && named.pivot.parentElement === parent
        ? named
        : this.neighbourPlace(el, plan);
      if (parent && forth) parent.insertBefore(el, forth.side === 'before' ? forth.pivot : forth.pivot.nextSibling);
    }

    await this.commitSource(file, result.source, what, write.warning);
    if (el) this.drawSelection();
    else this.setStatus(`${this.statusText} — ${t('status.offscreen')}`);

    if (write.record && write.el) {
      this.history.push({
        kind: 'move',
        file,
        slice: source.slice(plan.slice.start, plan.slice.end),
        from: plan.slice.start,
        to: result.moved,
        what,
        el: new WeakRef(write.el),
        back: back ? { pivot: new WeakRef(back.pivot), side: back.side } : undefined,
        forth: forth ? { pivot: new WeakRef(forth.pivot), side: forth.side } : undefined,
      });
    }
    return true;
  }

  /** One neighbour over, in the direction the slice went — the arrows' move, and the fallback. */
  private neighbourPlace(el: HTMLElement, plan: IMovePlan): IDomPlace | null {
    const before = plan.insertAt <= plan.slice.start;
    const pivot = this.domSibling(el, before ? 'up' : 'down');
    return pivot ? { pivot, side: before ? 'before' : 'after' } : null;
  }

  /** Where an element sits now, as "after the one above it" (or "before the one below"). */
  private domPlaceOf(el: HTMLElement): IDomPlace | null {
    const above = this.domSibling(el, 'up');
    if (above) return { pivot: above, side: 'after' };
    const below = this.domSibling(el, 'down');
    return below ? { pivot: below, side: 'before' } : null;
  }

  // --- Reordering a molecule's slots, with the slots paired to them ---

  /**
   * Which ways each slot of the selection can move, by position in `state.slots`.
   *
   * Only slots the group declared in its `slotOrder`, and answered by the real planner before the
   * gesture — the element move's discipline: an arrow that shows is an arrow that writes.
   */
  private slotMoveOptions(state: IClassPanelState): ('up' | 'down')[][] {
    const trees = new Map<IStudioEditTarget, ITemplateTree>();
    return state.slots.map((slot) => {
      if (!slot.order) return [];
      return (['up', 'down'] as const).filter((direction) => this.resolveSlotMove(slot, direction, trees).ok);
    });
  }

  /** The slot move, fully resolved: which file, and every splice it needs (the slot's and its pairs'). */
  private resolveSlotMove(
    slot: ISlotSide,
    direction: 'up' | 'down',
    trees: Map<IStudioEditTarget, ITemplateTree> = new Map(),
  ): (
    { ok: true; file: IStudioEditTarget; plans: IMovePlan[]; paired: number }
    | { ok: false; reason: IMessageRef }
  ) {
    if (!slot.order) return { ok: false, reason: MOVE_NO_TARGET };
    const path = this.domPathOf(slot.el);
    if (!path.length) return { ok: false, reason: NOT_LOCATED };

    for (const candidate of this.candidates ?? (this.target ? [this.target] : [])) {
      const source = candidate.model.model.getValue();
      let tree = trees.get(candidate);
      if (!tree) {
        tree = scanTemplateTree(source);
        trees.set(candidate, tree);
      }
      const resolved = resolveStructuralAnchor(tree, path);
      if (!resolved.ok) continue;
      // A slot inside a `.map()` or a condition is refused by the planner, on the source.
      const plan = planSlotMove(source, tree, tree.elements.indexOf(resolved.element), direction, slot.order);
      if (!plan.ok) return { ok: false, reason: plan.reason };
      return { ok: true, file: candidate, plans: plan.moves, paired: plan.paired };
    }
    return { ok: false, reason: NOT_LOCATED };
  }

  /** Moves one slot of the selected molecule one place, with its pairs — from the panel's slot tree. */
  public async moveSlot(index: number, direction: 'up' | 'down'): Promise<void> {
    if (this.mode === 'off') return;
    const state = this.classPanel;
    const slot = state?.slots[index];
    if (!state || !slot?.el.isConnected || !slot.order) {
      this.setStatus(t('status.gone'));
      return;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }

    const resolved = this.resolveSlotMove(slot, direction);
    if (!resolved.ok) {
      this.setStatus(tr(resolved.reason));
      return;
    }

    this.applying = true;
    try {
      const label = slot.hint ? `${slot.name} · ${slot.hint}` : slot.name;
      const what = resolved.paired
        ? t('status.slotMovedPaired', { slot: label, count: resolved.paired })
        : t('status.slotMoved', { slot: label });
      await this.writeSlotMove({
        file: resolved.file,
        plans: resolved.plans,
        el: slot.el,
        direction,
        order: slot.order,
        what,
        record: true,
      });
    } finally {
      this.applying = false;
    }

    await this.showClassPanel(state.el);
  }

  /**
   * The ONE place a slot move is written — for the arrows and for the undo.
   *
   * The screen follows the source: the slot and each paired slot are moved in the DOM the way their
   * slices went, and the molecule redraws on its own (it observes its slots). Every rendered row is
   * mirrored, not only the first — a `TableRow` inside a `.map()` is one slice in the source and many
   * rows on screen.
   */
  private async writeSlotMove(write: {
    file: IStudioEditTarget;
    plans: IMovePlan[];
    el: HTMLElement | null;
    direction: 'up' | 'down';
    order: IMoleculeSlotOrder;
    what: string;
    record: boolean;
  }): Promise<boolean> {
    const { file, what } = write;
    const result = applyMoves(file.model.model.getValue(), write.plans);
    if (!result.ok) {
      this.setStatus(tr(result.reason));
      return false;
    }

    const el = write.el?.isConnected ? write.el : null;
    if (el) this.mirrorSlotMove(el, write.direction, write.order);

    await this.commitSource(file, result.source, what);
    if (el) this.drawSelection();
    else this.setStatus(`${this.statusText} — ${t('status.offscreen')}`);

    if (write.record && write.el) {
      this.history.push({
        kind: 'slotMove',
        file,
        parts: result.parts,
        direction: write.direction,
        order: write.order,
        what,
        el: new WeakRef(write.el),
      });
    }
    return true;
  }

  /** The same move on screen: the slot among its same-name siblings, and each pair in every holder. */
  private mirrorSlotMove(el: HTMLElement, direction: 'up' | 'down', order: IMoleculeSlotOrder): void {
    const parent = el.parentElement;
    if (!parent) return;
    const swap = (list: Element[], from: number): void => {
      const to = from + (direction === 'up' ? -1 : 1);
      const node = list[from];
      const other = list[to];
      if (!node || !other || !node.parentElement) return;
      node.parentElement.insertBefore(node, direction === 'up' ? other : other.nextSibling);
    };

    const siblings = Array.from(parent.children).filter((child) => child.tagName === el.tagName);
    const from = siblings.indexOf(el);
    if (from < 0) return;
    swap(siblings, from);

    let molecule: HTMLElement | null = parent;
    while (molecule && !slotTagsOf(molecule)) molecule = molecule.parentElement;
    if (!molecule) return;
    const owner = molecule;
    for (const pair of order.pairs ?? []) {
      // No `within`: the paired slots are the moved slot's own siblings.
      const holders = !pair.within ? [parent] : Array.from(owner.getElementsByTagName(pair.within))
        // Not a nested molecule's own rows: the nearest molecule above the holder has to be this one.
        .filter((holder) => {
          let up = holder.parentElement;
          while (up && up !== owner && !slotTagsOf(up)) up = up.parentElement;
          return up === owner;
        });
      for (const holder of holders) {
        const cells = Array.from(holder.children).filter((child) => child.tagName === pair.slot.toUpperCase());
        if (cells.length === siblings.length) swap(cells, from);
      }
    }
  }

  // --- Duplicating and removing ---

  /**
   * The selection's slice, fully resolved: which file, and which node of its tree.
   *
   * The move's sibling rule does not apply here — duplicating and removing need no neighbour — so
   * this is the move's resolution minus half of it, and it reaches more elements for that reason
   * (measured: 94,5% against 80,1%).
   */
  private resolveSlice(el: HTMLElement): (
    { ok: true; file: IStudioEditTarget; tree: ITemplateTree; index: number; renders: number }
    | { ok: false; reason: IMessageRef }
  ) {
    const path = this.domPathOf(el);
    if (!path.length) return { ok: false, reason: NOT_LOCATED };

    for (const candidate of this.candidates ?? (this.target ? [this.target] : [])) {
      const tree = scanTemplateTree(candidate.model.model.getValue());
      const resolved = resolveStructuralAnchor(tree, path);
      if (!resolved.ok) continue;
      return {
        ok: true,
        file: candidate,
        tree,
        index: tree.elements.indexOf(resolved.element),
        renders: resolved.renders,
      };
    }
    return { ok: false, reason: NOT_LOCATED };
  }

  /**
   * Whether the selection can be duplicated and removed, and what the user must know first.
   *
   * The real planners answer, like the move's: a button that is enabled is a button that writes. The
   * NOTES are the other half — how many copies a repeated node makes, and the id the copy carries —
   * and they have to be on screen BEFORE the click, because neither is visible afterwards.
   */
  private sliceOptions(el: HTMLElement | null): {
    duplicate?: IMessageRef;
    remove?: IMessageRef;
    notes: IMessageRef[];
    ready: Set<'duplicate' | 'remove'>;
  } {
    const ready = new Set<'duplicate' | 'remove'>();
    if (!el) return { duplicate: SLICE_NO_TARGET, remove: SLICE_NO_TARGET, notes: [], ready };

    const resolved = this.resolveSlice(el);
    if (!resolved.ok) return { duplicate: resolved.reason, remove: resolved.reason, notes: [], ready };

    const source = resolved.file.model.model.getValue();
    const duplicate = planDuplicate(source, resolved.tree, resolved.index);
    const remove = planRemove(source, resolved.tree, resolved.index);
    const answer: {
      duplicate?: IMessageRef;
      remove?: IMessageRef;
      notes: IMessageRef[];
      ready: Set<'duplicate' | 'remove'>;
    } = { notes: [], ready };

    if (duplicate.ok) ready.add('duplicate');
    else answer.duplicate = duplicate.reason;
    if (remove.ok) ready.add('remove');
    else answer.remove = remove.reason;

    if (duplicate.ok) {
      // One line of code drawing N elements makes N copies. It may be exactly what the user wants (a
      // column more), but it is a different decision from "one more card".
      if (resolved.renders > 1) answer.notes.push(repeatedRenderWarning(resolved.renders));
      const ids = duplicatedIds(source.slice(duplicate.slice.start, duplicate.slice.end));
      if (ids.length) answer.notes.push({ id: 'panel.duplicateIds', params: { ids: ids.join(', ') } });
    }
    return answer;
  }

  /** Duplicates the selection: an identical copy, right after it. */
  public async duplicateSelected(): Promise<void> {
    if (this.mode === 'off') return;
    const el = this.selectedEl;
    if (!el?.isConnected) {
      this.setStatus(t('status.gone'));
      return;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }
    await this.duplicateElement(el);
    await this.showClassPanel(el);
  }

  /** An identical copy of `el`, right after it, on screen and in the source; null when refused. */
  private async duplicateElement(el: HTMLElement): Promise<HTMLElement | null> {
    const resolved = this.resolveSlice(el);
    if (!resolved.ok) {
      this.setStatus(tr(resolved.reason));
      return null;
    }
    const source = resolved.file.model.model.getValue();
    const plan = planDuplicate(source, resolved.tree, resolved.index);
    if (!plan.ok) {
      this.setStatus(tr(plan.reason));
      return null;
    }

    const text = source.slice(plan.slice.start, plan.slice.end);
    const result = applyInsert(source, { ok: true, at: plan.insertAt, text });
    if (!result.ok) {
      this.setStatus(tr(result.reason));
      return null;
    }
    let copy: HTMLElement | null = null;

    this.applying = true;
    try {
      // The screen first, so the gesture feels direct: a clone next to the original. Same caveat as
      // the move — inside a `${...}` the next re-render owns that DOM again, and the source is what
      // is true either way.
      const parent = el.parentElement;
      copy = el.cloneNode(true) as HTMLElement;
      parent?.insertBefore(copy, el.nextSibling);

      const what = t('status.duplicated', { tag: el.tagName.toLowerCase() });
      await this.commitSource(
        resolved.file,
        result.source,
        what,
        resolved.renders > 1 ? repeatedRenderWarning(resolved.renders) : undefined,
      );

      if (parent) {
        this.history.push({
          kind: 'slice',
          op: 'insert',
          file: resolved.file,
          at: result.inserted.start,
          text,
          // The neighbourhood of the copy in the NEW source: what a redo revalidates on.
          before: result.source.slice(
            Math.max(0, result.inserted.start - CONTEXT_CHARS),
            result.inserted.start,
          ),
          after: result.source.slice(result.inserted.end, result.inserted.end + CONTEXT_CHARS),
          what,
          node: copy,
          parent: new WeakRef(parent),
          next: copy.nextSibling ? new WeakRef(copy.nextSibling) : null,
          el: new WeakRef(copy),
        });
      }
    } finally {
      this.applying = false;
    }
    return copy;
  }

  /**
   * Removes the selection: the whole slice, and nothing else.
   *
   * The most destructive gesture of the L3 — the undo lives in this session's memory only — so the
   * panel asks for a second click before it gets here, and the status says the change is local and
   * not saved yet.
   */
  public async removeSelected(): Promise<void> {
    if (this.mode === 'off') return;
    const el = this.selectedEl;
    if (!el?.isConnected) {
      this.setStatus(t('status.gone'));
      return;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }
    if (!(await this.removeElement(el))) return;

    // Nothing is selected any more: the element the panel was describing is gone from the screen.
    this.selectedEl = null;
    this.selectedPath = null;
    this.lastHoveredEl = null;
    this.hideClassPanel();
    this.clearOverlay();
    this.publishSelection(null);
  }

  /** Takes `el` out of the screen and of the source, as one undoable step; false when refused. */
  private async removeElement(el: HTMLElement): Promise<boolean> {
    const resolved = this.resolveSlice(el);
    if (!resolved.ok) {
      this.setStatus(tr(resolved.reason));
      return false;
    }
    const source = resolved.file.model.model.getValue();
    const plan = planRemove(source, resolved.tree, resolved.index);
    if (!plan.ok) {
      this.setStatus(tr(plan.reason));
      return false;
    }
    const result = applyRemove(source, plan);
    if (!result.ok) {
      this.setStatus(tr(result.reason));
      return false;
    }

    this.applying = true;
    try {
      // Captured BEFORE the node leaves: afterwards it has no parent and no next sibling, and those
      // two are the only way the undo can put it back where it was.
      const parent = el.parentElement;
      const next = el.nextSibling;
      el.remove();

      const what = t('status.removed', { tag: el.tagName.toLowerCase() });
      await this.commitSource(resolved.file, result.source, what);

      if (parent) {
        this.history.push({
          kind: 'slice',
          op: 'remove',
          file: resolved.file,
          at: plan.slice.start,
          text: result.removed,
          before: result.before,
          after: result.after,
          what,
          node: el,
          parent: new WeakRef(parent),
          next: next ? new WeakRef(next) : null,
          el: new WeakRef(el),
        });
      }
    } finally {
      this.applying = false;
    }
    return true;
  }

  // --- Adopting a molecule ---

  /**
   * Answers the Molecules tab: which group claims the selection, and what the conversion would write.
   *
   * Asynchronous and interruptible — the catalog can take a moment on its first read, and the user
   * can select something else while it does. The answer is dropped when it comes back for an element
   * that is no longer selected, which is the same rule `showClassPanel` follows.
   */
  private async loadAdopt(): Promise<void> {
    const el = this.selectedEl;
    if (!el?.isConnected) return;

    this.adopt = null;
    this.adoptReason = null;
    this.adoptPhase = 'loading';
    this.adoptPreviewEl = null;
    this.renderClassPanel();

    const resolved = await this.resolveAdopt(el);
    if (this.selectedEl !== el) return;
    this.adopt = resolved.ok ? resolved.state : null;
    this.adoptReason = resolved.ok ? null : resolved.reason;
    this.adoptPhase = 'done';
    this.renderClassPanel();
  }

  /**
   * The whole answer, resolved from the FILE and not from anything cached.
   *
   * It runs again right before the write for exactly that reason: between opening the tab and
   * pressing the button an agent (or the code editor) can rewrite the file, and every offset here
   * would then point somewhere else.
   */
  private async resolveAdopt(el: HTMLElement): Promise<AdoptResolution> {
    // The element not being findable in the source is NOT "no group claims it": the first is about
    // this screen's file, the second about the element, and the user acts on them differently.
    const resolved = this.resolveSlice(el);
    if (!resolved.ok) return { ok: false, reason: resolved.reason };

    const source = resolved.file.model.model.getValue();
    // One element, several readings of it: each group is asked at the depth it declares, and the
    // editor's own questions below (the index, the lift) are asked at 1, as they always were.
    const shapeAt = shapeCache(source, resolved.tree, resolved.index);
    const shape = shapeAt(1);
    if (!shape) return { ok: false, reason: NOT_LOCATED };

    const answer = await adoptOffer(shapeAt, await this.designSystemRules(resolved.file));
    if (!answer.ok) return { ok: false, reason: answer.reason };
    const offer = answer.offer;

    // The user's pick wins over the design system's, and survives a re-resolution — otherwise
    // choosing a molecule and pressing [Adotar] would write the DS's one.
    const option = offer.options.find((entry) => entry.tag === this.adoptChoice)
      ?? offer.options.find((entry) => entry.chosen)
      ?? offer.options[0];

    // What is REPLACED: the selection, or its wrapper when the group lifts (a label around an
    // input). Resolved through the tree, so the panel can point at the real element.
    const lifted = offer.candidate.lift > 0;
    const parent = resolved.tree.elements[shape.index]?.parent ?? -1;
    if (lifted && parent < 0) return { ok: false, reason: NOT_LOCATED };
    const index = lifted ? parent : shape.index;

    const target: IAdoptTarget = { tag: option.tag, importPath: option.importPath };
    // `convert` reads the same shape `candidate` answered on — a group that claimed an element by
    // what is three levels below it has to be able to write those three levels.
    const groupShape = shapeAt(offer.rules.depth ?? 1) ?? shape;
    const markup = offer.rules.convert(groupShape, offer.candidate, target);

    return {
      ok: true,
      state: {
        el,
        file: resolved.file,
        index,
        lifted,
        replacedTag: resolved.tree.elements[index]?.tag ?? shape.tag,
        offer,
        option,
        markup: markup.ok ? markup.markup : undefined,
        imports: markup.ok ? markup.imports : [],
        refusal: markup.ok ? undefined : markup.reason,
      },
    };
  }

  /**
   * The design system this page renders under — the same cascade the generator resolves.
   *
   * It is what picks the molecule INSIDE the group (`matchVariant`), so reading it from the same
   * place is what keeps the studio and the generator from disagreeing. The page's folder carries the
   * identity, so nothing is asked of the aura state here: that one answers "what the Studio is
   * pointing at", and this asks "what is on screen".
   *
   * With no answer at all the axes stay empty: molecules that declare none still match (they are
   * wildcards), the rest simply do not, and the list is offered anyway for the user to pick from.
   */
  private async designSystemRules(file: IStudioEditTarget): Promise<ResolvedLayoutRules> {
    const identity = describePageFolder(file.folder);
    try {
      const effective = await resolveRulesForPage(
        file.project,
        identity.module,
        file.shortName,
        identity.layout ?? 1,
      );
      return effective.rules;
    } catch (error) {
      console.warn('[studioAdopt] could not read the design system of', file.folder, error);
      return {} as ResolvedLayoutRules;
    }
  }

  /**
   * Mounts the molecule FOR REAL, next to nothing but itself.
   *
   * Every other preview of this editor is a class swapped on a live element; this one cannot be: the
   * tag does not exist in the page's compiled class, and the hot swap is off. What it can do is
   * import the module — which is what DEFINES the custom element — and build the element with the
   * content the page would hand it. That is also the proof risk 2 asks for: a tag that is wrong does
   * not render here, before anything is written, instead of failing silently in the file.
   */
  private async previewAdopt(): Promise<void> {
    const state = this.adopt;
    if (!state?.markup) return;

    try {
      await import(state.option.importPath);
    } catch (error) {
      this.setStatus(t('panel.adoptPreviewFailed', { error: String(error) }));
      return;
    }

    const node = document.createElement(state.option.tag);
    // Only the LITERAL attributes: a binding is an expression of the page's class and there is
    // nothing to evaluate it with here. They are the ones that decide the look anyway
    // (data-variant, data-class, inputType, rows).
    for (const attribute of readAttributes(state.markup, 0)) {
      if (attribute.value.kind === 'literal') node.setAttribute(attribute.name, attribute.value.value);
    }

    // The slots are BUILT, not written as markup: the nodes are cloned from the screen and appended,
    // so nothing is serialized and re-parsed on the way in (and the panel stays the only place in
    // this class that produces markup at all).
    for (const holder of this.previewSlots(state)) node.appendChild(holder);

    this.adoptPreviewEl = node;
    this.renderClassPanel();
  }

  /**
   * The slot holders the preview mounts, filled from the SCREEN.
   *
   * The group says where each slot's content comes from and this fills it, so a list is previewed
   * with its rows and this class still does not know what an option is. Without a declaration it is
   * the old behaviour, unchanged: the first slot the markup names, with everything that disappears
   * inside it.
   */
  private previewSlots(state: IAdoptState): HTMLElement[] {
    const declared = state.offer.candidate.previewSlots;
    // No declaration means the group's content is ONE slot — the first one the markup names, filled
    // with what disappears. That is the whole of a button's label and of a text field's, and it is
    // the shape the first two groups were written against.
    if (!declared?.length) {
      const slot = /<([A-Z][\w-]*)>/u.exec(state.markup ?? '')?.[1];
      if (!slot) return [];
      const holder = document.createElement(slot);
      for (const child of this.replacedNodes(state)) holder.appendChild(child);
      return [holder];
    }

    const holders: HTMLElement[] = [];
    for (const spec of declared) {
      if (spec.from === 'replaced') {
        const holder = document.createElement(spec.slot);
        for (const child of this.replacedNodes(state)) holder.appendChild(child);
        if (holder.childNodes.length) holders.push(holder);
        continue;
      }
      // One holder per live child of the CONTROL, carrying its attributes: an `<option value="open">`
      // becomes an `<Item value="open">` without this class knowing what an option is. The text is
      // the child's own, which is the point — the source has a binding where the words are.
      for (const child of Array.from(state.el.children)) {
        if (child.classList.contains(CONTROL_CLASS)) continue;
        const holder = document.createElement(spec.slot);
        for (const attribute of Array.from(child.attributes)) holder.setAttribute(attribute.name, attribute.value);
        for (const node of Array.from(child.cloneNode(true).childNodes)) holder.appendChild(node);
        holders.push(holder);
      }
    }
    return holders;
  }

  /**
   * What the replaced element SHOWS — the content that goes into the molecule's slot.
   *
   * Taken from the screen and not from the source, because the source has a binding where the words
   * are and the preview has to show words. They are CLONES: the page's own nodes stay where they
   * are, so a preview that is never confirmed changes nothing. Our own chrome comes out of the
   * clone, and so does the control itself when the unit is the wrapper — what is left is the label.
   */
  private replacedNodes(state: IAdoptState): Node[] {
    const replaced = state.lifted ? state.el.parentElement : state.el;
    if (!replaced) return [];
    const clone = replaced.cloneNode(true) as HTMLElement;
    for (const node of clone.querySelectorAll(`.se-edit-span, .${CONTROL_CLASS}`)) node.remove();
    if (state.lifted) for (const node of clone.querySelectorAll('input, textarea, select, button')) node.remove();
    return Array.from(clone.childNodes);
  }

  /**
   * Writes the adoption: the molecule in place of the control, and its import, in ONE write.
   *
   * Everything is resolved again here — the tree, the shape, the markup — because the panel's answer
   * was computed when the tab opened and the file may have changed since. The offsets that reach
   * `composeAdopt` are always from the source it is about to rewrite.
   */
  public async adoptSelected(): Promise<void> {
    if (this.mode === 'off') return;
    const el = this.selectedEl;
    if (!el?.isConnected) {
      this.setStatus(t('status.gone'));
      return;
    }
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }

    const resolution = await this.resolveAdopt(el);
    if (!resolution.ok) {
      this.setStatus(tr(resolution.reason));
      return;
    }
    const state = resolution.state;
    if (!state.markup) {
      this.setStatus(tr(state.refusal ?? ADOPT_NO_TARGET));
      return;
    }

    const source = state.file.model.model.getValue();
    const plan = planAdopt(source, scanTemplateTree(source), state.index, state.markup, state.imports);
    if (!plan.ok) {
      this.setStatus(tr(plan.reason));
      return;
    }
    const result = composeAdopt(source, plan);
    if (!result.ok) {
      this.setStatus(tr(result.reason));
      return;
    }

    this.applying = true;
    try {
      const what = t('status.adopted', { tag: state.replacedTag, molecule: state.option.variant });
      await this.commitSource(state.file, result.source, what);
      this.history.push({
        kind: 'adopt',
        file: state.file,
        landed: result.landed,
        markup: state.markup,
        original: source.slice(plan.slice.start, plan.slice.end),
        importSpan: result.importSpan,
        importText: plan.importLine?.text ?? '',
        what,
        el: new WeakRef(el),
      });
      // The SCREEN cannot follow: the tag is not in the compiled class and the hot swap is off. The
      // source is what is true, and saying so is the only honest thing to do here.
      this.setStatus(`${this.statusText} — ${t('status.adoptReload')}`);
    } finally {
      this.applying = false;
    }

    // The control the panel was describing is not in the source any more; keeping it selected would
    // offer edits that cannot be anchored.
    this.adopt = null;
    this.adoptPhase = 'idle';
    this.adoptChoice = null;
    this.adoptPreviewEl = null;
    this.selectedEl = null;
    this.selectedPath = null;
    this.lastHoveredEl = null;
    this.hideClassPanel();
    this.clearOverlay();
    this.publishSelection(null);
  }

  /**
   * Replays an adoption in one direction: the molecule out and the control back, or the other way.
   *
   * Both directions revalidate on the TEXT and both are EXACT splices, never a re-plan: re-running
   * the converter would produce the same markup today and something else after the catalog changes,
   * and an undo that writes something new is not an undo. The step carries both payloads, so each
   * direction is the other one's inverse, byte for byte.
   */
  private async applyAdoptStep(
    step: Extract<EditStep, { kind: 'adopt' }>,
    direction: 'undo' | 'redo',
  ): Promise<boolean> {
    const source = step.file.model.model.getValue();
    const what = t(direction === 'undo' ? 'status.undone' : 'status.redone', { what: step.what });

    if (direction === 'undo') {
      const back = planUnadopt(source, step);
      if (!back.ok) return false;
      await this.commitSource(step.file, back.source, what);
      // Where the control is now — the address the redo revalidates on.
      step.landed = { start: back.restored.start, end: back.restored.end };
      return true;
    }

    // Redoing: the control has to still be exactly where the undo left it.
    const at = step.landed.start;
    if (source.slice(at, at + step.original.length) !== step.original) return false;

    const withMarkup = source.slice(0, at) + step.markup + source.slice(at + step.original.length);
    // The import goes back only if it is missing again — the undo took it out, but anything else
    // (another adoption of the same molecule) may have put one back in the meantime.
    const missing = Boolean(step.importText) && !withMarkup.includes(step.importText.trimEnd());
    const importAt = Math.min(step.importSpan?.start ?? 0, at);
    const redone = missing
      ? withMarkup.slice(0, importAt) + step.importText + withMarkup.slice(importAt)
      : withMarkup;
    const shift = missing ? step.importText.length : 0;

    await this.commitSource(step.file, redone, what);
    step.importSpan = missing ? { start: importAt, end: importAt + step.importText.length } : null;
    step.landed = { start: at + shift, end: at + shift + step.markup.length };
    return true;
  }

  /**
   * Replays a slice step in one direction — the undo of a duplication is a removal, and vice versa.
   *
   * Both revalidate before writing, and each on what it can: taking a slice OUT compares the text
   * that should be there; putting one BACK compares the neighbourhood, because there is nothing at
   * the hole to compare against.
   */
  private async applySliceStep(
    step: Extract<EditStep, { kind: 'slice' }>,
    direction: 'undo' | 'redo',
  ): Promise<boolean> {
    const source = step.file.model.model.getValue();
    const what = t(direction === 'undo' ? 'status.undone' : 'status.redone', { what: step.what });
    const inserting = (step.op === 'insert') === (direction === 'redo');

    if (inserting) {
      const plan = planRestore(source, step.at, step.text, { before: step.before, after: step.after });
      if (!plan.ok) return false;
      const result = applyInsert(source, plan);
      if (!result.ok) return false;

      const parent = step.parent.deref();
      if (parent?.isConnected) parent.insertBefore(step.node, step.next?.deref() ?? null);
      await this.commitSource(step.file, result.source, what);
      // The node is back on screen: selecting it is what makes an undone removal feel undone.
      if (step.node.isConnected) this.selectElement(step.node);
      else this.setStatus(`${this.statusText} — ${t('status.offscreen')}`);
      return true;
    }

    const plan = planRemoveSlice(source, { start: step.at, end: step.at + step.text.length }, step.text);
    if (!plan.ok) return false;
    const result = applyRemove(source, plan);
    if (!result.ok) return false;

    if (step.node.isConnected) step.node.remove();
    if (this.selectedEl === step.node) {
      this.selectedEl = null;
      this.selectedPath = null;
      this.hideClassPanel();
      this.clearOverlay();
      this.publishSelection(null);
    }
    await this.commitSource(step.file, result.source, what);
    return true;
  }

  // --- Undo ---

  /** Undoes the last edit of this session. */
  public async undo(): Promise<void> {
    await this.travel('undo');
  }

  /** Redoes the last undone edit. */
  public async redo(): Promise<void> {
    await this.travel('redo');
  }

  /**
   * One step back or forward, through the SAME write as any other edit.
   *
   * Nothing is popped on faith: the step is peeked, applied — and the write revalidates, because it
   * looks for the exact text the step says the file should hold — and only then does it cross to the
   * other stack. A step that no longer matches takes the whole branch with it (see EditHistory), so a
   * file rewritten from outside is never written over.
   */
  private async travel(direction: 'undo' | 'redo'): Promise<void> {
    if (this.mode === 'off') return;

    const step = direction === 'undo' ? this.history.peekUndo() : this.history.peekRedo();
    if (!step) {
      this.setStatus(t(direction === 'undo' ? 'status.nothingToUndo' : 'status.nothingToRedo'));
      return;
    }
    // The same queue as the chips: undoing on top of a write still in flight would compute from a
    // file that is about to change.
    if (this.applying) {
      this.setStatus(t('status.busy'));
      return;
    }

    this.applying = true;
    let ok = false;
    try {
      ok = await this.applyStep(step, direction);
      // The defs history goes back with the source, as one step: an undo that left the entry would have the
      // next regeneration redo an edit the page no longer has.
      if (ok && 'defs' in step && step.defs) {
        if (direction === 'undo') await undoEditInDefs(step.defs);
        else await redoEditInDefs(step.defs);
      }
    } finally {
      this.applying = false;
    }

    if (ok) {
      if (direction === 'undo') this.history.commitUndo();
      else this.history.commitRedo();
    } else {
      if (direction === 'undo') this.history.dropUndo();
      else this.history.dropRedo();
      this.setStatus(t('status.undoStale'));
    }

    // The literal (and where it repeats) just changed: the open panel has to be re-anchored, exactly
    // as after a normal edit.
    const el = step.el.deref();
    const selected = this.selectedEl;
    // A step on one of the selection's SLOTS re-anchors the selection too: the slot is hidden inside
    // it, and its section would otherwise keep showing the old literal.
    if (el?.isConnected && selected && (selected === el || (selected.contains(el) && this.isSlotSource(el)))) {
      await this.showClassPanel(selected);
    } else this.renderClassPanel();
  }

  /** Replays one step in one direction. The two kinds differ only in which writer they call. */
  private async applyStep(step: EditStep, direction: 'undo' | 'redo'): Promise<boolean> {
    const undoing = direction === 'undo';
    const what = t(undoing ? 'status.undone' : 'status.redone', { what: step.what });

    if (step.kind === 'group') {
      // Backwards to undo, forwards to redo; the defs history of each child goes with it, as travel()
      // does for a single step. A child that no longer matches stops here (the branch is dropped).
      for (const child of undoing ? [...step.steps].reverse() : step.steps) {
        if (!(await this.applyStep(child, direction))) return false;
        if ('defs' in child && child.defs) {
          if (undoing) await undoEditInDefs(child.defs);
          else await redoEditInDefs(child.defs);
        }
      }
      this.setStatus(what);
      return true;
    }

    if (step.kind === 'class') {
      const from = undoing ? step.after : step.before;
      const to = undoing ? step.before : step.after;
      const el = step.el.deref() ?? null;
      const result = await this.writeClassLiteral({
        file: step.file,
        attribute: step.attribute,
        anchor: undoing ? step.anchorAfter : step.anchorBefore,
        el,
        from,
        to,
        what,
      });
      // The file was put right but no screen shows it: without saying so, "undone" reads as a lie.
      if (result.ok && !el?.isConnected) this.setStatus(`${this.statusText} — ${t('status.offscreen')}`);
      return result.ok;
    }

    if (step.kind === 'slice') return this.applySliceStep(step, direction);

    if (step.kind === 'adopt') return this.applyAdoptStep(step, direction);

    if (step.kind === 'media') {
      const el = step.el.deref() ?? null;
      const result = await this.writeMediaAttrs({
        file: step.file,
        path: step.path,
        tag: step.tag,
        el,
        changes: step.attrs.map((attr) => ({
          name: attr.name,
          from: undoing ? attr.after : attr.before,
          to: undoing ? attr.before : attr.after,
        })),
        what,
      });
      if (result.ok && !el?.isConnected) this.setStatus(`${this.statusText} — ${t('status.offscreen')}`);
      return result.ok;
    }

    if (step.kind === 'prop') {
      // The same writer, the other way round — and only when the open tag still says what the step
      // left there.
      const el = step.el.deref() ?? null;
      const result = await this.writeProp({
        file: step.file,
        path: step.path,
        tag: step.tag,
        prop: step.prop,
        el,
        from: undoing ? step.after : step.before,
        to: undoing ? step.before : step.after,
        what,
      });
      if (result.ok && this.props?.el === el) this.readPropRows(this.props);
      if (result.ok && !el?.isConnected) this.setStatus(`${this.statusText} — ${t('status.offscreen')}`);
      return result.ok;
    }

    if (step.kind === 'move') {
      // The EXACT inverse splice, not the opposite move: re-planning would restore the order but not
      // the bytes, because the whitespace that sat between the siblings has migrated. And it is
      // revalidated on the TEXT — offsets go stale the moment anything else writes to the file.
      const file = step.file;
      const source = file.model.model.getValue();
      const landed = undoing ? step.to : { start: step.from, end: step.from + step.slice.length };
      const back = undoing
        ? planReverse(source, landed, step.slice, step.from)
        : planReverse(source, landed, step.slice, step.to.start);
      if (!back.ok) return false;
      // On screen, back next to the neighbour it had (or forward to the one it went to).
      const recorded = undoing ? step.back : step.forth;
      const pivot = recorded?.pivot.deref();
      const place = pivot && recorded ? { pivot, side: recorded.side } : null;
      return this.writeMove({ file, plan: back, el: step.el.deref() ?? null, what, record: false, place });
    }

    if (step.kind === 'slotMove') {
      // Every part revalidated on its text, all or none — the same all-or-nothing as the forward move.
      const back = planPartsReverse(step.file.model.model.getValue(), step.parts, undoing);
      if (!back.ok) return false;
      const reversed = step.direction === 'up' ? 'down' : 'up';
      return this.writeSlotMove({
        file: step.file,
        plans: back.plans,
        el: step.el.deref() ?? null,
        direction: undoing ? reversed : step.direction,
        order: step.order,
        what,
        record: false,
      });
    }

    const from = undoing ? step.after : step.before;
    const to = undoing ? step.before : step.after;

    if (step.kind === 'attr') {
      // The same writer as everything else: an attribute's text is a catalog entry like any other,
      // and the only difference is which part of the screen shows it.
      const el = step.el.deref() ?? null;
      const live = el?.isConnected ? el : null;
      live?.setAttribute(step.attribute, to);
      const result = await this.applyTextEditToSource({
        oldText: from,
        newText: to,
        occurrence: 0,
        i18nKey: step.i18nKey,
        el: live,
        revert: live ? () => live.setAttribute(step.attribute, from) : null,
      });
      if (result.ok && !live) this.setStatus(`${this.statusText} — ${t('status.offscreen')}`);
      return result.ok;
    }

    const node = step.node.deref() ?? null;
    // The screen first, like every other edit — and it doubles as the rollback: a failed write puts
    // `from` back into this very node.
    if (node?.isConnected) node.textContent = to;
    const result = await this.applyTextEditToSource({
      oldText: from,
      newText: to,
      occurrence: step.occurrence,
      i18nKey: step.i18nKey,
      el: step.el.deref() ?? null,
      revert: node ? () => { node.textContent = from; } : null,
    });
    if (result.ok && !node?.isConnected) this.setStatus(`${this.statusText} — ${t('status.offscreen')}`);
    return result.ok;
  }

  /**
   * The anchor that finds the OTHER side of an edit.
   *
   * Two things change with the direction. An element that had no class attribute is found by position
   * and nothing else (`insert`), but once the attribute exists it is found like any other literal —
   * and the reverse of a removal is the same, backwards. And a literal found by COUNTING moves: the
   * 3rd `p-2` of the file becomes the 1st `p-4`, so the count has to be the one measured after the
   * write, not the one used before it.
   */
  private reverseAnchor(anchor: ClassAnchor, literal: string, occurrence: number): ClassAnchor {
    if (anchor.kind === 'occurrence') return { kind: 'occurrence', occurrence };
    return literal ? { kind: 'structural', path: anchor.path } : { kind: 'insert', path: anchor.path };
  }

  // --- Overlay ---

  private injectStyles(): void {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      /* A disabled control kills the click for ITSELF AND for every ancestor (the spec has the
         browser prevent the dispatch, so the event never exists) — which left every disabled button
         unselectable. Transparent to hit-testing, the click lands on an ancestor and
         resolvePointerTarget walks back down to the button by geometry.

         Scoped to the shell: the editor's own chrome lives on the body, outside it, so the panel's
         disabled chips keep behaving like buttons. And the rule lives in THIS stylesheet, which the
         editor removes on detach — the client page must not keep it after disarming. */
      collab-aura-shell :disabled { pointer-events: none; }

      .se-overlay {
        position: fixed; top: 0; left: 0;
        width: 100%; height: 100%;
        pointer-events: none; z-index: 99990;
      }

      .se-hover-highlight {
        outline: 2px dashed rgba(66,135,245,0.6);
        background: rgba(66,135,245,0.05);
      }

      /* Where a dragged element would land. In THIS stylesheet, and in the overlay the detach
         removes: the client page must not keep a line drawn by the editor after it disarms. */
      .se-drop-line {
        position: fixed;
        height: 2px;
        margin-top: -1px;
        background: rgb(66,135,245);
        box-shadow: 0 0 4px rgba(66,135,245,0.8);
        pointer-events: none;
      }

      .se-select-highlight {
        outline: 2px solid #4287f5;
        background: rgba(66,135,245,0.08);
      }

      .se-select-label {
        position: absolute; top: -22px; left: -1px;
        background: #4287f5; color: white;
        padding: 2px 8px; font-size: 11px;
        border-radius: 3px 3px 0 0;
        font-family: monospace;
        white-space: nowrap;
      }

      /* A child of the SERVICE element, so it reads as feedback from this panel and not as an
         app-wide notification — but positioned against the VIEWPORT, or a scrolling page would leave
         it at the bottom of the content (see positionChrome). */
      .se-status {
        /* It sits over the app's own bottom strip: without this it swallowed clicks there for the
           five seconds it is up. The marking layer has had it from the start; this one had not. */
        pointer-events: none;
        position: fixed; bottom: 12px; left: 50%;
        transform: translateX(-50%);
        z-index: 99991;
        max-width: 80%;
        background: #1f2933; color: #f5f7fa;
        padding: 6px 12px; font-size: 12px;
        border-radius: 4px;
        font-family: "Segoe UI", sans-serif;
        box-shadow: 0 2px 8px rgba(0,0,0,0.25);
      }

      /* The picker panel has no css here any more: it is a web component with its own shadow root
         (classPickerPanel), which is also what stopped these rules from leaking into the client page. */

      .se-edit-span {
        display: inline;
        min-width: 1ch;
        outline: 2px solid #f5a623 !important;
        background: rgba(245, 166, 35, 0.08) !important;
        border-radius: 2px;
        padding: 0 2px;
      }

      @keyframes se-error-flash {
        0%, 100% { outline: 2px solid transparent; background: transparent; }
        20%, 60% { outline: 2px solid #e53935; background: rgba(229,57,53,0.12); }
      }
      .se-edit-error {
        animation: se-error-flash 600ms ease;
        border-radius: 2px;
      }
    `;
    document.head.appendChild(style);
  }

  private createOverlay(): void {
    if (this.overlayEl) return;
    this.overlayEl = document.createElement('div');
    this.overlayEl.classList.add(CONTROL_CLASS, 'se-overlay');
    // On the BODY, not inside the host: nothing may sit between the region host and the page
    // element, or the shell remounts the screen on its next render.
    document.body.appendChild(this.overlayEl);
  }

  private clearOverlay(): void {
    if (this.overlayEl) this.overlayEl.innerHTML = '';
    this.renderStatus();
  }

  /**
   * Creates the status toast INSIDE the service element.
   *
   * Deliberately not part of the fixed overlay on the body: there it rendered as a viewport-level
   * notification, outside the panel it belongs to. Absolute inside the service keeps it scoped —
   * which also means it needs the service to be a positioned ancestor.
   */
  private createStatusEl(): void {
    if (this.statusEl) return;
    this.statusEl = document.createElement('div');
    this.statusEl.className = `${CONTROL_CLASS} se-status`;
    this.statusEl.hidden = true;
    // On the BODY, like the marking layer: `positionChrome` is what keeps it over the app's region,
    // and being a sibling of the marking is what lets z-index decide which one is on top.
    document.body.appendChild(this.statusEl);
  }

  /**
   * Shows a message on the toast.
   *
   * Transient by default: it fades after STATUS_TIMEOUT_MS so the panel is not left with a permanent
   * strip over the content. `sticky` is for the messages the user must not miss — a failed save, where
   * the edit is still pending and vanishing feedback would look like success.
   */
  private setStatus(text: string, sticky = false): void {
    if (this.statusTimer !== null) {
      clearTimeout(this.statusTimer);
      this.statusTimer = null;
    }
    this.statusText = text;
    this.renderStatus();
    this.drawSelection();

    if (!text || sticky) return;
    this.statusTimer = window.setTimeout(() => {
      this.statusTimer = null;
      this.statusText = '';
      this.renderStatus();
    }, STATUS_TIMEOUT_MS);
  }

  private renderStatus(): void {
    if (!this.statusEl) return;
    const visible = Boolean(this.statusText) && this.mode !== 'off' && !this.overlayHidden;
    this.statusEl.hidden = !visible;
    this.statusEl.textContent = visible ? this.statusText : '';
    // The text just changed, so the width did too: the centring is recomputed from what it now is.
    this.positionChrome();
  }

  private drawStatusOnly(): void {
    this.renderStatus();
  }

  private drawHover(el: HTMLElement): void {
    this.drawHoverRect(el === this.selectedEl ? null : el.getBoundingClientRect());
  }

  /** The hover box over any rectangle — one element's, or the area of a group of them (the tree). */
  private drawHoverRect(rect: { top: number; left: number; width: number; height: number } | null): void {
    if (!this.overlayEl || this.overlayHidden) return;
    this.clipOverlay();
    let html = this.selectionHtml();

    if (rect) {
      html += `<div class="se-hover-highlight" style="
        position:fixed;
        top:${rect.top}px; left:${rect.left}px;
        width:${rect.width}px; height:${rect.height}px;
      "></div>`;
    }

    // The status lives in its own element inside the service — never in this overlay.
    this.overlayEl.innerHTML = html;
  }

  /** Distance from the edge of the app's region — the same for both pieces of chrome. */
  private static readonly CHROME_GAP = 12;

  /**
   * Pins the editor's own chrome to the VISIBLE part of the app's region.
   *
   * Both pieces are children of the service element on purpose (a toast on the body reads as an
   * app-wide notification), and they used to be `absolute` in it — which anchors `bottom: 12px` to
   * the bottom of the whole scrollable content. On a page with scroll they were simply below the
   * fold. Now they are `fixed`, and this is what keeps them inside the region instead of in the
   * window's corner: the region's visible rectangle, recomputed on every scroll and resize.
   */
  private positionChrome(): void {
    const host = this.chromeHost;
    if (!host) return;

    const region = host.getBoundingClientRect();
    const right = Math.min(region.right, window.innerWidth);
    const bottom = Math.min(region.bottom, window.innerHeight);
    const left = Math.max(region.left, 0);
    // The region itself can be scrolled out of view; the chrome then goes to the window's own corner
    // rather than following it off-screen.
    const visible = right > 0 && bottom > 0 && left < window.innerWidth;
    const edgeRight = visible ? right : window.innerWidth;
    const edgeBottom = visible ? bottom : window.innerHeight;
    const gap = StudioEditor.CHROME_GAP;

    const panel = this.classPanelEl;
    if (panel && !panel.hidden) {
      this.pin(panel, { right: edgeRight - gap, bottom: edgeBottom - gap });
    }
    const status = this.statusEl;
    if (status && !status.hidden) {
      const centre = visible ? (left + right) / 2 : window.innerWidth / 2;
      this.pin(status, { centre, bottom: edgeBottom - gap });
    }
  }

  /**
   * Puts one element at a viewport position, then CORRECTS it by what it actually got.
   *
   * `fixed` answers to the viewport only while no ancestor has a transform, a filter or `contain` —
   * any of those becomes the containing block and the same numbers land somewhere else. The host here
   * is the shell's, not ours, so instead of forbidding that the element is placed, measured, and
   * shifted by the difference.
   *
   * Anchored by `right`/`bottom` (never `top`/`left`): the panel changes height as the user moves
   * between tabs and screens, and a bottom-anchored box stays put while it grows.
   */
  private pin(el: HTMLElement, target: { right?: number; centre?: number; bottom: number }): void {
    const gap = StudioEditor.CHROME_GAP;
    if (typeof target.right === 'number') el.style.right = `${Math.max(gap, window.innerWidth - target.right)}px`;
    if (typeof target.centre === 'number') el.style.left = `${target.centre}px`;
    el.style.bottom = `${Math.max(gap, window.innerHeight - target.bottom)}px`;

    const rect = el.getBoundingClientRect();
    if (typeof target.right === 'number') {
      const dx = target.right - rect.right;
      if (Math.abs(dx) > 0.5) el.style.right = `${parseFloat(el.style.right) - dx}px`;
    }
    if (typeof target.centre === 'number') {
      const dx = target.centre - (rect.left + rect.width / 2);
      if (Math.abs(dx) > 0.5) el.style.left = `${parseFloat(el.style.left) + dx}px`;
    }
    const dy = target.bottom - rect.bottom;
    if (Math.abs(dy) > 0.5) el.style.bottom = `${parseFloat(el.style.bottom) - dy}px`;
  }

  private drawSelection(): void {
    if (!this.overlayEl || this.overlayHidden) return;
    this.clipOverlay();
    this.overlayEl.innerHTML = this.selectionHtml();
  }

  /**
   * The marking layer is fixed on the body, in viewport coordinates, with no clipping ancestor: an element scrolled
   * out of the page's scroll area kept its box drawn over the tab bar and the header. The layer is cut to the part
   * of the viewport where the page is visible (the bound host and its clipping ancestors), on every draw — and every
   * scroll redraws.
   */
  private clipOverlay(): void {
    if (!this.overlayEl) return;
    const area = this.host?.isConnected ? visibleArea(this.host) : null;
    this.overlayEl.style.clipPath = overlayClipPath(area, { width: window.innerWidth, height: window.innerHeight });
  }

  private selectionHtml(): string {
    if (!this.selectedEl || !this.selectedEl.isConnected) return '';
    // `isConnected` is not enough: a hidden panel keeps its elements in the document, they just stop
    // being rendered. Without this the box would be drawn at a stale (or zeroed) position.
    if (this.selectedEl.getClientRects().length === 0) return '';
    const rect = this.selectedEl.getBoundingClientRect();
    const tag = this.selectedEl.tagName.toLowerCase();
    return `<div class="se-select-highlight" style="
      position:fixed;
      top:${rect.top}px; left:${rect.left}px;
      width:${rect.width}px; height:${rect.height}px;
    ">
      <span class="se-select-label">${escapeHtml(tag)}</span>
    </div>`;
  }

  private drawBoxModel(el: HTMLElement): void {
    if (!this.overlayEl || this.overlayHidden) return;
    this.clipOverlay();
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const mt = parseFloat(cs.marginTop);
    const mr = parseFloat(cs.marginRight);
    const mb = parseFloat(cs.marginBottom);
    const ml = parseFloat(cs.marginLeft);
    const pt = parseFloat(cs.paddingTop);
    const pr = parseFloat(cs.paddingRight);
    const pb = parseFloat(cs.paddingBottom);
    const pl = parseFloat(cs.paddingLeft);

    this.overlayEl.innerHTML = `
      <div style="position:fixed;
        top:${rect.top - mt}px; left:${rect.left - ml}px;
        width:${rect.width + ml + mr}px; height:${rect.height + mt + mb}px;
        background:rgba(246,178,107,0.3);
        pointer-events:none;"></div>
      <div style="position:fixed;
        top:${rect.top}px; left:${rect.left}px;
        width:${rect.width}px; height:${rect.height}px;
        border-top:${pt}px solid rgba(147,196,125,0.4);
        border-right:${pr}px solid rgba(147,196,125,0.4);
        border-bottom:${pb}px solid rgba(147,196,125,0.4);
        border-left:${pl}px solid rgba(147,196,125,0.4);
        box-sizing:border-box;
        pointer-events:none;"></div>
      <div style="position:fixed;
        top:${rect.top + pt}px; left:${rect.left + pl}px;
        width:${rect.width - pl - pr}px; height:${rect.height - pt - pb}px;
        background:rgba(66,135,245,0.1);
        pointer-events:none;"></div>
    `;
  }

  private flashError(el: HTMLElement): void {
    el.classList.add('se-edit-error');
    setTimeout(() => el.classList.remove('se-edit-error'), 650);
  }

  private applyCursor(): void {
    if (!this.host) return;
    const cursors: Record<StudioEditMode, string> = {
      off: '',
      select: 'default',
      text: 'text',
      inspect: 'crosshair',
    };
    this.host.style.cursor = cursors[this.mode];
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
