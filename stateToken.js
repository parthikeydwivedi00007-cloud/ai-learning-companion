import crypto from 'node:crypto';

// Process-scoped fallback secret for local development when SESSION_SECRET is unset.
const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString('hex');

function getSecret() {
  return process.env.SESSION_SECRET || EPHEMERAL_DEV_SECRET;
}

function toBase64Url(str) {
  return Buffer.from(str, 'utf8').toString('base64url');
}

function fromBase64Url(b64) {
  return Buffer.from(b64, 'base64url').toString('utf8');
}

function signPayload(encodedPayload) {
  return crypto
    .createHmac('sha256', getSecret())
    .update(encodedPayload)
    .digest('base64url');
}

/**
 * Creates a fresh initial run state for a new tutoring session.
 */
export function createInitialState() {
  return {
    runId: crypto.randomUUID(),
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    status: 'active',
    understandingLabel: null,
    detectedMisconceptions: [],
    history: [],
  };
}

/**
 * Serializes and HMAC-signs the tutoring run state so limits cannot be spoofed client-side.
 */
export function encodeStateToken(state) {
  const encoded = toBase64Url(JSON.stringify(state));
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

/**
 * Verifies the HMAC signature and parses the run state. Throws on tampering or corruption.
 */
export function decodeStateToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    throw new Error('Invalid or missing run state token.');
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new Error('Malformed run state token.');
  }

  const [encoded, signature] = parts;
  const expectedSignature = signPayload(encoded);

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSignature);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    throw new Error('Run state token signature verification failed.');
  }

  const parsed = JSON.parse(fromBase64Url(encoded));
  if (
    !parsed ||
    typeof parsed.turnCount !== 'number' ||
    typeof parsed.hintCount !== 'number' ||
    typeof parsed.clarificationUsed !== 'boolean' ||
    !Array.isArray(parsed.history)
  ) {
    throw new Error('Corrupted run state payload.');
  }

  return parsed;
}
