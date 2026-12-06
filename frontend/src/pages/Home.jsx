import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import SceneEditor from '../tools/SceneEditor'
import CrumpleNote from '../components/CrumpleNote'
import { getSnapshot } from '../components/crumpleSnapshot'
import { loadLayout, saveLayout, DEFAULT_LAYOUT, STATIC_HAND, HAND_HOLD, isNoteKey, newNote, NOTE_PREFIX, viewFor, applyEdit, NEW_TALL_NOTE, SHAPE_KEYS } from '../data/homeScene'
import { PUB_FRAME_READY, routeTrail } from '../data/pageHandoff'
import Publications from './Publications'
import Projects from './Projects'
import Misc from './Misc'
import News from './News'
import '../styles/home.css'

// Nav — written on the page with a hand-drawn arrow each (notebook-home's style).
const NAV_LINKS = [
  { key: 'navProjects', label: 'projects', to: '/projects' },
  { key: 'navPublications', label: 'publications', to: '/publications' },
  { key: 'navMisc', label: 'misc', to: '/misc' },
  { key: 'navNews', label: 'news', to: '/news' },
]
// Hand-drawn arrows, slightly different each line, like real handwriting (reused in turn).
const ARROWS = [
  ['M2 11.5 C 9 10.2, 17 11.8, 29 10.4', 'M22.5 4.5 C 25.5 7, 27.5 8.6, 30.5 10.2 C 27.4 12.1, 25 13.9, 22.8 16.4'],
  ['M2 10.8 C 10 11.6, 18 10.2, 29 10.9', 'M23 5 C 25.8 7.3, 27.9 8.9, 30.4 10.8 C 27.6 12.6, 25.2 14.2, 23.4 16.8'],
  ['M2 11 C 8 10.4, 18 11.4, 29.2 10.2', 'M22.2 4.2 C 25.2 6.8, 27.6 8.5, 30.6 10.1 C 27.3 12.2, 25.1 14.1, 23 16.6'],
]

// Note text → ink. Plain text with [label](url) links and line breaks (as typed in
// /?edit). A space before a smiley is made non-breaking so ":)" never wraps onto a
// line of its own. External links open in a new tab; mailto: and site links don't.
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g
const keepSmileys = (str) => str.replace(/ (?=[:;]-?[()DPp](?![\w]))/g, '\u00a0')
// A line that starts with a dash ("—" or "–", with or without a space after it, or "- ")
// is a list item: the dash hangs in the margin and wrapped lines indent to the text
// after it.
const DASH_ITEM = /^\s*(?:([—–])\s*|(-)\s+)/
function renderInk(text = '') {
  return text.split('\n').map((line, li) => {
    const m = line.match(DASH_ITEM)
    if (m) {
      return (
        <span key={li} className="hs-item">
          <span className="hs-bullet">{m[1] || m[2]}</span>
          {inkLine(line.slice(m[0].length), li)}
        </span>
      )
    }
    return <span key={li} className="hs-line">{line ? inkLine(line, li) : '\u00a0'}</span>
  })
}
function inkLine(line, li) {
    const out = []
    let last = 0
    for (const m of line.matchAll(LINK)) {
      if (m.index > last) out.push(keepSmileys(line.slice(last, m.index)))
      const [, label, href] = m
      const external = /^https?:/i.test(href)
      out.push(
        <a key={`a${li}-${m.index}`} href={href} {...(external && { target: '_blank', rel: 'noopener noreferrer' })}>
          {label}
        </a>,
      )
      last = m.index + m[0].length
    }
    if (last < line.length) out.push(keepSmileys(line.slice(last)))
    return out
}

// Text is sized in paper units (1/1347 of the sheet) so that a block placed on a ruled
// line has its baselines on the rules (48 units apart). Placement is free, no snapping
// (the rules sit every ≈48 units from y = 167; see homeScene.js).
// size / lineHeight are percentages from the editor (100 = the standard size/spacing).
const pct = (v) => (v ?? 100) / 100

// The hand. ANIMATED_HAND switches between the two versions:
//   true  — frames cut from a video (see ideas/hand-crumple): clicking it reaches out to
//           the middle of the screen, the note crumples as it arrives, the fist closes
//           on it and pulls back to the corner with the ball. Opens again on restore.
//   false — the original static photo (hand.png) at its original spot; clicking it just
//           crumples the note. Its placement is STATIC_HAND in data/homeScene.js.
const ANIMATED_HAND = true

// The animated hand's sprite sheet: HAND_FRAMES frames (open hand → fist) in HAND_COLS
// columns. Regenerate with ideas/hand-crumple/key.py.
const HAND_FRAMES = 35
const HAND_COLS = 5
const HAND_ROWS = Math.ceil(HAND_FRAMES / HAND_COLS)
const HAND_SPRITE = '/images/home/hand-crumple.webp'
const HAND_ASPECT = 599 / 640  // height / width of one frame
// The point in the frame (fractions of its width/height) where the fist grips —
// what reaches for the middle of the note, and what the ball sits in afterwards.
const HAND_GRIP = { x: 0.2, y: 0.45 }
// The grab. The hand travels out for REACH_MS with the fingers starting to curl, the
// note is crumpled as it arrives, and the fist closes over CLOSE_MS. From then on the
// hand simply follows the ball (CrumpleNote reports where it is every frame), so it
// carries the wad into the corner with no timing of its own to drift out of step.
const HAND_REACH_MS = 420
const HAND_CLOSE_MS = 700
const HAND_REACH_FRAME = 6     // how far the fingers have curled on arrival
// Letting go when the note is smoothed out: the fist opens and the hand slides home.
const HAND_OPEN_MS = 900
const HAND_RELEASE_MS = 750
// Sliding in from out of sight to its peeking spot (matches .hs-hand's transition).
const HAND_PEEK_MS = 220
// A beat before it leaves when the pointer leaves the nav/hand — just long enough that
// moving from one nav link to the next doesn't make it twitch. Moving onto the hand
// while it slides away brings it back.
const HAND_PEEK_LINGER_MS = 60
// Leaving through the nav: the page is crumpled (by the hand, or on its own on phones),
// and the next page opens the moment the ball comes to rest — no fade to a blank
// screen in between. If the crumple can't run (no WebGL, say), the page opens anyway
// after LEAVE_FALLBACK_MS.
const LEAVE_FALLBACK_MS = 3200
// Coming back to Home after leaving through the nav: the page starts as the ball, held
// in the hand; after ARRIVE_HOLD_MS the hand lets go and the ball unfolds back into the
// page (CrumpleNote.restore). Only when this visit already has a snapshot of the page
// (crumpleSnapshot.js) — on a fresh load the page just shows.
const ARRIVE_HOLD_MS = 250
const ARRIVE_SPRITE_WAIT_MS = 400
// Pages that are a separate document in an iframe (Publications) start loading in a
// frame behind the paper as soon as the crumple starts, so crumpling the paper reveals
// the page itself. That frame stays on top after the switch until the page's own frame
// has loaded (Publications.jsx fires PUB_FRAME_READY), so there's no blank moment.
// The other pages are React pages: a preview copy is drawn behind the paper instead
// (LEAVE_REVEAL), identical to the page that replaces it when the route changes.
const LEAVE_PRELOAD = { '/publications': '/publications-page/index.html' }
const LEAVE_REVEAL = { '/projects': Projects, '/misc': Misc, '/news': News }
// Coming back (see ARRIVE_HOLD_MS): the page just left, drawn under the paper while the
// ball unfolds over it.
const ARRIVE_UNDER = { '/publications': Publications, ...LEAVE_REVEAL }
const PRELOAD_HANDOFF_MAX_MS = 1500
// The ball, shrunk so it fits the fist and lands in it (CrumpleNote's ballScale).
const HAND_BALL_SCALE = 0.48 // 0.8 × the hand's 0.6 shrink, so the ball still fits the fist

const easeOut = (k) => 1 - (1 - k) ** 3
const easeInOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)
const clamp01 = (k) => Math.min(1, Math.max(0, k))

const CV_URL = 'https://drive.google.com/file/d/1Jgra7dpJOcXx_XTupPSd6WcpMObqTLVS/view?usp=drive_link'

/* The notes sheet on the desk, sized and tilted exactly like notebook-home's
   NotebookHome: the paper (1347×1101 units) is scaled so its clean area — 1091×726
   at (113, 186), centre (48.886%, 49.864%) — always covers the rotated stage, so no
   paper edge shows at any aspect ratio. cqw/cqh are the stage's (a size container).
   Everything on the paper is in cqw of the sheet, so it rides along. */
const NB_TILT = 4 // degrees, tilted to the left
// Paper size relative to notebook-home's exact cover fit. Below 1 the rules get denser
// (and everything written on the paper shrinks with it), but the sheet no longer quite
// covers the screen, so its ragged edges can show.
const NB_SCALE = 1
// How big the sheet must be to cover the screen: the larger of a width-driven and a
// height-driven size (notebook-home's numbers; the sheet's ragged edges stay off-screen).
const NB_COVER_W = 1.23465
const NB_COVER_H = 1.85537
// Which layout a window gets (homeScene.js): portrait → TALL; landscape squarer than
// TABLET_BELOW (iPads held sideways are 4:3 to ≈1.44) → TABLET; anything wider → WIDE.
const TABLET_BELOW = 1.5
// Fonts the home page's writing is set in; it fades in once they've loaded (or after
// FONT_WAIT_MAX_MS at most).
const HOME_FONTS = ['400 16px "Edu NSW ACT Foundation"', '400 16px "Benedict"', 'italic 300 16px "TT Moons"']
const FONT_SAMPLE = 'Rachel J. Kim — curriculum vitae'
const FONT_WAIT_MAX_MS = 2500
const getShape = () => {
  const a = window.innerWidth / window.innerHeight
  return a < 1 ? 'tall' : a < TABLET_BELOW ? 'tablet' : 'wide'
}
const SHAPE_LABEL = {
  wide: 'Wide layout (landscape, 3:2 or wider)',
  tablet: 'Tablet layout (landscape, square to 3:2 — iPads sideways)',
  tall: 'Tall layout (portrait, incl. phones)',
}
// WIDE: the sheet is sized by the window's width, so the whole composition scales with
// it and never crops — but it may not reach the top and bottom of a squarer window
// (below ≈ 16:10). Capped at the size it has at 16:10 (1.29 × the width), with a second
// sheet lying underneath (.hs-undersheet) filling those gaps.
// TABLET: the sheet keeps the size it has at the wide/tablet boundary (3:2) for the
// window's height, so the paper, its rules and the writing look the same as on a wide
// window, and the sides crop instead. Down to TABLET_FIT_ASPECT the tablet layout is
// placed to fit what's left; on even squarer windows the sheet scales with the width
// again, so nothing placed inside that box is ever cut off.
// TALL: the sheet covers the window, sized by its height; only a strip down its middle
// shows, which is what the tall layout is placed in.
const NB_WIDE_MAX = 1.29
// What a phone sees of the tall layout (≈ 9:19.5), outlined in the editor.
const PHONE_ASPECT = 0.46
const TABLET_FIT_ASPECT = 1.3
// The width the tablet layout is sized against (the hand uses it): the window's width at
// 3:2 for its height, not narrower than the window, not wider than TABLET_FIT_ASPECT allows.
const TABLET_EFFECTIVE_W = `max(100cqw, min(calc(100cqh * ${TABLET_BELOW}), calc(100cqw * ${(TABLET_BELOW / TABLET_FIT_ASPECT).toFixed(4)})))`
const tabletEffectiveWidth = (w, h) => Math.max(w, Math.min(h * TABLET_BELOW, w * TABLET_BELOW / TABLET_FIT_ASPECT))
function notebookSheetStyle(tilt, shape = 'wide') {
  const r = (tilt * Math.PI) / 180
  const c = Math.cos(r).toFixed(4)
  const s = Math.sin(r).toFixed(4)
  const byW = `calc((100cqw * ${c} + 100cqh * ${s}) * ${NB_COVER_W})`
  const byH = `calc((100cqw * ${s} + 100cqh * ${c}) * ${NB_COVER_H})`
  const byHCapped = shape === 'tall' ? byH : `min(${byH}, calc(100cqw * ${NB_WIDE_MAX}))`
  // Tablet: as wide as the window would be at 3:2 (see TABLET_EFFECTIVE_W).
  const byTablet = `calc((${TABLET_EFFECTIVE_W} * ${c} + 100cqh * ${s}) * ${NB_COVER_W})`
  return {
    left: '50%',
    top: '50%',
    width: shape === 'tablet' ? `calc(${NB_SCALE} * ${byTablet})` : `calc(${NB_SCALE} * max(${byW}, ${byHCapped}))`,
    transform: `translate(-48.886%, -49.864%) rotate(${-tilt}deg)`,
    transformOrigin: '48.886% 49.864%',
  }
}

/* Home — a single full-screen "desk" scene from Rachel's wireframe: one big sheet of
   lined paper, tilted, with everything written on it in one pen — the title, the intro,
   the contact line and the nav — plus the CV polaroid taped to it. A hand reaches in
   from the bottom-right and screws the page up.

   Element positions/sizes come from data/homeScene.js so they can be tuned live at
   /?edit (drag + the SceneEditor panel). Positions are fed to CSS as custom properties
   (--x/--y/--w/--rot/--font) so the mobile media query can still override them; the
   pieces on the paper are placed in cqw of the notes group, so they tilt and scale
   with it as one composition. */
export default function Home() {
  const { search } = useLocation()
  const navigate = useNavigate()
  const editMode = new URLSearchParams(search).has('edit')
  // wide | tablet | tall — which layout applies (see getShape). The editor edits that one too.
  const [shape, setShape] = useState(getShape)

  const [layout, setLayout] = useState(loadLayout)
  const [selected, setSelected] = useState('title')
  const [notePhase, setNotePhase] = useState('flat') // flat | crumpled | rested (the notes paper)
  const rootRef = useRef(null)
  const sceneRef = useRef(null)
  const notesRef = useRef(null)
  const notesInnerRef = useRef(null)
  const cvRef = useRef(null)
  const dragRef = useRef(null)
  const crumpleRef = useRef(null)
  const [handFrame, setHandFrame] = useState(0) // 0 = open hand … HAND_FRAMES-1 = fist
  const [handActive, setHandActive] = useState(false) // away from its resting spot
  // The hand stays out of sight until it's wanted: it peeks in from the corner while a
  // nav link (or the hand itself) is hovered or focused, and you click it to crumple the
  // page.
  const [handPeek, setHandPeekState] = useState(false)
  const handPeekRef = useRef(false)
  const peekTimerRef = useRef(0)
  const setHandPeek = (v) => {
    clearTimeout(peekTimerRef.current)
    handPeekRef.current = v
    setHandPeekState(v)
  }
  const peekIn = () => { if (!editMode) setHandPeek(true) }
  const peekOut = () => {
    if (editMode) return
    clearTimeout(peekTimerRef.current)
    peekTimerRef.current = setTimeout(() => {
      if (handModeRef.current === 'rest') setHandPeek(false)
    }, HAND_PEEK_LINGER_MS)
  }
  const peekHandlers = {
    onPointerEnter: (e) => { if (e.pointerType === 'mouse') peekIn() },
    onPointerLeave: (e) => { if (e.pointerType === 'mouse') peekOut() },
    onFocus: peekIn,
    onBlur: peekOut,
  }
  // A ref, not state: the grab runs across awaits and frames, and must see the sprite
  // become ready mid-way rather than the value from when it was clicked.
  const handSpriteReadyRef = useRef(false)
  const handRef = useRef(null)
  const frontRef = useRef(null)
  const ballRestRef = useRef(null)
  const handAnimRef = useRef(0)
  const handFramesRef = useRef(0)
  const handFallbackRef = useRef(0)
  const handGenerationRef = useRef(0)
  const handModeRef = useRef('rest') // rest | warming | reaching | holding | releasing
  const handOffsetRef = useRef({ x: 0, y: 0 })
  const lastBallMoveRef = useRef(0)
  const prevPhaseRef = useRef('flat')
  // Where a nav click is heading while the page is crumpled away (null = staying).
  const leavingToRef = useRef(null)
  const leaveTimersRef = useRef([])

  // Elements positioned in cqw *inside* another element drag relative to that
  // parent's width (rather than in vw/vh against the viewport). Everything on the
  // paper is relative to the notes; only the notes group and the hand sit on the stage.
  const REL_PARENT = {
    title: notesRef, cv: notesRef, cvText: cvRef,
    navProjects: notesRef, navPublications: notesRef, navMisc: notesRef, navNews: notesRef,
  }
  const relParent = (key) => (isNoteKey(key) ? notesRef : REL_PARENT[key])

  // The writing waits for its fonts (the handwriting, the title's script and the CV
  // caption) and then fades in, so it never shows in a fallback face first and then
  // jumps. The paper shows straight away. Capped, so a slow font can't hide the page.
  const [fontsReady, setFontsReady] = useState(() => HOME_FONTS.every((f) => document.fonts?.check(f, FONT_SAMPLE)))
  useEffect(() => {
    if (fontsReady || !document.fonts) { setFontsReady(true); return }
    let done = false
    const show = () => { if (!done) { done = true; setFontsReady(true) } }
    Promise.all(HOME_FONTS.map((f) => document.fonts.load(f, FONT_SAMPLE))).then(show, show)
    const t = setTimeout(show, FONT_WAIT_MAX_MS)
    return () => { done = true; clearTimeout(t) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.body.classList.add('home-scene-body')
    return () => document.body.classList.remove('home-scene-body')
  }, [])

  // Load the hand's sprite sheet once the page has settled — it is ~0.7MB and only
  // needed when someone clicks the hand. Until it has decoded, a click still reaches
  // and crumples the note; the hand just stays open.
  useEffect(() => {
    if (editMode || !ANIMATED_HAND) return
    let cancelled = false
    const img = new Image()
    img.src = HAND_SPRITE
    const t = setTimeout(() => {
      img.decode().then(() => { if (!cancelled) handSpriteReadyRef.current = true }).catch(() => {})
    }, 600)
    return () => { cancelled = true; clearTimeout(t) }
  }, [editMode])

  // The animated hand is moved by offsetting it from its resting spot, in px, straight
  // onto the element (it changes every frame; no need to re-render for it).
  const setHandOffset = (x, y) => {
    handOffsetRef.current = { x, y }
    handRef.current?.style.setProperty('--hand-dx', `${x}px`)
    handRef.current?.style.setProperty('--hand-dy', `${y}px`)
  }
  // Where the grip point is, in viewport px, with the hand at rest. Worked out from the
  // layout rather than measured, so hover scaling or an offset in flight can't skew it.
  // (Assumes the hand is not rotated, which it isn't.)
  const gripAtRest = () => {
    const S = frontRef.current.getBoundingClientRect()
    const w = (hd.widthCqw / 100) * (shape === 'tall' ? S.height : shape === 'tablet' ? tabletEffectiveWidth(S.width, S.height) : S.width)
    const h = w * HAND_ASPECT
    return {
      x: S.left + (hd.leftCqw / 100) * S.width - w / 2 + HAND_GRIP.x * w,
      y: S.top + (hd.topCqh / 100) * S.height - h / 2 + HAND_GRIP.y * h,
    }
  }
  const playFrames = (from, to, ms, t0 = performance.now()) => {
    cancelAnimationFrame(handFramesRef.current)
    if (!handSpriteReadyRef.current) return
    const step = (now) => {
      const k = clamp01((now - t0) / ms)
      setHandFrame(Math.round(from + (to - from) * easeOut(k)))
      if (k < 1) handFramesRef.current = requestAnimationFrame(step)
    }
    handFramesRef.current = requestAnimationFrame(step)
  }

  // The grab (animated hand only): reach for the middle of the note, crumple it on
  // arrival, close the fist — then hold on, following the ball (onBallMove below).
  const grabNote = async () => {
    if (handModeRef.current !== 'rest' || notePhase !== 'flat') return
    // Make sure the crumple can start the moment the hand arrives. Normally it is
    // pre-warmed already; on a very quick first click this is a brief wait.
    handModeRef.current = 'warming'
    const generation = handGenerationRef.current
    let engine
    try {
      engine = await crumpleRef.current?.warm()
    } catch {
      if (generation === handGenerationRef.current) handModeRef.current = 'rest'
      return
    }
    if (generation !== handGenerationRef.current) return
    if (!engine) { handModeRef.current = 'rest'; return }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // On touch there was no hover: bring the hand into view first, then reach.
    if (!handPeekRef.current) {
      setHandPeek(true)
      if (!reduced) {
        await new Promise((res) => setTimeout(res, HAND_PEEK_MS))
        if (generation !== handGenerationRef.current) return
      }
    }
    const r = notesRef.current.getBoundingClientRect()
    const rest = gripAtRest()
    const to = { x: r.left + r.width / 2 - rest.x, y: r.top + r.height / 2 - rest.y }
    setHandActive(true)
    lastBallMoveRef.current = 0
    if (reduced) {
      handModeRef.current = 'holding'
      if (handSpriteReadyRef.current) setHandFrame(HAND_FRAMES - 1)
      crumpleRef.current?.crumple()
      return
    }
    handModeRef.current = 'reaching'
    playFrames(0, HAND_REACH_FRAME, HAND_REACH_MS)
    const t0 = performance.now()
    cancelAnimationFrame(handAnimRef.current)
    const step = (now) => {
      const k = easeOut(clamp01((now - t0) / HAND_REACH_MS))
      setHandOffset(to.x * k, to.y * k)
      if (k < 1) { handAnimRef.current = requestAnimationFrame(step); return }
      handModeRef.current = 'holding'
      playFrames(HAND_REACH_FRAME, HAND_FRAMES - 1, HAND_CLOSE_MS)
      crumpleRef.current?.crumple()
      // If the crumple never starts (no WebGL, say), don't leave the hand hanging.
      handFallbackRef.current = setTimeout(() => { if (handModeRef.current === 'holding' && !lastBallMoveRef.current) releaseHand() }, 2500)
    }
    handAnimRef.current = requestAnimationFrame(step)
  }

  // While holding, the grip sits on the ball wherever it is — through the crumple, the
  // drag into the corner, and any resize while it rests there.
  const onBallMove = (x, y) => {
    if (handModeRef.current !== 'holding') return
    lastBallMoveRef.current = performance.now()
    const rest = gripAtRest()
    setHandOffset(x - rest.x, y - rest.y)
  }

  // Let go: open the fist and slide back to the resting spot.
  function releaseHand() {
    handModeRef.current = 'releasing'
    playFrames(HAND_FRAMES - 1, 0, HAND_OPEN_MS)
    const from = handOffsetRef.current
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setHandOffset(0, 0); setHandFrame(0); handModeRef.current = 'rest'; setHandActive(false); setHandPeek(false)
      return
    }
    const t0 = performance.now()
    cancelAnimationFrame(handAnimRef.current)
    const step = (now) => {
      const k = easeInOut(clamp01((now - t0) / HAND_RELEASE_MS))
      setHandOffset(from.x * (1 - k), from.y * (1 - k))
      if (k < 1) { handAnimRef.current = requestAnimationFrame(step); return }
      handModeRef.current = 'rest'
      setHandActive(false)
      setHandPeek(false)
    }
    handAnimRef.current = requestAnimationFrame(step)
  }

  // Nav click: crumple the page, then fade the home out and open the page.
  const leftRef = useRef(false)
  const finishLeaving = () => {
    const to = leavingToRef.current
    if (!to || leftRef.current) return
    leftRef.current = true
    navigate(to, { state: { fromCrumple: true } })
  }
  const preloadRef = useRef(null)
  const preload = (to) => {
    const src = LEAVE_PRELOAD[to]
    if (!src || preloadRef.current) return
    const frame = document.createElement('iframe')
    frame.src = src
    frame.setAttribute('aria-hidden', 'true')
    frame.tabIndex = -1
    frame.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100dvh;border:0;pointer-events:none;z-index:-1;background:#fff'
    document.body.appendChild(frame)
    preloadRef.current = frame
  }
  const [leaving, setLeaving] = useState(null) // the route being left for

  // Arriving (see ARRIVE_HOLD_MS): decided before the first paint, so the flat page never
  // flashes up first.
  const [arriving, setArriving] = useState(false)
  const [underPage, setUnderPage] = useState(null) // the page left, under the unfolding ball
  const unfoldStartedRef = useRef(false)
  useLayoutEffect(() => {
    if (editMode || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!getSnapshot(notesInnerRef.current)) return
    setArriving(true)
    const from = routeTrail.current
    if (ARRIVE_UNDER[from]) setUnderPage(from)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // The page underneath goes once the paper has unfolded flat over it.
  useEffect(() => {
    if (notePhase !== 'flat') unfoldStartedRef.current = true
    else if (underPage && unfoldStartedRef.current) setUnderPage(null)
  }, [notePhase, underPage])
  useEffect(() => {
    if (!arriving) return
    let cancelled = false
    ;(async () => {
      const crumple = crumpleRef.current
      const engine = await crumple?.warm().catch(() => null)
      if (cancelled) return
      if (!engine) { setArriving(false); return }
      if (handRef.current && ANIMATED_HAND) {
        // The hand's sprite (for the fist) is usually cached from the last visit.
        if (!handSpriteReadyRef.current) {
          const img = new Image()
          img.src = HAND_SPRITE
          await Promise.race([img.decode().then(() => { handSpriteReadyRef.current = true }).catch(() => {}),
            new Promise((res) => setTimeout(res, ARRIVE_SPRITE_WAIT_MS))])
          if (cancelled) return
        }
        handModeRef.current = 'holding' // the ball's placement now moves the hand onto it
        setHandActive(true)
        setHandPeek(true)
        if (handSpriteReadyRef.current) setHandFrame(HAND_FRAMES - 1)
      }
      const ok = await crumpleRef.current?.arrive()
      if (cancelled) return
      if (ok) {
        // Let go: rested → crumpled releases the hand (the effect below), and the ball
        // is tossed back and unfolds. (Cleared on unmount with the leave timers.)
        leaveTimersRef.current.push(setTimeout(() => crumpleRef.current?.restore(), ARRIVE_HOLD_MS))
      } else {
        handModeRef.current = 'rest'; setHandActive(false); setHandPeek(false)
        setArriving(false); setUnderPage(null)
      }
    })()
    return () => { cancelled = true }
  }, [arriving])
  // Hand the hiding of the flat page over to notePhase once it has caught up (it
  // arrives a render later, via onPhaseChange) — so the flat page never flashes.
  useEffect(() => {
    if (arriving && notePhase !== 'flat') setArriving(false)
  }, [arriving, notePhase])
  const leaveTo = (to) => {
    if (leavingToRef.current) return
    leavingToRef.current = to
    preload(to)
    setLeaving(to)
    setHandPeek(false)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || notePhase !== 'flat') {
      finishLeaving()
      return
    }
    if (handRef.current) grabNote()
    else crumpleRef.current?.crumple()
    leaveTimersRef.current.push(setTimeout(finishLeaving, LEAVE_FALLBACK_MS))
  }
  // The crumpled ball has come to rest (in the fist, or on its own): go.
  useEffect(() => {
    if (notePhase === 'rested' && leavingToRef.current) finishLeaving()
  })
  useEffect(() => () => {
    leaveTimersRef.current.forEach(clearTimeout)
    const frame = preloadRef.current
    if (!frame) return
    // Hand over to the next page: keep the preloaded copy on top until its own frame is in.
    frame.style.zIndex = '10'
    const done = () => { frame.remove(); window.removeEventListener(PUB_FRAME_READY, done) }
    window.addEventListener(PUB_FRAME_READY, done)
    setTimeout(done, PRELOAD_HANDOFF_MAX_MS)
  }, [])

  // Let go as the note is smoothed back out (rested → crumpled), however the restore
  // was started — clicking the ball or the fist.
  useEffect(() => {
    const prev = prevPhaseRef.current
    prevPhaseRef.current = notePhase
    if (ANIMATED_HAND && prev === 'rested' && notePhase === 'crumpled') releaseHand()
  })
  useEffect(() => {
    if (notePhase === 'flat') {
      cancelAnimationFrame(handAnimRef.current)
      cancelAnimationFrame(handFramesRef.current)
      clearTimeout(handFallbackRef.current)
      handModeRef.current = 'rest'
      handOffsetRef.current = { x: 0, y: 0 }
      handRef.current?.style.removeProperty('--hand-dx')
      handRef.current?.style.removeProperty('--hand-dy')
      setHandFrame(0)
      setHandActive(false)
      setHandPeek(false)
    }
  }, [notePhase])
  useEffect(() => {
    handGenerationRef.current += 1
    handModeRef.current = 'rest'
    handOffsetRef.current = { x: 0, y: 0 }
    prevPhaseRef.current = 'flat'
    setHandFrame(0)
    setHandActive(false)
    setHandPeek(false)
    setNotePhase('flat')
    handRef.current?.style.removeProperty('--hand-dx')
    handRef.current?.style.removeProperty('--hand-dy')
    if (rootRef.current) rootRef.current.scrollTop = 0
    return () => {
      handGenerationRef.current += 1
      clearTimeout(peekTimerRef.current)
      cancelAnimationFrame(handAnimRef.current)
      cancelAnimationFrame(handFramesRef.current)
      clearTimeout(handFallbackRef.current)
    }
  }, [shape])

  useEffect(() => {
    const onResize = () => setShape(getShape())
    window.addEventListener('resize', onResize)
    onResize()
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const round = (n) => Math.round(n * 1000) / 1000 // fine enough to read as continuous
  const update = (key, patch) => setLayout((L) => applyEdit(L, key, patch, shape))
  // What the scene draws: the layout for the current shape.
  const view = viewFor(layout, shape)

  // Drag-to-move in edit mode. Top-level groups move in the stage's cqw (x) / cqh (y);
  // elements inside another (the title, notes text, memos, …) move in cqw against their
  // parent's width for both axes. Pointer capture keeps the drag alive off-element.
  const dragProps = (key) => {
    if (!editMode) return {}
    return {
      'data-edit': key,
      onPointerDown: (e) => {
        e.preventDefault()
        e.stopPropagation()
        e.currentTarget.setPointerCapture?.(e.pointerId)
        const el = view[key]
        const parentRef = relParent(key)
        const stage = sceneRef.current?.getBoundingClientRect()
        const parentW = parentRef?.current?.getBoundingClientRect().width || 1
        dragRef.current = {
          key,
          rel: !!parentRef,
          startX: e.clientX,
          startY: e.clientY,
          sx: el.leftCqw,
          sy: parentRef ? el.topCqw : el.topCqh,
          divX: parentRef ? parentW : stage?.width || 1,
          divY: parentRef ? parentW : stage?.height || 1,
        }
        setSelected(key)
      },
      onPointerMove: (e) => {
        const d = dragRef.current
        if (!d || d.key !== key) return
        const dx = ((e.clientX - d.startX) / d.divX) * 100
        const dy = ((e.clientY - d.startY) / d.divY) * 100
        update(key, d.rel
          ? { leftCqw: round(d.sx + dx), topCqw: round(d.sy + dy) }
          : { leftCqw: round(d.sx + dx), topCqh: round(d.sy + dy) })
      },
      onPointerUp: (e) => {
        dragRef.current = null
        e.currentTarget.releasePointerCapture?.(e.pointerId)
      },
    }
  }

  const sel = (key) => (editMode && selected === key ? ' is-selected' : '')

  const t = view.title
  const noteKeys = Object.keys(view).filter(isNoteKey)
  const cvg = view.cv
  const cvt = view.cvText
  const hd = ANIMATED_HAND ? view.hand : STATIC_HAND
  // A note's placement (also used by its crease wash).
  const noteStyle = (nt) => ({
    left: `${nt.leftCqw}cqw`,
    top: `${nt.topCqw}cqw`,
    width: `${nt.widthCqw}cqw`,
    transform: `rotate(${nt.rot || 0}deg)`,
    '--s': pct(nt.size),
    '--lh': pct(nt.lineHeight),
  })
  // The hand's size follows the paper: the window's width when wide, its height when
  // tall (so in the tall layout its widthCqw is really a % of the height).
  const handW = (pc) => (shape === 'tall' ? `${pc}cqh` : shape === 'tablet' ? `calc(${TABLET_EFFECTIVE_W} * ${pc / 100})` : `${pc}cqw`)

  return (
    <div
      ref={rootRef}
      data-layout="desktop"
      data-shape={shape}
      className={`home-scene${editMode ? ' editing' : ''}${fontsReady ? ' fonts-ready' : ''}${leaving || underPage ? ' is-leaving' : ''}`}
      onContextMenu={(e) => {
        // Block the right-click "Save image…" menu on the artwork + title so the
        // individual pieces can't be lifted (long-press callout is disabled in CSS).
        // Links keep their menu. Skip in the editor so dragging is unaffected.
        if (!editMode && e.target.closest('img, .hs-title')) e.preventDefault()
      }}
    >

      <div ref={sceneRef} className="hs-stage">
      {/* A second crumpled sheet under the notebook page (same paper, flipped and turned
          the other way, no rules), covering the whole window. Only seen where the page
          doesn't reach — the top/bottom of squarer landscape windows — so no desk
          shows there. It goes with the page when the page is crumpled. */}
      {notePhase === 'flat' && !arriving && (
        <img
          className="hs-undersheet"
          src="/images/home/notebook/paper.webp"
          alt=""
          draggable="false"
          style={{ ...notebookSheetStyle(-2.5, 'tall'), transform: 'translate(-50%, -50%) rotate(2.5deg) scale(-1.3, 1.3)', transformOrigin: '50% 50%' }}
        />
      )}
      {/* Notes: the lined-paper sheet that the whole scene is written on. Everything
          placed in cqw of this group tilts and scales with it as one piece. */}
      <div
        ref={notesRef}
        className={`hs-notes${sel('notes')}${notePhase === 'flat' && !arriving ? '' : ' is-crumpled'}`}
        style={notebookSheetStyle(NB_TILT, shape)}
      >
        {/* Everything printed on the paper lives in this inner box. It has the same
            geometry as .hs-notes (so the cqw-placed children are unaffected) but carries
            none of the group's transform — which is what CrumpleNote rasterises,
            un-rotated. The title is in here too: it is written on the sheet, so it
            crumples away with it. */}
        <div ref={notesInnerRef} className="hs-notes-inner">
        {/* Paper photo with its rules removed, plus the rules redrawn as vectors on top
            (from the notebook-home pipeline), so the lines stay sharp at any size. */}
        <img className="hs-notes-bg" src="/images/home/notebook/paper.webp" alt="" draggable="false" />
        {/* Under the writing, the paper's creases are softened (an invisible copy of each
            block with a blurred white wash), so deep folds don't read as smudges behind
            the thin ink. Below the rules, which stay crisp. */}
        {noteKeys.map((k) => (
          <p key={`calm-${k}`} className="hs-text hs-calm" style={noteStyle(view[k])} aria-hidden="true" inert>
            {renderInk(view[k].text)}
          </p>
        ))}
        {/* Phones (the tall layout) get the rules 0.8× as far apart — lines-dense.svg is
            drawn between the original rules, so it bends with the same creases — to
            suit the smaller writing there. */}
        <img className="hs-notes-lines" src={shape === 'tall' ? '/images/home/notebook/lines-dense.svg' : '/images/home/notebook/lines.svg'} alt="" draggable="false" />

        {/* Everything written on the page is ink in one hand (Edu NSW ACT Foundation), sized in paper
            units so each line sits on a ruled line — notebook-home's approach. Blocks
            are placed in cqw of the sheet at /?edit, freely (no snapping). */}

        {/* Title — your signature face (Benedict), two rules tall, in the same ink */}
        <h1
          className={`hs-title hs-ink${sel('title')}`}
          style={{ left: `${t.leftCqw}cqw`, top: `${t.topCqw}cqw`, transform: `rotate(${t.rot || 0}deg)`, color: t.color, '--s': pct(t.size) }}
          {...dragProps('title')}
        >
          Rachel J. Kim
        </h1>

        {/* Notes — every block of writing (the intro, the contact line, anything added
            at /?edit), each placed on the paper. */}
        {noteKeys.map((k) => {
          const nt = view[k]
          return (
            <p
              key={k}
              className={`hs-text hs-ink${sel(k)}`}
              data-note={k}
              style={{ ...noteStyle(nt), color: nt.color }}
              onClickCapture={(e) => { if (editMode) e.preventDefault() }}
              {...dragProps(k)}
            >
              {renderInk(nt.text)}
            </p>
          )
        })}

        {/* CV: profile polaroid + "curriculum vitae" caption (together a link to the CV).
            Placed in cqw relative to the paper, so it moves and scales with the notes. */}
        <a
          ref={cvRef}
          className={`hs-cv${sel('cv')}`}
          style={{ left: `${cvg.leftCqw}cqw`, top: `${cvg.topCqw}cqw`, width: `${cvg.widthCqw}cqw`, transform: `rotate(${cvg.rot || 0}deg)` }}
          href={CV_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Rachel's CV (opens in a new tab)"
          onClick={(e) => { if (editMode) e.preventDefault() }}
          {...dragProps('cv')}
        >
          <img className="hs-cv-img" src="/images/home/profile-polaroid.png" alt="Rachel at her graduation" draggable="false" />
          <span
            className={`hs-cv-text${sel('cvText')}`}
            style={{ left: `${cvt.leftCqw}cqw`, top: `${cvt.topCqw}cqw`, fontSize: `${cvt.fontCqw}cqw`, '--rot': `${cvt.rot || 0}deg`, color: cvt.color }}
            {...dragProps('cvText')}
          >
            curriculum vitae (Jul. 2026)
          </span>
        </a>

        {/* Nav — written on the page in the same pen, each with a hand-drawn arrow
            (notebook-home's nav). Each link is its own piece, placed separately at
            /?edit; on the desk the <nav>/<ul> wrappers are display: contents, so the
            items position against the paper. Ink on the paper, so it crumples with it. */}
        <nav className="hs-nav" aria-label="Main">
          <ul>
            {NAV_LINKS.map((l, i) => (
              <li
                key={l.to}
                className={`hs-navitem hs-ink${sel(l.key)}`}
                style={{ left: `${view[l.key].leftCqw}cqw`, top: `${view[l.key].topCqw}cqw`, transform: `rotate(${view[l.key].rot || 0}deg)`, color: view[l.key].color, '--s': pct(view[l.key].size) }}
                {...dragProps(l.key)}
              >
                <Link
                  to={l.to}
                  onClick={(e) => {
                    if (editMode) { e.preventDefault(); return }
                    // Let a new-tab / new-window click through as a normal link.
                    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                    e.preventDefault()
                    leaveTo(l.to)
                  }}
                  {...peekHandlers}
                >
                  <svg className="hs-arrow" aria-hidden="true" viewBox="0 0 34 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d={ARROWS[i % ARROWS.length][0]} />
                    <path d={ARROWS[i % ARROWS.length][1]} />
                  </svg>
                  <span className="hs-navtxt">{l.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>


        </div>
      </div>

      {/* Where the crumpled ball lands when the animated hand carries it off (CrumpleNote
          rests it ON this point, and the fist follows the ball there). Invisible. */}
      {ANIMATED_HAND && (
        <span
          ref={ballRestRef}
          className="hs-ball-rest"
          style={{ left: `${HAND_HOLD.leftCqw}cqw`, top: `${HAND_HOLD.topCqh}cqh` }}
          aria-hidden="true"
        />
      )}

      {/* Editing the tablet layout: the strip every tablet-shaped window shows. The sheet
          keeps its size here and the sides crop, so the squarest tablet shape
          (TABLET_FIT_ASPECT) sees the least — keep things inside this box and every
          tablet shows them. */}
      {editMode && shape === 'tablet' && (
        <div className="hs-tablet-guide" style={{ width: `min(100cqw, calc(100cqh * ${TABLET_FIT_ASPECT}))` }} aria-hidden="true">
          <span>tablet — always visible inside this box</span>
        </div>
      )}

      {/* Editing the tall layout: what a phone screen shows of it. The sheet scales with
          the window's height here, so this strip is the same part of the paper on any
          tall window — keep things inside it and they show on phones too. */}
      {editMode && shape === 'tall' && (
        <div className="hs-phone-guide" style={{ width: `calc(100cqh * ${PHONE_ASPECT})` }} aria-hidden="true">
          <span>phone</span>
        </div>
      )}

      </div>

      {/* Front layer: a second box with exactly the stage's geometry, stacked ABOVE the
          crumple overlay (CrumpleNote portals onto <body> at z-index 30), so the hand
          stays in front of the paper while it grabs it and holds the ball afterwards.
          It cannot live in .hs-stage — the stage is a size container, which makes it a
          stacking context, so nothing inside it can rise above the overlay. The layer
          itself takes no pointer; the hand inside does. */}
      <div ref={frontRef} className="hs-stage hs-stage--front">
        {/* The hand reaching in from the corner — and the crumple control. It grows a
            little under the cursor, the same tell the memos give. A real <button>, not a
            decorative image: it does something, so it should be reachable and announced
            like anything else that does something.

            Animated (ANIMATED_HAND): clicking it reaches out to the middle of the screen
            and screws the note up (see grabNote); clicking the fist, or the ball, smooths
            it back out and the hand opens again. The image is a whole forearm and much
            bigger than the hand in it, so the box itself ignores the pointer and only the
            .hs-hand-hit patch over the hand takes clicks and hover.

            It sits on the stage rather than on the paper, so it keeps its place in the
            corner while the sheet tilts behind it. */}
        {ANIMATED_HAND ? (
          <button
            type="button"
            ref={handRef}
            className={`hs-hand hs-hand--animated${sel('hand')}${handActive ? ' is-active' : ''}${handPeek || handActive || editMode ? ' is-peek' : ''}`}
            style={{ '--x': `${hd.leftCqw}cqw`, '--y': `${hd.topCqh}cqh`, '--w': handW(hd.widthCqw), '--rot': `${hd.rot || 0}deg` }}
            aria-label={notePhase === 'flat' ? 'Screw up the note' : 'Smooth the note back out'}
            onFocus={peekIn}
            onBlur={peekOut}
            onClick={() => {
              if (editMode) return
              if (notePhase === 'rested') crumpleRef.current?.restore()
              else grabNote()
            }}
            {...dragProps('hand')}
          >
            {/* Kept in the layout (it sets the button's height) but hidden while a sprite
                frame is up, or the open fingers would show around the closing ones. */}
            <img src="/images/home/hand-open.webp" alt="" draggable="false" style={handFrame > 0 ? { visibility: 'hidden' } : undefined} />
            {handFrame > 0 && (
              <span
                className="hs-hand-anim"
                aria-hidden="true"
                style={{
                  backgroundImage: `url(${HAND_SPRITE})`,
                  backgroundSize: `${HAND_COLS * 100}% ${HAND_ROWS * 100}%`,
                  backgroundPosition: `${((handFrame % HAND_COLS) / (HAND_COLS - 1)) * 100}% ${(Math.floor(handFrame / HAND_COLS) / (HAND_ROWS - 1)) * 100}%`,
                }}
              />
            )}
            <span className="hs-hand-hit" aria-hidden="true" {...(!editMode && { onPointerEnter: peekHandlers.onPointerEnter, onPointerLeave: peekHandlers.onPointerLeave })} />
          </button>
        ) : (
          <button
            type="button"
            className={`hs-hand${sel('hand')}`}
            style={{ '--x': `${hd.leftCqw}cqw`, '--y': `${hd.topCqh}cqh`, '--w': handW(hd.widthCqw), '--rot': `${hd.rot || 0}deg` }}
            aria-label="Screw up the note"
            onClick={() => { if (!editMode) crumpleRef.current?.crumple() }}
            {...dragProps('hand')}
          >
            <img src="/images/home/hand.png" alt="" draggable="false" />
          </button>
        )}
      </div>

      {/* A page drawn under the paper: the one being left for (React pages — see
          LEAVE_REVEAL), or the one just left while the ball unfolds back (ARRIVE_UNDER). */}
      {(() => {
        const path = leaving ? (LEAVE_REVEAL[leaving] && leaving) : underPage
        if (!path) return null
        const Page = leaving ? LEAVE_REVEAL[path] : ARRIVE_UNDER[path]
        return createPortal(<div className="hs-reveal"><Page preview={path} /></div>, document.body)
      })()}

      {!editMode && (
        <CrumpleNote
          key={shape}
          ref={crumpleRef}
          sourceRef={notesInnerRef}
          onPhaseChange={setNotePhase}
          restHint="put it back?"
          {...(ANIMATED_HAND && {
            restRef: ballRestRef,
            restAt: 'centre',
            ballScale: HAND_BALL_SCALE,
            onBallMove,
          })}
        />
      )}

      {editMode && (
        <SceneEditor
          layout={view}
          shapeLabel={SHAPE_LABEL[shape]}
          selected={selected}
          onSelect={setSelected}
          onChange={update}
          onSave={() => saveLayout(layout)}
          onCopy={() => navigator.clipboard?.writeText(JSON.stringify(layout, null, 2))}
          onRevert={() => setLayout(loadLayout())}
          onDefaults={() => setLayout(structuredClone(DEFAULT_LAYOUT))}
          onAddNote={() => {
            const key = `${NOTE_PREFIX}${Date.now().toString(36)}`
            setLayout((L) => ({
              ...L,
              [key]: newNote(),
              tall: { ...L.tall, [key]: { ...NEW_TALL_NOTE } }, // phones: start inside the phone strip
            }))
            setSelected(key)
          }}
          onDeleteNote={(key) => {
            setLayout((L) => {
              const { [key]: _gone, ...rest } = L
              const out = { ...rest }
              for (const sk of SHAPE_KEYS) {
                const { [key]: _gone2, ...keep } = L[sk] || {}
                out[sk] = keep
              }
              return out
            })
            setSelected('title')
          }}
          onSaveSite={async () => {
            saveLayout(layout)
            const res = await fetch('/__home-layout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(layout, null, 2),
            })
            return res.ok
          }}
        />
      )}
    </div>
  )
}
