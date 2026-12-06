// Fired by Publications when its own iframe has loaded, so Home's preloaded copy (shown
// while leaving the home page) can step aside without a blank moment. See Home.jsx.
export const PUB_FRAME_READY = 'pub-frame-ready'

// The route the app was last showing, updated by App after each route change. While a
// new page is mounting it still holds the page being left — Home reads it to draw that
// page under the paper as the ball unfolds back on arrival.
export const routeTrail = { current: null }
