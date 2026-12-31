# FaiGiJoon.github.io

Personal portfolio website with a dark, minimal design built on Tailwind CSS. `index.html` is the home page, a one-page layout:

- **Hero** with name, role, availability badge, CV download and key stats
- **About** with an "At a glance" card and personal interests
- **Experience** timeline of past roles
- **Skills & tools** grouped by area
- **Goldenrod City** card linking to `town.html`, the portfolio as a walkable Pokémon Crystal town
- **Recent projects** loaded live from the GitHub API
- **Contact** with email and GitHub links

Shared assets used by every page (index, blog, post layout):

- `assets/js/tailwind-config.js` — Tailwind theme (colors, fonts)
- `assets/css/extra.css` — shared components (buttons, cards, tags, nav, timeline) and reduced-motion support
- `assets/js/main.js` — icons, accessible mobile menu, active nav link, scroll reveal
- `assets/js/wallpaper.js` — animated pixel wallpaper; `assets/js/seasons.js` adds the holidays by date (preview with `?season=christmas`, or `?now=2026-12-31T23:59:50`)
- `_includes/nav.html` / `_includes/footer.html` — navigation and footer for Jekyll pages

`shuto/` holds SHUTO / EDENFALL, a 3D street racing game (Three.js, plain scripts, no build step), linked from its blog post.

### Technologies

- Tailwind CSS (via CDN) with a small custom configuration for colors, animations and fonts.
- Vanilla JavaScript for mobile navigation toggle, scroll‑reveal animations, and skill bar animations.
- Lucide icon library loaded from unpkg.
- CSP-friendly structure: no inline scripts; all JavaScript lives in `assets/js/`.


