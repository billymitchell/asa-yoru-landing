/**
 * Asa Yoru signup endpoint for a Google Sheet. Works on a free Google account.
 *
 * Setup: in the sheet, Extensions → Apps Script, paste this file, save, then
 * Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 * Put the /exec URL in VITE_SIGNUP_ENDPOINT. After later edits, use
 * Deploy → Manage deployments → Edit → Version: New version (keeps the same URL).
 *
 * Spam protection, in layers:
 *  1. Honeypot: a hidden "company" field that only bots fill in.
 *  2. Speed check: submissions sent within 2 seconds of the page opening are bots.
 *  3. Rate limit: at most MAX_PER_MINUTE accepted signups per minute, site-wide.
 *  4. Cloudflare Turnstile (optional, recommended): set the Script Property
 *     TURNSTILE_SECRET (Project Settings → Script Properties) and the site's
 *     VITE_TURNSTILE_SITE_KEY. When the secret is set, every signup needs a valid token.
 * Plus: email validation, duplicate skipping, and formula-injection guarding.
 *
 * Bots caught by 1 and 2 get a fake "ok" so they don't learn to adapt.
 *
 * The site POSTs a text/plain JSON body so the browser skips the CORS preflight
 * that Apps Script can't answer.
 */
const SHEET_NAME = 'Signups';
const MIN_FILL_MS = 2000;
const MAX_PER_MINUTE = 20;
const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (error) {
    return reply({ok: false, error: 'bad-request'});
  }

  // 1 + 2: quietly pretend success for obvious bots.
  if (data.company || !(Number(data.elapsed) >= MIN_FILL_MS)) return reply({ok: true});

  const email = String(data.email || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return reply({ok: false, error: 'invalid-email'});

  // 4: Turnstile, when configured.
  const secret = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET');
  if (secret && !verifyTurnstile(secret, data.token)) return reply({ok: false, error: 'verification-failed'});

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return reply({ok: false, error: 'busy'});
  try {
    // 3: site-wide rate limit, counted per clock minute.
    const cache = CacheService.getScriptCache();
    const bucket = 'rate-' + Math.floor(Date.now() / 60000);
    const count = Number(cache.get(bucket) || 0);
    if (count >= MAX_PER_MINUTE) return reply({ok: false, error: 'busy'});
    cache.put(bucket, String(count + 1), 120);

    const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
    const last = sheet.getLastRow();
    const existing = last > 1 ? sheet.getRange(2, 2, last - 1, 1).getValues().flat().map(String) : [];
    if (!existing.includes(email)) {
      sheet.appendRow([new Date(), safe(email), safe(String(data.page || '').slice(0, 300))]);
    }
  } finally {
    lock.releaseLock();
  }
  return reply({ok: true});
}

function doGet() {
  return reply({ok: true, service: 'asa-yoru-signup'});
}

function verifyTurnstile(secret, token) {
  if (!token || String(token).length > 2048) return false;
  try {
    const response = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'post',
      payload: {secret: secret, response: String(token)},
      muteHttpExceptions: true,
    });
    const result = JSON.parse(response.getContentText());
    return result.success === true && (!result.action || result.action === 'signup');
  } catch (error) {
    return false;
  }
}

// A leading apostrophe stops Sheets treating input like "=..." as a formula.
function safe(value) {
  return /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
