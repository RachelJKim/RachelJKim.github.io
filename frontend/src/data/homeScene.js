// Editable layout for the Home scene. The top-level groups are positioned in cqw/cqh
// (% of the .home-scene "stage" — its width for cqw, its height for cqh). The stage is
// exactly the viewport on normal windows, but on extreme wide/short windows it fills the
// width and grows taller than the viewport so the bottom is cropped (like the
// publications page) — the whole desk scales with width as one unit instead of the pieces
// drifting apart. Nearly everything now lives INSIDE the notes group (the title, the
// intro and contact text, the CV polaroid and the sticky-memo nav), each placed in cqw of
// the paper so the whole composition tilts and scales with it; only the notes group
// itself and the hand are placed on the stage.
//
// Tweak these live at /?edit (the SceneEditor overlay): drag elements, adjust with the
// number inputs, then either "Save" (persists to this browser via localStorage) or
// "Copy JSON" and paste the object below to make it the committed default.

export const DEFAULT_LAYOUT = {
  // Title — now written ON the paper, so it is placed in cqw of the notes group (like
  // notesText) and rides the paper's rotation instead of sitting square on the stage.
  title:              { leftCqw: 14.6, topCqw: 16.7, fontCqw: 7.2, rot: 2.5 },
  notes:              { leftCqw: 48, topCqh: 49.8, widthCqw: 106.5, rot: -9 },
  // The intro, as two separately-placeable paragraphs. It used to be one export with
  // both in it, which meant the gap between them — and the ragging of every line — was
  // frozen into the artwork. Splitting it at least buys independent placement: each
  // paragraph gets its own spot, width and tilt, so they can breathe apart or sit
  // tight without going back to Canva. (Line breaks WITHIN a paragraph are still baked:
  // the type is outlined, so there is no text to re-wrap. See ideas/about-text.)
  // Positioned in cqw (% of the notes group's width) so they ride the paper.
  notesPara1:         { leftCqw: 39.2, topCqw: 30.4, widthCqw: 37.5, rot: 0 },
  notesPara2:         { leftCqw: 39.7, topCqw: 38.1, widthCqw: 36.5, rot: -0.5 },
  // Contact line (LinkedIn/GitHub/Scholar/X links) below the intro, also on the paper.
  contactText:        { leftCqw: 13.4, topCqw: 51.2, widthCqw: 28.5, rot: 0 },
  // Profile-picture CV link: the polaroid + its "curriculum vitae" text (grouped;
  // hover highlights the text, click opens the CV). Positioned in cqw *relative to
  // the notes group* (like notesText/contactText) so it moves and scales with the
  // paper on resize. Its own rot is on top of the notes' rotation. cvText in turn is
  // placed in cqw relative to the cv group.
  cv:                 { leftCqw: 15, topCqw: 26.6, widthCqw: 21.5, rot: -0.5 },
  cvText:             { leftCqw: 47.4, topCqw: 91.7, fontCqw: 5, rot: 0 },
  // Nav — three sticky memos stuck to the paper, top-right. Positioned in cqw
  // *relative to the notes group* (leftCqw/topCqw are the memo's CENTRE), like the CV
  // polaroid, so they ride the paper on resize; rot is on top of the notes' rotation.
  // They are siblings of .hs-notes-inner rather than children, so they sit in front of
  // the paper and survive it being crumpled.
  //
  // The memo is fixed artwork, so unlike the tape strips it replaced the label does not
  // set the width: widthCqw sizes the memo and fontCqw sizes the type independently.
  // Keep the three widths equal unless you actually want one memo bigger. NB widthCqw
  // covers the memo AND the drop shadow baked into the photograph — the paper itself is
  // about 96% of it, so a memo renders a touch smaller than the number suggests.
  stickyProjects:     { leftCqw: 88.9, topCqw: 24.3, widthCqw: 14.6, fontCqw: 1.7, rot: 1 },
  stickyPublications: { leftCqw: 91.1, topCqw: 30.1, widthCqw: 14.6, fontCqw: 1.7, rot: -1.5 },
  stickyMisc:         { leftCqw: 93, topCqw: 35.6, widthCqw: 14.6, fontCqw: 1.7, rot: 1.5 },
  // The hand reaching in for the memos. Scenery: placed on the STAGE (cqw/cqh) rather
  // than on the paper, so it stays anchored to the bottom-right corner of the screen
  // while the paper tilts behind it. leftCqw/topCqh are its centre.
  // The animated hand (Home.jsx, ANIMATED_HAND), at its RESTING spot. The image is the
  // hand and the start of the forearm (frames cut from a video, see ideas/hand-crumple),
  // shown big, so the box hangs well off the bottom-right: only the hand peeks in, and
  // the cut end of the arm stays off-screen wherever it travels.
  hand:               { leftCqw: 128.7, topCqh: 147.7, widthCqw: 123.3, rot: 0 },
}

// Where the crumpled ball — and the fist holding it — settles after the grab, in
// cqw/cqh of the stage. Low and to the right so the fist stays clear of the memos.
export const HAND_HOLD = { leftCqw: 70, topCqh: 90 }

export const STATIC_HAND = { leftCqw: 86.4, topCqh: 77.1, widthCqw: 36, rot: 0 }

// Human labels + which numeric fields each element exposes in the editor.
export const FIELDS = {
  title:     ['leftCqw', 'topCqw', 'fontCqw', 'rot'],
  notes:     ['leftCqw', 'topCqh', 'widthCqw', 'rot'],
  notesPara1: ['leftCqw', 'topCqw', 'widthCqw', 'rot'],
  notesPara2: ['leftCqw', 'topCqw', 'widthCqw', 'rot'],
  contactText: ['leftCqw', 'topCqw', 'widthCqw', 'rot'],
  cv:        ['leftCqw', 'topCqw', 'widthCqw', 'rot'],
  cvText:    ['leftCqw', 'topCqw', 'fontCqw', 'rot'],
  stickyProjects:     ['leftCqw', 'topCqw', 'widthCqw', 'fontCqw', 'rot'],
  stickyPublications: ['leftCqw', 'topCqw', 'widthCqw', 'fontCqw', 'rot'],
  stickyMisc:         ['leftCqw', 'topCqw', 'widthCqw', 'fontCqw', 'rot'],
  hand:      ['leftCqw', 'topCqh', 'widthCqw', 'rot'],
}

/* Bumped from 'homeSceneLayout' when the desk was rebuilt around the sticky-memo nav
   (Sep 2026). The element set changed outright — the character and its eyes are gone,
   the nav is new, and the title moved onto the paper and swapped topCqh for topCqw — so
   a v1 save merged into the new defaults would half-apply and look broken. Old saves are
   simply ignored; the old desk values live in components/HomeCharacter.jsx (ARCHIVED_LAYOUT). */
const KEY = 'homeSceneLayout.v2'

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

function mergeLayout(base, over) {
  const out = {}
  for (const k of Object.keys(base)) out[k] = { ...base[k], ...(over?.[k] || {}) }
  return out
}

export function loadLayout() {
  try {
    const saved = migrateLegacy(JSON.parse(localStorage.getItem(KEY) || 'null'))
    if (saved) return mergeLayout(DEFAULT_LAYOUT, saved)
  } catch {
    /* ignore malformed storage */
  }
  return mergeLayout(DEFAULT_LAYOUT, null)
}

export function saveLayout(layout) {
  try {
    localStorage.setItem(KEY, JSON.stringify(layout))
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
