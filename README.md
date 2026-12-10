# Sea Palace, Penzance

Home page for Sea Palace, 19 Quay Street, Penzance. A static site, plain HTML, CSS and JavaScript with no build step.

## Run locally

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Structure

- `index.html` the home page
- `assets/css/style.css` all styles
- `assets/js/main.js` interactions (hero parallax, scroll reveals, menu hover preview, reviews, live opening status, cursor)
- `assets/js/wave-lines.js` the interactive wave lines background used behind the dishes and visit sections
- Smooth scrolling uses Lenis 1.2.3 from jsDelivr. It is skipped for visitors who prefer reduced motion.
- `assets/img/hero/` the three parallax layers (sky, mist and mountains, foreground mural)
- `assets/img/food/`, `assets/img/restaurant/` photos, exported from the Figma board

## Deploying

Any static host works (Netlify, Vercel, Cloudflare Pages, GitHub Pages). Point it at the repository root.

## Notes

- Menu links currently point at the menu pages on the existing Squarespace site.
- Opening hours live in two places, the hours list in `index.html` and the `HOURS` object in `main.js` (used for the "open now" pill). Holiday changes go in the `FESTIVE` object in `main.js`.
- The Christmas opening section (`#christmas`) is temporary. It hides itself from 2 January 2027 (`data-show-until`), delete it after the holidays.
- Hero snowfall only runs in December (London time). Change `data-strength` (1 to 10) on `[data-snowflake-container]` in `index.html` for more or fewer flakes.
