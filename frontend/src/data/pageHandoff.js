// The route the app was last showing, updated by App after each route change. While a
// new page is mounting it still holds the page being left — Home reads it to draw that
// page under the paper as the ball unfolds back on arrival.
export const routeTrail = { current: null }
