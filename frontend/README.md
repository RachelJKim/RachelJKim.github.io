# React + Vite

## Home layout

Home uses width-based layouts: desktop at 1100px and above, a two-column paper panel at 768–1099px, and a single-column panel with the character introduction below 768px. Height changes keep the same layout and allow vertical scrolling when necessary.

The breakpoint queries in `src/pages/Home.jsx` set `data-layout` on the home scroller; `src/styles/home.css` uses that attribute for layout rules. Keep the character's phone query in `src/styles/home-character.css` aligned with the 768px breakpoint. Compact intro and contact text use real links and wrap naturally; desktop keeps its text artwork.

`/?edit` always edits the desktop composition and preserves saved scene coordinates. Layout changes reset the hand and crumple animation; paper aspect changes invalidate the captured texture.

To check resizing, run `npm run dev` and vary width and height independently. Include 320px, 390px, both sides of 768px and 1100px, and a 1440×400 window. Check scrolling, keyboard focus, crumple/restore during breakpoint changes, reduced motion, and the scene editor. Run `npm run build` and `npx eslint src/pages/Home.jsx src/components/CrumpleNote.jsx` after changes.

## Vite template

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
