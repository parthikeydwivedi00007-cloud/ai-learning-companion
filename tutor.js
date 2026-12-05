import { loadLocalEnv } from '../lib/env.js';
import { processTutorTurn, startNewRun } from '../lib/tutorEngine.js';

loadLocalEnv();

const MAX_BODY_BYTES = 65536;

async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('Request body exceeds maximum allowed size.');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  try {
    const body = await parseJsonBody(req);
    const action = body?.action || 'submit';

    if (action === 'start') {
      const started = startNewRun();
      res.status(200).json(started);
      return;
    }

    if (action !== 'submit' && action !== 'show_solution') {
      res.status(400).json({ ok: false, error: 'Unsupported action.' });
      return;
    }

    const result = await processTutorTurn({
      token: body?.token,
      message: body?.message ?? '',
      action,
    });

    res.status(result.ok ? 200 : result.statusCode || 400).json(result);
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err.message || 'Invalid request payload.',
    });
  }
}
