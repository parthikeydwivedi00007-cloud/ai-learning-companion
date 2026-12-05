import { getProviderConfig } from '../lib/aiProvider.js';
import { loadLocalEnv } from '../lib/env.js';

loadLocalEnv();

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const config = getProviderConfig();
  res.status(200).json({
    ok: true,
    providerConfigured: config.configured,
    provider: config.provider,
    model: config.model,
  });
}
