# Asa Yoru landing page

Run `npm install` and `npm run dev` to open the React preview. Run `npm run build` to generate the static site in `dist/`.

`npm run build` also runs `prerender.mjs`, which snapshots the page (at 10 AM, café theme) into `dist/index.html` so search engines, link previews and visitors without JavaScript get the full content, and adds JSON-LD structured data (business and its address, 838 E Fort Ave, Baltimore, MD 21230). Opening hours are left out of the structured data until they're confirmed; set `VITE_PUBLISH_HOURS=true` in `.env.local` to publish the daily hours from the `hours` object in `app.jsx`. The live app replaces the snapshot as soon as it loads. Search and sharing details live in `index.html` (title, description, canonical, Open Graph/Twitter tags) and `public/` (`robots.txt`, `sitemap.xml`, `llms.txt`, favicons, `og-image.jpg`), all pointing at `https://asa-yoru.com/`; update them if the domain changes.

For a temporary, non-indexable preview deployment, set `VITE_PREVIEW_DEPLOY=true` and `VITE_SITE_URL` to the preview's HTTPS root URL at build time. The prerender step updates canonical/share/structured-data URLs and adds `noindex, nofollow`; leave these variables unset for the public site build.

The page follows the visitor's local clock. Day is 6 AM to 5 PM, dusk is 5 PM to 7 PM, and night runs from 7 PM to 6 AM. The time rail previews any time, and “Return to current time” resumes the live clock.

The timeline uses matching circular badges for the sun and the moon. The moon reflects the estimated current lunar phase. It shows a crescent when the phase cannot be calculated.

Hover effects apply only to fine pointers with hover support. Touchscreens use 44px-or-larger touch targets, a 48px signup form with 16px input text to avoid iOS focus zoom, visible opening-hour labels, shorter time-slider transitions, and press feedback. The rail allows vertical page scrolling alongside horizontal adjustment.

The centered primary logo uses the supplied Asa Yoru artwork in brown on warm white by day and light brown on charcoal by night. The upper-left tagline previews café and izakaya hours. A fine paper grain spans all three themes.

The café background blends a cropped photograph, [coffee stains by Michaela St on Unsplash](https://unsplash.com/photos/a-bunch-of-coffee-stains-on-a-piece-of-paper-bkI12sz51eI), into the paper (used under the [Unsplash License](https://unsplash.com/license)). The Yoru swashes (`public/yoru-swashes-*.svg`) are CSS masks; both backgrounds fade with the time-of-day theme.

Set the following optional values in `.env.local` before running or building:

- `VITE_SIGNUP_ENDPOINT` receives a POST whose `text/plain` body is JSON: `{"email","page","company","elapsed","token"}`. It returns `{"ok":true}`, or `{"ok":false,"error":"invalid-email"|"busy"|…}` to reject. Without an endpoint the form displays an availability message and stores no addresses.
- `VITE_TURNSTILE_SITE_KEY` (optional, recommended) turns on [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) bot checks. It's free and usually invisible; only suspicious visitors see a challenge.
- `VITE_INSTAGRAM_URL` and `VITE_FACEBOOK_URL` activate the respective social links and are added to the structured data as the business's profiles.

### Signups → Google Sheet

Signups go to a Google Sheet through a small Apps Script web app (`google-apps-script/signup.gs`). It needs no server, and it runs on a free Google account. It validates the address, skips duplicates, and appends `Timestamp | Email | Page` to a tab named `Signups`.

1. Create a Google Sheet with a tab named `Signups` and the header row `Timestamp`, `Email`, `Page`.
2. In the sheet, open **Extensions → Apps Script**, replace the editor contents with `google-apps-script/signup.gs`, and save.
3. **Deploy → New deployment → ⚙️ Web app**, with *Execute as: Me* and *Who has access: Anyone*. Authorize when prompted (**Advanced → Go to … (unsafe) → Allow**; it's your own script).
4. Copy the web app URL (ending in `/exec`) into `VITE_SIGNUP_ENDPOINT` in the host's build environment and rebuild.

After editing the script, publish with **Deploy → Manage deployments → ✏️ → Version: New version** so the URL stays the same.

**Spam protection** is layered, and the server-side checks can't be skipped by bots that post directly:

- **Hidden honeypot field** that only bots fill in.
- **Speed check:** submissions within 2 seconds of page load are dropped.
- **Rate limit:** at most 20 signups a minute, site-wide.
- **Turnstile** (when configured): the token is verified with Cloudflare.

Bots caught by the honeypot or the speed check get a fake success so they don't adapt. To turn on Turnstile, add a widget for the site's domain in the Cloudflare dashboard (free). Put its **site key** in `VITE_TURNSTILE_SITE_KEY`, and its **secret key** in the Apps Script under **Project Settings → Script Properties** as `TURNSTILE_SECRET`. The secret never goes in the website's code.

**Handing it to the client** (free Gmail works; no paid plan needed): sign in to the client's Google account, or sit with them. Open the proof-of-concept sheet shared with them and use **File → Make a copy**. The copy brings the script along. Clear out any rows, then do steps 3–4 from their account and add the `TURNSTILE_SECRET` property again if used. Swap in the new `/exec` URL and rebuild. Signups then go to their sheet, and the old one can be deleted.

Zen Maru Gothic is self-hosted in `public/fonts/zen-maru-gothic/`. Its Light (300), Regular (400), Medium (500), Bold (700), and Black (900) weights are declared in `style.css` with `font-display: swap`, so the site does not depend on Google Fonts at runtime.

The three-line intro changes with the time of day (Asa, dusk handover, Yoru) and uses Bold for its opening line, Regular for the description, and Light italic for the closing line. Elsewhere, Regular is used for the tagline, email field, and signup status, Medium for timeline labels, Bold for the signup button, address, and time readout, and Black for the coming-soon announcement.
