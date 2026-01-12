const crypto = require('crypto');

exports.sha256Hex = (input) => {
  const s = typeof input === 'string' ? input : JSON.stringify(input ?? null);
  return crypto.createHash('sha256').update(s).digest('hex');
};

