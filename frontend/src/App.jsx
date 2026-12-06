import { useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { routeTrail } from './data/pageHandoff'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import Publications from './pages/Publications'
import Projects from './pages/Projects'
import About from './pages/About'
import Misc from './pages/Misc'
import News from './pages/News'

export default function App() {
  const location = useLocation()
  useEffect(() => { routeTrail.current = location.pathname }, [location.pathname])
  // No fade when the crumple is the transition: leaving Home through it, or coming back
  // to Home from another page (the ball unfolds over that page).
  const crumpleTransition = location.state?.fromCrumple ||
    (location.pathname === '/' && routeTrail.current && routeTrail.current !== '/')
  // Publications' document is a shared frame outside this wrapper (components/pubFrame.js);
  // fading the wrapper would only fade the nav, and briefly put it under the frame.
  const noFade = crumpleTransition || location.pathname === '/publications'
  // All routes are full-bleed pages with their own nav: no fixed navbar, no top offset.
  const isFlush =
    location.pathname === '/' ||
    location.pathname === '/about' ||
    location.pathname === '/publications' ||
    location.pathname === '/projects' ||
    location.pathname === '/misc' ||
    location.pathname === '/news'

  return (
    <>
      <Navbar />
      <main className={`main-content ${isFlush ? 'main-content--flush' : ''}`}>
        {/* Fade each route in on navigation. Keyed by pathname so the fade replays on every
            page change (but not on hash-only changes, e.g. /publications#dobi); opacity-only
            so it never disturbs the full-bleed / fixed page layouts. Skipped when arriving
            from Home's crumple: that is the transition, and a fade would show the bare body
            background through the new page. */}
        <div className={noFade ? undefined : 'route-fade'} key={location.pathname}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/publications" element={<Publications />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/about" element={<About />} />
            <Route path="/misc" element={<Misc />} />
            <Route path="/news" element={<News />} />
          </Routes>
        </div>
      </main>
    </>
  )
}
