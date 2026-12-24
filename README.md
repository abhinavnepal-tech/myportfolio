# abhinavnepal.com.np

Plain HTML, CSS and JavaScript. No build step.

- `index.html` all the content and the structured data
- `styles.css` the design, `googlebot.css` the Googlebot view
- `js/clay.js` the breakable 3D character (three.js draws, cannon-es does the physics).
  It loads when a visitor first moves, touches or scrolls. Until then `img/hero-*.webp` shows.
  If you change how he looks, those two pictures need replacing too
- `js/agent-demo.js` replays the SEO agent on this page
- `js/page-audit.js` and `js/googlebot.js` the live checks
- `js/own-audit.js` and `api/audit.py` the audit visitors can run on their own site
- `js/todo.js` the to-do app

Run it locally: `python -m http.server 8000`, then open http://localhost:8000
(opening the file directly won't work, because browsers block modules from file://).

## Settings for the audit

All optional, set in Vercel under Settings, Environment Variables. Never write them in the code.

| Name | What it does |
|---|---|
| `OPENROUTER_API_KEY` | Adds three written fixes to each audit. Put a spending limit on the key at OpenRouter. |
| `PAGESPEED_API_KEY` | Makes the speed score reliable. Free from Google. |

`api/audit.py` limits each visitor to 6 audits in 10 minutes and written fixes to 60 a day.
The counts live in memory, so they reset when Vercel restarts the function.

Deploy: replace the files in the myportfolio repo with these and push. Vercel does the rest.
Update `lastmod` in `sitemap.xml` when the content changes.
