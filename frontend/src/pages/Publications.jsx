import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import '../styles/publications.css'
import SiteNav from '../components/SiteNav'
import { showPubFrame, pubFrameWindow, onPubFrameLoad } from '../components/pubFrame'

/* Publications — the "toilet-paper scroll" page. It's a self-contained static page
   (its own html/body CSS + canvas scroll animation) copied verbatim to
   public/publications-page/, and embedded full-screen in an iframe so its global
   styles and scripts stay isolated from the React app. That iframe is shared for the
   whole visit (components/pubFrame.js) so it never reloads — this page just puts it on
   top, with the site nav over it. Edit the paper list in
   public/publications-page/js/publications.js.

   The iframe's tear-off detail view is mirrored into the URL hash
   (/publications#dobi) over postMessage, so a torn-off sheet is linkable and
   the browser's Back button closes it. The iframe never touches its own
   location — all history lives out here. */
// `preview` = Home's copy of this page, drawn under the paper (crumpling away to it, or
// unfolding back from it): the same frame, put underneath, and the nav — but it leaves
// <body> and the URL alone.
export default function Publications({ preview = null }) {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => showPubFrame(preview ? 'under' : 'page'), [preview])

  useEffect(() => {
    if (preview) return
    document.body.classList.add('publications-page')
    return () => document.body.classList.remove('publications-page')
  }, [preview])

  /* iframe -> URL: a sheet opened or closed inside the page */
  useEffect(() => {
    if (preview) return
    const onMessage = (e) => {
      if (e.origin !== window.location.origin) return
      const d = e.data
      if (!d || d.source !== 'tp-pubs' || d.type !== 'detail') return
      if (d.id) {
        /* dedupe: the iframe echoes host-initiated opens back at us */
        if (window.location.hash.slice(1) !== d.id) navigate(`/publications#${d.id}`)
      } else if (window.location.hash) {
        /* replace, not navigate(-1): walking back through history is fragile
           when reloads and reopens have stacked entries in between */
        navigate('/publications', { replace: true })
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [navigate, preview])

  /* URL -> iframe: deep links and the Back/Forward buttons */
  const tellFrame = () => {
    const win = pubFrameWindow()
    if (!win) return
    const id = window.location.hash.slice(1) || null
    win.postMessage({ source: 'tp-pubs-host', type: 'detail', id }, window.location.origin)
  }
  useEffect(() => { if (!preview) tellFrame() }, [location, preview])
  useEffect(() => (preview ? undefined : onPubFrameLoad(tellFrame)), [preview])

  // The wrap only carries the nav now (the frame sits under it, on <body>).
  return (
    <div className="pub-frame-wrap" aria-hidden={preview ? true : undefined} inert={preview ? true : undefined}>
      <SiteNav current={preview ?? undefined} />
    </div>
  )
}
