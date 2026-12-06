/* The publications document (public/publications-page/) lives in ONE iframe for the
   whole visit, created on first use and never removed — the Publications page shows
   it, and Home draws it under the paper while crumpling away to it or unfolding back
   from it. Moving or re-creating an iframe reloads its document (a visible blink), so
   it's kept on <body>, outside React, and only shown, hidden and restacked.

   Layers:
     'page'  — the Publications page: on top of the app (its nav sits above, z 2)
     'under' — under Home's paper (z -2; Home's .hs-reveal with the nav is at z -1)
     hidden  — anywhere else. The document only animates on scroll, so a hidden copy
               costs nothing. */
const SRC = '/publications-page/index.html'

let frame = null
let loaded = false
const loadCallbacks = new Set()

function create() {
  frame = document.createElement('iframe')
  frame.src = SRC
  frame.title = 'Publications — Rachel Kim'
  frame.className = 'pub-frame-shared'
  frame.addEventListener('load', () => {
    loaded = true
    loadCallbacks.forEach((cb) => cb())
  })
  setLayer(null)
  document.body.appendChild(frame)
}

function setLayer(layer) {
  const s = frame.style
  s.zIndex = layer === 'page' ? '1' : '-2'
  s.visibility = layer ? 'visible' : 'hidden'
  s.pointerEvents = layer === 'page' ? 'auto' : 'none'
  frame.inert = layer !== 'page'
  if (layer === 'page') frame.removeAttribute('aria-hidden')
  else frame.setAttribute('aria-hidden', 'true')
}

/* Show the frame on a layer; returns a function that hides it again — unless someone
   else has shown it since (an unmount's cleanup can run after the next page's mount). */
let owner = 0
export function showPubFrame(layer) {
  if (!frame) create()
  const id = ++owner
  setLayer(layer)
  return () => { if (owner === id) setLayer(null) }
}

export function pubFrameWindow() {
  return frame?.contentWindow ?? null
}

/* Calls `cb` once the document has loaded (straight away if it already has), and
   after any later reload. Returns an unsubscribe function. */
export function onPubFrameLoad(cb) {
  loadCallbacks.add(cb)
  if (loaded) cb()
  return () => loadCallbacks.delete(cb)
}
