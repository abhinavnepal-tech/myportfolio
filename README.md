# abhinavnepal.com.np

Plain HTML, CSS and JavaScript. No build step.

- `index.html` the home page: all the content and the structured data
- `work/*/index.html` one page for each client project
- `styles.css` the design for every page, `googlebot.css` the Googlebot view
- `img/set-*.webp` the clay scenes. The sites on their screens are separate pictures (`img/store-*.webp`,
  `img/winsome-*.webp`) laid on top, so they can scroll. If a client's site changes, replace those
- `js/clay.js` the breakable 3D character (three.js draws, cannon-es does the physics).
  It loads when a visitor first moves, touches or scrolls. Until then `img/hero-*.webp` shows.
  If you change how he looks, those two pictures need replacing too
- `js/cta.js` shows the "Message me" button, except where the page already has a contact button.
  The WhatsApp messages it starts are links in each HTML page
- `js/own-audit.js` and `api/audit.py` the page check
- `api/_fetch.py` fetches websites safely for it, and limits how often one visitor can use it
- `js/page-audit.js` and `js/googlebot.js` the Googlebot view
- `Abhinav-Nepal-Resume.pdf` the résumé. The old address, `/hey.pdf`, sends people to it
- `fonts/` the typeface, stored here so the page doesn't wait for another server

Run it locally: `python -m http.server 8000`, then open http://localhost:8000
(opening the file directly won't work, because browsers block modules from file://).
The page check needs Vercel. Use `vercel dev`, or a preview deployment, to try it.

## Settings for the page check

All optional, set in Vercel under Settings, Environment Variables. Never write them in the code.

| Name | What it does |
|---|---|
| `OPENROUTER_API_KEY` | Adds three written fixes to each audit. Put a spending limit on the key at OpenRouter. |
| `PAGESPEED_API_KEY` | Makes the speed score reliable. Free from Google. |

Each visitor gets 6 page checks per 10 minutes. Written fixes stop at 60 a day.
The counts live in memory, so they reset when Vercel restarts the function.

Deploy: replace the files in the myportfolio repo with these and push. Vercel does the rest.
Update `lastmod` in `sitemap.xml` when the content changes.
