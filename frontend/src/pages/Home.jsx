import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import SceneEditor from '../tools/SceneEditor'
import CrumpleNote from '../components/CrumpleNote'
import StickyNav from '../components/StickyNav'
import HomeCharacter, { ARCHIVED_LAYOUT } from '../components/HomeCharacter'
import { loadLayout, saveLayout, DEFAULT_LAYOUT, STATIC_HAND, HAND_HOLD } from '../data/homeScene'
import '../styles/home.css'

// Nav — three sticky memos stuck to the top-right of the paper. Order here is the
// order in the wireframe, top to bottom, and each keeps its own colour of memo.
const NAV_STICKIES = [
  { key: 'stickyProjects', label: 'Projects', to: '/projects', color: 'green' },
  { key: 'stickyPublications', label: 'Publications', to: '/publications', color: 'pink' },
  { key: 'stickyMisc', label: 'misc', to: '/misc', color: 'yellow' },
]

// The phone layout's breakpoint, mirrored from home.css — it decides whether the
// hand is on screen, and so whether the paper or the hand is the crumple control.
const PHONE = '(max-aspect-ratio: 1/1), (max-width: 520px)'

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
// The ball, shrunk so it fits the fist and lands in it (CrumpleNote's ballScale).
const HAND_BALL_SCALE = 0.8

const easeOut = (k) => 1 - (1 - k) ** 3
const easeInOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)
const clamp01 = (k) => Math.min(1, Math.max(0, k))

const CV_URL = 'https://drive.google.com/file/d/1Jgra7dpJOcXx_XTupPSd6WcpMObqTLVS/view?usp=drive_link'

/* Home — a single full-screen "desk" scene from Rachel's wireframe: one big sheet of
   lined paper, tilted, with everything written on it — the title, the intro, the
   contact line, the CV polaroid — and the nav on three sticky memos in the top-right
   corner. A hand reaches in from the bottom-right for them.

   Element positions/sizes come from data/homeScene.js so they can be tuned live at
   /?edit (drag + the SceneEditor panel). Positions are fed to CSS as custom properties
   (--x/--y/--w/--rot/--font) so the mobile media query can still override them; the
   pieces on the paper are placed in cqw of the notes group, so they tilt and scale
   with it as one composition. */
export default function Home() {
  const { search } = useLocation()
  const editMode = new URLSearchParams(search).has('edit')

  const [layout, setLayout] = useState(loadLayout)
  const [selected, setSelected] = useState('notes')
  const [notePhase, setNotePhase] = useState('flat') // flat | crumpled | rested (the notes paper)
  const [pastHero, setPastHero] = useState(false) // phone: scrolled off the character screen
  const rootRef = useRef(null)
  const sceneRef = useRef(null)
  const notesRef = useRef(null)
  const notesInnerRef = useRef(null)
  const cvRef = useRef(null)
  const dragRef = useRef(null)
  const crumpleRef = useRef(null)
  const [handFrame, setHandFrame] = useState(0) // 0 = open hand … HAND_FRAMES-1 = fist
  const [handActive, setHandActive] = useState(false) // away from its resting spot
  // A ref, not state: the grab runs across awaits and frames, and must see the sprite
  // become ready mid-way rather than the value from when it was clicked.
  const handSpriteReadyRef = useRef(false)
  const handRef = useRef(null)
  const frontRef = useRef(null)
  const ballRestRef = useRef(null)
  const handAnimRef = useRef(0)
  const handModeRef = useRef('rest') // rest | warming | reaching | holding | releasing
  const handOffsetRef = useRef({ x: 0, y: 0 })
  const lastBallMoveRef = useRef(0)
  const prevPhaseRef = useRef('flat')

  // Elements positioned in cqw *inside* another element drag relative to that
  // parent's width (rather than in vw/vh against the viewport). Everything on the
  // paper is relative to the notes; only the notes group and the hand sit on the stage.
  const REL_PARENT = {
    title: notesRef, notesPara1: notesRef, notesPara2: notesRef,
    contactText: notesRef, cv: notesRef, cvText: cvRef,
    stickyProjects: notesRef, stickyPublications: notesRef, stickyMisc: notesRef,
  }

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
    const w = (hd.widthCqw / 100) * S.width
    const h = w * HAND_ASPECT
    return {
      x: S.left + (hd.leftCqw / 100) * S.width - w / 2 + HAND_GRIP.x * w,
      y: S.top + (hd.topCqh / 100) * S.height - h / 2 + HAND_GRIP.y * h,
    }
  }
  const playFrames = (from, to, ms, t0 = performance.now()) => {
    if (!handSpriteReadyRef.current) return
    const step = (now) => {
      const k = clamp01((now - t0) / ms)
      setHandFrame(Math.round(from + (to - from) * easeOut(k)))
      if (k < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  // The grab (animated hand only): reach for the middle of the note, crumple it on
  // arrival, close the fist — then hold on, following the ball (onBallMove below).
  const grabNote = async () => {
    if (handModeRef.current !== 'rest' || notePhase !== 'flat') return
    // Make sure the crumple can start the moment the hand arrives. Normally it is
    // pre-warmed already; on a very quick first click this is a brief wait.
    handModeRef.current = 'warming'
    const engine = await crumpleRef.current?.warm()
    if (!engine) { handModeRef.current = 'rest'; return }
    const r = notesRef.current.getBoundingClientRect()
    const rest = gripAtRest()
    const to = { x: r.left + r.width / 2 - rest.x, y: r.top + r.height / 2 - rest.y }
    setHandActive(true)
    lastBallMoveRef.current = 0
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
      setTimeout(() => { if (handModeRef.current === 'holding' && !lastBallMoveRef.current) releaseHand() }, 2500)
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
      setHandOffset(0, 0); setHandFrame(0); handModeRef.current = 'rest'; setHandActive(false)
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
    }
    handAnimRef.current = requestAnimationFrame(step)
  }

  // Let go as the note is smoothed back out (rested → crumpled), however the restore
  // was started — clicking the ball or the fist.
  useEffect(() => {
    const prev = prevPhaseRef.current
    prevPhaseRef.current = notePhase
    if (ANIMATED_HAND && prev === 'rested' && notePhase === 'crumpled') releaseHand()
  })
  useEffect(() => () => cancelAnimationFrame(handAnimRef.current), [])

  // The phone home scrolls (character screen → paper) but the desk must not. Overflow
  // going back to hidden keeps the scroll offset, so widening the window from a
  // scrolled phone layout would leave the desk shoved up. Reset it on the way out.
  useEffect(() => {
    const mq = window.matchMedia(PHONE)
    const onChange = () => {
      if (mq.matches) return
      if (rootRef.current) rootRef.current.scrollTop = 0
      setPastHero(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const round = (n) => Math.round(n * 10) / 10
  const update = (key, patch) => setLayout((L) => ({ ...L, [key]: { ...L[key], ...patch } }))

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
        const el = layout[key]
        const parentRef = REL_PARENT[key]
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

  const t = layout.title
  const n = layout.notes
  const p1 = layout.notesPara1
  const p2 = layout.notesPara2
  const ct = layout.contactText
  const cvg = layout.cv
  const cvt = layout.cvText
  const hd = ANIMATED_HAND ? layout.hand : STATIC_HAND

  return (
    <div
      ref={rootRef}
      className={`home-scene${editMode ? ' editing' : ''}${pastHero ? ' past-hero' : ''}`}
      onScroll={(e) => {
        // Phone: .home-scene is the snap scroller (character screen, then the paper).
        // Fade the scroll cue once we leave the character. The desk never scrolls.
        const el = e.currentTarget
        const past = el.scrollTop > el.clientHeight * 0.5
        setPastHero((p) => (p === past ? p : past))
      }}
      onContextMenu={(e) => {
        // Block the right-click "Save image…" menu on the artwork + title so the
        // individual pieces can't be lifted (long-press callout is disabled in CSS).
        // Links keep their menu. Skip in the editor so dragging is unaffected.
        if (!editMode && e.target.closest('img, .hs-title')) e.preventDefault()
      }}
    >
      {/* The stage: a box of one fixed aspect, scaled to fit the window and centred in
          it. EVERY piece of the scene is placed in cqw/cqh of this box, so the desk is
          one rigid picture that changes size with the window but never changes shape.

          It has to be its own element. Sizes were always in cqw, but vertical positions
          used to be in cqh of the window — two different rulers, so the gap between the
          hand and the memos it reaches for stretched by ~10% of the sheet's width as the
          window squared up. One box, both axes, no drift.

          The stage does NOT clip: the sheet is deliberately bigger than it and bleeds
          off every edge. .home-scene does the clipping, at the window. */}
      {/* Phone only: the first screen is the googly-eyed character on its own, and a
          swipe down snaps to the paper (the stage, below). Hidden on the desk in
          home.css. Its eyes keep the inline positions they had on the old desk — they
          are placed in cqw of the character, so they hold whatever size it is. */}
      {!editMode && (
        <section className="hs-hero" aria-label="Hello">
          <HomeCharacter
            eyeLStyle={{ left: `${ARCHIVED_LAYOUT.eyeL.leftCqw}cqw`, top: `${ARCHIVED_LAYOUT.eyeL.topCqw}cqw`, transform: `rotate(${ARCHIVED_LAYOUT.eyeL.rot}deg)` }}
            eyeRStyle={{ left: `${ARCHIVED_LAYOUT.eyeR.leftCqw}cqw`, top: `${ARCHIVED_LAYOUT.eyeR.topCqw}cqw`, transform: `rotate(${ARCHIVED_LAYOUT.eyeR.rot}deg)` }}
            eyeLSize={`${ARCHIVED_LAYOUT.eyeL.sizeCqw}cqw`}
            eyeRSize={`${ARCHIVED_LAYOUT.eyeR.sizeCqw}cqw`}
          />
          <span className="hs-scroll-cue" aria-hidden="true" />
        </section>
      )}

      <div ref={sceneRef} className="hs-stage">
      {/* Notes: the lined-paper sheet that the whole scene is written on. Everything
          placed in cqw of this group tilts and scales with it as one piece. */}
      <div
        ref={notesRef}
        className={`hs-notes${sel('notes')}${notePhase === 'flat' ? '' : ' is-crumpled'}`}
        style={{ '--x': `${n.leftCqw}cqw`, '--y': `${n.topCqh}cqh`, '--w': `${n.widthCqw}cqw`, '--rot': `${n.rot || 0}deg` }}
        {...dragProps('notes')}
      >
        {/* Everything printed on the paper lives in this inner box. It has the same
            geometry as .hs-notes (so the cqw-placed children are unaffected) but carries
            none of the group's transform — which is what CrumpleNote rasterises,
            un-rotated. The title is in here too: it is written on the sheet, so it
            crumples away with it. */}
        <div
          ref={notesInnerRef}
          className="hs-notes-inner"
          onClick={(e) => {
            // The hand is the crumple control now — but it is hidden in the phone
            // layout (see home.css), so there the paper keeps its tap. Links keep their
            // own click; the editor is left alone entirely.
            if (editMode || e.target.closest('a, button')) return
            if (window.matchMedia(PHONE).matches) crumpleRef.current?.crumple()
          }}
        >
        <img className="hs-notes-bg" src="/images/home/notes-paper.png" alt="" draggable="false" />

        {/* Title — handwritten across the top of the sheet */}
        <h1
          className={`hs-title${sel('title')}`}
          style={{ left: `${t.leftCqw}cqw`, top: `${t.topCqw}cqw`, fontSize: `${t.fontCqw}cqw`, transform: `rotate(${t.rot || 0}deg)` }}
          {...dragProps('title')}
        >
          Rachel J. Kim
        </h1>

        {/* Intro, paragraph 1 — "I am a master's student in HCITechLab, KAIST…". Its own
            box so it can be placed independently of paragraph 2; the HCITechLab hotspot
            is a % of THIS paragraph, which is what makes it stay on the word. */}
        <div
          className={`hs-notes-text hs-notes-text--1${sel('notesPara1')}`}
          style={{ left: `${p1.leftCqw}cqw`, top: `${p1.topCqw}cqw`, width: `${p1.widthCqw}cqw`, transform: `rotate(${p1.rot || 0}deg)` }}
          {...dragProps('notesPara1')}
        >
          <img
            className="hs-notes-textimg"
            src="/images/home/notes-paragraph-1.svg"
            alt="I am a master's student in HCITechLab, KAIST. I research and prototype new interactive systems :)"
            draggable="false"
          />
          {/* transparent hotspot over the "HCITechLab" handwriting */}
          <a
            className="hcitechlab-link"
            href="https://hcitech.org/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="HCITech Lab"
            title="HCITech Lab"
          />
        </div>

        {/* Intro, paragraph 2 — "I like to think about how future interfaces…". No links
            in this one, so it is just the artwork. */}
        <div
          className={`hs-notes-text hs-notes-text--2${sel('notesPara2')}`}
          style={{ left: `${p2.leftCqw}cqw`, top: `${p2.topCqw}cqw`, width: `${p2.widthCqw}cqw`, transform: `rotate(${p2.rot || 0}deg)` }}
          {...dragProps('notesPara2')}
        >
          <img
            className="hs-notes-textimg"
            src="/images/home/notes-paragraph-2.svg"
            alt="I like to think about how future interfaces can reshape the way we perceive and interact with the world."
            draggable="false"
          />
        </div>

        {/* Contact line below the intro — LinkedIn/GitHub/Scholar/X hover links */}
        <div
          className={`hs-contact${sel('contactText')}`}
          style={{ left: `${ct.leftCqw}cqw`, top: `${ct.topCqw}cqw`, width: `${ct.widthCqw}cqw`, transform: `rotate(${ct.rot || 0}deg)` }}
          {...dragProps('contactText')}
        >
          <img
            className="hs-contact-img"
            src="/images/home/text-contact.png"
            alt="You can email luxo@racheljk.me, or come check out my LinkedIn, GitHub, Google Scholar, or X."
            draggable="false"
          />
          <a className="contact-link link-linkedin" href="https://www.linkedin.com/in/rachel-kim-925366323/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn" />
          <a className="contact-link link-github" href="https://github.com/RachelJKim" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub" />
          <a className="contact-link link-scholar" href="https://scholar.google.com/citations?user=MHj2MAoAAAAJ" target="_blank" rel="noopener noreferrer" aria-label="Google Scholar" title="Google Scholar" />
          <a className="contact-link link-x" href="https://x.com/Rachel_JKim" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" title="X" />
        </div>

        {/* CV: profile polaroid + "curriculum vitae" text (together a link to the CV).
            Lives inside the notes group, placed in cqw relative to the paper, so it
            moves and scales with the notes on resize. Hover highlights the text; click
            opens it. (Nav suppressed while editing.) */}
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
            style={{ left: `${cvt.leftCqw}cqw`, top: `${cvt.topCqw}cqw`, fontSize: `${cvt.fontCqw}cqw`, '--rot': `${cvt.rot || 0}deg` }}
            {...dragProps('cvText')}
          >
            curriculum vitae (Jul. 2026)
          </span>
        </a>

        </div>

        {/* Nav — three sticky memos on the top-right of the paper. Anchored to the notes
            (cqw of the group, so they ride it on resize) but siblings of .hs-notes-inner,
            not children: that keeps them in FRONT of the paper and out of the crumple
            snapshot, so the navigation is still there while the note is a ball. The slot
            carries the cqw position and the memo does the rotating — a size-dependent
            transform on the positioned box would glide on resize. */}
        {NAV_STICKIES.map((o, i) => {
          const st = layout[o.key]
          return (
            <div
              key={o.key}
              /* The index modifier is only there for the phone layout, which has to
                 override these cqw positions one by one — see home.css. */
              className={`hs-sticky-slot hs-sticky-slot--${i + 1}`}
              style={{ left: `${st.leftCqw}cqw`, top: `${st.topCqw}cqw`, width: `${st.widthCqw}cqw` }}
            >
              <StickyNav
                className={`hs-sticky${sel(o.key)}`}
                style={{ '--font': `${st.fontCqw}cqw`, '--rot': `${st.rot || 0}deg` }}
                to={o.to}
                label={o.label}
                color={o.color}
                onClick={(e) => { if (editMode) e.preventDefault() }}
                {...dragProps(o.key)}
              />
            </div>
          )
        })}

        {/* Tap affordance for the phone layout, where the hand is not shown. Hidden on
            desktop in CSS — there the hand's own hover is the affordance. Outside
            .hs-notes-inner so it never gets baked into the snapshot. */}
        {!editMode && <span className="hs-notes-hint" aria-hidden="true">crumple me</span>}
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
            className={`hs-hand hs-hand--animated${sel('hand')}${handActive ? ' is-active' : ''}`}
            style={{ '--x': `${hd.leftCqw}cqw`, '--y': `${hd.topCqh}cqh`, '--w': `${hd.widthCqw}cqw`, '--rot': `${hd.rot || 0}deg` }}
            aria-label={notePhase === 'flat' ? 'Screw up the note' : 'Smooth the note back out'}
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
            <span className="hs-hand-hit" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className={`hs-hand${sel('hand')}`}
            style={{ '--x': `${hd.leftCqw}cqw`, '--y': `${hd.topCqh}cqh`, '--w': `${hd.widthCqw}cqw`, '--rot': `${hd.rot || 0}deg` }}
            aria-label="Screw up the note"
            onClick={() => { if (!editMode) crumpleRef.current?.crumple() }}
            {...dragProps('hand')}
          >
            <img src="/images/home/hand.png" alt="" draggable="false" />
          </button>
        )}
      </div>

      {/* Click the paper → it folds into a ball and is dragged into the bottom-right
          corner of the desk. Click the ball to smooth it back out. There is no rest
          target, so CrumpleNote falls back to that corner. Nothing on the paper changes
          any more (the nav is off it), so the snapshot is taken once. */}
      {!editMode && (
        <CrumpleNote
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
          layout={layout}
          selected={selected}
          onSelect={setSelected}
          onChange={update}
          onSave={() => saveLayout(layout)}
          onCopy={() => navigator.clipboard?.writeText(JSON.stringify(layout, null, 2))}
          onRevert={() => setLayout(loadLayout())}
          onDefaults={() => setLayout(structuredClone(DEFAULT_LAYOUT))}
        />
      )}
    </div>
  )
}
