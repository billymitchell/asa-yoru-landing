/**
 * Asa Yoru signup → Google Sheet.
 *
 * Paste into Extensions → Apps Script of the Sheet that should collect
 * addresses, then Deploy → New deployment → Web app
 * (Execute as: Me, Who has access: Anyone). Put the /exec URL in
 * VITE_SIGNUP_ENDPOINT. See README.md for the full steps.
 *
 * Spam protection, in layers (bots that skip the form and post directly still hit these):
 *  1. Honeypot: a hidden "website" field that only bots fill in.
 *  2. Speed check: submissions sent within 2 seconds of the page opening.
 *  3. Rate limit: at most MAX_PER_MINUTE accepted signups per minute, site-wide.
 *  4. Cloudflare Turnstile (optional): set the Script Property TURNSTILE_SECRET
 *     (Project Settings → Script Properties) and the site's VITE_TURNSTILE_SITE_KEY.
 *     While the secret is set, every signup needs a valid token.
 * Bots caught by 1 or 2 get a fake "ok" so they don't learn to adapt.
 */

const SHEET_NAME = 'Signups';
// Name goes on the end so rows saved before it existed stay aligned.
const HEADERS = ['Timestamp', 'Email', 'Page', 'Name'];
const MIN_FILL_MS = 2000;
const MAX_PER_MINUTE = 20;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function doPost(e) {
  let data;
  try {
    data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (error) {
    return respond({ok: false, error: 'invalid_json'});
  }

  // 1 + 2: quietly pretend success for obvious bots.
  if (data.website || !(Number(data.elapsed) >= MIN_FILL_MS)) return respond({ok: true});

  const email = String(data.email || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    return respond({ok: false, error: 'invalid_email'});
  }
  const page = String(data.page || '').slice(0, 500);
  const name = String(data.name || '').trim().slice(0, 100);
  if (!name) return respond({ok: false, error: 'missing_name'});

  // 4: Turnstile, when configured.
  const secret = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET');
  if (secret && !verifyTurnstile(secret, data.token)) return respond({ok: false, error: 'verification_failed'});

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return respond({ok: false, error: 'busy'});
  try {
    // 3: site-wide rate limit, counted per clock minute.
    const cache = CacheService.getScriptCache();
    const bucket = 'rate-' + Math.floor(Date.now() / 60000);
    const count = Number(cache.get(bucket) || 0);
    if (count >= MAX_PER_MINUTE) return respond({ok: false, error: 'busy'});
    cache.put(bucket, String(count + 1), 120);

    const sheet = getSheet();
    const last = sheet.getLastRow();
    if (last > 1) {
      const existing = sheet.getRange(2, 2, last - 1, 1).getValues();
      if (existing.some(row => String(row[0]).replace(/^'/, '').toLowerCase() === email)) {
        return respond({ok: true, duplicate: true});
      }
    }
    sheet.appendRow([new Date(), safeCell(email), safeCell(page), safeCell(name)]);
  } finally {
    lock.releaseLock();
  }
  return respond({ok: true});
}

function doGet() {
  return respond({ok: true, service: 'asa-yoru-signup'});
}

function getSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(SHEET_NAME);
  const header = sheet.getRange(1, 1, 1, HEADERS.length);
  if (header.getValues()[0].join('|') !== HEADERS.join('|')) {
    header.setValues([HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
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

// Stop values like "=HYPERLINK(...)" from being run as spreadsheet formulas.
function safeCell(value) {
  return /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
}

function respond(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
