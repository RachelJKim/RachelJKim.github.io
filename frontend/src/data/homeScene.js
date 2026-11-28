// Saved by /?edit's "Save to site" (dev server only); applied on top of BASE_LAYOUT below.
import SITE_LAYOUT from './homeLayout.json'

// Editable layout for the Home scene. The top-level groups are positioned in cqw/cqh
// (% of the .home-scene "stage" — its width for cqw, its height for cqh). The stage is
// exactly the viewport on normal windows, but on extreme wide/short windows it fills the
// width and grows taller than the viewport so the bottom is cropped (like the
// publications page) — the whole desk scales with width as one unit instead of the pieces
// drifting apart. Nearly everything now lives INSIDE the notes group (the title, the
// intro and contact text, the CV polaroid and the written nav), each placed in cqw of
// the paper so the whole composition tilts and scales with it; only the notes group
// itself and the hand are placed on the stage.
//
// Tweak these live at /?edit (the SceneEditor overlay): drag elements, adjust with the
// number inputs, then either "Save" (persists to this browser via localStorage) or
// "Copy JSON" and paste the object below to make it the committed default.

// The pen colour everything written on the paper starts in (each piece can override it
// with its own `color` in the editor).
export const DEFAULT_INK = '#1f2f6e'

/* Three shapes of window, three layouts (Home.jsx getShape):
   - WIDE — landscape, 3:2 or wider. The sheet fits the window's width: the desktop
     composition, at any size. These are the plain top-level entries.
   - TABLET — landscape but squarer (1:1 up to 3:2: iPads held sideways, smaller browser
     windows). Same sheet sizing, so the same composition would leave empty paper above
     and below it; its own placement uses that height. The `tablet` entry.
   - TALL — portrait. The sheet covers the window's height, so only a strip down its
     middle shows (phones see roughly cqw 37–61 across and 15–67 down). The `tall` entry.
   The `tablet` and `tall` entries hold only TALL_FIELDS (position, width, size, spacing,
   tilt) per piece, on top of the wide ones; text, colours and which notes exist are
   shared by all three. */
export const SHAPE_KEYS = ['tablet', 'tall']
export const TALL_FIELDS = ['leftCqw', 'topCqw', 'topCqh', 'widthCqw', 'size', 'lineHeight', 'rot', 'fontCqw']
const TALL_BASE = {
  title:           { leftCqw: 38.7, topCqw: 15.96, size: 64 },
  cv:              { leftCqw: 38.8, topCqw: 22.8, widthCqw: 10, rot: -2 },
  navPublications: { leftCqw: 50.6, topCqw: 23.088, size: 85 },
  navProjects:     { leftCqw: 50.6, topCqw: 26.652, size: 85 },
  navMisc:         { leftCqw: 50.6, topCqw: 30.215, size: 85 },
  notesPara1:      { leftCqw: 38.3, topCqw: 33.779, widthCqw: 21.5, size: 55, lineHeight: 50, rot: 0 },
  notesPara2:      { leftCqw: 38.3, topCqw: 40.906, widthCqw: 21.5, size: 55, lineHeight: 50, rot: 0 },
  contactText:     { leftCqw: 38.3, topCqw: 51.596, widthCqw: 21.5, size: 48, lineHeight: 50, rot: 0 },
  hand:            { leftCqw: 88, topCqh: 98, widthCqw: 42, rot: 0 }, // widthCqw = % of the window HEIGHT here
  navNews:         { leftCqw: 50.6, topCqw: 33.779, size: 85 },
}
// Where a note added while editing the tall layout starts.
export const NEW_TALL_NOTE = { leftCqw: 38.3, topCqw: 44.469, widthCqw: 21.5, size: 55, lineHeight: 50 }

// The layout as it applies to one shape: the wide one as is, or every piece with that
// shape's placement on top. (No shape entries in the result — it is what the scene draws.)
export function viewFor(layout, shape) {
  const out = {}
  for (const [k, v] of Object.entries(layout)) {
    if (SHAPE_KEYS.includes(k)) continue
    out[k] = SHAPE_KEYS.includes(shape) ? { ...v, ...(layout[shape]?.[k] || {}) } : v
  }
  return out
}

// Apply an edit made while looking at `shape`: placement fields go to that shape's
// layout, everything else (text, colour) is shared.
export function applyEdit(layout, key, patch, shape) {
  if (!SHAPE_KEYS.includes(shape)) return { ...layout, [key]: { ...layout[key], ...patch } }
  const own = Object.fromEntries(Object.entries(patch).filter(([f]) => TALL_FIELDS.includes(f)))
  const shared = Object.fromEntries(Object.entries(patch).filter(([f]) => !TALL_FIELDS.includes(f)))
  return {
    ...layout,
    [key]: { ...layout[key], ...shared },
    [shape]: { ...layout[shape], [key]: { ...(layout[shape]?.[key] || {}), ...own } },
  }
}

// Ruled lines run roughly every 48 paper units from y = 167 (sheet 1347 units wide =
// 100cqw), so a top of about (167 + 48k) / 13.47 cqw puts a text block on rule k:
// 19.525, 23.088, 26.652, 30.215, 33.779, 37.342, 40.906, 44.469, 48.033, 51.596, …
// (the lines were traced from a crumpled sheet, so they wander a unit or two).
const BASE_LAYOUT = {
  // Title — written ON the paper in your signature face (Benedict), two rules tall.
  // Placed in cqw of the notes group; its top sits on a ruled line
  // when placed on one. size is a percentage (100 = 97 paper units).
  title:              { leftCqw: 14.1, topCqw: 19.525, size: 100, rot: 0, color: DEFAULT_INK },
  notes:              { leftCqw: 48, topCqh: 49.8, widthCqw: 106.5, rot: -9 },
  // The intro, as two separately-placeable paragraphs of real text (they used to be
  // outlined SVG artwork). widthCqw sets where the lines wrap; size (font) and lineHeight
  // (line spacing) are percentages — at 100/100 the lines are one rule apart, so a block
  // placed on a ruled line has every line sitting on the rules.
  notesPara1:         { text: "I am a master's student in [HCITechLab](https://hcitech.org/), KAIST. I research and prototype new interactive systems :)", leftCqw: 37.1, topCqw: 30.215, widthCqw: 47.5, size: 100, lineHeight: 100, rot: 0, color: DEFAULT_INK },
  notesPara2:         { text: "I like to think about how future interfaces can reshape the way we perceive and interact with the world.", leftCqw: 37.1, topCqw: 40.906, widthCqw: 47.5, size: 100, lineHeight: 100, rot: 0, color: DEFAULT_INK },
  // Contact line (LinkedIn/GitHub/Scholar/X links) below the intro, also on the paper.
  contactText:        { text: "You can email [luxo@racheljk.me](mailto:luxo@racheljk.me), or come check out my [LinkedIn](https://www.linkedin.com/in/rachel-kim-925366323/), [GitHub](https://github.com/RachelJKim), [Google Scholar](https://scholar.google.com/citations?user=MHj2MAoAAAAJ), or [X](https://x.com/Rachel_JKim).", leftCqw: 14.1, topCqw: 51.596, widthCqw: 58, size: 100, lineHeight: 100, rot: 0, color: DEFAULT_INK },
  // Profile-picture CV link: the polaroid + its "curriculum vitae" text (grouped;
  // hover highlights the text, click opens the CV). Positioned in cqw *relative to
  // the notes group* (like notesText/contactText) so it moves and scales with the
  // paper on resize. Its own rot is on top of the notes' rotation. cvText in turn is
  // placed in cqw relative to the cv group.
  cv:                 { leftCqw: 13, topCqw: 27.8, widthCqw: 18.6, rot: -2 },
  cvText:             { leftCqw: 47.4, topCqw: 91.7, fontCqw: 7.5, rot: 0, color: DEFAULT_INK },
  // Nav — projects / publications / misc, each written on the paper with a hand-drawn
  // arrow and placed on its own (like the memos were). cqw of the notes group. size is a percentage of the standard nav size (100 = 30 paper
  // units); the baseline stays on the rule at any size.
  navProjects:        { leftCqw: 52.2, topCqw: 23.088, size: 100, rot: 0, color: DEFAULT_INK },
  navPublications:    { leftCqw: 61.4, topCqw: 23.088, size: 100, rot: 0, color: DEFAULT_INK },
  navMisc:            { leftCqw: 74.2, topCqw: 23.088, size: 100, rot: 0, color: DEFAULT_INK },
  navNews:            { leftCqw: 74.2, topCqw: 26.652, size: 100, rot: 0, color: DEFAULT_INK },
  // The hand reaching in from the corner. Scenery: placed on the STAGE (cqw/cqh) rather
  // than on the paper, so it stays anchored to the bottom-right corner of the screen
  // while the paper tilts behind it. leftCqw/topCqh are its centre.
  // The animated hand (Home.jsx, ANIMATED_HAND), at its RESTING spot. The image is the
  // hand and the start of the forearm (frames cut from a video, see ideas/hand-crumple),
  // shown big, so the box hangs well off the bottom-right: only the hand peeks in, and
  // the cut end of the arm stays off-screen wherever it travels.
  hand:               { leftCqw: 117.2, topCqh: 128.6, widthCqw: 74, rot: 0 }, // 0.6× (Nov 2026), scaled toward the bottom-right corner so the same part of it peeks in
  // The TALL layout (see TALL_FIELDS below): only where things sit and how big they are.
  tall: TALL_BASE,
  // TABLET starts out exactly like the wide layout; whatever is moved at /?edit on a
  // tablet-shaped window is stored here.
  tablet: {},
}

/* Notes — every block of writing on the paper (the two intro paragraphs, the contact line,
   and any added at /?edit) is a "note": its own text, position, width, size, line
   spacing, tilt and colour. Text is plain with [label](url) links and line breaks.
   Notes added in the editor get a key starting with NOTE_PREFIX. */
export const BUILTIN_NOTES = ['notesPara1', 'notesPara2', 'contactText']
export const NOTE_PREFIX = 'note_'
export const isNoteKey = (k) => BUILTIN_NOTES.includes(k) || k.startsWith(NOTE_PREFIX)
export const NOTE_FIELDS = ['text', 'leftCqw', 'topCqw', 'widthCqw', 'size', 'lineHeight', 'rot', 'color']
export const fieldsFor = (k) => (isNoteKey(k) ? NOTE_FIELDS : FIELDS[k] || [])
export const newNote = () => ({
  text: 'New note',
  leftCqw: 37.1, topCqw: 44.469, widthCqw: 40, size: 100, lineHeight: 100, rot: 0, color: DEFAULT_INK,
})

/* What /?edit's "Save to site" wrote (dev server only, see vite.config.js). It sits on
   top of BASE_LAYOUT, so the file only has to hold what was changed. */
export const DEFAULT_LAYOUT = mergeLayout(BASE_LAYOUT, SITE_LAYOUT)

// Where the crumpled ball — and the fist holding it — settles after the grab, in
// cqw/cqh of the stage. Low and to the right so the fist stays clear of the text.
export const HAND_HOLD = { leftCqw: 70, topCqh: 90 }

export const STATIC_HAND = { leftCqw: 86.4, topCqh: 77.1, widthCqw: 36, rot: 0 }

// Human labels + which numeric fields each element exposes in the editor.
export const FIELDS = {
  title:     ['leftCqw', 'topCqw', 'size', 'rot', 'color'],
  // notes: the sheet's size/tilt are fixed (notebookSheetStyle in Home.jsx), so not editable
  cv:        ['leftCqw', 'topCqw', 'widthCqw', 'rot'],
  cvText:    ['leftCqw', 'topCqw', 'fontCqw', 'rot', 'color'],
  navProjects:     ['leftCqw', 'topCqw', 'size', 'rot', 'color'],
  navPublications: ['leftCqw', 'topCqw', 'size', 'rot', 'color'],
  navMisc:         ['leftCqw', 'topCqw', 'size', 'rot', 'color'],
  navNews:         ['leftCqw', 'topCqw', 'size', 'rot', 'color'],
  hand:      ['leftCqw', 'topCqh', 'widthCqw', 'rot'],
}

/* Bumped from 'homeSceneLayout' when the desk was rebuilt around the sticky-memo nav
   (Sep 2026). The element set changed outright — the character and its eyes are gone,
   the nav is new, and the title moved onto the paper and swapped topCqh for topCqw — so
   a v1 save merged into the new defaults would half-apply and look broken. Old saves are
   simply ignored; the old desk values live in data/homeCharacterArchive.js (ARCHIVED_LAYOUT). */
const KEY = 'homeSceneLayout.v3'

// The top-level groups used to be stored in vw/vh; the scene now places them in
// stage-relative cqw/cqh. Rename any legacy keys in a saved layout (same values) so
// older saves keep their tuned positions. Only the top-level groups ever had these
// keys, so a blanket rename is safe.
const LEGACY_KEYS = { leftVw: 'leftCqw', topVh: 'topCqh', fontVw: 'fontCqw', widthVw: 'widthCqw' }
function migrateLegacy(saved) {
  if (!saved || typeof saved !== 'object') return saved
  for (const el of Object.values(saved)) {
    if (!el || typeof el !== 'object') continue
    for (const [oldK, newK] of Object.entries(LEGACY_KEYS)) {
      if (oldK in el && !(newK in el)) {
        el[newK] = el[oldK]
        delete el[oldK]
      }
    }
  }
  return saved
}

// Merge a saved layout over the defaults. Ordinary pieces always come from the
// defaults (with saved values on top), but the set of NOTES is the saved one when the
// save has any: that is how added notes survive and deleted ones stay deleted.
function mergeLayout(base, over) {
  const out = {}
  const overNotes = over ? Object.keys(over).filter(isNoteKey) : []
  for (const k of Object.keys(base)) {
    if (SHAPE_KEYS.includes(k)) continue
    if (isNoteKey(k) && overNotes.length && !overNotes.includes(k)) continue
    out[k] = { ...base[k], ...(over?.[k] || {}) }
  }
  for (const k of overNotes) if (!out[k]) out[k] = { ...newNote(), ...over[k] }
  // The per-shape placements merge piece by piece (a save may hold only some of them).
  for (const sk of SHAPE_KEYS) {
    out[sk] = {}
    for (const k of new Set([...Object.keys(base[sk] || {}), ...Object.keys(over?.[sk] || {})])) {
      out[sk][k] = { ...(base[sk]?.[k] || {}), ...(over?.[sk]?.[k] || {}) }
    }
  }
  return out
}

// A layout saved before a nav item existed (e.g. "news", Nov 2026) has no size for it,
// so it would fall back to the default while the others keep their saved size. Give it
// the size of the item above it (misc), in every shape, so the list stays even.
function matchNewNav(saved, merged) {
  const NEW = { navNews: 'navMisc' }
  for (const [k, like] of Object.entries(NEW)) {
    if (saved[k] || !saved[like]) continue
    if (merged[like]?.size != null) merged[k] = { ...merged[k], size: merged[like].size }
    for (const sk of SHAPE_KEYS) {
      const size = merged[sk]?.[like]?.size
      if (size != null) merged[sk] = { ...merged[sk], [k]: { ...(merged[sk][k] || {}), size } }
    }
  }
  return merged
}

/* A browser's "Save" only counts while the site's layout file (homeLayout.json) is the
   one it was made on. Each save records a fingerprint of the file; once the file has
   changed — "Save to site", or an edit to the file itself — older browser saves are
   ignored, so the file always wins and a stale copy can't hide (or, via Save to site,
   undo) newer changes. Saves from before this rule (no fingerprint) are ignored too. */
function fingerprint(obj) {
  const str = JSON.stringify(obj)
  let h = 5381
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0
  return h.toString(36)
}
const SITE_FINGERPRINT = fingerprint(SITE_LAYOUT)

export function loadLayout() {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (stored?.base === SITE_FINGERPRINT && stored.layout) {
      const saved = migrateLegacy(stored.layout)
      return matchNewNav(saved, mergeLayout(DEFAULT_LAYOUT, saved))
    }
  } catch {
    /* ignore malformed storage */
  }
  return mergeLayout(DEFAULT_LAYOUT, null)
}

export function saveLayout(layout) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ base: SITE_FINGERPRINT, layout }))
    return true
  } catch {
    return false
  }
}

export function clearLayout() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
