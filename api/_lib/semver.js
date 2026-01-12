function normalizeSemver(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  // Strip leading v
  const s0 = raw.startsWith('v') || raw.startsWith('V') ? raw.slice(1) : raw;
  // Drop build metadata
  const s1 = s0.split('+')[0];

  // Split prerelease
  const [core, preRaw] = s1.split('-', 2);
  const parts = core.split('.').map(p => p.trim()).filter(Boolean);
  if (parts.length < 1 || parts.length > 3) return null;

  const nums = [0, 0, 0];
  for (let i = 0; i < parts.length; i++) {
    if (!/^\d+$/.test(parts[i])) return null;
    nums[i] = Number(parts[i]);
    if (!Number.isFinite(nums[i]) || nums[i] < 0) return null;
  }

  let pre = null;
  if (typeof preRaw === 'string' && preRaw.length > 0) {
    pre = preRaw.split('.').map(x => String(x || '')).filter(Boolean);
    if (pre.length === 0) pre = null;
  }

  return {
    raw,
    major: nums[0],
    minor: nums[1],
    patch: nums[2],
    pre
  };
}

function cmpIdentifiers(a, b) {
  const aNum = /^\d+$/.test(a) ? Number(a) : null;
  const bNum = /^\d+$/.test(b) ? Number(b) : null;
  if (aNum !== null && bNum !== null) return aNum - bNum;
  if (aNum !== null && bNum === null) return -1;
  if (aNum === null && bNum !== null) return 1;
  return String(a).localeCompare(String(b));
}

function compareSemver(a, b) {
  const A = typeof a === 'string' ? normalizeSemver(a) : a;
  const B = typeof b === 'string' ? normalizeSemver(b) : b;
  if (!A || !B) return null;
  if (A.major !== B.major) return A.major - B.major;
  if (A.minor !== B.minor) return A.minor - B.minor;
  if (A.patch !== B.patch) return A.patch - B.patch;

  // Pre-release: null (release) is greater than any pre-release
  const aPre = Array.isArray(A.pre) ? A.pre : null;
  const bPre = Array.isArray(B.pre) ? B.pre : null;
  if (!aPre && !bPre) return 0;
  if (!aPre && bPre) return 1;
  if (aPre && !bPre) return -1;

  const len = Math.max(aPre.length, bPre.length);
  for (let i = 0; i < len; i++) {
    const ai = aPre[i];
    const bi = bPre[i];
    if (ai === undefined) return -1;
    if (bi === undefined) return 1;
    const d = cmpIdentifiers(ai, bi);
    if (d !== 0) return d;
  }
  return 0;
}

exports.normalizeSemver = normalizeSemver;
exports.compareSemver = compareSemver;

