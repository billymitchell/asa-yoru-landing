/**
 * Asa Yoru signup endpoint — paste into Extensions → Apps Script on the signup Google Sheet,
 * then Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 * Set the resulting /exec URL as VITE_SIGNUP_ENDPOINT.
 *
 * The site POSTs a text/plain JSON body ({"email": "...", "page": "...", "company": ""})
 * so the browser skips the CORS preflight that Apps Script can't answer.
 */
const SHEET_NAME = 'Signups';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function doPost(e) {
  let data = {};
  try {
    data = JSON.parse(e.postData.contents);
  } catch (error) {
    return reply({ok: false, error: 'bad-request'});
  }

  // Honeypot: real visitors never see or fill the "company" field.
  if (data.company) return reply({ok: true});

  const email = String(data.email || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return reply({ok: false, error: 'invalid-email'});

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
    const last = sheet.getLastRow();
    const existing = last > 1 ? sheet.getRange(2, 2, last - 1, 1).getValues().flat() : [];
    if (!existing.includes(email)) {
      // Leading apostrophe stops Sheets treating input like "=..." as a formula.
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

function safe(value) {
  return /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
}

function reply(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
