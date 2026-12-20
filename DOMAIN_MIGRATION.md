# Domain migration — smug.game (not yet done)

The app currently lives at `https://yaronbada.github.io/knowit/`. **Do not rename the GitHub
repo** — doing so breaks the Pages URL and every existing share link with no redirect. When the
custom domain is ready, make only these changes:

1. **Buy / point the domain**
   - Register `smug.game` (registrar currently used for the project: Spaceship).
   - Add the custom domain to the repository's GitHub Pages settings (Settings → Pages → Custom
     domain) and add the DNS records GitHub prints (apex `A`/`ALIAS` and `www` `CNAME`).
   - Wait for the TLS certificate to be issued, then tick **Enforce HTTPS**.

2. **Canonical site URL (one config value, plus the static head tags it cannot feed at parse time)**
   - `index.html` head: change `window.SMUG_SITE_URL` to `https://smug.game/`. Runtime share links,
     Brainprint cards, and the worker/fetched links read this constant (`const SITE_URL = window.SMUG_SITE_URL || …`).
   - In the same head, update the static `<link rel="canonical">`, `og:image`, `og:url`,
     `twitter:image`, and the JSON-LD `url` to `https://smug.game/...` (crawlers read these without
     running JS, so they are intentionally static; keep them equal to `SMUG_SITE_URL`).
   - `robots.txt`: change the `Sitemap:` URL.
   - `sitemap.xml`: change `<loc>`.
   - `og-image.png`: if the footer URL is added later, regenerate it; currently it has no URL.

3. **Worker (Cloudflare)**
   - `worker/wrangler.toml`: set the `SITE_URL` var to `https://smug.game/` and update
     `ALLOWED_ORIGINS` to include `https://smug.game` (comma-separated list; keep the GitHub Pages
     origin until the old URL stops being used, or remove it once redirects are in place).
   - `MAIL_FROM` / push payloads need no change unless the sender address moves to `@smug.game`.
   - Redeploy (`cd worker && wrangler deploy`) so CORS and email links use the new origin.

4. **Manifest / installed PWAs**
   - `start_url` and `scope` are `./` and stay `./` if the app remains at the domain root — the
     installed app keeps its identity (`id: "./"`). Only if the app moves to a sub-path would
     `start_url`, `scope`, and `id` need changing (that would orphan existing installs).
   - The service worker cache name (`smug-vNN`) is independent of the domain; bump it whenever
     `index.html`/shell files change.

5. **Search & links**
   - Add the `https://smug.game/` property in Google Search Console (and Bing Webmaster Tools),
     submit `https://smug.game/sitemap.xml`, and request indexing.
   - Keep the GitHub Pages URL reachable (old share links `?d=…&vs=…` and old backup codes must
     keep working); consider a redirect page only after the old domain is no longer needed.
   - Update social handles/bio links (planned: smug / playsmug) and any external links pointing at
     `yaronbada.github.io/knowit/`.

6. **Post-change verification**
   - `curl -sI https://smug.game/` → 200 + HSTS; `https://smug.game/manifest.webmanifest` loads.
   - Open an old `?d=<puzzle>&vs=<rating>_<seconds>` link — duel modal opens.
   - Open the app with old `knowit_*` localStorage keys — streak/stats/today's result intact.
   - Worker CORS preflight from `https://smug.game` succeeds.
