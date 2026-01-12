const crypto = require('crypto');

function normalizeEmail(email) {
  const s = String(email || '').trim().toLowerCase();
  if (!s) return '';
  return s;
}

function makeSalt() {
  return crypto.randomBytes(16).toString('base64url');
}

function hashPassword(password, salt) {
  const pass = String(password || '');
  const s = String(salt || '');
  // scrypt is a solid default for password hashing in Node.
  const key = crypto.scryptSync(pass, s, 32, { N: 16384, r: 8, p: 1 });
  return key.toString('base64url');
}

function timingSafeEqualStr(a, b) {
  const aa = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  if (aa.length !== bb.length) return false;
  return crypto.timingSafeEqual(aa, bb);
}

function verifyPassword(password, salt, hash) {
  const h = hashPassword(password, salt);
  return timingSafeEqualStr(h, String(hash || ''));
}

function validatePassword(pw) {
  const s = String(pw || '');
  if (s.length < 10) return { ok: false, error: 'password_too_short' };
  return { ok: true };
}

exports.normalizeEmail = normalizeEmail;
exports.makeSalt = makeSalt;
exports.hashPassword = hashPassword;
exports.verifyPassword = verifyPassword;
exports.validatePassword = validatePassword;

