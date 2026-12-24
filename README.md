# abhinavnepal.com.np

Plain HTML, CSS and JavaScript. No build step.

- `index.html` all the content and the structured data
- `styles.css` the design, `googlebot.css` the Googlebot view
- `js/clay.js` the breakable 3D character (three.js draws, cannon-es does the physics).
  It loads when a visitor first moves, touches or scrolls. Until then `img/hero-*.webp` shows.
  If you change how he looks, those two pictures need replacing too
- `js/gap-tool.js` and `api/gap.py` the content gap finder. The comments at the top of `gap.py` explain the maths
- `js/own-audit.js` and `api/audit.py` the page check
- `api/_fetch.py` fetches websites safely for both, and limits how often one visitor can use them
- `js/shop-demo.js` the small copy of the hardware store's admin
- `js/page-audit.js` and `js/googlebot.js` the Googlebot view

Run it locally: `python -m http.server 8000`, then open http://localhost:8000
(opening the file directly won't work, because browsers block modules from file://).
The two SEO tools need Vercel. Use `vercel dev`, or a preview deployment, to try them.

## Settings for the page check

All optional, set in Vercel under Settings, Environment Variables. Never write them in the code.

| Name | What it does |
|---|---|
| `OPENROUTER_API_KEY` | Adds three written fixes to each audit. Put a spending limit on the key at OpenRouter. |
| `PAGESPEED_API_KEY` | Makes the speed score reliable. Free from Google. |

Each visitor gets 6 page checks and 5 gap runs per 10 minutes. Written fixes stop at 60 a day.
The counts live in memory, so they reset when Vercel restarts the function.

Deploy: replace the files in the myportfolio repo with these and push. Vercel does the rest.
Update `lastmod` in `sitemap.xml` when the content changes.
