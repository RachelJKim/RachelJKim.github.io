import { useEffect } from 'react'
import '../styles/publications.css'
import SiteNav from './SiteNav'

/* Blank white "coming soon" page (used by Projects + Misc), full-screen with the
   shared site nav — same clean treatment as the Publications page.
   `preview` = Home's copy of the page, revealed under the crumple before the route
   changes: drawn the same, but it leaves <body> alone and can't be interacted with. */
export default function ComingSoon({ title, bodyClass, preview = null }) {
  useEffect(() => {
    if (!bodyClass || preview) return
    document.body.classList.add(bodyClass)
    return () => document.body.classList.remove(bodyClass)
  }, [bodyClass, preview])

  return (
    <div className="coming-soon" aria-hidden={preview ? true : undefined} inert={preview ? true : undefined}>
      <SiteNav current={preview ?? undefined} />
      <div className="coming-soon-body">
        <h1 className="coming-soon-title">{title}</h1>
        <p className="coming-soon-sub">coming soon</p>
      </div>
    </div>
  )
}
