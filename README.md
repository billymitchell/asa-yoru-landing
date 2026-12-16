# Asa Yoru landing page

Run `npm install` and `npm run dev` to open the React preview. Run `npm run build` to generate the static site in `dist/`.

`npm run build` also runs `prerender.mjs`, which snapshots the page (at 10 AM, café theme) into `dist/index.html` so search engines, link previews and visitors without JavaScript get the full content, and adds JSON-LD structured data (business and its address, 838 E Fort Ave, Baltimore, MD 21230). Opening hours are left out of the structured data until they're confirmed; set `VITE_PUBLISH_HOURS=true` in `.env.local` to publish the Friday–Sunday hours from the `hours` object in `app.jsx`. The live app replaces the snapshot as soon as it loads. Search and sharing details live in `index.html` (title, description, canonical, Open Graph/Twitter tags) and `public/` (`robots.txt`, `sitemap.xml`, `llms.txt`, favicons, `og-image.jpg`), all pointing at `https://asa-yoru.com/`; update them if the domain changes.

For a temporary, non-indexable preview deployment, set `VITE_PREVIEW_DEPLOY=true` and `VITE_SITE_URL` to the preview's HTTPS root URL at build time. The prerender step updates canonical/share/structured-data URLs and adds `noindex, nofollow` and a restrictive robots.txt; leave these variables unset for the public site build. Set the preview flag for Vercel preview uploads so the signup form does not post to the live list.

The page follows the visitor's local clock. Day is 6 AM to 4 PM and night runs from 4 PM to 6 AM. The time rail previews any time, and “Return to current time” resumes the live clock.

The timeline uses matching circular badges for the sun and a crescent moon. The moon’s tooltip and accessible label report the estimated current lunar phase.

Hover effects apply only to fine pointers with hover support. Touchscreens use 44px-or-larger touch targets, a 48px signup form with 16px input text to avoid iOS focus zoom, visible opening-hour labels, shorter time-slider transitions, and press feedback. The rail allows vertical page scrolling alongside horizontal adjustment.

The centered primary logo uses the supplied Asa Yoru artwork in brown on warm white by day and light brown on charcoal by night. The upper-left tagline previews café and izakaya hours. A fine paper grain spans all three themes.

The café background blends a cropped photograph, [coffee stains by Michaela St on Unsplash](https://unsplash.com/photos/a-bunch-of-coffee-stains-on-a-piece-of-paper-bkI12sz51eI), into the paper (used under the [Unsplash License](https://unsplash.com/license)). The Yoru swashes (`public/yoru-swashes-*.svg`) are CSS masks; both backgrounds fade with the time-of-day theme.

Set the following optional values in `.env.local` before running or building:

- `VITE_SIGNUP_ENDPOINT` accepts a JSON POST containing `{"name":"…","email":"name@example.com","website":"","page":"https://…"}` (`website` is a hidden honeypot that real visitors leave empty) and returns a successful HTTP status when accepted; a JSON body of `{"ok":false}` is also treated as a failure. Configure CORS if it is on another origin. Without an endpoint the form displays an availability message and stores no addresses. To collect signups in a Google Sheet, see below.
- `VITE_TURNSTILE_SITE_KEY` (optional, recommended) turns on [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) bot checks for the signup form. It's free and usually invisible; only suspicious visitors see a challenge. See "Spam protection" below.
- `VITE_INSTAGRAM_URL` and `VITE_FACEBOOK_URL` activate the respective social links and are added to the structured data as the business's profiles.

Zen Maru Gothic is self-hosted in `public/fonts/zen-maru-gothic/`. Its Light (300), Regular (400), Medium (500), Bold (700), and Black (900) weights are declared in `style.css` with `font-display: swap`, so the site does not depend on Google Fonts at runtime.

The three-line intro changes with the time of day (Asa, dusk handover, Yoru) and uses Bold for its opening line, Regular for the description, and Light italic for the closing line. Elsewhere, Regular is used for the tagline, email field, and signup status, Medium for timeline labels, Bold for the signup button, address, and time readout, and Black for the coming-soon announcement.

## Collecting signups in a Google Sheet

`google-apps-script/signup.gs` turns a Google Sheet into the signup endpoint. Each signup adds a row (Timestamp, Email, Page, Name) to a `Signups` tab, created on first use. Addresses are lowercased, validated, and de-duplicated, signups without a name are rejected, and bot submissions that fill the honeypot are dropped silently. Name was added after the first three columns so earlier rows stay aligned; it is blank for anyone who signed up before it was added.

1. Create a Google Sheet (in the account that should own the list) and open **Extensions → Apps Script**.
2. Replace the contents of `Code.gs` with `google-apps-script/signup.gs` and save.
3. Click **Deploy → New deployment**, choose the **Web app** type, set **Execute as** to *Me* and **Who has access** to *Anyone*, then **Deploy** and authorize the script when asked.
4. Copy the **Web app URL** (it ends in `/exec`) into `.env.local` for local development and into the committed `.env.production`, which production builds (including Vercel's) read. The URL ships in the page's JavaScript anyway, so it isn't a secret. A `VITE_SIGNUP_ENDPOINT` set in the host's environment variables overrides the file:

   ```
   VITE_SIGNUP_ENDPOINT=https://script.google.com/macros/s/…/exec
   ```

5. Restart `npm run dev` (or rebuild) and submit a test address; it should appear in the sheet within a few seconds.

Because Apps Script can't answer CORS preflight requests, the form sends Apps Script URLs a `text/plain` body containing the JSON; the script parses it the same way. After editing the script, use **Deploy → Manage deployments → Edit → Version: New version** so the same `/exec` URL picks up the change. Creating a new deployment instead produces a new URL.

### Spam protection

The checks run in the Apps Script, so bots that skip the form and post straight to the `/exec` URL still hit them:

- **Hidden honeypot field** (`website`) that only bots fill in.
- **Speed check:** submissions sent within 2 seconds of the page loading are dropped. The form sends `elapsed`, the time since the page opened.
- **Rate limit:** at most 20 signups a minute, site-wide.
- **Cloudflare Turnstile** (when configured): the token is verified with Cloudflare.

Bots caught by the honeypot or the speed check get a fake success so they don't adapt. To turn on Turnstile:

1. Add a widget for the site's domain in the Cloudflare dashboard. It's free.
2. Put its **site key** in `VITE_TURNSTILE_SITE_KEY`, in `.env.production` or Vercel.
3. Put its **secret key** in the Apps Script under **Project Settings → Script Properties** as `TURNSTILE_SECRET`. The secret never goes in the website's code.

Archive unused deployments (**Deploy → Manage deployments → Archive**). An old deployment keeps running the old script, protections and all missing.

### Handing the sheet to the client

A free Google account works; no paid plan is needed. Avoid a company Workspace account if its admin blocks "Anyone" web-app access.

1. Share the sheet with the client.
2. Signed in as them, or sitting with them, use **File → Make a copy**. The script comes along with the copy.
3. Delete the test rows, then do the deployment step above from their account, and add `TURNSTILE_SECRET` again if it's used.
4. Swap the new `/exec` URL into `.env.production` and redeploy.
