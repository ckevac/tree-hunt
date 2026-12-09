/**
 * The Great Tree Hunt — backend (Google Apps Script)
 * --------------------------------------------------
 * Stores settings in this Google Sheet, saves shared photos to Google Drive,
 * and records which families agreed to what.
 *
 * FIRST-TIME SETUP (see SETUP.md for screenshots-free steps):
 *   1. Change FIRST_ADMIN_PASSCODE below to the passcode the owners will use.
 *   2. Pick the "setup" function in the toolbar and press Run. Approve access.
 *   3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *   4. Copy the web app URL (ends in /exec) into config.js on the website.
 */

const FIRST_ADMIN_PASSCODE = 'change-me-please';

const SHEET_PHOTOS = 'Photos';
const SHEET_EVENTS = 'Events';
const SHEET_CONFIG = 'Settings';
const PHOTO_COLS = ['photoId', 'createdAt', 'crewId', 'crewName', 'trail', 'challengeId', 'challengeTitle',
  'consentShare', 'consentPublic', 'removalCode', 'status', 'fileId', 'driveUrl', 'thumb'];
const EVENT_COLS = ['at', 'type', 'crewId', 'crewName', 'trail'];
const MAX_IMAGE_CHARS = 9 * 1024 * 1024; // ~6.5 MB photo

/* ===================== setup ===================== */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, SHEET_PHOTOS, PHOTO_COLS);
  ensureSheet_(ss, SHEET_EVENTS, EVENT_COLS);
  const cfg = ensureSheet_(ss, SHEET_CONFIG, ['key', 'value']);
  if (!cfg.getRange('A2').getValue()) cfg.getRange('A2:B2').setValues([['config', '']]);
  cfg.getRange('D1').setValue('Edit settings from the website Admin panel, not here.');

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_PASSCODE')) props.setProperty('ADMIN_PASSCODE', FIRST_ADMIN_PASSCODE);

  let rootId = props.getProperty('ROOT_FOLDER_ID');
  if (!rootId || !tryFolder_(rootId)) {
    const root = DriveApp.createFolder('Great Tree Hunt');
    rootId = root.getId();
    props.setProperty('ROOT_FOLDER_ID', rootId);
    props.setProperty('PUBLIC_FOLDER_ID', root.createFolder('Photos - OK to post publicly').getId());
    props.setProperty('PRIVATE_FOLDER_ID', root.createFolder('Photos - owners only').getId());
    props.setProperty('LOGO_FOLDER_ID', root.createFolder('Logo').getId());
  }
  Logger.log('Setup complete. Photos folder: ' + DriveApp.getFolderById(rootId).getUrl());
}

/** Run this to change the admin passcode later: edit the text and press Run. */
function changePasscode() {
  const NEW_PASSCODE = 'type-the-new-passcode-here';
  PropertiesService.getScriptProperties().setProperty('ADMIN_PASSCODE', NEW_PASSCODE);
  Logger.log('Passcode updated.');
}

function ensureSheet_(ss, name, cols) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) { sh.appendRow(cols); sh.setFrozenRows(1); sh.getRange(1, 1, 1, cols.length).setFontWeight('bold'); }
  return sh;
}
function tryFolder_(id) { try { return DriveApp.getFolderById(id); } catch (e) { return null; } }

/* ===================== web entry points ===================== */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'config';
  try {
    if (action === 'config') return json_({ ok: true, config: publicConfig_() });
    return json_({ ok: false, error: 'Unknown action' });
  } catch (err) { return json_({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Bad request' }); }
  const a = String(body.action || '');
  try {
    if (a === 'upload') return json_(upload_(body));
    if (a === 'event') return json_(logEvent_(body));
    if (a === 'deleteMine') return json_(deleteMine_(body));
    if (a.indexOf('admin_') === 0) {
      checkPass_(body.passcode);
      const sub = a.slice(6);
      if (sub === 'login') return json_({ ok: true, folderUrl: DriveApp.getFolderById(prop_('ROOT_FOLDER_ID')).getUrl() });
      if (sub === 'saveConfig') return json_(saveConfig_(body.config));
      if (sub === 'listPhotos') return json_(listPhotos_(body.filter));
      if (sub === 'setPhotoStatus') return json_(setStatus_(body.photoId, body.status));
      if (sub === 'stats') return json_(stats_());
    }
    return json_({ ok: false, error: 'Unknown action' });
  } catch (err) { return json_({ ok: false, error: String(err.message || err) }); }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function checkPass_(p) {
  const real = prop_('ADMIN_PASSCODE');
  if (!real || String(p || '') !== real) { Utilities.sleep(800); throw new Error('Wrong passcode'); }
}
const str_ = (v, n) => String(v == null ? '' : v).slice(0, n || 200);

/* ===================== settings ===================== */
function readConfig_() {
  const raw = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_CONFIG).getRange('B2').getValue();
  if (!raw) return {};
  try { return JSON.parse(raw); } catch (e) { return {}; }
}

function publicConfig_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('config');
  if (hit) return JSON.parse(hit);
  const cfg = readConfig_();
  const logoId = prop_('LOGO_FILE_ID');
  cfg.logo = '';
  if (logoId) {
    try {
      const blob = DriveApp.getFileById(logoId).getBlob();
      cfg.logo = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
    } catch (e) { /* logo missing */ }
  }
  (cfg.landmarks || []).forEach((l) => { l.photo = l.photoFileId ? fileAsDataUrl_(l.photoFileId) : ''; });
  const out = JSON.stringify(cfg);
  if (out.length < 95000) cache.put('config', out, 300);
  return cfg;
}

function fileAsDataUrl_(id) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('img_' + id);
  if (hit) return hit;
  try {
    const blob = DriveApp.getFileById(id).getBlob();
    const url = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
    if (url.length < 95000) cache.put('img_' + id, url, 21600);
    return url;
  } catch (e) { return ''; }
}

function landmarkFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('LANDMARK_FOLDER_ID');
  const f = id && tryFolder_(id);
  if (f) return f;
  const nf = DriveApp.getFolderById(props.getProperty('ROOT_FOLDER_ID')).createFolder('Landmark photos');
  props.setProperty('LANDMARK_FOLDER_ID', nf.getId());
  return nf;
}

// Landmark photos live in Drive. The settings only keep each photo's file id.
function saveLandmarkPhotos_(cfg) {
  const before = {};
  (readConfig_().landmarks || []).forEach((l) => { if (l.photoFileId) before[l.photoFileId] = true; });
  (cfg.landmarks || []).forEach((l) => {
    const photo = String(l.photo || '');
    if (l.photoChanged || (photo && !l.photoFileId)) {
      l.photoFileId = '';
      const m = photo.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
      if (m) {
        const file = landmarkFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], str_(l.name, 60) || 'landmark'));
        l.photoFileId = file.getId();
      }
    }
    delete l.photo; delete l.photoChanged;
  });
  const keep = {};
  (cfg.landmarks || []).forEach((l) => { if (l.photoFileId) keep[l.photoFileId] = true; });
  Object.keys(before).forEach((id) => { if (!keep[id]) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} } });
}

function saveConfig_(cfg) {
  if (!cfg || typeof cfg !== 'object') throw new Error('Nothing to save');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties();
    const logo = cfg.logo || '';
    delete cfg.logo;
    // Logo: store the image in Drive, not in the sheet.
    const oldId = props.getProperty('LOGO_FILE_ID');
    const oldLogo = oldId ? publicConfig_().logo : '';
    if (logo !== oldLogo) {
      if (oldId) { try { DriveApp.getFileById(oldId).setTrashed(true); } catch (e) {} props.deleteProperty('LOGO_FILE_ID'); }
      if (logo) {
        const m = logo.match(/^data:([^;]+);base64,(.+)$/);
        if (!m) throw new Error('Logo must be an image');
        const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'logo');
        const file = DriveApp.getFolderById(props.getProperty('LOGO_FOLDER_ID')).createFile(blob);
        props.setProperty('LOGO_FILE_ID', file.getId());
      }
    }
    saveLandmarkPhotos_(cfg);
    const text = JSON.stringify(cfg);
    if (text.length > 49000) throw new Error('Too much text. Try shortening some clues.');
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_CONFIG).getRange('B2').setValue(text);
    CacheService.getScriptCache().remove('config');
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ===================== photos ===================== */
function upload_(b) {
  if (!b.consentShare) throw new Error('No consent to share');
  const image = String(b.image || '');
  if (image.length > MAX_IMAGE_CHARS) throw new Error('Photo too large');
  const m = image.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) throw new Error('Not a photo');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PHOTOS);
  const photoId = str_(b.photoId, 80);
  if (findRows_(sh, (r) => r.photoId === photoId).length) return { ok: true, duplicate: true };

  // A retake replaces the earlier photo for that challenge.
  if (b.replaces) removeRows_(sh, (r) => r.photoId === String(b.replaces) && r.crewId === String(b.crewId));

  const isPublic = !!b.consentPublic;
  const folder = DriveApp.getFolderById(prop_(isPublic ? 'PUBLIC_FOLDER_ID' : 'PRIVATE_FOLDER_ID'));
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd HH.mm');
  const name = (stamp + ' ' + str_(b.crewName, 40) + ' - ' + str_(b.challengeTitle, 40)).replace(/[\\/:*?"<>|]/g, '') + '.jpg';
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name));
  file.setDescription((isPublic ? 'Family agreed: OK to post on website and social media. ' : 'Family agreed: owners only, do NOT post publicly. ') + 'Crew code ' + str_(b.removalCode, 12));
  const thumb = String(b.thumb || '');
  sh.appendRow([photoId, new Date().toISOString(), str_(b.crewId, 40), str_(b.crewName, 40), str_(b.trail, 12), str_(b.challengeId, 40),
    str_(b.challengeTitle, 80), true, isPublic, str_(b.removalCode, 12), 'new', file.getId(), file.getUrl(),
    thumb.length < 48000 && thumb.indexOf('data:image/') === 0 ? thumb : '']);
  return { ok: true };
}

function deleteMine_(b) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PHOTOS);
  const n = removeRows_(sh, (r) => r.crewId === String(b.crewId) && r.removalCode === String(b.removalCode));
  return { ok: true, removed: n };
}

function rows_(sh) {
  const v = sh.getDataRange().getValues();
  const head = v.shift();
  return v.map((row, i) => { const o = { _row: i + 2 }; head.forEach((h, j) => (o[h] = row[j])); return o; });
}
function findRows_(sh, fn) { return rows_(sh).filter(fn); }
function removeRows_(sh, fn) {
  const hits = findRows_(sh, fn).sort((a, b) => b._row - a._row);
  hits.forEach((r) => { try { DriveApp.getFileById(r.fileId).setTrashed(true); } catch (e) {} sh.deleteRow(r._row); });
  return hits.length;
}

function listPhotos_(filter) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PHOTOS);
  let list = rows_(sh);
  if (filter && filter !== 'all') list = list.filter((p) => filter === 'public' ? (p.consentPublic === true && p.status !== 'hidden') : p.status === filter);
  list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return { ok: true, photos: list.slice(0, 150).map((p) => ({
    photoId: p.photoId, createdAt: p.createdAt, crewName: p.crewName, challengeTitle: p.challengeTitle,
    consentPublic: p.consentPublic === true, status: p.status, thumb: p.thumb || ('https://drive.google.com/thumbnail?id=' + p.fileId), driveUrl: p.driveUrl
  })) };
}

function setStatus_(photoId, status) {
  if (['new', 'reviewed', 'starred', 'hidden'].indexOf(status) < 0) throw new Error('Bad status');
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_PHOTOS);
  const r = findRows_(sh, (x) => x.photoId === String(photoId))[0];
  if (!r) throw new Error('Photo not found');
  sh.getRange(r._row, PHOTO_COLS.indexOf('status') + 1).setValue(status);
  try { DriveApp.getFileById(r.fileId).setStarred(status === 'starred'); } catch (e) {}
  return { ok: true };
}

/* ===================== events & stats ===================== */
function logEvent_(b) {
  if (['start', 'finish'].indexOf(b.type) < 0) throw new Error('Bad event');
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_EVENTS)
    .appendRow([new Date().toISOString(), b.type, str_(b.crewId, 40), str_(b.crewName, 40), str_(b.trail, 12)]);
  return { ok: true };
}

function stats_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ev = rows_(ss.getSheetByName(SHEET_EVENTS));
  const ph = rows_(ss.getSheetByName(SHEET_PHOTOS));
  const uniq = (t) => Object.keys(ev.filter((e) => e.type === t).reduce((m, e) => ((m[e.crewId] = 1), m), {})).length;
  const by = {};
  ph.forEach((p) => (by[p.challengeTitle] = (by[p.challengeTitle] || 0) + 1));
  return { ok: true, stats: { started: uniq('start'), finished: uniq('finish'), photos: ph.length, publicOk: ph.filter((p) => p.consentPublic === true).length, byChallenge: by } };
}
