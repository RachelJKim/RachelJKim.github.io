/* The last snapshot CrumpleNote took of its note, kept for the rest of the visit.
   Home uses it to come back crumpled: after leaving through the nav, returning to
   Home unfolds the same ball back into the page, without taking a fresh snapshot
   (which blocks for a second or so). Only reused while the note has the same size
   and key, i.e. the page would look the same. */
let cache = null // { key, width, height, snap }

export function getSnapshot(node, key = '') {
  if (!cache || !node) return null
  // Width only: the note's height comes from its paper image, which can still be 0 on
  // the first frame after Home mounts (before the image is laid out); the paper's
  // proportions are fixed, so the width alone says whether it's the same size.
  return cache.key === key && cache.width === node.offsetWidth ? cache.snap : null
}

export function setSnapshot(node, key, snap) {
  cache = { key, width: node.offsetWidth, height: node.offsetHeight, snap }
}
