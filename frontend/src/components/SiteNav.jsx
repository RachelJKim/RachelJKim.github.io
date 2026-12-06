import { useNavigate, useLocation } from 'react-router-dom'
import '../styles/publications.css'

/* The small text nav overlaid on the full-screen pages (Publications + the
   Coming-soon pages). The same on every page: "home" first, then every page in the
   home's order; the page you're on is marked (.is-current) rather than left out. */
const PAGES = [
  { to: '/news', label: 'news' },
  { to: '/publications', label: 'publications' },
  { to: '/projects', label: 'projects' },
  { to: '/misc', label: 'misc' },
]

// `current` overrides the route (Home's preview of a page, shown while it's still on /).
export default function SiteNav({ current }) {
  const navigate = useNavigate()
  const { pathname: routePath } = useLocation()
  const pathname = current ?? routePath

  return (
    <nav className="pub-nav" aria-label="Site">
      <button type="button" className="pub-nav-home" onClick={() => navigate('/')}>← home</button>
      {PAGES.map((p) => {
        const here = p.to === pathname
        return (
          <button
            type="button"
            key={p.to}
            className={here ? 'is-current' : undefined}
            aria-current={here ? 'page' : undefined}
            onClick={() => { if (!here) navigate(p.to) }}
          >
            {p.label}
          </button>
        )
      })}
    </nav>
  )
}
