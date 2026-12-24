# abhinavnepal.com.np

Plain HTML, CSS and JavaScript. No build step.

- `index.html` all the content and the structured data
- `styles.css` the design, `googlebot.css` the Googlebot view
- `js/clay.js` the breakable 3D character (three.js draws, cannon-es does the physics).
  It loads when a visitor first moves, touches or scrolls. Until then `img/hero-*.webp` shows.
  If you change how he looks, those two pictures need replacing too
- `js/agent-demo.js` replays the SEO agent on this page
- `js/page-audit.js` and `js/googlebot.js` the live checks
- `js/todo.js` the to-do app

Run it locally: `python -m http.server 8000`, then open http://localhost:8000
(opening the file directly won't work, because browsers block modules from file://).

Deploy: replace the files in the myportfolio repo with these and push. Vercel does the rest.
Update `lastmod` in `sitemap.xml` when the content changes.
